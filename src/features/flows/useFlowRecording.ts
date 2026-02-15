import { useState, useCallback, useRef } from 'react';
import { useFlowStore } from '@/shared/stores/flowStore';

interface CapturedRequest {
  id: string;
  method: string;
  path: string;
  status: number;
  timestamp: string;
}

interface FlowRecording {
  isRecording: boolean;
  publicUrl: string | null;
  captures: CapturedRequest[];
  elapsed: number;
  start: (projectId: string, port: number) => Promise<void>;
  stop: () => Promise<void>;
}

export function useFlowRecording(): FlowRecording {
  const [isRecording, setIsRecording] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [captures, setCaptures] = useState<CapturedRequest[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const setRecording = useFlowStore((s) => s.setRecording);

  const start = useCallback(async (projectId: string, port: number) => {
    try {
      const { tunnelCommands } = await import('@/services/tauri');
      const info = await tunnelCommands.start(projectId, port, 'cloudflared');
      setPublicUrl(info.public_url);
      setIsRecording(true);
      setRecording(true);
      setCaptures([]);
      setElapsed(0);

      timerRef.current = setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
    } catch {
      // Tunnel start failed
    }
  }, [setRecording]);

  const stop = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    setRecording(false);
    // Tunnel will be stopped by the caller
  }, [setRecording]);

  return { isRecording, publicUrl, captures, elapsed, start, stop };
}
