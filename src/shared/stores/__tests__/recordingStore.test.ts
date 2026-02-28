import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useRecordingStore } from '../recordingStore'

vi.mock('@/services/tauri', () => ({
  recordingCommands: {
    getSessions: vi.fn().mockResolvedValue([]),
    getSessionRecordings: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue(undefined),
    deleteAll: vi.fn().mockResolvedValue(undefined),
  },
}))

describe('recordingStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useRecordingStore.setState({
      sessions: [],
      sessionRecordings: {},
      selectedSessionId: null,
      selectedRecordingId: null,
      expandedSessionIds: new Set(),
      loading: false,
    })
  })

  it('selectSession sets session and clears recording', () => {
    useRecordingStore.getState().selectSession('s1')
    const state = useRecordingStore.getState()
    expect(state.selectedSessionId).toBe('s1')
    expect(state.selectedRecordingId).toBe(null)
  })

  it('selectRecording sets both session and recording', () => {
    useRecordingStore.getState().selectRecording('s1', 'r1')
    const state = useRecordingStore.getState()
    expect(state.selectedSessionId).toBe('s1')
    expect(state.selectedRecordingId).toBe('r1')
  })

  it('expandSession adds to expanded set', async () => {
    await useRecordingStore.getState().expandSession('s1')
    expect(useRecordingStore.getState().expandedSessionIds.has('s1')).toBe(true)
  })

  it('collapseSession removes from expanded set', async () => {
    await useRecordingStore.getState().expandSession('s1')
    useRecordingStore.getState().collapseSession('s1')
    expect(useRecordingStore.getState().expandedSessionIds.has('s1')).toBe(false)
  })

  it('expandSession fetches recordings if not cached', async () => {
    const { recordingCommands } = await import('@/services/tauri')
    await useRecordingStore.getState().expandSession('s1')
    expect(recordingCommands.getSessionRecordings).toHaveBeenCalledWith('s1')
  })

  it('expandSession skips fetch if already cached', async () => {
    const { recordingCommands } = await import('@/services/tauri')
    useRecordingStore.setState({
      sessionRecordings: { s1: [] },
    })
    await useRecordingStore.getState().expandSession('s1')
    expect(recordingCommands.getSessionRecordings).not.toHaveBeenCalled()
  })
})
