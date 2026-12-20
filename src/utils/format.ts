import type { NoteRecord } from '../types';

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function formatDateIndo(timestampMs: number): string {
  const d = new Date(timestampMs);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseJsonLenient<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('Respons AI tidak berbentuk JSON yang valid.');
  }
}

export function buildNoteMarkdown(note: NoteRecord): string {
  const lines: string[] = [];
  const title = note.analysis?.title || note.title || 'Catatan Rapat';
  lines.push(`# ${title}`);
  lines.push(`Tanggal: ${formatDateIndo(note.createdAt)}`);
  lines.push(`Durasi: ${formatDuration(note.durationSec)}`);
  lines.push('');

  const analysis = note.analysis;
  if (!analysis) {
    lines.push('_Belum ada ringkasan AI._');
    return lines.join('\n');
  }

  if (analysis.tldr.length > 0) {
    lines.push('## Ringkasan Inti (TL;DR)');
    for (const item of analysis.tldr) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  if (analysis.actionItems.length > 0) {
    lines.push('## Action Items / Tugas');
    for (const item of analysis.actionItems) {
      const check = item.done ? 'x' : ' ';
      const meta = [item.owner, item.deadline].filter(Boolean).join(' · ');
      lines.push(`- [${check}] ${item.task}${meta ? ` (${meta})` : ''}`);
    }
    lines.push('');
  }

  if (analysis.decisions.length > 0) {
    lines.push('## Keputusan Penting');
    for (const item of analysis.decisions) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  if (analysis.highlights.length > 0) {
    lines.push('## Momen Ditandai');
    for (const h of analysis.highlights) {
      lines.push(`- [${formatDuration(h.timestampSec)}] **${h.label}**: ${h.detail}`);
    }
    lines.push('');
  }

  if (analysis.keyPoints.length > 0) {
    lines.push('## Poin Pembahasan');
    for (const item of analysis.keyPoints) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  if (analysis.openQuestions.length > 0) {
    lines.push('## Pertanyaan Terbuka');
    for (const item of analysis.openQuestions) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  if (analysis.transcript) {
    lines.push('## Transkrip');
    lines.push(analysis.transcript);
  }

  return lines.join('\n');
}
