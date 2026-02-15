import React, { useState } from 'react';
import { importCommands } from '@/services/tauri/importExport';
import type { ProjectArchivePreview, ProjectImportResult } from '@/services/tauri/importExport';

export function ArchiveImport({ onBack }: { onBack: () => void }) {
  const [filePath, setFilePath] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<ProjectArchivePreview | null>(null);
  const [result, setResult] = useState<ProjectImportResult | null>(null);
  const [conflict, setConflict] = useState<string>('create_new');
  const [error, setError] = useState<string | null>(null);

  const handlePreview = async () => {
    if (!filePath.trim()) return;
    setParsing(true);
    setError(null);
    try {
      const data = await importCommands.previewArchive(filePath.trim());
      setPreview(data);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setParsing(false);
    }
  };

  const handleImport = async () => {
    if (!preview) return;
    setImporting(true);
    setError(null);
    try {
      const res = await importCommands.archive({
        filePath: filePath.trim(),
        conflictResolution: conflict,
        existingProjectId: preview.existingProjectId,
      });
      setResult(res);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setImporting(false);
    }
  };

  if (result) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--green)' }}>Archive Imported</div>
        <div style={{ fontSize: 11, color: 'var(--text-1)' }}>
          Project: {result.projectName} | Endpoints: {result.endpointCount} | Recordings: {result.recordingCount}
        </div>
        {result.warnings.length > 0 && (
          <div style={{ fontSize: 10, color: 'var(--yellow)' }}>
            {result.warnings.map((w, i) => <div key={i}>{w}</div>)}
          </div>
        )}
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

        <div style={{
          border: '1px solid var(--border)', borderRadius: 3,
          background: 'var(--bg-surface)', padding: 10,
          display: 'flex', flexDirection: 'column', gap: 4,
        }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-0)' }}>
            {preview.projectName}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
            Version: {preview.version} | App: {preview.appVersion}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
            Endpoints: {preview.endpointCount} | Recordings: {preview.recordingCount}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
            Exported: {preview.exportedAt}
          </div>
        </div>

        {preview.nameConflict && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 11, color: 'var(--yellow)', fontWeight: 600 }}>
              Project name already exists
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {([
                { value: 'create_new', label: 'Create New' },
                { value: 'merge', label: 'Merge' },
                { value: 'replace', label: 'Replace' },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setConflict(opt.value)}
                  style={{
                    border: 'none', cursor: 'pointer', borderRadius: 3,
                    background: conflict === opt.value ? 'var(--accent-soft)' : 'var(--bg-hover)',
                    color: conflict === opt.value ? 'var(--accent)' : 'var(--text-1)',
                    fontSize: 10, fontWeight: 600, padding: '3px 10px',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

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
          {importing ? 'Importing...' : 'Import'}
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
      <label style={{ fontSize: 11, color: 'var(--text-1)' }}>Archive file path</label>
      <input
        value={filePath}
        onChange={(e) => setFilePath(e.target.value)}
        placeholder="/path/to/project.zip"
        style={{
          fontSize: 11, fontFamily: 'var(--font-mono)',
          background: 'var(--bg-inset)', border: '1px solid var(--border)',
          borderRadius: 3, color: 'var(--text-0)', outline: 'none',
          padding: '5px 8px',
        }}
      />
      <button
        onClick={handlePreview}
        disabled={!filePath.trim() || parsing}
        style={{
          border: 'none', cursor: 'pointer', borderRadius: 3,
          background: !filePath.trim() || parsing ? 'var(--bg-hover)' : 'var(--accent)',
          color: !filePath.trim() || parsing ? 'var(--text-2)' : '#fff',
          fontSize: 11, fontWeight: 600, padding: '5px 12px',
          alignSelf: 'flex-start',
        }}
      >
        {parsing ? 'Loading...' : 'Preview'}
      </button>
      {error && <div style={{ fontSize: 11, color: 'var(--red)' }}>{error}</div>}
    </div>
  );
}
