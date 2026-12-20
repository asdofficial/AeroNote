import { File } from 'expo-file-system';
import type {
  ActionItem,
  ApiKeys,
  AppSettings,
  BookmarkPin,
  HighlightMoment,
  NoteAnalysis,
  NoteRecord,
  OutputLanguage,
  QaMessage,
} from '../types';
import { formatDuration, parseJsonLenient } from '../utils/format';

const GEMINI_INLINE_LIMIT_BYTES = 12 * 1024 * 1024;
const GROQ_FILE_LIMIT_BYTES = 24.5 * 1024 * 1024;

interface RawActionItem {
  task?: string;
  owner?: string;
  deadline?: string;
}

interface RawHighlight {
  timestampSec?: number;
  label?: string;
  detail?: string;
}

interface RawNoteAnalysis {
  title?: string;
  tldr?: string[];
  keyPoints?: string[];
  decisions?: string[];
  actionItems?: RawActionItem[];
  openQuestions?: string[];
  highlights?: RawHighlight[];
  transcript?: string;
}

function languageInstruction(lang: OutputLanguage): string {
  if (lang === 'id') {
    return 'Tulis seluruh ringkasan, judul, dan poin dalam Bahasa Indonesia yang jelas dan profesional.';
  }
  if (lang === 'en') {
    return 'Write the entire summary, title, and bullet points in clear, professional English.';
  }
  return 'Gunakan Bahasa Indonesia yang natural dan profesional (pertahankan istilah teknis/kantor berbahasa Inggris yang memang umum dipakai di percakapan).';
}

function buildAnalysisPrompt(
  bookmarks: BookmarkPin[],
  lang: OutputLanguage,
  transcriptOnlyText?: string
): string {
  const bookmarkText =
    bookmarks.length > 0
      ? `Pengguna menandai momen penting pada timestamp berikut: ${bookmarks
          .map((b) => formatDuration(b.timestampSec))
          .join(', ')}. Pastikan momen di sekitar timestamp tersebut dijelaskan di field "highlights".`
      : 'Jika ada momen krusial, deadline, atau keputusan besar, masukkan ke field "highlights".';

  const sourceHeader = transcriptOnlyText
    ? `Berikut adalah transkrip rekaman rapat/percakapan:\n\n"""\n${transcriptOnlyText}\n"""\n\nTugasmu: rapikan pemahaman dan buat ringkasan terstruktur.`
    : `Tugasmu: dengarkan audio rapat/percakapan ini secara menyeluruh, buat transkrip yang rapi (pisahkan pembicara jika terdengar berbeda, misal Pembicara 1, Pembicara 2), lalu buat ringkasan terstruktur.`;

  return `${sourceHeader}

${languageInstruction(lang)}
${bookmarkText}

Kembalikan HANYA JSON valid (tanpa teks tambahan di luar JSON) dengan struktur persis berikut:
{
  "title": "Judul singkat & deskriptif (maks 8 kata)",
  "tldr": ["3 sampai 5 poin inti paling penting"],
  "keyPoints": ["Poin-poin pembahasan utama"],
  "decisions": ["Keputusan yang disepakati (kosongkan [] jika tidak ada)"],
  "actionItems": [
    { "task": "Tugas spesifik", "owner": "Nama/peran jika disebut", "deadline": "Tenggat jika disebut" }
  ],
  "openQuestions": ["Pertanyaan terbuka / hal yang belum terjawab (kosongkan [] jika tidak ada)"],
  "highlights": [
    { "timestampSec": 125, "label": "Label singkat", "detail": "Penjelasan momen penting" }
  ],
  "transcript": "Transkrip lengkap yang rapi dan mudah dibaca"
}`;
}

