import React, { useRef, useState, useEffect, useCallback } from 'react';
import { FixedSizeList } from 'react-window';
import { useFeedStore } from '@/shared/stores';
import { useFeedSubscription } from '@/features/feed/useFeedSubscription';
import { FeedHeader } from './FeedHeader';
import { FeedRow } from './FeedRow';
import type { HttpMethod } from '@/shared/types';

const ROW_HEIGHT = 26;
const SCROLL_TOLERANCE = 50;

export function RequestFeed() {
  useFeedSubscription();

  const requests = useFeedStore((s) => s.requests);
  const filteredRequests = useFeedStore((s) => s.filteredRequests);
  const selectedId = useFeedStore((s) => s.selectedId);
  const filters = useFeedStore((s) => s.filters);
  const searchTerm = useFeedStore((s) => s.searchTerm);
  const setSelected = useFeedStore((s) => s.setSelected);
  const setFilters = useFeedStore((s) => s.setFilters);
  const setSearchTerm = useFeedStore((s) => s.setSearchTerm);
  const starRequest = useFeedStore((s) => s.starRequest);

  const items = filteredRequests();

  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<FixedSizeList>(null);
  const [containerHeight, setContainerHeight] = useState(300);
  const [isAtTop, setIsAtTop] = useState(true);
  const [newCount, setNewCount] = useState(0);
  const prevLengthRef = useRef(items.length);

  // Measure container height
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerHeight(entry.contentRect.height);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Auto-scroll: newest items are at index 0 (prepended).
  // "At top" means scrollOffset ~0. When at top, auto-scroll keeps us at 0.
  // When not at top, show badge for new items.
  const handleScroll = useCallback(({ scrollOffset }: { scrollOffset: number }) => {
    const atTop = scrollOffset <= SCROLL_TOLERANCE;
    setIsAtTop(atTop);
    if (atTop) setNewCount(0);
  }, []);

  // Track new items arriving
  useEffect(() => {
    const prevLen = prevLengthRef.current;
    const curLen = items.length;
    prevLengthRef.current = curLen;

    if (curLen > prevLen) {
      const added = curLen - prevLen;
      if (isAtTop) {
        // Already at top, scroll stays at 0 naturally since items prepend
        listRef.current?.scrollTo(0);
      } else {
        setNewCount((n) => n + added);
      }
    }
  }, [items.length, isAtTop]);

  const scrollToTop = useCallback(() => {
    listRef.current?.scrollTo(0);
    setNewCount(0);
    setIsAtTop(true);
  }, []);

  const handleToggleMethod = useCallback(
    (method: HttpMethod) => {
      setFilters({ method: filters.method === method ? undefined : method });
    },
    [filters.method, setFilters],
  );

  const handleToggleStarred = useCallback(() => {
    setFilters({ is_starred: filters.is_starred ? undefined : true });
  }, [filters.is_starred, setFilters]);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <FeedHeader
        count={requests.length}
        activeMethod={filters.method}
        isStarred={filters.is_starred}
        searchTerm={searchTerm}
        onToggleMethod={handleToggleMethod}
        onToggleStarred={handleToggleStarred}
        onSearchChange={setSearchTerm}
      />

      <div ref={containerRef} style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {items.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-2)',
              fontSize: 12,
            }}
          >
            {requests.length === 0 ? 'No requests yet' : 'No matching requests'}
          </div>
        ) : (
          <FixedSizeList
            ref={listRef}
            height={containerHeight}
            width="100%"
            itemCount={items.length}
            itemSize={ROW_HEIGHT}
            onScroll={handleScroll}
          >
            {({ index, style }) => (
              <div style={style}>
                <FeedRow
                  request={items[index]}
                  isSelected={items[index].id === selectedId}
                  onSelect={setSelected}
                  onToggleStar={starRequest}
                />
              </div>
            )}
          </FixedSizeList>
        )}

        {/* New requests badge */}
        {newCount > 0 && !isAtTop && (
          <button
            onClick={scrollToTop}
            style={{
              position: 'absolute',
              top: 4,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'var(--accent)',
              color: 'var(--bg-base)',
              border: 'none',
              borderRadius: 10,
              padding: '2px 10px',
              fontSize: 10,
              fontWeight: 600,
              cursor: 'pointer',
              zIndex: 10,
              boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
            }}
          >
            {newCount} new request{newCount !== 1 ? 's' : ''} &uarr;
          </button>
        )}
      </div>
    </div>
  );
}
