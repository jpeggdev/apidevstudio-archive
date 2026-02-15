import { useCallback, useRef } from 'react';

const MIN_SIZE_PX = 80;

interface UseTileResizeOptions {
  direction: 'h' | 'v';
  beforeRef: React.RefObject<HTMLElement | null>;
  afterRef: React.RefObject<HTMLElement | null>;
  beforeFlex: number;
  afterFlex: number;
  onResize: (beforeFlex: number, afterFlex: number) => void;
}

/**
 * Returns a mousedown handler that initiates a resize drag between two
 * adjacent siblings in a tile split. During the drag it manipulates DOM
 * styles directly for smooth performance, then calls `onResize` on mouseup
 * to persist the final flex values into the store.
 */
export function useTileResize({
  direction,
  beforeRef,
  afterRef,
  beforeFlex,
  afterFlex,
  onResize,
}: UseTileResizeOptions) {
  const draggingRef = useRef(false);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();

      const beforeEl = beforeRef.current;
      const afterEl = afterRef.current;
      if (!beforeEl || !afterEl) return;

      const isH = direction === 'h';
      const beforeRect = beforeEl.getBoundingClientRect();
      const afterRect = afterEl.getBoundingClientRect();

      const startPos = isH ? e.clientX : e.clientY;
      const beforeStartSize = isH ? beforeRect.width : beforeRect.height;
      const afterStartSize = isH ? afterRect.width : afterRect.height;
      const totalSize = beforeStartSize + afterStartSize;

      // Nothing to resize if total is too small
      if (totalSize < MIN_SIZE_PX * 2) return;

      draggingRef.current = true;

      // Prevent text selection and set cursor globally
      document.body.style.userSelect = 'none';
      document.body.style.cursor = isH ? 'col-resize' : 'row-resize';

      // Disable pointer events on iframes so they don't swallow mouse events
      const iframes = document.querySelectorAll('iframe');
      iframes.forEach((iframe) => {
        (iframe as HTMLElement).style.pointerEvents = 'none';
      });

      // Snapshot the starting flex values so we compute from a stable base
      const startBeforeFlex = beforeFlex;
      const startAfterFlex = afterFlex;
      const totalFlex = startBeforeFlex + startAfterFlex;

      let finalBeforeFlex = startBeforeFlex;
      let finalAfterFlex = startAfterFlex;

      const onMouseMove = (ev: MouseEvent) => {
        const currentPos = isH ? ev.clientX : ev.clientY;
        const delta = currentPos - startPos;

        let newBeforeSize = beforeStartSize + delta;
        let newAfterSize = afterStartSize - delta;

        // Clamp to minimum
        if (newBeforeSize < MIN_SIZE_PX) {
          newBeforeSize = MIN_SIZE_PX;
          newAfterSize = totalSize - MIN_SIZE_PX;
        }
        if (newAfterSize < MIN_SIZE_PX) {
          newAfterSize = MIN_SIZE_PX;
          newBeforeSize = totalSize - MIN_SIZE_PX;
        }

        // Convert pixel sizes to flex ratios preserving totalFlex
        const ratio = newBeforeSize / totalSize;
        finalBeforeFlex = totalFlex * ratio;
        finalAfterFlex = totalFlex * (1 - ratio);

        // Apply directly to DOM for smooth feedback
        beforeEl.style.flex = String(finalBeforeFlex);
        afterEl.style.flex = String(finalAfterFlex);
      };

      const onMouseUp = () => {
        draggingRef.current = false;

        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);

        // Restore body styles
        document.body.style.userSelect = '';
        document.body.style.cursor = '';

        // Re-enable iframe pointer events
        iframes.forEach((iframe) => {
          (iframe as HTMLElement).style.pointerEvents = '';
        });

        // Persist to store
        onResize(finalBeforeFlex, finalAfterFlex);
      };

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    },
    [direction, beforeRef, afterRef, beforeFlex, afterFlex, onResize],
  );

  return { onMouseDown, draggingRef };
}