function normalizeAnalysis(
  raw: RawNoteAnalysis,
  fallbackTitle: string,
  fallbackTranscript?: string
): NoteAnalysis {
  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val)
      ? val.map((v) => String(v ?? '').trim()).filter(Boolean)
      : [];

  const actionItems: ActionItem[] = Array.isArray(raw.actionItems)
    ? raw.actionItems
        .map((item, idx) => ({
          id: `act_${Date.now()}_${idx}`,
          task: String(item?.task ?? '').trim(),
          owner: item?.owner ? String(item.owner).trim() : undefined,
          deadline: item?.deadline ? String(item.deadline).trim() : undefined,
          done: false,
        }))
        .filter((a) => a.task.length > 0)
    : [];

  const highlights: HighlightMoment[] = Array.isArray(raw.highlights)
    ? raw.highlights
        .map((h) => ({
          timestampSec: Number.isFinite(Number(h?.timestampSec))
            ? Math.max(0, Math.round(Number(h.timestampSec)))
            : 0,
          label: String(h?.label ?? 'Momen Penting').trim(),
          detail: String(h?.detail ?? '').trim(),
        }))
        .filter((h) => h.detail.length > 0)
    : [];

  return {
    title: String(raw.title ?? '').trim() || fallbackTitle,
    tldr: toStringArray(raw.tldr),
    keyPoints: toStringArray(raw.keyPoints),
    decisions: toStringArray(raw.decisions),
    actionItems,
    openQuestions: toStringArray(raw.openQuestions),
    highlights,
    transcript: String(raw.transcript ?? '').trim() || fallbackTranscript || '',
  };
}

function extractGeminiText(json: any): string {
  const parts = json?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) {
    throw new Error('Respons Gemini kosong atau diblokir.');
  }
  return parts.map((p: any) => p?.text ?? '').join('').trim();
}

async function uploadToGeminiFilesApi(
  audioUri: string,
  apiKey: string
): Promise<{ fileUri: string; fileName: string }> {
  const file = new File(audioUri);
  const bytes = await file.bytes();

  const res = await fetch(
    `https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=media&key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/mp4',
        'X-Goog-Upload-Protocol': 'raw',
      },
      body: bytes as any,
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `Gagal upload audio ke Gemini Files API (${res.status}).`
    );
  }

  const fileUri = data?.file?.uri;
  const fileName = data?.file?.name;
  if (!fileUri || !fileName) {
    throw new Error('Gemini Files API tidak mengembalikan URI file.');
  }

  // Tunggu sampai state ACTIVE jika masih PROCESSING
  let state = data?.file?.state;
  let attempts = 0;
  while (state === 'PROCESSING' && attempts < 20) {
    await new Promise((r) => setTimeout(r, 1500));
    const checkRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${encodeURIComponent(
        apiKey
      )}`
    );
    const checkData = await checkRes.json().catch(() => ({}));
    state = checkData?.state;
    if (state === 'FAILED') {
      throw new Error('Pemrosesan file audio di Gemini gagal.');
    }
    attempts += 1;
  }

  return { fileUri, fileName };
}

