import { useState } from 'react'
import { ChevronRight, ChevronDown } from 'lucide-react'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/shared/components/ui/context-menu'
import { MethodBadge } from '@/features/inspector/badges'
import { useRecordingStore } from '@/shared/stores'
import { ReplayDialog } from './ReplayDialog'
import { GenerateMockDialog } from './GenerateMockDialog'
import type { RecordingSession } from '@/shared/types'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface SessionRowProps {
  session: RecordingSession
  onReplay: (sessionId: string) => void
  onGenerateMock: (endpointId: string) => void
}

function SessionRow({ session, onReplay, onGenerateMock }: SessionRowProps) {
  const selectedSessionId = useRecordingStore((s) => s.selectedSessionId)
  const expandedSessionIds = useRecordingStore((s) => s.expandedSessionIds)
  const selectSession = useRecordingStore((s) => s.selectSession)
  const expandSession = useRecordingStore((s) => s.expandSession)
  const collapseSession = useRecordingStore((s) => s.collapseSession)
  const deleteSession = useRecordingStore((s) => s.deleteSession)
  const sessionRecordings = useRecordingStore(
    (s) => s.sessionRecordings[session.session_id],
  )
  const selectRecording = useRecordingStore((s) => s.selectRecording)
  const selectedRecordingId = useRecordingStore((s) => s.selectedRecordingId)
  const deleteRecording = useRecordingStore((s) => s.deleteRecording)

  const isExpanded = expandedSessionIds.has(session.session_id)
  const isSelected = selectedSessionId === session.session_id

  function toggleExpand(e: React.MouseEvent) {
    e.stopPropagation()
    if (isExpanded) {
      collapseSession(session.session_id)
    } else {
      expandSession(session.session_id)
    }
  }

  function handleRowClick() {
    selectSession(session.session_id)
    if (!isExpanded) expandSession(session.session_id)
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div>
          <div
            role="button"
            tabIndex={0}
            onClick={handleRowClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleRowClick()
              }
            }}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] transition-colors ${
              isSelected && !selectedRecordingId
                ? 'bg-accent/10 text-accent'
                : 'text-text-1 hover:bg-bg-hover'
            }`}
          >
            <span
              role="button"
              tabIndex={0}
              onClick={toggleExpand}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  toggleExpand(e as unknown as React.MouseEvent)
                }
              }}
              className="shrink-0 text-text-2 hover:text-text-0"
            >
              {isExpanded ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
            </span>
            <span className="truncate">
              {formatDate(session.first_timestamp)}
            </span>
            <span className="ml-auto shrink-0 rounded-full bg-bg-raised px-1.5 text-[10px] text-text-2">
              {session.request_count} req
            </span>
          </div>

          {isExpanded &&
            sessionRecordings &&
            sessionRecordings.map((rec) => (
              <ContextMenu key={rec.id}>
                <ContextMenuTrigger asChild>
                  <button
                    type="button"
                    onClick={() =>
                      selectRecording(session.session_id, rec.id)
                    }
                    className={`flex w-full items-center gap-2 rounded py-1 pl-8 pr-2 text-left text-[11px] transition-colors ${
                      selectedRecordingId === rec.id
                        ? 'bg-accent/10 text-accent'
                        : 'text-text-1 hover:bg-bg-hover'
                    }`}
                  >
                    <MethodBadge method={rec.method} />
                    <span className="min-w-0 truncate">{rec.path}</span>
                    <span className="ml-auto shrink-0 font-mono text-[10px] text-text-2">
                      {rec.status_code}
                    </span>
                  </button>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  {rec.endpoint_id && (
                    <ContextMenuItem onClick={() => onGenerateMock(rec.endpoint_id!)}>
                      Generate Mock
                    </ContextMenuItem>
                  )}
                  <ContextMenuItem
                    onClick={() =>
                      deleteRecording(rec.id, session.session_id)
                    }
                  >
                    Delete Recording
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            ))}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => onReplay(session.session_id)}>
          Replay Session
        </ContextMenuItem>
        {session.endpoint_ids[0] && (
          <ContextMenuItem onClick={() => onGenerateMock(session.endpoint_ids[0])}>
            Generate Mock
          </ContextMenuItem>
        )}
        <ContextMenuItem onClick={() => deleteSession(session.session_id)}>
          Delete Session
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

export function RecordingListView() {
  const sessions = useRecordingStore((s) => s.sessions)
  const loading = useRecordingStore((s) => s.loading)
  const [replaySessionId, setReplaySessionId] = useState<string | null>(null)
  const [mockEndpointId, setMockEndpointId] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-text-2">
        Loading...
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="px-1 py-1">
          {sessions.length === 0 ? (
            <div className="px-3 py-8 text-center text-[12px] leading-relaxed text-text-2">
              <p className="mb-2 font-medium text-text-1">No recordings yet</p>
              <p>
                Enable <span className="font-medium text-text-1">Record Responses</span> on
                a Proxy endpoint, then send requests through it while the server is running.
              </p>
            </div>
          ) : (
            sessions.map((session) => (
              <SessionRow
                key={session.session_id}
                session={session}
                onReplay={(sid) => setReplaySessionId(sid)}
                onGenerateMock={(eid) => setMockEndpointId(eid)}
              />
            ))
          )}
        </div>
      </ScrollArea>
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
    </div>
  )
}
