import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { DEFAULT_SETTINGS } from '../constants/presets';
import type { ApiKeys, AppSettings, NoteRecord } from '../types';

const NOTES_KEY = 'aeronote.notes.v1';
const SETTINGS_KEY = 'aeronote.settings.v1';
const GEMINI_KEY_STORE = 'aeronote_gemini_api_key';
const GROQ_KEY_STORE = 'aeronote_groq_api_key';
const RECORDINGS_DIR_NAME = 'aeronote-recordings';

export async function loadApiKeys(): Promise<ApiKeys> {
  try {
    const [geminiApiKey, groqApiKey] = await Promise.all([
      SecureStore.getItemAsync(GEMINI_KEY_STORE),
      SecureStore.getItemAsync(GROQ_KEY_STORE),
    ]);
    return {
      geminiApiKey: geminiApiKey ?? '',
      groqApiKey: groqApiKey ?? '',
    };
  } catch {
    return { geminiApiKey: '', groqApiKey: '' };
  }
}

export async function saveApiKeys(keys: ApiKeys): Promise<void> {
  const g = keys.geminiApiKey.trim();
  const q = keys.groqApiKey.trim();

  if (g) {
    await SecureStore.setItemAsync(GEMINI_KEY_STORE, g);
  } else {
    await SecureStore.deleteItemAsync(GEMINI_KEY_STORE);
  }

  if (q) {
    await SecureStore.setItemAsync(GROQ_KEY_STORE, q);
  } else {
    await SecureStore.deleteItemAsync(GROQ_KEY_STORE);
  }
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function loadNotes(): Promise<NoteRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as NoteRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveNotes(notes: NoteRecord[]): Promise<void> {
  await AsyncStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}

export function getRecordingsDir(): Directory {
  const dir = new Directory(Paths.document, RECORDINGS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  return dir;
}

export function persistRecordingFile(
  tempUri: string,
  noteId: string
): { uri: string; sizeBytes: number } {
  const dir = getRecordingsDir();
  const sourceFile = new File(tempUri);
  const destFile = new File(dir, `${noteId}.m4a`);

  if (destFile.exists) {
    destFile.delete();
  }

  sourceFile.copy(destFile);
  const sizeBytes = destFile.size ?? 0;

  try {
    if (sourceFile.exists && sourceFile.uri !== destFile.uri) {
      sourceFile.delete();
    }
  } catch {
    // Abaikan jika file cache OS sudah dibersihkan otomatis
  }

  return { uri: destFile.uri, sizeBytes };
}

export function deleteAudioFile(uri?: string): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Idempotent: abaikan jika file sudah tidak ada
  }
}

export function getStoredAudioStats(): { fileCount: number; totalBytes: number } {
  try {
    const dir = getRecordingsDir();
    const items = dir.list();
    let fileCount = 0;
    let totalBytes = 0;
    for (const item of items) {
      if (item instanceof File) {
        fileCount += 1;
        totalBytes += item.size ?? 0;
      }
    }
    return { fileCount, totalBytes };
  } catch {
    return { fileCount: 0, totalBytes: 0 };
  }
}

export function clearAllStoredAudio(): void {
  try {
    const dir = getRecordingsDir();
    const items = dir.list();
    for (const item of items) {
      if (item instanceof File) {
        item.delete();
      }
    }
  } catch {
    // Abaikan jika direktori kosong
  }
}
