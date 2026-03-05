import { useState } from 'react'
import { useServerStore, useUiStore, useFeedStore } from '@/shared/stores'
import type { Endpoint, MockConfig } from '@/shared/types'

function resolvePath(path: string): string {
  return path.replace(/:([^/]+)/g, 'test')
}

export function TestEndpointButton({ endpoint }: { endpoint: Endpoint }) {
  const [testing, setTesting] = useState(false)
  const isRunning = useServerStore((s) => s.isRunning)
  const port = useServerStore((s) => s.port)
  const https = useServerStore((s) => s.https)

  async function test() {
    if (!isRunning || !port) return
    setTesting(true)
    try {
      const protocol = https ? 'https' : 'http'
      const url = `${protocol}://localhost:${port}${resolvePath(endpoint.path)}`
      const hasBody = ['POST', 'PUT', 'PATCH'].includes(endpoint.method)
      const headers: Record<string, string> = {}
      let body: string | undefined

      if (hasBody && endpoint.endpoint_type === 'mock') {
        const config = endpoint.config as MockConfig
        body = config.body || undefined
        const ct = config.headers['content-type'] ?? config.headers['Content-Type']
        if (ct) headers['Content-Type'] = ct
      }

      if (hasBody && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json'
      }

      await fetch(url, {
        method: endpoint.method,
        headers: Object.keys(headers).length > 0 ? headers : undefined,
        body,
      })

      // Navigate to feed and select the newest request (arrives via event)
      useUiStore.getState().setActiveSection('feed')
      setTimeout(() => {
        const first = useFeedStore.getState().filtered[0]
        if (first) useFeedStore.getState().select(first.id)
      }, 200)
    } catch {
      // Request logged in feed regardless
      useUiStore.getState().setActiveSection('feed')
    } finally {
      setTesting(false)
    }
  }

  if (!isRunning) {
    return null
  }

  return (
    <button
      disabled={testing}
      onClick={test}
      className="text-[12px] font-medium text-accent hover:underline disabled:opacity-50"
    >
      {testing ? 'Sending\u2026' : 'Test Endpoint \u2192'}
    </button>
  )
}
