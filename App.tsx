import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { DEFAULT_SETTINGS } from './src/constants/presets';
import { COLORS } from './src/constants/theme';
import { usePocketRecorder } from './src/hooks/usePocketRecorder';
import { NoteDetailScreen } from './src/screens/NoteDetailScreen';
import { NotesScreen } from './src/screens/NotesScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { askAboutNote, processNoteWithAI } from './src/services/aiProcessor';
import {
  deleteAudioFile,
  loadApiKeys,
  loadNotes,
  loadSettings,
  saveApiKeys,
  saveNotes,
  saveSettings,
} from './src/services/storage';
import type { ApiKeys, AppSettings, NoteRecord } from './src/types';

type TabKey = 'record' | 'notes' | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('record');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [apiKeys, setApiKeys] = useState<ApiKeys>({
    geminiApiKey: '',
    groqApiKey: '',
  });
  const [processingNoteId, setProcessingNoteId] = useState<string | null>(null);
  const [lastFinishedNoteId, setLastFinishedNoteId] = useState<string | null>(null);

  const notesRef = useRef<NoteRecord[]>(notes);
  notesRef.current = notes;

  useEffect(() => {
    (async () => {
      const [loadedNotes, loadedSettings, loadedKeys] = await Promise.all([
        loadNotes(),
        loadSettings(),
        loadApiKeys(),
      ]);
      setNotes(loadedNotes);
      setSettings(loadedSettings);
      setApiKeys(loadedKeys);
    })();
  }, []);

  const persistNotes = useCallback((updater: (prev: NoteRecord[]) => NoteRecord[]) => {
    setNotes((prev) => {
      const next = updater(prev);
      saveNotes(next).catch(() => {});
      return next;
    });
  }, []);

  const hasActiveKey = useMemo(() => {
    if (settings.provider === 'gemini') return Boolean(apiKeys.geminiApiKey);
    if (settings.provider === 'groq') return Boolean(apiKeys.groqApiKey);
    return Boolean(apiKeys.geminiApiKey && apiKeys.groqApiKey);
  }, [apiKeys, settings.provider]);

  const recorder = usePocketRecorder(settings.qualityPreset);

  const runAnalysisForNote = useCallback(
    async (noteId: string) => {
      const target = notesRef.current.find((n) => n.id === noteId);
      if (!target) return;

      setProcessingNoteId(noteId);
      persistNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? { ...n, status: 'processing', errorMessage: undefined }
            : n
        )
      );

      try {
        const analysis = await processNoteWithAI(target, settings, apiKeys);

        let audioDeleted = target.audioDeleted;
        let audioUri = target.audioUri;
        if (settings.autoDeleteAudio && audioUri) {
          deleteAudioFile(audioUri);
          audioDeleted = true;
          audioUri = undefined;
        }

        persistNotes((prev) =>
          prev.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  title: analysis.title || n.title,
                  status: 'done',
                  errorMessage: undefined,
                  providerUsed: settings.provider,
                  analysis,
                  audioDeleted,
                  audioUri,
                }
              : n
          )
        );
        setLastFinishedNoteId(noteId);
      } catch (err: any) {
        persistNotes((prev) =>
          prev.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  status: 'error',
                  errorMessage: err?.message || 'Gagal memproses rekaman.',
                }
              : n
          )
        );
      } finally {
        setProcessingNoteId((curr) => (curr === noteId ? null : curr));
      }
    },
    [apiKeys, persistNotes, settings]
  );

  const handleStopRecording = useCallback(
    async (customTitle: string) => {
      const result = await recorder.stopRecording();
      if (!result) return;

      const newNote: NoteRecord = {
        id: result.noteId,
        title:
          customTitle ||
          `Rapat ${new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          })}`,
        createdAt: Date.now(),
        durationSec: result.durationSec,
        audioUri: result.audioUri,
        audioSizeBytes: result.sizeBytes,
        audioDeleted: false,
        bookmarks: result.bookmarks,
        status: 'pending',
        qaHistory: [],
      };

      notesRef.current = [newNote, ...notesRef.current];
      persistNotes((prev) => [newNote, ...prev]);
      setLastFinishedNoteId(null);

      if (settings.autoProcessAfterStop && hasActiveKey) {
        await runAnalysisForNote(newNote.id);
      }
    },
    [hasActiveKey, persistNotes, recorder, runAnalysisForNote, settings.autoProcessAfterStop]
  );

  const handleProcessQueue = useCallback(async () => {
    const queue = notesRef.current.filter(
      (n) => (n.status === 'pending' || n.status === 'error') && !n.audioDeleted
    );
    for (const item of queue) {
      await runAnalysisForNote(item.id);
    }
  }, [runAnalysisForNote]);

  const handleToggleActionItem = useCallback(
    (noteId: string, actionId: string) => {
      persistNotes((prev) =>
        prev.map((n) => {
          if (n.id !== noteId || !n.analysis) return n;
          return {
            ...n,
            analysis: {
              ...n.analysis,
              actionItems: n.analysis.actionItems.map((a) =>
                a.id === actionId ? { ...a, done: !a.done } : a
              ),
            },
          };
        })
      );
    },
    [persistNotes]
  );

  const handleDeleteAudio = useCallback(
    (noteId: string) => {
      const target = notesRef.current.find((n) => n.id === noteId);
      if (target?.audioUri) {
        deleteAudioFile(target.audioUri);
      }
      persistNotes((prev) =>
        prev.map((n) =>
          n.id === noteId ? { ...n, audioDeleted: true, audioUri: undefined } : n
        )
      );
    },
    [persistNotes]
  );

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      const target = notesRef.current.find((n) => n.id === noteId);
      if (target?.audioUri) {
        deleteAudioFile(target.audioUri);
      }
      persistNotes((prev) => prev.filter((n) => n.id !== noteId));
      setSelectedNoteId(null);
    },
    [persistNotes]
  );

  const handleAskQuestion = useCallback(
    async (noteId: string, question: string) => {
      const target = notesRef.current.find((n) => n.id === noteId);
      if (!target) return;

      const userMsg = {
        id: `qa_u_${Date.now()}`,
        role: 'user' as const,
        text: question,
        createdAt: Date.now(),
      };

      persistNotes((prev) =>
        prev.map((n) =>
          n.id === noteId ? { ...n, qaHistory: [...n.qaHistory, userMsg] } : n
        )
      );

      try {
        const answer = await askAboutNote(target, question, settings, apiKeys);
        const aiMsg = {
          id: `qa_a_${Date.now()}`,
          role: 'assistant' as const,
          text: answer,
          createdAt: Date.now(),
        };
        persistNotes((prev) =>
          prev.map((n) =>
            n.id === noteId ? { ...n, qaHistory: [...n.qaHistory, aiMsg] } : n
          )
        );
      } catch (err: any) {
        const errMsg = {
          id: `qa_e_${Date.now()}`,
          role: 'assistant' as const,
          text: `Error: ${err?.message || 'Gagal menjawab pertanyaan.'}`,
          createdAt: Date.now(),
        };
        persistNotes((prev) =>
          prev.map((n) =>
            n.id === noteId ? { ...n, qaHistory: [...n.qaHistory, errMsg] } : n
          )
        );
      }
    },
    [apiKeys, persistNotes, settings]
  );

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const handleSaveApiKeys = useCallback(async (keys: ApiKeys) => {
    await saveApiKeys(keys);
    setApiKeys(keys);
  }, []);

  const handleAudioCleared = useCallback(() => {
    persistNotes((prev) =>
      prev.map((n) => ({ ...n, audioDeleted: true, audioUri: undefined }))
    );
  }, [persistNotes]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="light" />

        {selectedNote ? (
          <NoteDetailScreen
            note={selectedNote}
            onBack={() => setSelectedNoteId(null)}
            onToggleActionItem={handleToggleActionItem}
            onReprocess={runAnalysisForNote}
            onDeleteAudio={handleDeleteAudio}
            onDeleteNote={handleDeleteNote}
            onAskQuestion={handleAskQuestion}
          />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              {activeTab === 'record' && (
                <RecordScreen
                  settings={settings}
                  hasActiveKey={hasActiveKey}
                  isRecording={recorder.isRecording}
                  elapsedSec={recorder.elapsedSec}
                  bookmarks={recorder.bookmarks}
                  recorderError={recorder.error}
                  processingNoteId={processingNoteId}
                  lastFinishedNoteId={lastFinishedNoteId}
                  onStartRecording={recorder.startRecording}
                  onStopRecording={handleStopRecording}
                  onAddBookmark={recorder.addBookmark}
                  onOpenSettings={() => setActiveTab('settings')}
                  onOpenNote={(id) => {
                    setSelectedNoteId(id);
                    setActiveTab('notes');
                  }}
                />
              )}

              {activeTab === 'notes' && (
                <NotesScreen
                  notes={notes}
                  onSelectNote={(id) => setSelectedNoteId(id)}
                  onProcessQueue={handleProcessQueue}
                  onGoRecord={() => setActiveTab('record')}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsScreen
                  settings={settings}
                  apiKeys={apiKeys}
                  onUpdateSettings={handleUpdateSettings}
                  onSaveApiKeys={handleSaveApiKeys}
                  onAudioCleared={handleAudioCleared}
                />
              )}
            </View>

            <View style={styles.bottomBar}>
              {(
                [
                  { key: 'record', label: 'Rekam', icon: 'mic' },
                  { key: 'notes', label: 'Catatan', icon: 'document-text' },
                  { key: 'settings', label: 'Setelan', icon: 'settings-sharp' },
                ] as { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[]
              ).map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={styles.navItem}
                    onPress={() => setActiveTab(tab.key)}
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={tab.icon}
                      size={22}
                      color={active ? COLORS.accent : COLORS.textMuted}
                    />
                    <Text
                      style={[
                        styles.navLabel,
                        active && { color: COLORS.textPrimary, fontWeight: '600' },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingVertical: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  navLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
});
