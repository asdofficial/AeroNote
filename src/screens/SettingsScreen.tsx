import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AUDIO_PRESETS,
  GEMINI_MODEL_OPTIONS,
  GROQ_LLM_MODEL_OPTIONS,
  GROQ_STT_MODEL_OPTIONS,
} from '../constants/presets';
import { COLORS } from '../constants/theme';
import {
  testGeminiConnection,
  testGroqConnection,
} from '../services/aiProcessor';
import {
  clearAllStoredAudio,
  getStoredAudioStats,
} from '../services/storage';
import type {
  ApiKeys,
  AppSettings,
  AudioQualityPresetId,
  OutputLanguage,
  ProviderMode,
} from '../types';
import { formatBytes } from '../utils/format';

interface SettingsScreenProps {
  settings: AppSettings;
  apiKeys: ApiKeys;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSaveApiKeys: (keys: ApiKeys) => Promise<void>;
  onAudioCleared: () => void;
}

export function SettingsScreen({
  settings,
  apiKeys,
  onUpdateSettings,
  onSaveApiKeys,
  onAudioCleared,
}: SettingsScreenProps) {
  const [geminiKey, setGeminiKey] = useState(apiKeys.geminiApiKey);
  const [groqKey, setGroqKey] = useState(apiKeys.groqApiKey);
  const [showGemini, setShowGemini] = useState(false);
  const [showGroq, setShowGroq] = useState(false);
  const [geminiTest, setGeminiTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [groqTest, setGroqTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [storageStats, setStorageStats] = useState(() => getStoredAudioStats());

  useEffect(() => {
    setGeminiKey(apiKeys.geminiApiKey);
    setGroqKey(apiKeys.groqApiKey);
  }, [apiKeys]);

  const handleSaveKeys = async () => {
    await onSaveApiKeys({
      geminiApiKey: geminiKey.trim(),
      groqApiKey: groqKey.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleClearAudio = () => {
    Alert.alert(
      'Bersihkan Semua Audio?',
      'Semua file audio lokal akan dihapus untuk menghemat memori. Ringkasan & transkrip teks tetap aman.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Audio',
          style: 'destructive',
          onPress: () => {
            clearAllStoredAudio();
            onAudioCleared();
            setStorageStats(getStoredAudioStats());
          },
        },
      ]
    );
  };

  const providers: { id: ProviderMode; title: string; sub: string }[] = [
    {
      id: 'gemini',
      title: 'Gemini (1 Langkah · Rekomendasi)',
      sub: 'Audio langsung diproses jadi transkrip + ringkasan. Bagus untuk Indo-Inggris.',
    },
    {
      id: 'groq',
      title: 'Groq (Whisper + Llama)',
      sub: 'Transkrip super cepat dengan Whisper Large v3 Turbo + ringkasan Llama.',
    },
    {
      id: 'hybrid',
      title: 'Hybrid (Groq STT + Gemini)',
      sub: 'Transkrip cepat di Groq, lalu dirangkum rapi oleh Gemini.',
    },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40, gap: 16 }}
    >
      <Text style={styles.headerTitle}>Setelan</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Provider AI</Text>
        {providers.map((p) => {
          const active = settings.provider === p.id;
          return (
            <TouchableOpacity
              key={p.id}
              style={[styles.optionBox, active && styles.optionBoxActive]}
              onPress={() => onUpdateSettings({ provider: p.id })}
            >
              <View style={styles.optionHeader}>
                <Text style={styles.optionTitle}>{p.title}</Text>
                {active && (
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
                )}
              </View>
              <Text style={styles.optionSub}>{p.sub}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>API Keys (Terenkripsi di Keychain)</Text>
        <Text style={styles.cardSub}>
          Disimpan lokal di iOS Keychain / Android Keystore. Tidak pernah dikirim ke server pihak ketiga selain API resmi.
        </Text>

        <Text style={styles.inputLabel}>Gemini API Key</Text>
        <View style={styles.keyRow}>
          <TextInput
            style={styles.keyInput}
            placeholder="AIza..."
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry={!showGemini}
            autoCapitalize="none"
            autoCorrect={false}
            value={geminiKey}
            onChangeText={setGeminiKey}
          />
          <TouchableOpacity
            style={styles.eyeBtn}
            onPress={() => setShowGemini((v) => !v)}
          >
            <Ionicons
              name={showGemini ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={COLORS.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.testBtn}
            onPress={async () => {
              const res = await testGeminiConnection(geminiKey);
              setGeminiTest(res);
            }}
          >
            <Text style={styles.testBtnText}>Tes</Text>
          </TouchableOpacity>
        </View>
        {geminiTest && (
          <Text
            style={[
              styles.testResult,
              { color: geminiTest.ok ? COLORS.success : COLORS.danger },
            ]}
          >
            {geminiTest.message}
          </Text>
        )}

        <Text style={[styles.inputLabel, { marginTop: 8 }]}>Groq API Key</Text>
        <View style={styles.keyRow}>
          <TextInput
            style={styles.keyInput}
            placeholder="gsk_..."
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry={!showGroq}
            autoCapitalize="none"
            autoCorrect={false}
            value={groqKey}
            onChangeText={setGroqKey}
          />
          <TouchableOpacity
            style={styles.eyeBtn}
            onPress={() => setShowGroq((v) => !v)}
          >
            <Ionicons
              name={showGroq ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={COLORS.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.testBtn}
            onPress={async () => {
              const res = await testGroqConnection(groqKey);
              setGroqTest(res);
            }}
          >
            <Text style={styles.testBtnText}>Tes</Text>
          </TouchableOpacity>
        </View>
        {groqTest && (
          <Text
            style={[
              styles.testResult,
              { color: groqTest.ok ? COLORS.success : COLORS.danger },
            ]}
          >
            {groqTest.message}
          </Text>
        )}

        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveKeys}>
          <Text style={styles.saveBtnText}>
            {savedNotice ? 'Tersimpan di Keychain!' : 'Simpan API Keys'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Model AI</Text>

        <Text style={styles.inputLabel}>Model Gemini</Text>
        <View style={styles.chipWrap}>
          {GEMINI_MODEL_OPTIONS.map((m) => (
            <TouchableOpacity
              key={m}
              style={[
                styles.chip,
                settings.geminiModel === m && styles.chipActive,
              ]}
              onPress={() => onUpdateSettings({ geminiModel: m })}
            >
              <Text style={styles.chipText}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput
          style={styles.textField}
          value={settings.geminiModel}
          onChangeText={(v) => onUpdateSettings({ geminiModel: v })}
          autoCapitalize="none"
        />

        <Text style={[styles.inputLabel, { marginTop: 8 }]}>Model Groq STT</Text>
        <View style={styles.chipWrap}>
          {GROQ_STT_MODEL_OPTIONS.map((m) => (
            <TouchableOpacity
              key={m}
              style={[
                styles.chip,
                settings.groqSttModel === m && styles.chipActive,
              ]}
              onPress={() => onUpdateSettings({ groqSttModel: m })}
            >
              <Text style={styles.chipText}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.inputLabel, { marginTop: 8 }]}>Model Groq LLM</Text>
        <View style={styles.chipWrap}>
          {GROQ_LLM_MODEL_OPTIONS.map((m) => (
            <TouchableOpacity
              key={m}
              style={[
                styles.chip,
                settings.groqLlmModel === m && styles.chipActive,
              ]}
              onPress={() => onUpdateSettings({ groqLlmModel: m })}
            >
              <Text style={styles.chipText}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Kualitas Audio & Hemat Memori</Text>
        {(Object.keys(AUDIO_PRESETS) as AudioQualityPresetId[]).map((id) => {
          const p = AUDIO_PRESETS[id];
          const active = settings.qualityPreset === id;
          return (
            <TouchableOpacity
              key={id}
              style={[styles.optionBox, active && styles.optionBoxActive]}
              onPress={() => onUpdateSettings({ qualityPreset: id })}
            >
              <View style={styles.optionHeader}>
                <Text style={styles.optionTitle}>{p.label}</Text>
                {active && (
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
                )}
              </View>
              <Text style={styles.optionSub}>{p.subtitle}</Text>
            </TouchableOpacity>
          );
        })}

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Hapus audio otomatis</Text>
            <Text style={styles.switchSub}>
              Hapus file .m4a setelah ringkasan AI selesai agar memori tetap lega.
            </Text>
          </View>
          <Switch
            value={settings.autoDeleteAudio}
            onValueChange={(v) => onUpdateSettings({ autoDeleteAudio: v })}
            trackColor={{ false: COLORS.elevated, true: COLORS.accent }}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Langsung proses setelah stop</Text>
            <Text style={styles.switchSub}>
              Matikan jika ingin rekam dulu dan proses nanti saat ada Wi-Fi.
            </Text>
          </View>
          <Switch
            value={settings.autoProcessAfterStop}
            onValueChange={(v) => onUpdateSettings({ autoProcessAfterStop: v })}
            trackColor={{ false: COLORS.elevated, true: COLORS.accent }}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Bahasa Ringkasan</Text>
        <View style={styles.chipWrap}>
          {(
            [
              { id: 'auto', label: 'Auto Indo-Inggris' },
              { id: 'id', label: 'Bahasa Indonesia' },
              { id: 'en', label: 'English' },
            ] as { id: OutputLanguage; label: string }[]
          ).map((l) => (
            <TouchableOpacity
              key={l.id}
              style={[
                styles.chip,
                settings.outputLanguage === l.id && styles.chipActive,
              ]}
              onPress={() => onUpdateSettings({ outputLanguage: l.id })}
            >
              <Text style={styles.chipText}>{l.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Penyimpanan Audio Lokal</Text>
        <Text style={styles.cardSub}>
          {storageStats.fileCount} file audio tersimpan ({formatBytes(storageStats.totalBytes)})
        </Text>
        <TouchableOpacity style={styles.dangerBtn} onPress={handleClearAudio}>
          <Text style={styles.dangerBtnText}>Bersihkan Semua Audio Lokal</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  optionBox: {
    backgroundColor: COLORS.elevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  optionBoxActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  optionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  optionSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  keyInput: {
    flex: 1,
    backgroundColor: COLORS.elevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: COLORS.textPrimary,
    fontSize: 13,
  },
  eyeBtn: {
    padding: 9,
    backgroundColor: COLORS.elevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  testBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: COLORS.elevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  testBtnText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  testResult: {
    fontSize: 12,
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: COLORS.elevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  chipText: {
    color: COLORS.textPrimary,
    fontSize: 12,
  },
  textField: {
    backgroundColor: COLORS.elevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: COLORS.textPrimary,
    fontSize: 13,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 6,
  },
  switchLabel: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  switchSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  dangerBtn: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  dangerBtnText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
});