async function deleteGeminiFile(fileName: string, apiKey: string): Promise<void> {
  try {
    await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${encodeURIComponent(
        apiKey
      )}`,
      { method: 'DELETE' }
    );
  } catch {
    // Abaikan error cleanup
  }
}

async function processWithGeminiAudio(
  note: NoteRecord,
  apiKey: string,
  model: string,
  outputLanguage: OutputLanguage
): Promise<NoteAnalysis> {
  if (!note.audioUri) {
    throw new Error('File audio tidak ditemukan di perangkat.');
  }

  const file = new File(note.audioUri);
  if (!file.exists) {
    throw new Error('File audio sudah terhapus dari perangkat.');
  }

  const sizeBytes = file.size ?? note.audioSizeBytes;
  const prompt = buildAnalysisPrompt(note.bookmarks, outputLanguage);

  let uploadedFileName: string | null = null;
  try {
    const parts: any[] = [];

    if (sizeBytes <= GEMINI_INLINE_LIMIT_BYTES) {
      const base64Data = await file.base64();
      parts.push({
        inline_data: {
          mime_type: 'audio/mp4',
          data: base64Data,
        },
      });
    } else {
      const uploaded = await uploadToGeminiFilesApi(note.audioUri, apiKey);
      uploadedFileName = uploaded.fileName;
      parts.push({
        file_data: {
          mime_type: 'audio/mp4',
          file_uri: uploaded.fileUri,
        },
      });
    }

    parts.push({ text: prompt });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data?.error?.message || `Gemini API error (${res.status}).`
      );
    }

    const rawText = extractGeminiText(data);
    const parsed = parseJsonLenient<RawNoteAnalysis>(rawText);
    return normalizeAnalysis(parsed, note.title);
  } finally {
    if (uploadedFileName) {
      await deleteGeminiFile(uploadedFileName, apiKey);
    }
  }
}

async function transcribeWithGroq(
  audioUri: string,
  audioSizeBytes: number,
  groqApiKey: string,
  sttModel: string
): Promise<string> {
  const file = new File(audioUri);
  if (!file.exists) {
    throw new Error('File audio tidak ditemukan di perangkat.');
  }
  const size = file.size ?? audioSizeBytes;
  if (size > GROQ_FILE_LIMIT_BYTES) {
    throw new Error(
      'Ukuran audio melebihi batas 25 MB Groq Whisper. Gunakan preset Hemat Super (24 kbps) atau ganti provider ke Gemini.'
    );
  }

  const formData = new FormData();
  formData.append('file', {
    uri: audioUri,
    name: 'recording.m4a',
    type: 'audio/mp4',
  } as any);
  formData.append('model', sttModel);
  formData.append('response_format', 'verbose_json');

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `Groq Whisper error (${res.status}).`
    );
  }

  if (Array.isArray(data?.segments) && data.segments.length > 0) {
    return data.segments
      .map(
        (seg: any) =>
          `[${formatDuration(Number(seg.start ?? 0))}] ${String(
            seg.text ?? ''
          ).trim()}`
      )
      .join('\n');
  }

  return String(data?.text ?? '').trim();
}

async function summarizeWithGroq(
  transcript: string,
  bookmarks: BookmarkPin[],
  groqApiKey: string,
  llmModel: string,
  outputLanguage: OutputLanguage,
  fallbackTitle: string
): Promise<NoteAnalysis> {
  const prompt = buildAnalysisPrompt(bookmarks, outputLanguage, transcript);

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify({
      model: llmModel,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Kamu adalah asisten pencatat rapat profesional. Selalu keluarkan JSON valid sesuai skema yang diminta.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `Groq LLM error (${res.status}).`
    );
  }

  const content = data?.choices?.[0]?.message?.content ?? '';
  const parsed = parseJsonLenient<RawNoteAnalysis>(content);
  return normalizeAnalysis(parsed, fallbackTitle, transcript);
}

async function summarizeTextWithGemini(
  transcript: string,
  bookmarks: BookmarkPin[],
  geminiApiKey: string,
  geminiModel: string,
  outputLanguage: OutputLanguage,
  fallbackTitle: string
): Promise<NoteAnalysis> {
  const prompt = buildAnalysisPrompt(bookmarks, outputLanguage, transcript);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel
    )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API error (${res.status}).`);
  }

  const rawText = extractGeminiText(data);
  const parsed = parseJsonLenient<RawNoteAnalysis>(rawText);
  return normalizeAnalysis(parsed, fallbackTitle, transcript);
}

