import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { Label } from '@/shared/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { useEndpointStore, useProjectStore } from '@/shared/stores'
import type { EndpointType, HttpMethod, MockConfig, ProxyConfig, WebhookConfig } from '@/shared/types'

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']

const DEFAULT_MOCK_CONFIG: MockConfig = {
  response_type: 'static',
  status_code: 200,
  headers: { 'Content-Type': 'application/json' },
  body: '{\n\n}',
  delay: null,
  variations: [],
  strict_templates: false,
  callbacks: [],
}

const DEFAULT_PROXY_CONFIG: ProxyConfig = {
  target_url: '',
  change_origin: true,
  preserve_host_header: false,
  follow_redirects: true,
  max_redirects: 5,
  timeout: 30000,
  record_responses: false,
  auth: null,
  mode: 'live',
  mock_selection: 'most_recent',
  mock_match: null,
  path_rewrite: null,
}

const DEFAULT_WEBHOOK_CONFIG: WebhookConfig = {
  forward_to: null,
  forward_headers: true,
  auto_respond: true,
  response_body: null,
}

function getDefaultConfig(type: EndpointType) {
  switch (type) {
    case 'mock': return DEFAULT_MOCK_CONFIG
    case 'proxy': return DEFAULT_PROXY_CONFIG
    case 'webhook': return DEFAULT_WEBHOOK_CONFIG
  }
}

interface CreateEndpointDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType?: EndpointType
}

export function CreateEndpointDialog({ open, onOpenChange, defaultType = 'mock' }: CreateEndpointDialogProps) {
  const createEndpoint = useEndpointStore((s) => s.createEndpoint)
  const activeProject = useProjectStore((s) => s.activeProject)

  const [type, setType] = useState<EndpointType>(defaultType)
  const [name, setName] = useState('')
  const [path, setPath] = useState('/')
  const [method, setMethod] = useState<HttpMethod>('GET')
  const [targetUrl, setTargetUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) setType(defaultType)
  }, [open, defaultType])

  const reset = () => {
    setType(defaultType)
    setName('')
    setPath('/')
    setMethod('GET')
    setTargetUrl('')
    setSubmitting(false)
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !path.trim()) return
    if (type === 'proxy' && !targetUrl.trim()) return

    setSubmitting(true)
    setError(null)
    try {
      const config = getDefaultConfig(type)
      if (type === 'proxy') {
        ;(config as ProxyConfig).target_url = targetUrl.trim()
      }
      await createEndpoint({
        project_id: activeProject!.id,
        endpoint_type: type,
        name: name.trim(),
        path: path.startsWith('/') ? path.trim() : `/${path.trim()}`,
        method,
        config,
      })
      reset()
      onOpenChange(false)
    } catch (err) {
      setError(String(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Endpoint</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Type</Label>
            <div className="flex gap-2">
              {(['mock', 'proxy', 'webhook'] as EndpointType[]).map((t) => (
                <Button
                  key={t}
                  type="button"
                  variant={type === t ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setType(t)}
                  className="flex-1 capitalize"
                >
                  {t}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ep-name">Name</Label>
            <Input
              id="ep-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Get Users"
              required
            />
          </div>

          <div className="flex gap-2">
            <div className="space-y-2 w-28">
              <Label>Method</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as HttpMethod)}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HTTP_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 flex-1">
              <Label htmlFor="ep-path">Path</Label>
              <Input
                id="ep-path"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="/api/users"
                required
              />
            </div>
          </div>

          {type === 'proxy' && (
            <div className="space-y-2">
              <Label htmlFor="ep-target">Target URL</Label>
              <Input
                id="ep-target"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://api.example.com"
                required
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={submitting || !name.trim() || !path.trim() || (type === 'proxy' && !targetUrl.trim())}>
              {submitting ? 'Creating...' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
