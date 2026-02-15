import React, { useState, useCallback } from 'react';

interface JsonViewerProps {
  data: unknown;
  level?: number;
}

function JsonNode({ data, level = 0 }: JsonViewerProps) {
  const [collapsed, setCollapsed] = useState(level > 2);
  const indent = level * 16;

  const toggle = useCallback(() => setCollapsed((c) => !c), []);

  if (data === null) {
    return <span style={{ color: 'var(--text-2)' }}>null</span>;
  }

  if (typeof data === 'boolean') {
    return <span style={{ color: 'var(--purple)' }}>{String(data)}</span>;
  }

  if (typeof data === 'number') {
    return <span style={{ color: 'var(--yellow)' }}>{data}</span>;
  }

  if (typeof data === 'string') {
    return <span style={{ color: 'var(--green)' }}>"{data}"</span>;
  }

  if (Array.isArray(data)) {
    if (data.length === 0) return <span>[]</span>;

    return (
      <span>
        <span onClick={toggle} style={{ cursor: 'pointer' }}>[</span>
        {collapsed ? (
          <span onClick={toggle} style={{ cursor: 'pointer', color: 'var(--text-2)' }}>
            {' '}...{data.length} items{' '}
          </span>
        ) : (
          <div>
            {data.map((item, i) => (
              <div key={i} style={{ paddingLeft: indent + 16 }}>
                <JsonNode data={item} level={level + 1} />
                {i < data.length - 1 && ','}
              </div>
            ))}
          </div>
        )}
        <span onClick={toggle} style={{ cursor: 'pointer', paddingLeft: collapsed ? 0 : indent }}>
          ]
        </span>
      </span>
    );
  }

  if (typeof data === 'object') {
    const entries = Object.entries(data);
    if (entries.length === 0) return <span>{'{}'}</span>;

    return (
      <span>
        <span onClick={toggle} style={{ cursor: 'pointer' }}>{'{'}</span>
        {collapsed ? (
          <span onClick={toggle} style={{ cursor: 'pointer', color: 'var(--text-2)' }}>
            {' '}...{entries.length} keys{' '}
          </span>
        ) : (
          <div>
            {entries.map(([key, value], i) => (
              <div key={key} style={{ paddingLeft: indent + 16 }}>
                <span style={{ color: 'var(--accent)' }}>"{key}"</span>
                <span>: </span>
                <JsonNode data={value} level={level + 1} />
                {i < entries.length - 1 && ','}
              </div>
            ))}
          </div>
        )}
        <span onClick={toggle} style={{ cursor: 'pointer', paddingLeft: collapsed ? 0 : indent }}>
          {'}'}
        </span>
      </span>
    );
  }

  return <span>{String(data)}</span>;
}

export function JsonViewer({ data }: { data: unknown }) {
  return (
    <pre
      style={{
        margin: 0,
        padding: 8,
        fontSize: 12,
        fontFamily: 'var(--font-mono, monospace)',
        lineHeight: 1.5,
        overflowX: 'auto',
        color: 'var(--text-1)',
      }}
    >
      <JsonNode data={data} level={0} />
    </pre>
  );
}
