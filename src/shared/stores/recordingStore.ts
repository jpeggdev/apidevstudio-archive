import { create } from 'zustand';
import { recordingCommands } from '@/services/tauri';
import type { RecordingSession, ApiRequest } from '@/shared/types';
import type { ReplayConfig, ReplayResult } from '@/services/tauri/recordings';

interface RecordingState {
  sessions: RecordingSession[];
  selectedSessionId: string | null;
  sessionRecordings: ApiRequest[];
  replayResult: ReplayResult | null;
  loading: boolean;
  replaying: boolean;
  loadSessions: (projectId: string) => Promise<void>;
  selectSession: (sessionId: string) => Promise<void>;
  replay: (config: ReplayConfig) => Promise<void>;
}

export const useRecordingStore = create<RecordingState>((set) => ({
  sessions: [],
  selectedSessionId: null,
  sessionRecordings: [],
  replayResult: null,
  loading: false,
  replaying: false,
  loadSessions: async (projectId) => {
    set({ loading: true });
    try {
      const sessions = await recordingCommands.getSessions(projectId);
      set({ sessions, loading: false });
    } catch {
      set({ loading: false });
    }
  },
  selectSession: async (sessionId) => {
    set({ selectedSessionId: sessionId, loading: true });
    try {
      const sessionRecordings = await recordingCommands.getSessionRecordings(sessionId);
      set({ sessionRecordings, loading: false });
    } catch {
      set({ loading: false });
    }
  },
  replay: async (config) => {
    set({ replaying: true, replayResult: null });
    try {
      const replayResult = await recordingCommands.replay(config);
      set({ replayResult, replaying: false });
    } catch {
      set({ replaying: false });
    }
  },
}));
