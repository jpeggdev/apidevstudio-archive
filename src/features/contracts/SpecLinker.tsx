import React, { useState } from 'react';

interface SpecLinkerProps {
  specPath: string | null;
  onLinkFile: (path: string) => void;
  onImportUrl: (url: string) => void;
  onUnlink: () => void;
}

export function SpecLinker({ specPath, onLinkFile, onImportUrl, onUnlink }: SpecLinkerProps) {
  const [activeTab, setActiveTab] = useState<'file' | 'url'>('file');
  const [filePath, setFilePath] = useState('');
  const [url, setUrl] = useState('');

  if (specPath) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>
          Linked Spec
        </div>
        <div
          style={{
            fontSize: 11,
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-0)',
            background: 'var(--bg-inset)',
            border: '1px solid var(--border)',
            borderRadius: 3,
            padding: '4px 8px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {specPath}
        </div>
        <button onClick={onUnlink} style={unlinkBtnStyle}>
          Unlink
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {/* Tabs */}
      <div style={{ display: 'flex', gap: 0 }}>
        {(['file', 'url'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1,
              padding: '4px 0',
              fontSize: 11,
              fontWeight: 600,
              textTransform: 'capitalize',
              border: 'none',
              borderBottom: activeTab === tab ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'none',
              color: activeTab === tab ? 'var(--text-0)' : 'var(--text-2)',
              cursor: 'pointer',
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* File tab */}
      {activeTab === 'file' && (
        <div style={{ display: 'flex', gap: 4 }}>
          <input
            value={filePath}
            onChange={(e) => setFilePath(e.target.value)}
            placeholder="path/to/openapi.yaml"
            style={{ ...inputStyle, flex: 1 }}
          />
          <button
            onClick={() => { /* Tauri dialog placeholder */ }}
            style={smallBtnStyle}
            title="Browse"
          >
            ...
          </button>
          <button
            onClick={() => { if (filePath) onLinkFile(filePath); }}
            style={linkBtnStyle}
            disabled={!filePath}
          >
            Link
          </button>
        </div>
      )}

      {/* URL tab */}
      {activeTab === 'url' && (
        <div style={{ display: 'flex', gap: 4 }}>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/openapi.json"
            style={{ ...inputStyle, flex: 1 }}
          />
          <button
            onClick={() => { if (url) onImportUrl(url); }}
            style={linkBtnStyle}
            disabled={!url}
          >
            Import
          </button>
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
  padding: '4px 6px',
};

const linkBtnStyle: React.CSSProperties = {
  padding: '4px 10px',
  fontSize: 11,
  fontWeight: 600,
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
  background: 'var(--accent)',
  color: '#fff',
};

const smallBtnStyle: React.CSSProperties = {
  padding: '4px 8px',
  fontSize: 11,
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
  background: 'var(--bg-hover)',
  color: 'var(--text-1)',
};

const unlinkBtnStyle: React.CSSProperties = {
  padding: '3px 10px',
  fontSize: 11,
  fontWeight: 600,
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
  background: 'var(--red-soft)',
  color: 'var(--red)',
  alignSelf: 'flex-start',
};
