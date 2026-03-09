import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Switch } from '@/shared/components/ui/switch'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { useEndpointStore } from '@/shared/stores'
import { TestEndpointButton } from './TestEndpointButton'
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

  const update = useCallback((patch: Partial<ProxyConfig>) => {
    setLocal((prev) => {
      const updated = { ...prev, ...patch }
      setDirty(true)
      save(updated)
      return updated
    })
  }, [save])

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
    <div className="flex min-h-0 flex-1 flex-col">
      {dirty && (
        <div className="flex shrink-0 items-center px-4 pt-2">
          <span className="ml-auto text-[12px] text-yellow-500">Unsaved</span>
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-4">
          {/* Target & Mode */}
          <div className="space-y-2">
            <Label className="text-[13px]">Target URL</Label>
            <Input
              value={local.target_url}
              onChange={(e) => update({ target_url: e.target.value })}
              placeholder="https://api.example.com"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1 space-y-2">
              <Label className="text-[13px]">Mode</Label>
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
            <div className="w-28 space-y-2">
              <Label className="text-[13px]">Timeout (ms)</Label>
              <Input
                className="h-8 text-sm"
                type="number"
                min={0}
                value={local.timeout}
                onChange={(e) => update({ timeout: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Authentication */}
          <div className="space-y-2">
            <Label className="text-[13px]">Authentication</Label>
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
              <Label className="text-[13px]">Bearer Token</Label>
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
              <div className="flex-1 space-y-2">
                <Label className="text-[13px]">Username</Label>
                <Input
                  value={local.auth.username}
                  onChange={(e) => {
                    const current = local.auth as { type: 'basic'; username: string; password: string }
                    update({ auth: { type: 'basic', username: e.target.value, password: current.password } })
                  }}
                />
              </div>
              <div className="flex-1 space-y-2">
                <Label className="text-[13px]">Password</Label>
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
              <div className="flex-1 space-y-2">
                <Label className="text-[13px]">Header Name</Label>
                <Input
                  value={local.auth.header_name}
                  onChange={(e) => {
                    const current = local.auth as { type: 'api_key'; header_name: string; token: string }
                    update({ auth: { type: 'api_key', header_name: e.target.value, token: current.token } })
                  }}
                />
              </div>
              <div className="flex-1 space-y-2">
                <Label className="text-[13px]">API Key</Label>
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

          {/* Path Rewrite */}
          <div className="space-y-2">
            <Label className="text-[13px]">Path Rewrite</Label>
            <Input
              value={local.path_rewrite ?? ''}
              onChange={(e) =>
                update({ path_rewrite: e.target.value || null })
              }
              placeholder="/api/v2 (optional)"
            />
          </div>

          {/* Request Options */}
          <div className="space-y-3">
            <Label className="text-[13px]">Request Options</Label>
            <div className="flex items-center gap-2">
              <Switch
                id="record-responses"
                checked={local.record_responses}
                onCheckedChange={(checked) => update({ record_responses: checked })}
              />
              <Label htmlFor="record-responses" className="text-[13px]">Record Responses</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="change-origin"
                checked={local.change_origin}
                onCheckedChange={(checked) => update({ change_origin: checked })}
              />
              <Label htmlFor="change-origin" className="text-[13px]">Change Origin</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="preserve-host"
                checked={local.preserve_host_header}
                onCheckedChange={(checked) => update({ preserve_host_header: checked })}
              />
              <Label htmlFor="preserve-host" className="text-[13px]">Preserve Host Header</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="follow-redirects"
                checked={local.follow_redirects}
                onCheckedChange={(checked) => update({ follow_redirects: checked })}
              />
              <Label htmlFor="follow-redirects" className="text-[13px]">Follow Redirects</Label>
            </div>
            {local.follow_redirects && (
              <div className="w-28 space-y-2 pl-10">
                <Label className="text-[13px]">Max Redirects</Label>
                <Input
                  className="h-8 text-sm"
                  type="number"
                  min={1}
                  max={20}
                  value={local.max_redirects}
                  onChange={(e) => update({ max_redirects: Number(e.target.value) })}
                />
              </div>
            )}
          </div>

          {/* Mock Replay (conditional) */}
          {local.mode === 'mock' && (
            <div className="space-y-2">
              <Label className="text-[13px]">Mock Selection</Label>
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
      </ScrollArea>
      <div className="shrink-0 border-t border-border px-4 py-2">
        <TestEndpointButton endpoint={endpoint} />
      </div>
    </div>
  )
}
