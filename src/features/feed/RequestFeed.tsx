import { useRef, useCallback, useEffect, useState } from 'react'
import { FixedSizeList as List } from 'react-window'
import { useFeedStore } from '@/shared/stores'
import { FeedToolbar } from './FeedToolbar'
import { FeedRow } from './FeedRow'
import { Inbox } from 'lucide-react'

const ROW_HEIGHT = 36

export function RequestFeed() {
  const filtered = useFeedStore((s) => s.filtered)
  const selectedId = useFeedStore((s) => s.selectedId)
  const selectedIds = useFeedStore((s) => s.selectedIds)
  const select = useFeedStore((s) => s.select)
  const toggleSelect = useFeedStore((s) => s.toggleSelect)
  const star = useFeedStore((s) => s.star)
  const requestCount = useFeedStore((s) => s.requests.length)
  const hasSelection = selectedIds.size > 0
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<List>(null)
  const [height, setHeight] = useState(400)
  const [atBottom, setAtBottom] = useState(true)
  const prevCountRef = useRef(filtered.length)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      setHeight(entry.contentRect.height)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Auto-scroll when new requests arrive and user is at bottom
  useEffect(() => {
    if (atBottom && filtered.length > prevCountRef.current) {
      listRef.current?.scrollTo(0)
    }
    prevCountRef.current = filtered.length
  }, [filtered.length, atBottom])

  const handleScroll = useCallback(({ scrollOffset }: { scrollOffset: number }) => {
    setAtBottom(scrollOffset < ROW_HEIGHT)
  }, [])

  const Row = useCallback(({ index, style }: { index: number; style: React.CSSProperties }) => {
    const request = filtered[index]
    if (!request) return null
    return (
      <div style={style}>
        <FeedRow
          request={request}
          selected={request.id === selectedId}
          checked={selectedIds.has(request.id)}
          hasSelection={hasSelection}
          onSelect={select}
          onToggleSelect={toggleSelect}
          onStar={star}
        />
      </div>
    )
  }, [filtered, selectedId, selectedIds, hasSelection, select, toggleSelect, star])

  return (
    <div className="flex h-full flex-col">
      <FeedToolbar />
      <div ref={containerRef} className="flex-1 min-h-0">
        {requestCount === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-text-2">
            <Inbox size={32} strokeWidth={1} />
            <span className="text-sm">No requests yet</span>
            <span className="text-sm">Start your server to see requests here</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-text-2">
            No requests match filters
          </div>
        ) : (
          <List
            ref={listRef}
            height={height}
            width="100%"
            itemCount={filtered.length}
            itemSize={ROW_HEIGHT}
            onScroll={handleScroll}
          >
            {Row}
          </List>
        )}
      </div>
    </div>
  )
}
