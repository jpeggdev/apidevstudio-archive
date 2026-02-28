import { useState } from 'react'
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
import { Switch } from '@/shared/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { recordingCommands } from '@/services/tauri'
import { Loader2 } from 'lucide-react'
import type { HttpMethod } from '@/shared/types'

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']

interface GenerateMockDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  proxyEndpointId: string
}

export function GenerateMockDialog({ open, onOpenChange, proxyEndpointId }: GenerateMockDialogProps) {
  const [name, setName] = useState('')
  const [path, setPath] = useState('')
  const [method, setMethod] = useState<HttpMethod>('GET')
  const [disableProxy, setDisableProxy] = useState(false)
  const [saving, setSaving] = useState(false)

  async function handleGenerate() {
    setSaving(true)
    try {
      await recordingCommands.generateMock({
        proxy_endpoint_id: proxyEndpointId,
        mock_name: name,
        mock_path: path,
        mock_method: method,
        disable_proxy_after: disableProxy,
      })
      onOpenChange(false)
      setName('')
      setPath('')
      setMethod('GET')
      setDisableProxy(false)
    } catch (e) {
      console.error('Failed to generate mock:', e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate Mock from Recording</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="mock-name">Mock Name</Label>
            <Input
              id="mock-name"
              placeholder="e.g. Get Users Mock"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mock-path">Path</Label>
            <Input
              id="mock-path"
              placeholder="/api/users"
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mock-method">Method</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as HttpMethod)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METHODS.map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="disable-proxy"
              checked={disableProxy}
              onCheckedChange={setDisableProxy}
            />
            <Label htmlFor="disable-proxy" className="text-[12px]">Disable proxy after generation</Label>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleGenerate} disabled={saving || !name || !path}>
            {saving && <Loader2 size={14} className="mr-1 animate-spin" />}
            {saving ? 'Generating...' : 'Generate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
