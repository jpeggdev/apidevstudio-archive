import React, { useState } from 'react';
import { exportCommands } from '@/services/tauri/importExport';
import type { OpenApiExportResult, ProjectExportResult, DockerExportResult } from '@/services/tauri/importExport';
import { useProjectStore } from '@/shared/stores';

export function ExportPanel() {
  const projectId = useProjectStore((s) => s.activeProject?.id);

  // OpenAPI state
  const [oaFormat, setOaFormat] = useState<'json' | 'yaml'>('json');
  const [oaPath, setOaPath] = useState('');
  const [oaExporting, setOaExporting] = useState(false);
  const [oaResult, setOaResult] = useState<OpenApiExportResult | null>(null);

  // Archive state
  const [archPath, setArchPath] = useState('');
  const [archIncludeRecordings, setArchIncludeRecordings] = useState(true);
  const [archIncludeRequests, setArchIncludeRequests] = useState(true);
  const [archExporting, setArchExporting] = useState(false);
  const [archResult, setArchResult] = useState<ProjectExportResult | null>(null);

  // Docker state
  const [dockerPath, setDockerPath] = useState('');
  const [dockerExporting, setDockerExporting] = useState(false);
  const [dockerResult, setDockerResult] = useState<DockerExportResult | null>(null);

  const [error, setError] = useState<string | null>(null);

  const handleOpenApiExport = async () => {
    if (!projectId || !oaPath.trim()) return;
    setOaExporting(true);
    setError(null);
    try {
      const result = await exportCommands.openapi({
        projectId,
        format: oaFormat,
        filePath: oaPath.trim(),
      });
      setOaResult(result);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setOaExporting(false);
    }
  };

  const handleArchiveExport = async () => {
    if (!projectId || !archPath.trim()) return;
    setArchExporting(true);
    setError(null);
    try {
      const result = await exportCommands.archive({
        projectId,
        includeRecordings: archIncludeRecordings,
        includeRequests: archIncludeRequests,
        filePath: archPath.trim(),
      });
      setArchResult(result);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setArchExporting(false);
    }
  };

  const handleDockerExport = async () => {
    if (!projectId || !dockerPath.trim()) return;
    setDockerExporting(true);
    setError(null);
    try {
      const result = await exportCommands.docker({
        projectId,
        directoryPath: dockerPath.trim(),
        files: [],
      });
      setDockerResult(result);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setDockerExporting(false);
    }
  };

  const sectionHeading: React.CSSProperties = {
    fontSize: 12, fontWeight: 600, color: 'var(--text-0)', marginBottom: 6,
  };
  const sectionBox: React.CSSProperties = {
    border: '1px solid var(--border)', borderRadius: 3,
    background: 'var(--bg-surface)', padding: 10,
    display: 'flex', flexDirection: 'column', gap: 8,
  };
  const inputStyle: React.CSSProperties = {
    fontSize: 11, fontFamily: 'var(--font-mono)',
    background: 'var(--bg-inset)', border: '1px solid var(--border)',
    borderRadius: 3, color: 'var(--text-0)', outline: 'none',
    padding: '5px 8px', width: '100%', boxSizing: 'border-box',
  };

  const exportBtn = (disabled: boolean, exporting: boolean, onClick: () => void) => ({
    style: {
      border: 'none' as const, cursor: 'pointer' as const, borderRadius: 3,
      background: disabled || exporting ? 'var(--bg-hover)' : 'var(--accent)',
      color: disabled || exporting ? 'var(--text-2)' : '#fff',
      fontSize: 11, fontWeight: 600, padding: '5px 12px',
      alignSelf: 'flex-start' as const,
    },
    disabled: disabled || exporting,
    onClick,
  });

  return (
    <div style={{ padding: '12px 16px' }}>
      <div style={{
        fontSize: 13, fontWeight: 600, color: 'var(--text-0)',
        marginBottom: 12, paddingBottom: 8,
        borderBottom: '1px solid var(--border)',
      }}>
        Export
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* OpenAPI */}
        <div>
          <div style={sectionHeading}>OpenAPI</div>
          <div style={sectionBox}>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['json', 'yaml'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setOaFormat(f)}
                  style={{
                    border: 'none', cursor: 'pointer', borderRadius: 3,
                    background: oaFormat === f ? 'var(--accent-soft)' : 'var(--bg-hover)',
                    color: oaFormat === f ? 'var(--accent)' : 'var(--text-1)',
                    fontSize: 10, fontWeight: 600, padding: '3px 10px',
                    textTransform: 'uppercase',
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
            <input
              value={oaPath}
              onChange={(e) => setOaPath(e.target.value)}
              placeholder={`/path/to/output.${oaFormat}`}
              style={inputStyle}
            />
            <button {...exportBtn(!oaPath.trim(), oaExporting, handleOpenApiExport)}>
              {oaExporting ? 'Exporting...' : 'Export'}
            </button>
            {oaResult && (
              <div style={{ fontSize: 10, color: 'var(--green)' }}>
                Exported {oaResult.endpointCount} endpoints to {oaResult.filePath}
                {oaResult.warnings.length > 0 && (
                  <span style={{ color: 'var(--yellow)' }}> ({oaResult.warnings.length} warnings)</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Project Archive */}
        <div>
          <div style={sectionHeading}>Project Archive</div>
          <div style={sectionBox}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-1)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={archIncludeRecordings}
                onChange={(e) => setArchIncludeRecordings(e.target.checked)}
                style={{ margin: 0 }}
              />
              Include recordings
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-1)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={archIncludeRequests}
                onChange={(e) => setArchIncludeRequests(e.target.checked)}
                style={{ margin: 0 }}
              />
              Include requests
            </label>
            <input
              value={archPath}
              onChange={(e) => setArchPath(e.target.value)}
              placeholder="/path/to/export.zip"
              style={inputStyle}
            />
            <button {...exportBtn(!archPath.trim(), archExporting, handleArchiveExport)}>
              {archExporting ? 'Exporting...' : 'Export'}
            </button>
            {archResult && (
              <div style={{ fontSize: 10, color: 'var(--green)' }}>
                Exported {archResult.endpointCount} endpoints, {archResult.recordingCount} recordings to {archResult.filePath}
              </div>
            )}
          </div>
        </div>

        {/* Docker */}
        <div>
          <div style={sectionHeading}>Docker Package</div>
          <div style={sectionBox}>
            <input
              value={dockerPath}
              onChange={(e) => setDockerPath(e.target.value)}
              placeholder="/path/to/output/directory"
              style={inputStyle}
            />
            <button {...exportBtn(!dockerPath.trim(), dockerExporting, handleDockerExport)}>
              {dockerExporting ? 'Exporting...' : 'Export'}
            </button>
            {dockerResult && (
              <div style={{ fontSize: 10, color: 'var(--green)' }}>
                Exported {dockerResult.fileCount} files to {dockerResult.directoryPath}
              </div>
            )}
          </div>
        </div>

        {error && <div style={{ fontSize: 11, color: 'var(--red)' }}>{error}</div>}
      </div>
    </div>
  );
}
