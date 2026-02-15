import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import type { RequestSummary } from '@/shared/types';
import { useFeedStore } from '@/shared/stores';

/**
 * Subscribes to `request-logged` Tauri events and prepends each
 * incoming request to the feed store. Mount this in the RequestFeed tile.
 */
export function useFeedSubscription() {
  const addRequest = useFeedStore((s) => s.addRequest);

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    listen<RequestSummary>('request-logged', (event) => {
      addRequest(event.payload);
    }).then((fn) => {
      unlisten = fn;
    });

    return () => unlisten?.();
  }, [addRequest]);
}
