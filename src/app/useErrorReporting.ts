import { useEffect } from 'react'
import { errorCommands } from '@/services/tauri'

export function useErrorReporting() {
  useEffect(() => {
    function handleError(event: ErrorEvent) {
      errorCommands.reportJsError({
        message: event.message,
        stack: event.error?.stack ?? null,
        component_stack: null,
        url: event.filename ?? null,
        line: event.lineno ?? null,
        column: event.colno ?? null,
        timestamp: new Date().toISOString(),
      }).catch(() => {})
    }

    function handleRejection(event: PromiseRejectionEvent) {
      const err = event.reason
      errorCommands.reportJsError({
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack ?? null : null,
        component_stack: null,
        url: null,
        line: null,
        column: null,
        timestamp: new Date().toISOString(),
      }).catch(() => {})
    }

    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleRejection)

    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleRejection)
    }
  }, [])
}
