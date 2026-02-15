import React, { useState } from 'react';
import { importCommands } from '@/services/tauri/importExport';
import type { ParsedCurl } from '@/services/tauri/importExport';
import { useProjectStore } from '@/shared/stores';
import { MethodBadge } from '@/shared/components/MethodBadge';

export function CurlImport({ onBack }: { onBack: () => void }) {
  const [curlInput, setCurlInput] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parsed, setParsed] = useState<ParsedCurl | null>(null);
  const [endpointName, setEndpointName] = useState('');
  const [endpointType, setEndpointType] = useState('mock');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const projectId = useProjectStore((s) => s.activeProject?.id);

  const handleParse = async () => {
    if (!curlInput.trim()) return;
    setParsing(true);
    setError(null);
    try {
      const result = await importCommands.parseCurl(curlInput.trim());
      setParsed(result);
      if (!endpointName) setEndpointName(result.path || '/endpoint');
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setParsing(false);
    }
  };

  const handleImport = async () => {
    if (!projectId || !parsed) return;
    setImporting(true);
    setError(null);
    try {
      await importCommands.curl(curlInput.trim(), {
        project_id: projectId,
        endpoint_name: endpointName,
        endpoint_type: endpointType,
        include_auth_headers: false,
      });
      setDone(true);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setImporting(false);
    }
  };

  if (done) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--green)' }}>Endpoint Imported</div>
        <button
          onClick={onBack}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 3,
            background: 'var(--bg-hover)', color: 'var(--text-1)',
            fontSize: 11, padding: '4px 10px', alignSelf: 'flex-start',
          }}
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <button
        onClick={onBack}
        style={{
          border: 'none', cursor: 'pointer', borderRadius: 3,
          background: 'var(--bg-hover)', color: 'var(--text-1)',
          fontSize: 11, padding: '3px 8px', alignSelf: 'flex-start',
        }}
      >
        Back
      </button>

      <label style={{ fontSize: 11, color: 'var(--text-1)' }}>Paste cURL command</label>
      <textarea
        value={curlInput}
        onChange={(e) => setCurlInput(e.target.value)}
        placeholder={'curl -X GET https://api.example.com/users'}
        rows={6}
        style={{
          fontSize: 11, fontFamily: 'var(--font-mono)',
          background: 'var(--bg-inset)', border: '1px solid var(--border)',
          borderRadius: 3, color: 'var(--text-0)', outline: 'none',
          padding: '6px 8px', resize: 'vertical',
        }}
      />

      {!parsed && (
        <button
          onClick={handleParse}
          disabled={!curlInput.trim() || parsing}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 3,
            background: !curlInput.trim() || parsing ? 'var(--bg-hover)' : 'var(--accent)',
            color: !curlInput.trim() || parsing ? 'var(--text-2)' : '#fff',
            fontSize: 11, fontWeight: 600, padding: '5px 12px',
            alignSelf: 'flex-start',
          }}
        >
          {parsing ? 'Parsing...' : 'Parse'}
        </button>
      )}

      {parsed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{
            border: '1px solid var(--border)', borderRadius: 3,
            background: 'var(--bg-surface)', padding: 8,
            display: 'flex', flexDirection: 'column', gap: 6,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MethodBadge method={parsed.method} />
              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-0)' }}>
                {parsed.url}
              </span>
            </div>
            {Object.keys(parsed.headers).length > 0 && (
              <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
                Headers: {Object.keys(parsed.headers).join(', ')}
              </div>
            )}
            {parsed.body && (
              <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
                Body: {parsed.body.length > 80 ? parsed.body.slice(0, 80) + '...' : parsed.body}
              </div>
            )}
          </div>

          <label style={{ fontSize: 11, color: 'var(--text-1)' }}>Endpoint name</label>
          <input
            value={endpointName}
            onChange={(e) => setEndpointName(e.target.value)}
            style={{
              fontSize: 11, fontFamily: 'var(--font-mono)',
              background: 'var(--bg-inset)', border: '1px solid var(--border)',
              borderRadius: 3, color: 'var(--text-0)', outline: 'none',
              padding: '5px 8px',
            }}
          />

          <label style={{ fontSize: 11, color: 'var(--text-1)' }}>Endpoint type</label>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['mock', 'proxy', 'webhook'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setEndpointType(t)}
                style={{
                  border: 'none', cursor: 'pointer', borderRadius: 3,
                  background: endpointType === t ? 'var(--accent-soft)' : 'var(--bg-hover)',
                  color: endpointType === t ? 'var(--accent)' : 'var(--text-1)',
                  fontSize: 10, fontWeight: 600, padding: '3px 10px',
                  textTransform: 'capitalize',
                }}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            onClick={handleImport}
            disabled={!endpointName.trim() || importing}
            style={{
              border: 'none', cursor: 'pointer', borderRadius: 3,
              background: !endpointName.trim() || importing ? 'var(--bg-hover)' : 'var(--accent)',
              color: !endpointName.trim() || importing ? 'var(--text-2)' : '#fff',
              fontSize: 11, fontWeight: 600, padding: '5px 12px',
              alignSelf: 'flex-start',
            }}
          >
            {importing ? 'Importing...' : 'Import'}
          </button>
        </div>
      )}

      {error && <div style={{ fontSize: 11, color: 'var(--red)' }}>{error}</div>}
    </div>
  );
}
