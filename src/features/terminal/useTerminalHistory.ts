import { useCallback, useRef, useState } from 'react';

export interface TerminalLine {
  id: string;
  type: 'input' | 'output' | 'error' | 'success' | 'info';
  text: string;
  timestamp: number;
}

let lineIdCounter = 0;

export function useTerminalHistory() {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const commandHistory = useRef<string[]>([]);
  const historyIndex = useRef(-1);

  const addLine = useCallback((line: Omit<TerminalLine, 'id' | 'timestamp'>) => {
    const entry: TerminalLine = {
      ...line,
      id: `tl-${++lineIdCounter}`,
      timestamp: Date.now(),
    };
    setLines((prev) => [...prev, entry]);
    return entry;
  }, []);

  const addCommand = useCallback((cmd: string) => {
    commandHistory.current.push(cmd);
    historyIndex.current = -1;
  }, []);

  const clearOutput = useCallback(() => {
    setLines([]);
  }, []);

  const getHistory = useCallback(() => commandHistory.current, []);

  const navigateHistory = useCallback((direction: 'up' | 'down'): string | null => {
    const history = commandHistory.current;
    if (history.length === 0) return null;

    if (direction === 'up') {
      if (historyIndex.current === -1) {
        historyIndex.current = history.length - 1;
      } else if (historyIndex.current > 0) {
        historyIndex.current--;
      }
      return history[historyIndex.current];
    } else {
      if (historyIndex.current === -1) return null;
      if (historyIndex.current < history.length - 1) {
        historyIndex.current++;
        return history[historyIndex.current];
      } else {
        historyIndex.current = -1;
        return '';
      }
    }
  }, []);

  return { lines, addLine, addCommand, clearOutput, getHistory, navigateHistory };
}
