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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { recordingCommands } from '@/services/tauri'
import type { ReplayResult } from '@/services/tauri/recordings'
import { Loader2 } from 'lucide-react'

const SPEED_OPTIONS = [
  { label: '1x (real-time)', value: '1' },
  { label: '2x', value: '2' },
  { label: '5x', value: '5' },
  { label: '10x', value: '10' },
]

interface ReplayDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sessionId: string
}

export function ReplayDialog({ open, onOpenChange, sessionId }: ReplayDialogProps) {
  const [targetUrl, setTargetUrl] = useState('')
  const [speed, setSpeed] = useState('1')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<ReplayResult | null>(null)

  async function handleReplay() {
    setRunning(true)
    setResult(null)
    try {
      const res = await recordingCommands.replay({
        session_id: sessionId,
        target_url: targetUrl,
        speed: Number(speed),
        headers: {},
      })
      setResult(res)
    } catch (e) {
      console.error('Replay failed:', e)
    } finally {
      setRunning(false)
    }
  }

  function handleClose(open: boolean) {
    if (!running) {
      onOpenChange(open)
      if (!open) {
        setResult(null)
        setTargetUrl('')
        setSpeed('1')
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Replay Session</DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-2 text-[12px]">
            <div className="flex gap-4">
              <span className="text-text-2">Total: {result.total}</span>
              <span className="text-green">Passed: {result.completed - result.failed}</span>
              <span className="text-red">Failed: {result.failed}</span>
            </div>
            <div className="max-h-[200px] overflow-auto rounded border border-border bg-bg-raised p-2">
              {result.results.map((r) => (
                <div key={r.recording_id} className="flex items-center gap-2 py-0.5 text-[11px]">
                  <span className={r.success ? 'text-green' : 'text-red'}>
                    {r.success ? 'OK' : 'FAIL'}
                  </span>
                  <span className="font-mono">{r.method} {r.path}</span>
                  <span className="ml-auto text-text-2">{r.duration_ms}ms</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <Label htmlFor="target-url">Target URL</Label>
              <Input
                id="target-url"
                placeholder="https://api.example.com"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="speed">Speed</Label>
              <Select value={speed} onValueChange={setSpeed}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SPEED_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <DialogFooter>
          {result ? (
            <Button onClick={() => handleClose(false)}>Close</Button>
          ) : (
            <Button onClick={handleReplay} disabled={running || !targetUrl}>
              {running && <Loader2 size={14} className="mr-1 animate-spin" />}
              {running ? 'Replaying...' : 'Replay'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
