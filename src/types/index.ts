export type ProviderMode = 'gemini' | 'groq' | 'hybrid';

export type AudioQualityPresetId = 'ultra_light' | 'balanced' | 'clear';

export type OutputLanguage = 'auto' | 'id' | 'en';

export interface BookmarkPin {
  id: string;
  timestampSec: number;
  label?: string;
}

export interface ActionItem {
  id: string;
  task: string;
  owner?: string;
  deadline?: string;
  done: boolean;
}

export interface HighlightMoment {
  timestampSec: number;
  label: string;
  detail: string;
}

export interface NoteAnalysis {
  title: string;
  tldr: string[];
  keyPoints: string[];
  decisions: string[];
  actionItems: ActionItem[];
  openQuestions: string[];
  highlights: HighlightMoment[];
  transcript: string;
}

export interface QaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
}

export type NoteStatus = 'pending' | 'processing' | 'done' | 'error';

export interface NoteRecord {
  id: string;
  title: string;
  createdAt: number;
  durationSec: number;
  audioUri?: string;
  audioSizeBytes: number;
  audioDeleted: boolean;
  bookmarks: BookmarkPin[];
  status: NoteStatus;
  errorMessage?: string;
  providerUsed?: ProviderMode;
  analysis?: NoteAnalysis;
  qaHistory: QaMessage[];
}

export interface AppSettings {
  provider: ProviderMode;
  geminiModel: string;
  groqSttModel: string;
  groqLlmModel: string;
  qualityPreset: AudioQualityPresetId;
  autoDeleteAudio: boolean;
  autoProcessAfterStop: boolean;
  outputLanguage: OutputLanguage;
}

export interface ApiKeys {
  geminiApiKey: string;
  groqApiKey: string;
}
