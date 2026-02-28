import { useState } from 'react'
import { Switch } from '@/shared/components/ui/switch'
import { Label } from '@/shared/components/ui/label'

interface ArchiveOptionsProps {
  onConfirm: (options: { includeRecordings: boolean; includeRequests: boolean }) => void
  onBack: () => void
}

export function ArchiveOptions({ onConfirm, onBack }: ArchiveOptionsProps) {
  const [includeRecordings, setIncludeRecordings] = useState(true)
  const [includeRequests, setIncludeRequests] = useState(false)

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <Switch id="recordings" checked={includeRecordings} onCheckedChange={setIncludeRecordings} className="mt-0.5" />
          <div>
            <Label htmlFor="recordings" className="text-[12px] text-text-0">Include recordings</Label>
            <p className="text-[11px] text-text-2">Saved response recordings from mock endpoints</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Switch id="requests" checked={includeRequests} onCheckedChange={setIncludeRequests} className="mt-0.5" />
          <div>
            <Label htmlFor="requests" className="text-[12px] text-text-0">Include request history</Label>
            <p className="text-[11px] text-text-2">Logged requests and responses from the feed</p>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={() => onConfirm({ includeRecordings, includeRequests })} className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Choose Location
        </button>
      </div>
    </div>
  )
}
