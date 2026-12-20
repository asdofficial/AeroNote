import type { AppSettings, AudioQualityPresetId } from '../types';

export interface AudioPresetConfig {
  id: AudioQualityPresetId;
  label: string;
  subtitle: string;
  sampleRate: number;
  numberOfChannels: 1;
  bitRate: number;
  estimatedMbPer30Min: number;
}

export const AUDIO_PRESETS: Record<AudioQualityPresetId, AudioPresetConfig> = {
  ultra_light: {
    id: 'ultra_light',
    label: 'Hemat Super (24 kbps)',
    subtitle: 'Paling irit kuota & memori · ~5.4 MB / 30 mnt',
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 24000,
    estimatedMbPer30Min: 5.4,
  },
  balanced: {
    id: 'balanced',
    label: 'Seimbang (32 kbps)',
    subtitle: 'Rekomendasi rapat & suara · ~7.2 MB / 30 mnt',
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 32000,
    estimatedMbPer30Min: 7.2,
  },
  clear: {
    id: 'clear',
    label: 'Jernih (48 kbps)',
    subtitle: 'Ruang besar / banyak pembicara · ~10.8 MB / 30 mnt',
    sampleRate: 24000,
    numberOfChannels: 1,
    bitRate: 48000,
    estimatedMbPer30Min: 10.8,
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  provider: 'gemini',
  geminiModel: 'gemini-4-hydrogen',
  groqSttModel: 'whisper-large-v3-turbo',
  groqLlmModel: 'llama-3.3-70b-versatile',
  qualityPreset: 'balanced',
  autoDeleteAudio: true,
  autoProcessAfterStop: true,
  outputLanguage: 'auto',
};

export const GEMINI_MODEL_OPTIONS = [
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
];

export const GROQ_STT_MODEL_OPTIONS = [
  'whisper-large-v3-turbo',
  'whisper-large-v3',
];

export const GROQ_LLM_MODEL_OPTIONS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];
