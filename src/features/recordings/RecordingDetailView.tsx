import { useState } from 'react'
import { useRecordingStore } from '@/shared/stores'
import { DetailPanel, DetailEmptyState } from '@/shared/components/DetailPanel'
import { MethodBadge, StatusBadge } from '@/features/inspector/badges'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { Button } from '@/shared/components/ui/button'
import { ReplayDialog } from './ReplayDialog'
import { GenerateMockDialog } from './GenerateMockDialog'

interface SessionSummaryProps {
  sessionId: string
  onReplay: (sessionId: string) => void
  onGenerateMock: (endpointId: string) => void
}

function SessionSummary({ sessionId, onReplay, onGenerateMock }: SessionSummaryProps) {
  const session = useRecordingStore((s) =>
    s.sessions.find((sess) => sess.session_id === sessionId)
  )

  if (!session) return <DetailEmptyState message="Session not found" />

  return (
    <DetailPanel title="Session" subtitle={`${session.request_count} requests`}>
      <div className="space-y-4 p-4 text-[12px]">
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">Time Range</div>
          <div className="text-text-1">
            {new Date(session.first_timestamp).toLocaleString()} &mdash;{' '}
            {new Date(session.last_timestamp).toLocaleString()}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">Endpoints</div>
          <div className="text-text-1">{session.endpoint_ids.length} endpoint(s)</div>
        </div>
        <div className="flex gap-2 border-t border-border pt-3">
          <Button size="sm" onClick={() => onReplay(sessionId)}>
            Replay Session
          </Button>
          {session.endpoint_ids[0] && (
            <Button size="sm" variant="outline" onClick={() => onGenerateMock(session.endpoint_ids[0])}>
              Generate Mock
            </Button>
          )}
        </div>
      </div>
    </DetailPanel>
  )
}

function KeyValueTable({ data, label }: { data: Record<string, string> | null; label: string }) {
  if (!data || Object.keys(data).length === 0) return null
  return (
    <div>
      <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">{label}</div>
      <div className="rounded border border-border bg-bg-raised">
        {Object.entries(data).map(([key, value]) => (
          <div key={key} className="flex border-b border-border last:border-0">
            <span className="w-1/3 shrink-0 px-2 py-1 font-mono text-[11px] font-medium text-text-1">{key}</span>
            <span className="min-w-0 break-all px-2 py-1 font-mono text-[11px] text-text-2">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function BodyBlock({ body, label }: { body: string | null; label: string }) {
  if (!body) return null
  return (
    <div>
      <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">{label}</div>
      <pre className="max-h-[300px] overflow-auto whitespace-pre-wrap rounded border border-border bg-bg-raised p-2 font-mono text-[11px] text-text-1">
        {body}
      </pre>
    </div>
  )
}

interface RecordingDetailProps {
  recordingId: string
  sessionId: string
  onGenerateMock: (endpointId: string) => void
}

function RecordingDetail({ recordingId, sessionId, onGenerateMock }: RecordingDetailProps) {
  const recording = useRecordingStore((s) =>
    s.sessionRecordings[sessionId]?.find((r) => r.id === recordingId)
  )
  const deleteRecording = useRecordingStore((s) => s.deleteRecording)

  if (!recording) return <DetailEmptyState message="Recording not found" />

  return (
    <DetailPanel
      title={recording.path}
      subtitle={`${recording.method} ${recording.status_code}`}
    >
      <ScrollArea className="h-full">
        <div className="space-y-4 p-4 text-[12px]">
          <div className="flex items-center gap-2">
            <MethodBadge method={recording.method} />
            <span className="font-mono text-text-1">{recording.path}</span>
            <StatusBadge code={recording.status_code} />
            {recording.duration != null && (
              <span className="ml-auto text-[11px] text-text-2">{recording.duration}ms</span>
            )}
          </div>

          <KeyValueTable data={recording.query} label="Query Params" />
          <KeyValueTable data={recording.headers} label="Request Headers" />
          <BodyBlock body={recording.body} label="Request Body" />
          <KeyValueTable data={recording.response_headers} label="Response Headers" />
          <BodyBlock body={recording.response_body} label="Response Body" />

          <div className="flex items-center gap-2 border-t border-border pt-3">
            <span className="text-[10px] text-text-2">
              {new Date(recording.timestamp).toLocaleString()}
            </span>
            {recording.endpoint_id && (
              <Button
                variant="outline"
                size="sm"
                className="ml-auto"
                onClick={() => onGenerateMock(recording.endpoint_id!)}
              >
                Generate Mock
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className={recording.endpoint_id ? 'text-red hover:text-red' : 'ml-auto text-red hover:text-red'}
              onClick={() => deleteRecording(recordingId, sessionId)}
            >
              Delete
            </Button>
          </div>
        </div>
      </ScrollArea>
    </DetailPanel>
  )
}

export function RecordingDetailView() {
  const selectedSessionId = useRecordingStore((s) => s.selectedSessionId)
  const selectedRecordingId = useRecordingStore((s) => s.selectedRecordingId)
  const [replaySessionId, setReplaySessionId] = useState<string | null>(null)
  const [mockEndpointId, setMockEndpointId] = useState<string | null>(null)

  let content: React.ReactNode
  if (selectedRecordingId && selectedSessionId) {
    content = (
      <RecordingDetail
        recordingId={selectedRecordingId}
        sessionId={selectedSessionId}
        onGenerateMock={(eid) => setMockEndpointId(eid)}
      />
    )
  } else if (selectedSessionId) {
    content = (
      <SessionSummary
        sessionId={selectedSessionId}
        onReplay={(sid) => setReplaySessionId(sid)}
        onGenerateMock={(eid) => setMockEndpointId(eid)}
      />
    )
  } else {
    content = <DetailEmptyState message="Select a session or recording" />
  }

  return (
    <>
      {content}
      {replaySessionId && (
        <ReplayDialog
          open={!!replaySessionId}
          onOpenChange={(open) => { if (!open) setReplaySessionId(null) }}
          sessionId={replaySessionId}
        />
      )}
      {mockEndpointId && (
        <GenerateMockDialog
          open={!!mockEndpointId}
          onOpenChange={(open) => { if (!open) setMockEndpointId(null) }}
          proxyEndpointId={mockEndpointId}
        />
      )}
    </>
  )
}
