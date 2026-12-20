import {
  AudioModule,
  AudioQuality,
  IOSOutputFormat,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { AUDIO_PRESETS } from '../constants/presets';
import { persistRecordingFile } from '../services/storage';
import type { AudioQualityPresetId, BookmarkPin } from '../types';

export interface StopRecordingResult {
  noteId: string;
  audioUri: string;
  durationSec: number;
  sizeBytes: number;
  bookmarks: BookmarkPin[];
}

function buildRecordingOptions(presetId: AudioQualityPresetId): RecordingOptions {
  const preset = AUDIO_PRESETS[presetId];
  return {
    extension: '.m4a',
    sampleRate: preset.sampleRate,
    numberOfChannels: preset.numberOfChannels,
    bitRate: preset.bitRate,
    android: {
      outputFormat: 'mpeg4',
      audioEncoder: 'aac',
    },
    ios: {
      outputFormat: IOSOutputFormat.MPEG4AAC,
      audioQuality: AudioQuality.LOW,
      linearPCMBitDepth: 16,
      linearPCMIsBigEndian: false,
      linearPCMIsFloat: false,
    },
    web: {
      mimeType: 'audio/webm',
      bitsPerSecond: preset.bitRate,
    },
  };
}

export function usePocketRecorder(qualityPreset: AudioQualityPresetId) {
  const recordingOptions = useMemo(
    () => buildRecordingOptions(qualityPreset),
    [qualityPreset]
  );
  const recorder = useAudioRecorder(recordingOptions);

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bookmarks, setBookmarks] = useState<BookmarkPin[]>([]);
  const [error, setError] = useState<string | null>(null);

  const startedAtRef = useRef<number | null>(null);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');

  const syncElapsed = useCallback(() => {
    if (startedAtRef.current !== null) {
      const diff = Math.max(
        0,
        Math.floor((Date.now() - startedAtRef.current) / 1000)
      );
      setElapsedSec(diff);
    }
  }, []);

  useEffect(() => {
    if (!isRecording) return;

    let interval: ReturnType<typeof setInterval> | null = null;

    const startTicker = () => {
      if (interval) clearInterval(interval);
      syncElapsed();
      interval = setInterval(syncElapsed, 1000);
    };

    const stopTicker = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };

    if (appStateRef.current === 'active') {
      startTicker();
    }

    const sub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;
      if (nextState === 'active') {
        startTicker();
      } else {
        // Hemat baterai: hentikan interval UI saat layar mati / masuk kantong
        stopTicker();
      }
    });

    return () => {
      stopTicker();
      sub.remove();
    };
  }, [isRecording, syncElapsed]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setError(null);
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setError('Izin mikrofon ditolak. Aktifkan di Pengaturan HP.');
        return false;
      }

      await AudioModule.setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        shouldPlayInBackground: true,
      });

      await recorder.prepareToRecordAsync(recordingOptions);
      recorder.record();

      startedAtRef.current = Date.now();
      setElapsedSec(0);
      setBookmarks([]);
      setIsRecording(true);

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      return true;
    } catch (err: any) {
      setError(err?.message || 'Gagal memulai rekaman.');
      return false;
    }
  }, [recorder, recordingOptions]);

  const addBookmark = useCallback(() => {
    if (!isRecording || startedAtRef.current === null) return;
    const timestampSec = Math.max(
      0,
      Math.floor((Date.now() - startedAtRef.current) / 1000)
    );
    setBookmarks((prev) => [
      ...prev,
      {
        id: `bm_${Date.now()}_${prev.length}`,
        timestampSec,
      },
    ]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [isRecording]);

  const stopRecording = useCallback(async (): Promise<StopRecordingResult | null> => {
    if (!isRecording) return null;

    const finalDuration =
      startedAtRef.current !== null
        ? Math.max(1, Math.floor((Date.now() - startedAtRef.current) / 1000))
        : elapsedSec;

    try {
      await recorder.stop();
      await AudioModule.setAudioModeAsync({
        allowsRecording: false,
        shouldPlayInBackground: false,
      });

      setIsRecording(false);
      startedAtRef.current = null;

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );

      const tempUri = recorder.uri;
      if (!tempUri) {
        throw new Error('File rekaman tidak ditemukan setelah berhenti.');
      }

      const noteId = `note_${Date.now()}`;
      const persisted = persistRecordingFile(tempUri, noteId);

      return {
        noteId,
        audioUri: persisted.uri,
        durationSec: finalDuration,
        sizeBytes: persisted.sizeBytes,
        bookmarks,
      };
    } catch (err: any) {
      setIsRecording(false);
      startedAtRef.current = null;
      setError(err?.message || 'Gagal menghentikan rekaman.');
      return null;
    }
  }, [bookmarks, elapsedSec, isRecording, recorder]);

  return {
    isRecording,
    elapsedSec,
    bookmarks,
    error,
    startRecording,
    addBookmark,
    stopRecording,
  };
}
