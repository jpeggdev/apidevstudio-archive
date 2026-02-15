import { useState, useCallback, useEffect } from 'react';
import { useFlowStore } from '@/shared/stores/flowStore';
import type { Node } from '@xyflow/react';

type NodeState = 'waiting' | 'active' | 'passed' | 'failed';

interface FlowExecution {
  nodeStates: Map<string, NodeState>;
  isRunning: boolean;
  start: (flowId: string) => Promise<void>;
  stop: () => void;
  completionSummary: { passed: number; failed: number; total: number } | null;
}

export function useFlowExecution(nodes: Node[]): FlowExecution {
  const [nodeStates, setNodeStates] = useState<Map<string, NodeState>>(new Map());
  const [isRunning, setIsRunning] = useState(false);
  const [completionSummary, setCompletionSummary] = useState<{ passed: number; failed: number; total: number } | null>(null);
  const setPlaying = useFlowStore((s) => s.setPlaying);

  const start = useCallback(async (flowId: string) => {
    setIsRunning(true);
    setPlaying(true);
    setCompletionSummary(null);

    // Initialize all nodes to 'waiting'
    const initial = new Map<string, NodeState>();
    nodes.forEach((n) => initial.set(n.id, 'waiting'));
    setNodeStates(initial);

    // Trigger flow execution via IPC
    try {
      const { flowCommands } = await import('@/services/tauri');
      await flowCommands.trigger(flowId);
    } catch {
      setIsRunning(false);
      setPlaying(false);
    }
  }, [nodes, setPlaying]);

  const stop = useCallback(() => {
    setIsRunning(false);
    setPlaying(false);
  }, [setPlaying]);

  // Listen for flow-step-progress events from Tauri
  useEffect(() => {
    if (!isRunning) return;

    let unlisten: (() => void) | null = null;

    (async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        unlisten = await listen<{ node_id: string; status: string }>('flow-step-progress', (event) => {
          const { node_id, status } = event.payload;
          setNodeStates((prev) => {
            const next = new Map(prev);
            next.set(node_id, status as NodeState);
            return next;
          });

          if (status === 'completed' || status === 'failed') {
            // Check if all nodes are done
            setNodeStates((prev) => {
              const states = Array.from(prev.values());
              const allDone = states.every((s) => s === 'passed' || s === 'failed' || s === 'waiting');
              if (allDone && states.some((s) => s === 'passed' || s === 'failed')) {
                const passed = states.filter((s) => s === 'passed').length;
                const failed = states.filter((s) => s === 'failed').length;
                setCompletionSummary({ passed, failed, total: states.length });
                setIsRunning(false);
                setPlaying(false);
              }
              return prev;
            });
          }
        });
      } catch {}
    })();

    return () => { unlisten?.(); };
  }, [isRunning, setPlaying]);

  return { nodeStates, isRunning, start, stop, completionSummary };
}
