import { useEffect } from 'react'
import { listen } from '@tauri-apps/api/event'
import { useServerStore, useFeedStore, useRecordingStore, useProjectStore } from '@/shared/stores'
import type { RequestSummary } from '@/shared/types'

interface ServerStatusPayload {
  running: boolean
  port?: number
  https?: boolean
}

/**
 * Subscribes to Tauri backend events and dispatches to stores.
 * Mount once at app root. Additional event types will be added
 * as their stores are built.
 */
export function useEventSubscriptions() {
  useEffect(() => {
    const unlisteners: Array<() => void> = []
    let cancelled = false

    async function subscribe() {
      const listeners = await Promise.all([
        listen<ServerStatusPayload>('server-status-changed', (event) => {
          useServerStore.getState().setStatus(event.payload)
        }),
        listen<RequestSummary>('request-logged', (event) => {
          useFeedStore.getState().addRequest(event.payload)
        }),
        listen('recording-capture', () => {
          const projectId = useProjectStore.getState().activeProject?.id
          if (projectId) useRecordingStore.getState().load(projectId)
        }),
      ])

      if (cancelled) {
        listeners.forEach((unlisten) => unlisten())
      } else {
        unlisteners.push(...listeners)
      }

      // Future event subscriptions:
      // - 'tunnel-status-changed' -> tunnelStore.setStatus
      // - 'flow-step-progress' -> flowStore.updateStepProgress
      // - 'endpoint-reloaded' -> endpointStore.reloadEndpoint
    }

    subscribe()

    return () => {
      cancelled = true
      unlisteners.forEach((unlisten) => unlisten())
    }
  }, [])
}
