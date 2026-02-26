import { useEffect } from 'react'
import { listen } from '@tauri-apps/api/event'
import { useServerStore } from '@/shared/stores'

interface ServerStatusPayload {
  running: boolean
  port?: number
  https?: boolean
}

/**
 * Subscribes to Tauri backend events and dispatches to stores.
 * Mount once at app root. Additional event types (request-logged,
 * tunnel-status-changed, etc.) will be added as their stores are built.
 */
export function useEventSubscriptions() {
  useEffect(() => {
    const unlisteners: Array<() => void> = []

    async function subscribe() {
      unlisteners.push(
        await listen<ServerStatusPayload>('server-status-changed', (event) => {
          useServerStore.getState().setStatus(event.payload)
        })
      )

      // Future event subscriptions will be added here as stores are created:
      // - 'request-logged' -> feedStore.addRequest
      // - 'tunnel-status-changed' -> tunnelStore.setStatus
      // - 'flow-step-progress' -> flowStore.updateStepProgress
      // - 'recording-capture' -> recordingStore.addCapture
      // - 'endpoint-reloaded' -> endpointStore.reloadEndpoint
    }

    subscribe()

    return () => {
      unlisteners.forEach((unlisten) => unlisten())
    }
  }, [])
}
