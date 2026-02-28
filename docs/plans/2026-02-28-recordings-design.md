# Recordings Feature Design

Date: 2026-02-28

## Overview

Build the recordings UI: view captured request/response sessions, replay sessions against a target, and generate mock endpoints from recorded traffic. Follows the list-detail pattern established by environments.

## Data Model

### Store (`recordingStore`)

State:
- `sessions: RecordingSession[]` -- from `getSessions(projectId)`
- `sessionRecordings: Record<string, ApiRequest[]>` -- keyed by session_id, lazily loaded on expand
- `selectedSessionId: string | null`
- `selectedRecordingId: string | null`
- `expandedSessionIds: Set<string>`

Actions:
- `load(projectId)` -- fetch sessions list
- `expandSession(sessionId)` -- add to expanded set, fetch recordings if not cached
- `collapseSession(sessionId)` -- remove from expanded set
- `selectSession(sessionId)` -- set selected session, clear selected recording
- `selectRecording(sessionId, recordingId)` -- set both
- `deleteSession(sessionId)` -- IPC call + remove from state
- `deleteRecording(id)` -- IPC call + remove from cache

### Event Subscription

Wire `recording-capture` event in `useEventSubscriptions.ts`. On capture, call `recordingStore.load(projectId)` using project ID from `projectStore`.

## UI Components

### RecordingListView (Main View panel)

Custom expandable list for the session > request hierarchy:

- **Toolbar**: title "Recordings" + clear all button
- **Session rows**: chevron toggle, timestamp range, request count badge, endpoint count. Click row to select session. Click chevron to expand/collapse.
- **Request rows** (nested under expanded session): method badge, path, status code, duration, timestamp. Click to select recording.
- **Context menus**: session right-click (Replay, Generate Mock, Delete), request right-click (Generate Mock, Delete)
- **Empty state** when no sessions exist

### RecordingDetailView (Inspector panel)

Two modes based on selection:

1. **Session selected**: summary with time range, request count, endpoints hit. Action buttons: Replay Session, Generate Mock.
2. **Recording selected**: full request/response -- method, path, query params, headers, body, status, response headers, response body, duration, timestamp. Action buttons: Generate Mock, Delete.
3. **Nothing selected**: DetailEmptyState

### ReplayDialog

Modal for replay configuration. Fields: target URL, speed multiplier (1x/2x/5x/10x), optional custom headers. Shows progress/results after execution.

### GenerateMockDialog

Modal for mock generation. Fields: mock name, path, HTTP method, checkbox to disable proxy after.

## Integration

- `MainViewContent`: `if (activeSection === 'recordings') return <RecordingListView />`
- `InspectorPanel`: `if (activeSection === 'recordings') return <RecordingDetailView />`
- `useEventSubscriptions`: wire `recording-capture` event
- Store loads on active project change and on capture event

## Approach

Custom expandable list (not ListPanel) because the session > request hierarchy needs collapse/expand with lazy loading per session. ListPanel's flat group model doesn't support this.

## Scope

Full feature: view sessions/requests, replay sessions, generate mocks from recordings. All backend IPC commands already exist.

## Out of Scope

- Filtering/search within recordings (can add later)
- Bulk operations beyond clear all
- Recording start/stop controls (backend handles this automatically)
