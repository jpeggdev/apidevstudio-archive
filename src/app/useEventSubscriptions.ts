import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useServerStore } from '@/shared/stores';

export function useEventSubscriptions() {
  const setStatus = useServerStore((s) => s.setStatus);

  useEffect(() => {
    const unlisteners: (() => void)[] = [];

    async function setup() {
      unlisteners.push(
        await listen('request-logged', (event) => {
          console.debug('[event] request-logged', event.payload);
        }),
      );

      unlisteners.push(
        await listen<{ running: boolean; port?: number }>('server-status-changed', (event) => {
          const { running, port } = event.payload;
          setStatus({ isRunning: running, ...(port !== undefined && { port }) });
        }),
      );

      unlisteners.push(
        await listen('flow-step-progress', (event) => {
          console.debug('[event] flow-step-progress', event.payload);
        }),
      );

      unlisteners.push(
        await listen('tunnel-status-changed', (event) => {
          console.debug('[event] tunnel-status-changed', event.payload);
        }),
      );

      unlisteners.push(
        await listen('recording-capture', (event) => {
          console.debug('[event] recording-capture', event.payload);
        }),
      );

      unlisteners.push(
        await listen('endpoint-reloaded', (event) => {
          console.debug('[event] endpoint-reloaded', event.payload);
        }),
      );
    }

    setup();
    return () => unlisteners.forEach((fn) => fn());
  }, [setStatus]);
}