export async function processNoteWithAI(
  note: NoteRecord,
  settings: AppSettings,
  keys: ApiKeys
): Promise<NoteAnalysis> {
  if (settings.provider === 'gemini') {
    if (!keys.geminiApiKey) {
      throw new Error('Gemini API Key belum diisi di Setelan.');
    }
    return processWithGeminiAudio(
      note,
      keys.geminiApiKey,
      settings.geminiModel,
      settings.outputLanguage
    );
  }

  if (settings.provider === 'groq') {
    if (!keys.groqApiKey) {
      throw new Error('Groq API Key belum diisi di Setelan.');
    }
    if (!note.audioUri) {
      throw new Error('File audio tidak ditemukan di perangkat.');
    }
    const transcript = await transcribeWithGroq(
      note.audioUri,
      note.audioSizeBytes,
      keys.groqApiKey,
      settings.groqSttModel
    );
    return summarizeWithGroq(
      transcript,
      note.bookmarks,
      keys.groqApiKey,
      settings.groqLlmModel,
      settings.outputLanguage,
      note.title
    );
  }

  // Hybrid: Groq Whisper STT + Gemini Ringkasan
  if (!keys.groqApiKey || !keys.geminiApiKey) {
    throw new Error('Mode Hybrid membutuhkan Groq API Key dan Gemini API Key.');
  }
  if (!note.audioUri) {
    throw new Error('File audio tidak ditemukan di perangkat.');
  }
  const transcript = await transcribeWithGroq(
    note.audioUri,
    note.audioSizeBytes,
    keys.groqApiKey,
    settings.groqSttModel
  );
  return summarizeTextWithGemini(
    transcript,
    note.bookmarks,
    keys.geminiApiKey,
    settings.geminiModel,
    settings.outputLanguage,
    note.title
  );
}

export async function askAboutNote(
  note: NoteRecord,
  question: string,
  settings: AppSettings,
  keys: ApiKeys
): Promise<string> {
  const transcript = note.analysis?.transcript || '';
  const summary = note.analysis
    ? `TL;DR: ${note.analysis.tldr.join('; ')}\nAction Items: ${note.analysis.actionItems
        .map((a) => a.task)
        .join('; ')}`
    : '';

  const historyText = note.qaHistory
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'AI'}: ${m.text}`)
    .join('\n');

  const prompt = `Kamu adalah asisten yang menjawab pertanyaan berdasarkan catatan rapat berikut. Jawab ringkas, akurat, dan hanya berdasarkan isi rapat. Jika tidak disebut di rapat, katakan tidak disebut.

Ringkasan:
${summary}

Transkrip:
${transcript.slice(0, 25000)}

${historyText ? `Percakapan sebelumnya:\n${historyText}\n` : ''}
Pertanyaan baru: ${question}`;

  const useGemini =
    (settings.provider === 'gemini' || settings.provider === 'hybrid') &&
    Boolean(keys.geminiApiKey);

  if (useGemini) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        settings.geminiModel
      )}:generateContent?key=${encodeURIComponent(keys.geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini error (${res.status}).`);
    }
    return extractGeminiText(data);
  }

  if (keys.groqApiKey) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${keys.groqApiKey}`,
      },
      body: JSON.stringify({
        model: settings.groqLlmModel,
        temperature: 0.2,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Groq error (${res.status}).`);
    }
    return String(data?.choices?.[0]?.message?.content ?? '').trim();
  }

  throw new Error('Isi minimal satu API Key (Gemini atau Groq) di Setelan.');
}

export async function testGeminiConnection(
  apiKey: string
): Promise<{ ok: boolean; message: string }> {
  const clean = apiKey.trim();
  if (!clean) return { ok: false, message: 'API Key masih kosong.' };
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
        clean
      )}`
    );
    if (res.ok) {
      return { ok: true, message: 'Koneksi Gemini berhasil!' };
    }
    const data = await res.json().catch(() => ({}));
    return {
      ok: false,
      message: data?.error?.message || `Gagal (${res.status})`,
    };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Gagal menghubungi Gemini.' };
  }
}

export async function testGroqConnection(
  apiKey: string
): Promise<{ ok: boolean; message: string }> {
  const clean = apiKey.trim();
  if (!clean) return { ok: false, message: 'API Key masih kosong.' };
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${clean}` },
    });
    if (res.ok) {
      return { ok: true, message: 'Koneksi Groq berhasil!' };
    }
    const data = await res.json().catch(() => ({}));
    return {
      ok: false,
      message: data?.error?.message || `Gagal (${res.status})`,
    };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Gagal menghubungi Groq.' };
  }
}
