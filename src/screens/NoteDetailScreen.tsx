import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../constants/theme';
import type { NoteRecord } from '../types';
import {
  buildNoteMarkdown,
  formatBytes,
  formatDateIndo,
  formatDuration,
} from '../utils/format';

interface NoteDetailScreenProps {
  note: NoteRecord;
  onBack: () => void;
  onToggleActionItem: (noteId: string, actionId: string) => void;
  onReprocess: (noteId: string) => void;
  onDeleteAudio: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onAskQuestion: (noteId: string, question: string) => Promise<void>;
}

type DetailTab = 'summary' | 'transcript' | 'ask';

const QUICK_PROMPTS = [
  'Apa saja tugas saya?',
  'Ada deadline yang disebut?',
  'Apa keputusan paling penting?',
];

export function NoteDetailScreen({
  note,
  onBack,
  onToggleActionItem,
  onReprocess,
  onDeleteAudio,
  onDeleteNote,
  onAskQuestion,
}: NoteDetailScreenProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('summary');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [questionInput, setQuestionInput] = useState('');
  const [asking, setAsking] = useState(false);

  const hasAudio = !note.audioDeleted && Boolean(note.audioUri);
  const player = useAudioPlayer(hasAudio ? note.audioUri! : null);
  const playerStatus = useAudioPlayerStatus(player);

  const title = note.analysis?.title || note.title || 'Catatan Rapat';

  const showCopied = (msg: string) => {
    setCopiedMsg(msg);
    setTimeout(() => setCopiedMsg(null), 2000);
  };

  const handleCopyMarkdown = async () => {
    await Clipboard.setStringAsync(buildNoteMarkdown(note));
    showCopied('Markdown disalin!');
  };

  const handleCopyTranscript = async () => {
    if (!note.analysis?.transcript) return;
    await Clipboard.setStringAsync(note.analysis.transcript);
    showCopied('Transkrip disalin!');
  };

  const handleShare = async () => {
    await Share.share({
      title,
      message: buildNoteMarkdown(note),
    });
  };

  const handleTogglePlay = () => {
    if (!hasAudio) return;
    if (playerStatus.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  const handleSendQuestion = async (qText?: string) => {
    const q = (qText ?? questionInput).trim();
    if (!q || asking) return;
    setQuestionInput('');
    setAsking(true);
    try {
      await onAskQuestion(note.id, q);
    } finally {
      setAsking(false);
    }
  };

  const confirmDeleteNote = () => {
    Alert.alert('Hapus Catatan?', 'Catatan dan audionya akan dihapus permanen.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => onDeleteNote(note.id),
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleCopyMarkdown} style={styles.iconBtn}>
            <Ionicons name="copy-outline" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.iconBtn}>
            <Ionicons name="share-outline" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={confirmDeleteNote} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
          </TouchableOpacity>
        </View>
      </View>

      {copiedMsg ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{copiedMsg}</Text>
        </View>
      ) : null}

      <View style={styles.metaStrip}>
        <Text style={styles.metaText}>
          {formatDateIndo(note.createdAt)} · {formatDuration(note.durationSec)}
        </Text>
        <View style={styles.metaActions}>
          {hasAudio && (
            <>
              <TouchableOpacity style={styles.smallPill} onPress={handleTogglePlay}>
                <Ionicons
                  name={playerStatus.playing ? 'pause' : 'play'}
                  size={12}
                  color={COLORS.textPrimary}
                />
                <Text style={styles.smallPillText}>
                  {playerStatus.playing ? 'Jeda' : 'Putar'} (
                  {formatBytes(note.audioSizeBytes)})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smallPill, { borderColor: 'rgba(239,68,68,0.4)' }]}
                onPress={() => onDeleteAudio(note.id)}
              >
                <Text style={[styles.smallPillText, { color: COLORS.danger }]}>
                  Hapus Audio
                </Text>
              </TouchableOpacity>
            </>
          )}
          {!hasAudio && (
            <View style={styles.smallPill}>
              <Ionicons name="leaf-outline" size={12} color={COLORS.success} />
              <Text style={[styles.smallPillText, { color: COLORS.success }]}>
                Audio dihapus · Hemat {formatBytes(note.audioSizeBytes)}
              </Text>
            </View>
          )}
          {hasAudio && note.status !== 'processing' && (
            <TouchableOpacity
              style={styles.smallPill}
              onPress={() => onReprocess(note.id)}
            >
              <Ionicons name="refresh" size={12} color={COLORS.accent} />
              <Text style={[styles.smallPillText, { color: COLORS.accent }]}>
                Proses Ulang
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.tabBar}>
        {(['summary', 'transcript', 'ask'] as DetailTab[]).map((tab) => {
          const active = activeTab === tab;
          const label =
            tab === 'summary'
              ? 'Ringkasan'
              : tab === 'transcript'
              ? 'Transkrip'
              : 'Tanya AI';
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {note.status === 'processing' ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.centerStateText}>
            AI sedang menganalisis rekaman...
          </Text>
        </View>
      ) : note.status === 'error' ? (
        <View style={styles.centerState}>
          <Ionicons name="alert-circle" size={40} color={COLORS.danger} />
          <Text style={styles.centerStateText}>
            {note.errorMessage || 'Gagal memproses rekaman.'}
          </Text>
          {hasAudio && (
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => onReprocess(note.id)}
            >
              <Text style={styles.retryBtnText}>Coba Lagi</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : activeTab === 'summary' ? (
        <ScrollView contentContainerStyle={styles.scrollBody}>
          {!note.analysis ? (
            <Text style={styles.mutedInfo}>Belum ada ringkasan AI.</Text>
          ) : (
            <>
              {note.analysis.tldr.length > 0 && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>Ringkasan Inti (TL;DR)</Text>
                  {note.analysis.tldr.map((item, i) => (
                    <Text key={i} style={styles.bulletText}>
                      • {item}
                    </Text>
                  ))}
                </View>
              )}

              {note.analysis.actionItems.length > 0 && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>Action Items / Tugas</Text>
                  {note.analysis.actionItems.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.actionRow}
                      onPress={() => onToggleActionItem(note.id, item.id)}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name={item.done ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={item.done ? COLORS.success : COLORS.textSecondary}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.actionText,
                            item.done && styles.actionTextDone,
                          ]}
                        >
                          {item.task}
                        </Text>
                        {(item.owner || item.deadline) && (
                          <Text style={styles.actionMeta}>
                            {[item.owner, item.deadline].filter(Boolean).join(' · ')}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {note.analysis.highlights.length > 0 && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>Momen Penting</Text>
                  {note.analysis.highlights.map((h, i) => (
                    <View key={i} style={styles.highlightRow}>
                      <View style={styles.timeBadge}>
                        <Text style={styles.timeBadgeText}>
                          {formatDuration(h.timestampSec)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.highlightLabel}>{h.label}</Text>
                        <Text style={styles.highlightDetail}>{h.detail}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {note.analysis.decisions.length > 0 && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>Keputusan Penting</Text>
                  {note.analysis.decisions.map((d, i) => (
                    <Text key={i} style={styles.bulletText}>
                      • {d}
                    </Text>
                  ))}
                </View>
              )}

              {note.analysis.keyPoints.length > 0 && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>Poin Pembahasan</Text>
                  {note.analysis.keyPoints.map((k, i) => (
                    <Text key={i} style={styles.bulletText}>
                      • {k}
                    </Text>
                  ))}
                </View>
              )}

              {note.analysis.openQuestions.length > 0 && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>Pertanyaan Terbuka</Text>
                  {note.analysis.openQuestions.map((q, i) => (
                    <Text key={i} style={styles.bulletText}>
                      • {q}
                    </Text>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      ) : activeTab === 'transcript' ? (
        <ScrollView contentContainerStyle={styles.scrollBody}>
          <TouchableOpacity
            style={styles.copyTranscriptBtn}
            onPress={handleCopyTranscript}
          >
            <Ionicons name="copy-outline" size={16} color={COLORS.accent} />
            <Text style={styles.copyTranscriptText}>Salin Transkrip</Text>
          </TouchableOpacity>
          <Text style={styles.transcriptBody}>
            {note.analysis?.transcript || 'Transkrip belum tersedia.'}
          </Text>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scrollBody}>
            {note.qaHistory.length === 0 && (
              <View style={styles.quickPromptsBox}>
                <Text style={styles.quickPromptsTitle}>
                  Tanyakan apa saja tentang rapat ini:
                </Text>
                {QUICK_PROMPTS.map((qp) => (
                  <TouchableOpacity
                    key={qp}
                    style={styles.quickPromptChip}
                    onPress={() => handleSendQuestion(qp)}
                  >
                    <Text style={styles.quickPromptText}>{qp}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {note.qaHistory.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.chatBubble,
                  msg.role === 'user' ? styles.chatUser : styles.chatAi,
                ]}
              >
                <Text style={styles.chatText}>{msg.text}</Text>
              </View>
            ))}

            {asking && (
              <View style={[styles.chatBubble, styles.chatAi]}>
                <ActivityIndicator size="small" color={COLORS.accent} />
              </View>
            )}
          </ScrollView>

          <View style={styles.chatInputBar}>
            <TextInput
              style={styles.chatInput}
              placeholder="Tanya ke catatan ini..."
              placeholderTextColor={COLORS.textMuted}
              value={questionInput}
              onChangeText={setQuestionInput}
              onSubmitEditing={() => handleSendQuestion()}
            />
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={() => handleSendQuestion()}
              disabled={asking}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  iconBtn: {
    padding: 6,
  },
  headerTitle: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toast: {
    backgroundColor: COLORS.successSoft,
    paddingVertical: 6,
    alignItems: 'center',
  },
  toastText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: '600',
  },
  metaStrip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  metaText: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  metaActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  smallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  smallPillText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.textPrimary,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  centerStateText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  scrollBody: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  mutedInfo: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  bulletText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  actionText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  actionTextDone: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  actionMeta: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  timeBadge: {
    backgroundColor: COLORS.amberSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  timeBadgeText: {
    color: COLORS.amber,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  highlightLabel: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  highlightDetail: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  copyTranscriptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  copyTranscriptText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  transcriptBody: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 22,
  },
  quickPromptsBox: {
    gap: 8,
    marginBottom: 8,
  },
  quickPromptsTitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  quickPromptChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickPromptText: {
    color: COLORS.textPrimary,
    fontSize: 13,
  },
  chatBubble: {
    padding: 12,
    borderRadius: 12,
    maxWidth: '88%',
  },
  chatUser: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.accent,
  },
  chatAi: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chatText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  chatInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: COLORS.accent,
    padding: 11,
    borderRadius: 10,
  },
});
