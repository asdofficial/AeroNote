import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../constants/theme';
import type { NoteRecord } from '../types';
import { formatBytes, formatDateIndo, formatDuration } from '../utils/format';

interface NotesScreenProps {
  notes: NoteRecord[];
  onSelectNote: (noteId: string) => void;
  onProcessQueue: () => void;
  onGoRecord: () => void;
}

export function NotesScreen({
  notes,
  onSelectNote,
  onProcessQueue,
  onGoRecord,
}: NotesScreenProps) {
  const [query, setQuery] = useState('');

  const pendingCount = useMemo(
    () => notes.filter((n) => n.status === 'pending' || n.status === 'error').length,
    [notes]
  );

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => {
      const title = (n.analysis?.title || n.title).toLowerCase();
      const tldr = (n.analysis?.tldr || []).join(' ').toLowerCase();
      const transcript = (n.analysis?.transcript || '').toLowerCase();
      return title.includes(q) || tldr.includes(q) || transcript.includes(q);
    });
  }, [notes, query]);

  const renderStatusBadge = (note: NoteRecord) => {
    if (note.status === 'done') {
      return (
        <View style={[styles.badge, { backgroundColor: COLORS.successSoft }]}>
          <Text style={[styles.badgeText, { color: COLORS.success }]}>Selesai</Text>
        </View>
      );
    }
    if (note.status === 'processing') {
      return (
        <View style={[styles.badge, { backgroundColor: COLORS.accentSoft }]}>
          <Text style={[styles.badgeText, { color: COLORS.accent }]}>Memproses</Text>
        </View>
      );
    }
    if (note.status === 'error') {
      return (
        <View style={[styles.badge, { backgroundColor: COLORS.dangerSoft }]}>
          <Text style={[styles.badgeText, { color: COLORS.danger }]}>Gagal</Text>
        </View>
      );
    }
    return (
      <View style={[styles.badge, { backgroundColor: COLORS.amberSoft }]}>
        <Text style={[styles.badgeText, { color: COLORS.amber }]}>Antrean</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>Catatan Rapat</Text>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari judul, ringkasan, atau transkrip..."
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {pendingCount > 0 && (
        <View style={styles.queueBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.queueTitle}>
              {pendingCount} rekaman menunggu diproses AI
            </Text>
            <Text style={styles.queueSub}>
              Pastikan internet aktif & API Key sudah diisi.
            </Text>
          </View>
          <TouchableOpacity style={styles.queueBtn} onPress={onProcessQueue}>
            <Text style={styles.queueBtnText}>Proses Semua</Text>
          </TouchableOpacity>
        </View>
      )}

      {filteredNotes.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="mic-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>
            {notes.length === 0 ? 'Belum ada catatan' : 'Tidak ada hasil'}
          </Text>
          <Text style={styles.emptySub}>
            {notes.length === 0
              ? 'Rekam rapat atau percakapan pertamamu, lalu biarkan AI merangkumnya.'
              : 'Coba kata kunci pencarian lain.'}
          </Text>
          {notes.length === 0 && (
            <TouchableOpacity style={styles.emptyCta} onPress={onGoRecord}>
              <Text style={styles.emptyCtaText}>Mulai Rekam</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredNotes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 24, gap: 12 }}
          renderItem={({ item }) => {
            const title = item.analysis?.title || item.title || 'Catatan Rapat';
            const preview =
              item.analysis?.tldr?.[0] ||
              item.errorMessage ||
              'Menunggu pemrosesan AI...';
            const actionCount = item.analysis?.actionItems?.length ?? 0;

            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => onSelectNote(item.id)}
                activeOpacity={0.8}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  {renderStatusBadge(item)}
                </View>

                <Text style={styles.cardMeta}>
                  {formatDateIndo(item.createdAt)} · {formatDuration(item.durationSec)}
                </Text>

                <Text style={styles.cardPreview} numberOfLines={2}>
                  {preview}
                </Text>

                <View style={styles.cardFooter}>
                  {actionCount > 0 && (
                    <View style={styles.metaPill}>
                      <Ionicons
                        name="checkbox-outline"
                        size={12}
                        color={COLORS.accent}
                      />
                      <Text style={styles.metaPillText}>{actionCount} Tugas</Text>
                    </View>
                  )}
                  <View style={styles.metaPill}>
                    <Ionicons
                      name={item.audioDeleted ? 'leaf-outline' : 'musical-note-outline'}
                      size={12}
                      color={item.audioDeleted ? COLORS.success : COLORS.textSecondary}
                    />
                    <Text style={styles.metaPillText}>
                      {item.audioDeleted
                        ? `Audio dihapus · Hemat ${formatBytes(item.audioSizeBytes)}`
                        : formatBytes(item.audioSizeBytes)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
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
    marginBottom: 14,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  queueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  queueTitle: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  queueSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  queueBtn: {
    backgroundColor: COLORS.amber,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  queueBtnText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginTop: 14,
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 18,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardMeta: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  cardPreview: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.elevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metaPillText: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
});
