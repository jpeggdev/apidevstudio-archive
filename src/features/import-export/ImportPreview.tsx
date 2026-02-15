import React, { useState, useMemo } from 'react';
import { MethodBadge } from '@/shared/components/MethodBadge';
import type { ParsedEndpoint } from '@/services/tauri/importExport';

interface ImportPreviewProps {
  endpoints: ParsedEndpoint[];
  onImport: (selected: ParsedEndpoint[], overwrite: boolean) => void;
  onBack: () => void;
  importing?: boolean;
}

export function ImportPreview({ endpoints, onImport, onBack, importing }: ImportPreviewProps) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set(endpoints.map((_, i) => i)));
  const [overwrite, setOverwrite] = useState(false);

  const allSelected = selected.size === endpoints.length;
  const noneSelected = selected.size === 0;

  const toggle = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const selectedEndpoints = useMemo(
    () => endpoints.filter((_, i) => selected.has(i)),
    [endpoints, selected],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <button
          onClick={onBack}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 3,
            background: 'var(--bg-hover)', color: 'var(--text-1)',
            fontSize: 11, padding: '3px 8px',
          }}
        >
          Back
        </button>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-0)' }}>
          Preview ({endpoints.length} endpoints)
        </span>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
        <button
          onClick={() => setSelected(new Set(endpoints.map((_, i) => i)))}
          disabled={allSelected}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 3,
            background: 'var(--bg-hover)', color: 'var(--text-1)',
            fontSize: 10, padding: '2px 8px',
            opacity: allSelected ? 0.5 : 1,
          }}
        >
          Select All
        </button>
        <button
          onClick={() => setSelected(new Set())}
          disabled={noneSelected}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 3,
            background: 'var(--bg-hover)', color: 'var(--text-1)',
            fontSize: 10, padding: '2px 8px',
            opacity: noneSelected ? 0.5 : 1,
          }}
        >
          Deselect All
        </button>
      </div>

      <div style={{
        maxHeight: 300, overflowY: 'auto',
        border: '1px solid var(--border)', borderRadius: 3,
        background: 'var(--bg-inset)',
      }}>
        {endpoints.map((ep, i) => (
          <div
            key={`${ep.method}-${ep.path}-${i}`}
            onClick={() => toggle(i)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '5px 8px', cursor: 'pointer',
              borderBottom: i < endpoints.length - 1 ? '1px solid var(--border)' : 'none',
              background: selected.has(i) ? 'transparent' : 'var(--bg-hover)',
              opacity: selected.has(i) ? 1 : 0.5,
            }}
          >
            <input
              type="checkbox"
              checked={selected.has(i)}
              onChange={() => toggle(i)}
              style={{ margin: 0, flexShrink: 0 }}
            />
            <MethodBadge method={ep.method} />
            <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-0)' }}>
              {ep.path}
            </span>
            {ep.summary && (
              <span style={{ fontSize: 10, color: 'var(--text-2)', marginLeft: 'auto', flexShrink: 0 }}>
                {ep.summary}
              </span>
            )}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-1)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
            style={{ margin: 0 }}
          />
          Overwrite existing
        </label>
      </div>

      <button
        onClick={() => onImport(selectedEndpoints, overwrite)}
        disabled={noneSelected || importing}
        style={{
          border: 'none', cursor: 'pointer', borderRadius: 3,
          background: noneSelected || importing ? 'var(--bg-hover)' : 'var(--accent)',
          color: noneSelected || importing ? 'var(--text-2)' : '#fff',
          fontSize: 12, fontWeight: 600, padding: '6px 12px',
          alignSelf: 'flex-start',
        }}
      >
        {importing ? 'Importing...' : `Import Selected (${selected.size})`}
      </button>
    </div>
  );
}
