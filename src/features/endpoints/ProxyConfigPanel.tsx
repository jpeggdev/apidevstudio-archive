import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { useEndpointStore } from '@/shared/stores'
import type { Endpoint, ProxyConfig, ProxyAuth, ProxyMode, MockSelection } from '@/shared/types'

const AUTH_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'basic', label: 'Basic Auth' },
  { value: 'api_key', label: 'API Key' },
] as const

type AuthType = 'none' | 'bearer' | 'basic' | 'api_key'

function getAuthType(auth: ProxyAuth | null): AuthType {
  return auth?.type ?? 'none'
}

export function ProxyConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  const updateEndpoint = useEndpointStore((s) => s.updateEndpoint)
  const config = endpoint.config as ProxyConfig

  const [local, setLocal] = useState(config)
  const [dirty, setDirty] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setLocal(endpoint.config as ProxyConfig)
    setDirty(false)
  }, [endpoint.id, endpoint.config])

  const save = useCallback(
    (updated: ProxyConfig) => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        updateEndpoint(endpoint.id, { config: updated })
        setDirty(false)
      }, 1000)
    },
    [endpoint.id, updateEndpoint]
  )

  const update = (patch: Partial<ProxyConfig>) => {
    const updated = { ...local, ...patch }
    setLocal(updated)
    setDirty(true)
    save(updated)
  }

  const authType = getAuthType(local.auth)

  const setAuthType = (type: AuthType) => {
    let auth: ProxyAuth | null = null
    switch (type) {
      case 'bearer':
        auth = { type: 'bearer', token: '' }
        break
      case 'basic':
        auth = { type: 'basic', username: '', password: '' }
        break
      case 'api_key':
        auth = { type: 'api_key', header_name: 'X-API-Key', token: '' }
        break
    }
    update({ auth })
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{endpoint.name}</span>
          <span className="text-xs text-text-3">{endpoint.method} {endpoint.path}</span>
        </div>
        {dirty && <span className="text-xs text-yellow-500">Unsaved</span>}
      </div>

      <div className="space-y-4 p-4">
        <div className="space-y-2">
          <Label>Target URL</Label>
          <Input
            value={local.target_url}
            onChange={(e) => update({ target_url: e.target.value })}
            placeholder="https://api.example.com"
          />
        </div>

        <div className="flex gap-4">
          <div className="space-y-2 flex-1">
            <Label>Mode</Label>
            <Select
              value={local.mode}
              onValueChange={(v) => update({ mode: v as ProxyMode })}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="live">Live</SelectItem>
                <SelectItem value="mock">Mock (Replay)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 w-28">
            <Label>Timeout (ms)</Label>
            <Input
              className="h-8 text-sm"
              type="number"
              min={0}
              value={local.timeout}
              onChange={(e) => update({ timeout: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Authentication</Label>
          <Select value={authType} onValueChange={(v) => setAuthType(v as AuthType)}>
            <SelectTrigger className="h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AUTH_TYPES.map((a) => (
                <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {local.auth?.type === 'bearer' && (
          <div className="space-y-2">
            <Label>Bearer Token</Label>
            <Input
              type="password"
              value={local.auth.token}
              onChange={(e) =>
                update({ auth: { type: 'bearer', token: e.target.value } })
              }
              placeholder="Token"
            />
          </div>
        )}

        {local.auth?.type === 'basic' && (
          <div className="flex gap-2">
            <div className="space-y-2 flex-1">
              <Label>Username</Label>
              <Input
                value={local.auth.username}
                onChange={(e) => {
                  const current = local.auth as { type: 'basic'; username: string; password: string }
                  update({ auth: { type: 'basic', username: e.target.value, password: current.password } })
                }}
              />
            </div>
            <div className="space-y-2 flex-1">
              <Label>Password</Label>
              <Input
                type="password"
                value={local.auth.password}
                onChange={(e) => {
                  const current = local.auth as { type: 'basic'; username: string; password: string }
                  update({ auth: { type: 'basic', username: current.username, password: e.target.value } })
                }}
              />
            </div>
          </div>
        )}

        {local.auth?.type === 'api_key' && (
          <div className="flex gap-2">
            <div className="space-y-2 flex-1">
              <Label>Header Name</Label>
              <Input
                value={local.auth.header_name}
                onChange={(e) => {
                  const current = local.auth as { type: 'api_key'; header_name: string; token: string }
                  update({ auth: { type: 'api_key', header_name: e.target.value, token: current.token } })
                }}
              />
            </div>
            <div className="space-y-2 flex-1">
              <Label>API Key</Label>
              <Input
                type="password"
                value={local.auth.token}
                onChange={(e) => {
                  const current = local.auth as { type: 'api_key'; header_name: string; token: string }
                  update({ auth: { type: 'api_key', header_name: current.header_name, token: e.target.value } })
                }}
              />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label>Path Rewrite</Label>
          <Input
            value={local.path_rewrite ?? ''}
            onChange={(e) =>
              update({ path_rewrite: e.target.value || null })
            }
            placeholder="/api/v2 (optional)"
          />
        </div>

        <div className="flex gap-4">
          <ToggleRow
            label="Record Responses"
            checked={local.record_responses}
            onChange={(v) => update({ record_responses: v })}
          />
          <ToggleRow
            label="Change Origin"
            checked={local.change_origin}
            onChange={(v) => update({ change_origin: v })}
          />
          <ToggleRow
            label="Follow Redirects"
            checked={local.follow_redirects}
            onChange={(v) => update({ follow_redirects: v })}
          />
        </div>

        {local.mode === 'mock' && (
          <div className="space-y-2">
            <Label>Mock Selection</Label>
            <Select
              value={local.mock_selection}
              onValueChange={(v) => update({ mock_selection: v as MockSelection })}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="most_recent">Most Recent</SelectItem>
                <SelectItem value="random">Random</SelectItem>
                <SelectItem value="sequential">Sequential</SelectItem>
                <SelectItem value="match_field">Match Field</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    </div>
  )
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        className={`h-4 w-8 rounded-full transition-colors ${
          checked ? 'bg-accent' : 'bg-zinc-400'
        }`}
        onClick={() => onChange(!checked)}
        aria-label={`Toggle ${label}`}
      >
        <span
          className={`block h-3 w-3 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
      <span className="text-xs text-text-2">{label}</span>
    </div>
  )
}
