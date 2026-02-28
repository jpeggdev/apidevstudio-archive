import { create } from 'zustand'
import { recordingCommands } from '@/services/tauri'
import type { RecordingSession, ApiRequest } from '@/shared/types'

interface RecordingState {
  sessions: RecordingSession[]
  sessionRecordings: Record<string, ApiRequest[]>
  selectedSessionId: string | null
  selectedRecordingId: string | null
  expandedSessionIds: Set<string>
  loading: boolean

  load: (projectId: string) => Promise<void>
  refresh: (projectId: string) => Promise<void>
  selectSession: (sessionId: string) => void
  selectRecording: (sessionId: string, recordingId: string) => void
  expandSession: (sessionId: string) => Promise<void>
  collapseSession: (sessionId: string) => void
  deleteSession: (sessionId: string) => Promise<void>
  deleteRecording: (id: string, sessionId: string) => Promise<void>
}

export const useRecordingStore = create<RecordingState>((set, get) => ({
  sessions: [],
  sessionRecordings: {},
  selectedSessionId: null,
  selectedRecordingId: null,
  expandedSessionIds: new Set(),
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

  refresh: async (projectId) => {
    try {
      const sessions = await recordingCommands.getSessions(projectId)
      set({ sessions })
    } catch {
      // Silent refresh -- ignore errors
    }
  },

  selectSession: (sessionId) => set({
    selectedSessionId: sessionId,
    selectedRecordingId: null,
  }),

  selectRecording: (sessionId, recordingId) => set({
    selectedSessionId: sessionId,
    selectedRecordingId: recordingId,
  }),

  expandSession: async (sessionId) => {
    const { expandedSessionIds, sessionRecordings } = get()
    const next = new Set(expandedSessionIds)
    next.add(sessionId)
    set({ expandedSessionIds: next })

    if (!sessionRecordings[sessionId]) {
      try {
        const recordings = await recordingCommands.getSessionRecordings(sessionId)
        set((s) => ({
          sessionRecordings: { ...s.sessionRecordings, [sessionId]: recordings },
        }))
      } catch (e) {
        console.error('Failed to load session recordings:', e)
      }
    }
  },

  collapseSession: (sessionId) => {
    const next = new Set(get().expandedSessionIds)
    next.delete(sessionId)
    set({ expandedSessionIds: next })
  },

  deleteSession: async (sessionId) => {
    // No backend "delete session" command -- fetch recordings and delete each
    let recordings = get().sessionRecordings[sessionId]
    if (!recordings) {
      recordings = await recordingCommands.getSessionRecordings(sessionId)
    }
    await Promise.all(recordings.map((r) => recordingCommands.delete(r.id)))
    set((s) => {
      const { [sessionId]: _, ...rest } = s.sessionRecordings
      const next = new Set(s.expandedSessionIds)
      next.delete(sessionId)
      return {
        sessions: s.sessions.filter((sess) => sess.session_id !== sessionId),
        sessionRecordings: rest,
        expandedSessionIds: next,
        selectedSessionId: s.selectedSessionId === sessionId ? null : s.selectedSessionId,
        selectedRecordingId: s.selectedSessionId === sessionId ? null : s.selectedRecordingId,
      }
    })
  },

  deleteRecording: async (id, sessionId) => {
    await recordingCommands.delete(id)
    set((s) => ({
      sessionRecordings: {
        ...s.sessionRecordings,
        [sessionId]: (s.sessionRecordings[sessionId] ?? []).filter((r) => r.id !== id),
      },
      selectedRecordingId: s.selectedRecordingId === id ? null : s.selectedRecordingId,
    }))
  },
}))
