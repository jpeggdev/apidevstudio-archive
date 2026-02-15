import React, { useCallback, useEffect, useState } from 'react';
import { TerminalTabs, type TerminalTab } from './TerminalTabs';
import { TerminalOutput } from './TerminalOutput';
import { TerminalInput } from './TerminalInput';
import { useTerminalHistory } from './useTerminalHistory';
import { useTerminalCommands } from './useTerminalCommands';

function useBanner(addLine: (line: { type: 'info' | 'output'; text: string }) => void) {
  useEffect(() => {
    let cancelled = false;

    async function showBanner() {
      let version = 'unknown';
      try {
        const { getVersion } = await import('@tauri-apps/api/app');
        version = await getVersion();
      } catch {
        // Not in Tauri context; use fallback
      }

      if (cancelled) return;

      const title = `API Dev Studio v${version}`;
      const innerWidth = title.length + 4;
      const top = `\u2554${'═'.repeat(innerWidth)}\u2557`;
      const mid = `\u2551  ${title}  \u2551`;
      const bot = `\u255A${'═'.repeat(innerWidth)}\u255D`;

      addLine({ type: 'info', text: top });
      addLine({ type: 'info', text: mid });
      addLine({ type: 'info', text: bot });
      addLine({ type: 'output', text: 'Type "help" for available commands.' });
    }

    showBanner();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

export function Terminal() {
  const [activeTab, setActiveTab] = useState<TerminalTab>('console');
  const { lines, addLine, addCommand, clearOutput, getHistory, navigateHistory } = useTerminalHistory();
  const { execute, complete } = useTerminalCommands();

  useBanner(addLine);

  const handleSubmit = useCallback(
    async (input: string) => {
      addLine({ type: 'input', text: input });
      addCommand(input);

      const { lines: resultLines, isClear } = await execute(input, { addLine });
      if (isClear) {
        clearOutput();
        return;
      }
      for (const line of resultLines) {
        addLine({ type: line.type, text: line.text });
      }
    },
    [addLine, addCommand, execute, clearOutput],
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: 'var(--bg-inset)',
        color: 'var(--text-0)',
        fontFamily: 'var(--font-mono)',
      }}
    >
      <TerminalTabs active={activeTab} onSelect={setActiveTab} />

      {activeTab === 'console' && (
        <>
          <TerminalOutput lines={lines} />
          <TerminalInput
            onSubmit={handleSubmit}
            onNavigate={navigateHistory}
            onComplete={complete}
            addLine={addLine}
          />
        </>
      )}

      {activeTab === 'history' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px', fontSize: 13 }}>
          {getHistory().length === 0 ? (
            <div style={{ color: 'var(--text-2)' }}>No command history yet.</div>
          ) : (
            getHistory().map((cmd, i) => (
              <div key={i} style={{ color: 'var(--text-1)', lineHeight: 1.6 }}>
                <span style={{ color: 'var(--text-2)', marginRight: 8 }}>{i + 1}</span>
                {cmd}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px', fontSize: 13 }}>
          <div style={{ color: 'var(--text-2)' }}>
            Backend log viewer will be available when Tauri log streaming is connected.
          </div>
        </div>
      )}
    </div>
  );
}
