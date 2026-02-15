import React, { useState } from 'react';
import { importCommands } from '@/services/tauri/importExport';
import type { PostmanPreview, ParsedEndpoint, ImportSummary } from '@/services/tauri/importExport';
import { useProjectStore } from '@/shared/stores';
import { ImportPreview } from './ImportPreview';

export function PostmanImport({ onBack }: { onBack: () => void }) {
  const [filePath, setFilePath] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<PostmanPreview | null>(null);
  const [result, setResult] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const projectId = useProjectStore((s) => s.activeProject?.id);

  const handleParse = async () => {
    if (!filePath.trim()) return;
    setParsing(true);
    setError(null);
    try {
      const parsed = await importCommands.parsePostmanForPreview(filePath.trim());
      setPreview(parsed);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setParsing(false);
    }
  };

  const handleImport = async (selected: ParsedEndpoint[], overwrite: boolean) => {
    if (!projectId) return;
    setImporting(true);
    setError(null);
    try {
      const summary = await importCommands.postman({
        project_id: projectId,
        file_path: filePath.trim(),
        selected_items: selected.map((ep) => ({ path: ep.path, method: ep.method })),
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 11, color: 'var(--text-2)' }}>
          {preview.name}
          {preview.description && ` — ${preview.description}`}
        </div>
        <ImportPreview
          endpoints={preview.endpoints}
          onImport={handleImport}
          onBack={() => setPreview(null)}
          importing={importing}
        />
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
      <label style={{ fontSize: 11, color: 'var(--text-1)' }}>Postman collection file path</label>
      <input
        value={filePath}
        onChange={(e) => setFilePath(e.target.value)}
        placeholder="/path/to/collection.json"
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
