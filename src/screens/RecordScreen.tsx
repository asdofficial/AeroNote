import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AUDIO_PRESETS } from '../constants/presets';
import { COLORS } from '../constants/theme';
import type { AppSettings, BookmarkPin } from '../types';
import { formatDuration } from '../utils/format';

interface RecordScreenProps {
  settings: AppSettings;
  hasActiveKey: boolean;
  isRecording: boolean;
  elapsedSec: number;
  bookmarks: BookmarkPin[];
  recorderError: string | null;
  processingNoteId: string | null;
  lastFinishedNoteId: string | null;
  onStartRecording: () => Promise<boolean>;
  onStopRecording: (customTitle: string) => Promise<void>;
  onAddBookmark: () => void;
  onOpenSettings: () => void;
  onOpenNote: (noteId: string) => void;
}

export function RecordScreen({
  settings,
  hasActiveKey,
  isRecording,
  elapsedSec,
  bookmarks,
  recorderError,
  processingNoteId,
  lastFinishedNoteId,
  onStartRecording,
  onStopRecording,
  onAddBookmark,
  onOpenSettings,
  onOpenNote,
}: RecordScreenProps) {
  const [customTitle, setCustomTitle] = useState('');
  const preset = AUDIO_PRESETS[settings.qualityPreset];

  const providerLabel =
    settings.provider === 'gemini'
      ? `Gemini · ${settings.geminiModel}`
      : settings.provider === 'groq'
      ? `Groq · ${settings.groqSttModel}`
      : 'Hybrid · Groq + Gemini';

  const handleToggleRecord = async () => {
    if (isRecording) {
      const titleToUse = customTitle.trim();
      setCustomTitle('');
      await onStopRecording(titleToUse);
    } else {
      await onStartRecording();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <TouchableOpacity
          style={styles.providerPill}
          onPress={onOpenSettings}
          activeOpacity={0.75}
        >
          <View
            style={[
              styles.dot,
              { backgroundColor: hasActiveKey ? COLORS.success : COLORS.amber },
            ]}
          />
          <Text style={styles.providerText} numberOfLines={1}>
            {providerLabel}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
        </TouchableOpacity>
      </View>

      {!hasActiveKey && (
        <TouchableOpacity
          style={styles.warningBanner}
          onPress={onOpenSettings}
          activeOpacity={0.8}
        >
          <Ionicons name="key-outline" size={16} color={COLORS.amber} />
          <Text style={styles.warningText}>
            API Key belum diisi. Kamu tetap bisa rekam offline, lalu isi key di Setelan untuk ringkasan AI.
          </Text>
        </TouchableOpacity>
      )}

      {recorderError ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
          <Text style={styles.errorText}>{recorderError}</Text>
        </View>
      ) : null}

      <View style={styles.centerStage}>
        <TextInput
          style={styles.titleInput}
          placeholder="Judul rapat (opsional — AI buat otomatis)"
          placeholderTextColor={COLORS.textMuted}
          value={customTitle}
          onChangeText={setCustomTitle}
          maxLength={80}
        />

        <Text style={styles.timer}>{formatDuration(elapsedSec)}</Text>

        <View
          style={[
            styles.statusPill,
            isRecording ? styles.statusPillActive : undefined,
          ]}
        >
          <Ionicons
            name={isRecording ? 'lock-closed' : 'battery-charging-outline'}
            size={14}
            color={isRecording ? COLORS.record : COLORS.textSecondary}
          />
          <Text
            style={[
              styles.statusText,
              isRecording ? { color: COLORS.textPrimary } : undefined,
            ]}
          >
            {isRecording
              ? 'Mode Kantong Aktif · Layar aman dikunci'
              : `${preset.label} · ~${preset.estimatedMbPer30Min} MB / 30 mnt`}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.recordOuter,
            isRecording ? styles.recordOuterActive : undefined,
          ]}
          onPress={handleToggleRecord}
          activeOpacity={0.85}
        >
          <View
            style={[
              styles.recordInner,
              isRecording ? styles.recordInnerStop : undefined,
            ]}
          />
        </TouchableOpacity>

        <Text style={styles.hintText}>
          {isRecording
            ? 'Ketuk untuk berhenti & proses ringkasan'
            : '1-Sentuhan Rekam · Hemat Baterai & Memori'}
        </Text>

        {isRecording && (
          <View style={styles.bookmarkArea}>
            <TouchableOpacity
              style={styles.bookmarkBtn}
              onPress={onAddBookmark}
              activeOpacity={0.8}
            >
              <Ionicons name="bookmark" size={18} color={COLORS.amber} />
              <Text style={styles.bookmarkBtnText}>
                Tandai Momen ({bookmarks.length})
              </Text>
            </TouchableOpacity>

            {bookmarks.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.bookmarkChips}
              >
                {bookmarks.map((b, idx) => (
                  <View key={b.id} style={styles.bookmarkChip}>
                    <Text style={styles.bookmarkChipText}>
                      #{idx + 1} · {formatDuration(b.timestampSec)}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        )}
      </View>

      {processingNoteId ? (
        <View style={styles.processingBanner}>
          <ActivityIndicator size="small" color={COLORS.accent} />
          <Text style={styles.processingText}>
            Sedang membuat transkrip & ringkasan AI...
          </Text>
        </View>
      ) : lastFinishedNoteId ? (
        <TouchableOpacity
          style={styles.readyBanner}
          onPress={() => onOpenNote(lastFinishedNoteId)}
          activeOpacity={0.85}
        >
          <Ionicons name="sparkles" size={16} color={COLORS.success} />
          <Text style={styles.readyText}>
            Ringkasan selesai! Ketuk untuk lihat catatan
          </Text>
          <Ionicons name="arrow-forward" size={16} color={COLORS.success} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 12,
  },
  providerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    maxWidth: '90%',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  providerText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  warningText: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 12,
    lineHeight: 17,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 13,
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleInput: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.textPrimary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  timer: {
    color: COLORS.textPrimary,
    fontSize: 64,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 10,
    marginBottom: 34,
  },
  statusPillActive: {
    backgroundColor: COLORS.recordGlow,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  statusText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  recordOuter: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 4,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  recordOuterActive: {
    borderColor: COLORS.record,
    backgroundColor: COLORS.recordGlow,
  },
  recordInner: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.record,
  },
  recordInnerStop: {
    width: 34,
    height: 34,
    borderRadius: 8,
  },
  hintText: {
    color: COLORS.textMuted,
    fontSize: 13,
    marginTop: 14,
  },
  bookmarkArea: {
    marginTop: 24,
    alignItems: 'center',
    width: '100%',
  },
  bookmarkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },
  bookmarkBtnText: {
    color: COLORS.amber,
    fontSize: 14,
    fontWeight: '600',
  },
  bookmarkChips: {
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 8,
  },
  bookmarkChip: {
    backgroundColor: COLORS.elevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  bookmarkChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  processingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.accentSoft,
    borderRadius: 12,
    padding: 12,
  },
  processingText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  readyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 12,
    padding: 12,
  },
  readyText: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: '600',
  },
});
