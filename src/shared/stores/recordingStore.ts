import { create } from 'zustand'
import { recordingCommands } from '@/services/tauri'
import type { RecordingSession } from '@/shared/types'

interface RecordingState {
  sessions: RecordingSession[]
  loading: boolean
  load: (projectId: string) => Promise<void>
  addCapture: (endpointId: string, sessionId: string) => void
}

export const useRecordingStore = create<RecordingState>((set) => ({
  sessions: [],
  loading: false,

  load: async (projectId) => {
    set({ loading: true })
    try {
      const sessions = await recordingCommands.getSessions(projectId)
      set({ sessions, loading: false })
    } catch (e) {
      console.error('Failed to load recording sessions:', e)
      set({ loading: false })
    }
  },

  addCapture: (_endpointId, _sessionId) => {
    // Triggered by recording-capture event; reload sessions
    // The project ID isn't available here, so the event handler
    // should call load() directly
  },
}))
