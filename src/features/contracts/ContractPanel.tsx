import React, { useEffect, useCallback } from 'react';
import { useContractStore, useProjectStore } from '@/shared/stores';
import { SpecLinker } from './SpecLinker';
import { DriftIndicator } from './DriftIndicator';
import { ValidationResults } from './ValidationResults';

export function ContractPanel() {
  const projectId = useProjectStore((s) => s.activeProject?.id ?? null);
  const { summary, driftStatus, specPath, loading, loadStatus, setSpec, importFromUrl, checkDrift } =
    useContractStore();

  useEffect(() => {
    if (projectId) {
      loadStatus(projectId);
      checkDrift(projectId);
    }
  }, [projectId, loadStatus, checkDrift]);

  const handleLinkFile = useCallback(
    async (path: string) => {
      if (!projectId) return;
      await setSpec(projectId, path);
      await loadStatus(projectId);
      await checkDrift(projectId);
    },
    [projectId, setSpec, loadStatus, checkDrift],
  );

  const handleImportUrl = useCallback(
    async (url: string) => {
      if (!projectId) return;
      await importFromUrl(projectId, url);
      await loadStatus(projectId);
      await checkDrift(projectId);
    },
    [projectId, importFromUrl, loadStatus, checkDrift],
  );

  const handleUnlink = useCallback(async () => {
    if (!projectId) return;
    await setSpec(projectId, null);
  }, [projectId, setSpec]);

  const handleRevalidate = useCallback(async () => {
    if (!projectId) return;
    await loadStatus(projectId);
    await checkDrift(projectId);
  }, [projectId, loadStatus, checkDrift]);

  const handleValidateAll = useCallback(async () => {
    if (!projectId) return;
    await loadStatus(projectId);
  }, [projectId, loadStatus]);

  if (!projectId) {
    return (
      <div style={{ padding: 12, fontSize: 11, color: 'var(--text-3)' }}>
        No project selected
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 8 }}>
      {/* Header */}
      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          color: 'var(--text-1)',
        }}
      >
        Contract Validation
      </div>

      {/* Spec linker */}
      <SpecLinker
        specPath={specPath}
        onLinkFile={handleLinkFile}
        onImportUrl={handleImportUrl}
        onUnlink={handleUnlink}
      />

      {/* Drift indicator */}
      {specPath && driftStatus && (
        <DriftIndicator driftStatus={driftStatus} onRevalidate={handleRevalidate} />
      )}

      {/* Validation summary badges */}
      {summary && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Badge label="Passed" count={summary.passed} bg="var(--green-soft)" fg="var(--green)" />
          <Badge label="Failed" count={summary.failed} bg="var(--red-soft)" fg="var(--red)" />
          <Badge label="Warnings" count={summary.warnings} bg="var(--yellow-soft)" fg="var(--yellow)" />
        </div>
      )}

      {/* Validate All button */}
      {specPath && (
        <button onClick={handleValidateAll} disabled={loading} style={validateBtnStyle}>
          {loading ? 'Validating...' : 'Validate All'}
        </button>
      )}

      {/* Results */}
      {summary && <ValidationResults results={summary.results} />}
    </div>
  );
}

function Badge({ label, count, bg, fg }: { label: string; count: number; bg: string; fg: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        fontSize: 10,
        fontWeight: 600,
        padding: '2px 8px',
        borderRadius: 10,
        background: bg,
        color: fg,
      }}
    >
      {count} {label}
    </span>
  );
}

const validateBtnStyle: React.CSSProperties = {
  padding: '5px 12px',
  fontSize: 11,
  fontWeight: 600,
  border: 'none',
  borderRadius: 4,
  cursor: 'pointer',
  background: 'var(--accent)',
  color: '#fff',
  alignSelf: 'flex-start',
};
