import { useEffect, useRef } from 'react'
import { useServerStore, useProjectStore, useFeedStore, useRecordingStore } from '@/shared/stores'

const POLL_INTERVAL_MS = 2000

/**
 * Polls feed and recording data while the server is running.
 *
 * The core HTTP server logs requests to the database but does not
 * emit Tauri events. Until event emission is added to the backend,
 * this hook periodically re-fetches data so the UI stays current.
 */
export function useServerPolling() {
  const isRunning = useServerStore((s) => s.isRunning)
  const projectId = useProjectStore((s) => s.activeProject?.id ?? null)
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined)

  useEffect(() => {
    if (!isRunning || !projectId) {
      clearInterval(intervalRef.current)
      return
    }

    function poll() {
      if (!projectId) return
      useFeedStore.getState().refresh(projectId)
      useRecordingStore.getState().refresh(projectId)
    }

    // Fetch immediately when server starts
    poll()

    intervalRef.current = setInterval(poll, POLL_INTERVAL_MS)
    return () => clearInterval(intervalRef.current)
  }, [isRunning, projectId])
}
