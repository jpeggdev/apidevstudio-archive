import React, { useState } from 'react';
import { importCommands } from '@/services/tauri/importExport';
import type { JsonEndpointPreview, ImportSummary } from '@/services/tauri/importExport';
import { useProjectStore } from '@/shared/stores';
import { MethodBadge } from '@/shared/components/MethodBadge';

export function JsonImport({ onBack }: { onBack: () => void }) {
  const [filePath, setFilePath] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<JsonEndpointPreview | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [result, setResult] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const projectId = useProjectStore((s) => s.activeProject?.id);

  const handleParse = async () => {
    if (!filePath.trim()) return;
    setParsing(true);
    setError(null);
    try {
      const data = await importCommands.parseJsonForPreview(filePath.trim());
      setPreview(data);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setParsing(false);
    }
  };

  const handleImport = async () => {
    if (!projectId || !preview) return;
    setImporting(true);
    setError(null);
    try {
      const summary = await importCommands.jsonEndpoints({
        project_id: projectId,
        file_path: filePath.trim(),
        overwrite,
      });
      setResult(summary);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setImporting(false);
    }
  };

  if (result) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--green)' }}>Import Complete</div>
        <div style={{ fontSize: 11, color: 'var(--text-1)' }}>
          Imported: {result.imported} | Skipped: {result.skipped}
          {result.errors.length > 0 && ` | Errors: ${result.errors.length}`}
        </div>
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

  if (preview) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          onClick={() => setPreview(null)}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 3,
            background: 'var(--bg-hover)', color: 'var(--text-1)',
            fontSize: 11, padding: '3px 8px', alignSelf: 'flex-start',
          }}
        >
          Back
        </button>

        <div style={{ fontSize: 11, color: 'var(--text-2)' }}>
          {preview.projectName} — {preview.endpointCount} endpoints
        </div>

        <div style={{
          maxHeight: 300, overflowY: 'auto',
          border: '1px solid var(--border)', borderRadius: 3,
          background: 'var(--bg-inset)',
        }}>
          {preview.endpoints.map((ep, i) => (
            <div
              key={`${ep.method}-${ep.path}-${i}`}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '5px 8px',
                borderBottom: i < preview.endpoints.length - 1 ? '1px solid var(--border)' : 'none',
              }}
            >
              <MethodBadge method={ep.method} />
              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-0)' }}>
                {ep.path}
              </span>
              <span style={{ fontSize: 10, color: 'var(--text-2)', marginLeft: 'auto' }}>
                {ep.name}
              </span>
            </div>
          ))}
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-1)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
            style={{ margin: 0 }}
          />
          Overwrite existing
        </label>

        <button
          onClick={handleImport}
          disabled={importing}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 3,
            background: importing ? 'var(--bg-hover)' : 'var(--accent)',
            color: importing ? 'var(--text-2)' : '#fff',
            fontSize: 11, fontWeight: 600, padding: '5px 12px',
            alignSelf: 'flex-start',
          }}
        >
          {importing ? 'Importing...' : `Import ${preview.endpointCount} Endpoints`}
        </button>
        {error && <div style={{ fontSize: 11, color: 'var(--red)' }}>{error}</div>}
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
      <label style={{ fontSize: 11, color: 'var(--text-1)' }}>JSON endpoints file path</label>
      <input
        value={filePath}
        onChange={(e) => setFilePath(e.target.value)}
        placeholder="/path/to/endpoints.json"
        style={{
          fontSize: 11, fontFamily: 'var(--font-mono)',
          background: 'var(--bg-inset)', border: '1px solid var(--border)',
          borderRadius: 3, color: 'var(--text-0)', outline: 'none',
          padding: '5px 8px',
        }}
      />
      <button
        onClick={handleParse}
        disabled={!filePath.trim() || parsing}
        style={{
          border: 'none', cursor: 'pointer', borderRadius: 3,
          background: !filePath.trim() || parsing ? 'var(--bg-hover)' : 'var(--accent)',
          color: !filePath.trim() || parsing ? 'var(--text-2)' : '#fff',
          fontSize: 11, fontWeight: 600, padding: '5px 12px',
          alignSelf: 'flex-start',
        }}
      >
        {parsing ? 'Parsing...' : 'Parse'}
      </button>
      {error && <div style={{ fontSize: 11, color: 'var(--red)' }}>{error}</div>}
    </div>
  );
}
