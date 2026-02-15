import React from 'react';
import type { ApiRequest } from '@/shared/types';
import { JsonViewer } from './JsonViewer';

function HeadersTable({ headers }: { headers: Record<string, string> }) {
  const entries = Object.entries(headers);
  if (entries.length === 0) {
    return <div style={{ fontSize: 12, color: 'var(--text-2)', padding: 8 }}>No headers</div>;
  }

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
      <thead>
        <tr>
          <th style={thStyle}>Header</th>
          <th style={thStyle}>Value</th>
        </tr>
      </thead>
      <tbody>
        {entries.map(([key, value]) => (
          <tr key={key}>
            <td style={{ ...tdStyle, color: 'var(--accent)', fontWeight: 600 }}>{key}</td>
            <td style={{ ...tdStyle, fontFamily: 'var(--font-mono, monospace)' }}>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const thStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '4px 8px',
  borderBottom: '1px solid var(--border)',
  color: 'var(--text-2)',
  fontWeight: 600,
  fontSize: 10,
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const tdStyle: React.CSSProperties = {
  padding: '4px 8px',
  borderBottom: '1px solid var(--border)',
  color: 'var(--text-1)',
  wordBreak: 'break-all',
};

function BodyViewer({ body, contentType }: { body: string | null; contentType?: string }) {
  if (!body) {
    return <div style={{ fontSize: 12, color: 'var(--text-2)', padding: 8 }}>No body</div>;
  }

  const isJson = contentType?.includes('json');
  if (isJson) {
    try {
      const parsed = JSON.parse(body);
      return <JsonViewer data={parsed} />;
    } catch {
      // Fall through to plain text
    }
  }

  return (
    <pre
      style={{
        margin: 0,
        padding: 8,
        fontSize: 12,
        fontFamily: 'var(--font-mono, monospace)',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-all',
        color: 'var(--text-1)',
      }}
    >
      {body}
    </pre>
  );
}

export function RequestPanel({ request }: { request: ApiRequest }) {
  const contentType = request.headers['content-type'] ?? request.headers['Content-Type'];

  return (
    <div style={{ padding: 12, overflow: 'auto' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        Headers
      </div>
      <HeadersTable headers={request.headers} />

      {Object.keys(request.query).length > 0 && (
        <>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', marginTop: 16, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Query Parameters
          </div>
          <HeadersTable headers={request.query} />
        </>
      )}

      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', marginTop: 16, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        Body
      </div>
      <BodyViewer body={request.body} contentType={contentType} />
    </div>
  );
}
