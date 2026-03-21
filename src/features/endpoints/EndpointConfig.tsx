import { useState, useRef, useEffect } from 'react'
import { Trash2, Pencil } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { useEndpointStore, useProjectStore } from '@/shared/stores'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { MethodBadge } from '@/features/inspector/badges'
import { MockConfigPanel } from './MockConfigPanel'
import { ProxyConfigPanel } from './ProxyConfigPanel'
import { WebhookConfigPanel } from './WebhookConfigPanel'
import { DeleteEndpointDialog, useDeleteEndpoint } from './DeleteEndpointDialog'
import type { Endpoint, ProxyConfig } from '@/shared/types'

const TYPE_LABELS: Record<string, string> = {
  mock: 'Mock server',
  proxy: 'Proxy',
  webhook: 'Webhook',
}

function RoutingBar({ endpoint, port }: { endpoint: Endpoint; port: number }) {
  const label = TYPE_LABELS[endpoint.endpoint_type] ?? endpoint.endpoint_type
  const targetUrl = endpoint.endpoint_type === 'proxy'
    ? (endpoint.config as ProxyConfig).target_url
    : null

  let targetHost: string | null = null
  if (targetUrl) {
    try { targetHost = new URL(targetUrl).host } catch { targetHost = targetUrl }
  }

  return (
    <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
      <span className="rounded bg-green/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-green">
        localhost:{port}
      </span>
      {targetHost && (
        <>
          <span className="text-[12px] text-text-2">{'\u2192'}</span>
          <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-accent">
            {targetHost}
          </span>
        </>
      )}
      <span className="text-[13px] text-text-2">{label}</span>
    </div>
  )
}

function EndpointHeader({ endpoint, port, onDelete }: { endpoint: Endpoint; port: number; onDelete: () => void }) {
  const updateEndpoint = useEndpointStore((s) => s.updateEndpoint)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(endpoint.name)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setDraft(endpoint.name)
    setEditing(false)
  }, [endpoint.id, endpoint.name])

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  const commitName = () => {
    const trimmed = draft.trim()
    if (trimmed && trimmed !== endpoint.name) {
      updateEndpoint(endpoint.id, { name: trimmed })
    } else {
      setDraft(endpoint.name)
    }
    setEditing(false)
  }

  const cancelEdit = () => {
    setDraft(endpoint.name)
    setEditing(false)
  }

  return (
    <>
      <div className="flex shrink-0 flex-col gap-0.5 px-3 pt-1.5 pb-1">
        <div className="flex items-center gap-1.5 group/name">
          {editing ? (
            <Input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitName()
                if (e.key === 'Escape') cancelEdit()
              }}
              className="h-6 px-1 text-[13px] font-semibold text-text-0"
            />
          ) : (
            <>
              <span className="text-[13px] font-semibold text-text-0 leading-tight">
                {endpoint.name}
              </span>
              <button
                onClick={() => setEditing(true)}
                className="opacity-0 group-hover/name:opacity-100 transition-opacity text-text-2 hover:text-text-0"
                aria-label="Edit endpoint name"
              >
                <Pencil size={12} />
              </button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto h-6 w-6 text-text-2 hover:text-destructive"
            onClick={onDelete}
            aria-label="Delete endpoint"
          >
            <Trash2 size={14} />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <MethodBadge method={endpoint.method} />
          <span className="font-mono text-[12px] font-medium text-text-0">
            {endpoint.path}
          </span>
        </div>
      </div>
      <RoutingBar endpoint={endpoint} port={port} />
      <div className="border-b border-border" />
    </>
  )
}

export function EndpointConfig() {
  const endpoints = useEndpointStore((s) => s.endpoints)
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const endpoint = endpoints.find((ep) => ep.id === selectedId)
  const port = useProjectStore((s) => s.activeProject?.port ?? 3000)
  const [deleteTarget, setDeleteTarget] = useState<Endpoint | null>(null)
  const triggerDelete = useDeleteEndpoint()

  if (!endpoint) {
    return <DetailEmptyState message="Select an endpoint to configure" />
  }

  const handleDelete = () => triggerDelete(endpoint, setDeleteTarget)

  const configPanel = endpoint.endpoint_type === 'mock'
    ? <MockConfigPanel endpoint={endpoint} />
    : endpoint.endpoint_type === 'proxy'
      ? <ProxyConfigPanel endpoint={endpoint} />
      : <WebhookConfigPanel endpoint={endpoint} />

  return (
    <div className="flex h-full flex-col">
      <EndpointHeader endpoint={endpoint} port={port} onDelete={handleDelete} />
      {configPanel}
      <DeleteEndpointDialog
        endpoint={deleteTarget}
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
      />
    </div>
  )
}
