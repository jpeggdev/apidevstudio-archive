import { useEffect } from 'react'
import { listen } from '@tauri-apps/api/event'
import { useServerStore, useFeedStore, useRecordingStore, useProjectStore, useMcpStore } from '@/shared/stores'
import type { RequestSummary } from '@/shared/types'
import type { McpLogEntry } from '@/services/tauri/mcp'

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
        listen<McpLogEntry>('mcp-log-entry', (event) => {
          useMcpStore.getState().addLog(event.payload)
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
