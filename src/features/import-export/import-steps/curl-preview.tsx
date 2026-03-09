import { useState } from 'react'
import type { ParsedCurl } from '@/services/tauri/importExport'
import { Badge } from '@/shared/components/ui/badge'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Switch } from '@/shared/components/ui/switch'

interface CurlPreviewProps {
  parsed: ParsedCurl
  onConfirm: (options: { endpointName: string; endpointType: string; includeAuthHeaders: boolean }) => void
  onBack: () => void
}

export function CurlPreview({ parsed, onConfirm, onBack }: CurlPreviewProps) {
  const defaultName = parsed.path.replace(/^\//, '') || 'imported-endpoint'
  const [name, setName] = useState(defaultName)
  const [type, setType] = useState<'mock' | 'proxy'>('mock')
  const [includeAuth, setIncludeAuth] = useState(false)
  const headers = Object.entries(parsed.headers)

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-[12px] uppercase">{parsed.method}</Badge>
          <span className="min-w-0 truncate font-mono text-[12px] text-text-1">{parsed.url}</span>
        </div>

        {headers.length > 0 && (
          <div className="max-h-24 overflow-auto rounded border border-border p-2">
            {headers.map(([key, value]) => (
              <div key={key} className="flex gap-2 text-[13px]">
                <span className="shrink-0 font-medium text-text-1">{key}:</span>
                <span className="min-w-0 truncate text-text-2">{value}</span>
              </div>
            ))}
          </div>
        )}

        {parsed.body && (
          <pre className="max-h-20 overflow-auto rounded border border-border p-2 font-mono text-[13px] text-text-2">
            {parsed.body}
          </pre>
        )}
      </div>

      <div className="space-y-3">
        <div>
          <Label htmlFor="ep-name" className="text-[13px] text-text-2">Endpoint Name</Label>
          <Input id="ep-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-8 text-[12px]" />
        </div>

        <div className="flex items-center gap-3">
          <Label className="text-[13px] text-text-2">Type:</Label>
          <button
            type="button"
            onClick={() => setType('mock')}
            className={`rounded px-2 py-0.5 text-[13px] ${type === 'mock' ? 'bg-accent text-white' : 'text-text-2 hover:bg-bg-hover'}`}
          >
            Mock
          </button>
          <button
            type="button"
            onClick={() => setType('proxy')}
            className={`rounded px-2 py-0.5 text-[13px] ${type === 'proxy' ? 'bg-accent text-white' : 'text-text-2 hover:bg-bg-hover'}`}
          >
            Proxy
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Switch id="include-auth" checked={includeAuth} onCheckedChange={setIncludeAuth} />
          <Label htmlFor="include-auth" className="text-[13px] text-text-2">Include auth headers</Label>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button
          type="button"
          onClick={() => onConfirm({ endpointName: name || defaultName, endpointType: type, includeAuthHeaders: includeAuth })}
          className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Import Endpoint
        </button>
      </div>
    </div>
  )
}
