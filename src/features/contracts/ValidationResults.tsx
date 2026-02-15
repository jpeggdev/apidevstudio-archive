import React, { useState } from 'react';
import type { ValidationResult, ValidationIssue } from '@/services/tauri/contracts';

interface ValidationResultsProps {
  results: ValidationResult[];
}

const statusColors: Record<string, { bg: string; fg: string }> = {
  pass: { bg: 'var(--green-soft)', fg: 'var(--green)' },
  fail: { bg: 'var(--red-soft)', fg: 'var(--red)' },
  warn: { bg: 'var(--yellow-soft)', fg: 'var(--yellow)' },
  skipped: { bg: 'var(--bg-hover)', fg: 'var(--text-3)' },
};

const severityIcons: Record<string, string> = {
  error: '\u2716',
  warning: '\u26A0',
};

export function ValidationResults({ results }: ValidationResultsProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (results.length === 0) {
    return (
      <div style={{ padding: '8px 0', fontSize: 11, color: 'var(--text-3)' }}>
        No validation results
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {results.map((r) => {
        const expanded = expandedId === r.request_id;
        const colors = statusColors[r.status] ?? statusColors.skipped;

        return (
          <div key={r.request_id}>
            <div
              onClick={() => setExpandedId(expanded ? null : r.request_id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 6px',
                borderRadius: 3,
                cursor: r.issues.length > 0 ? 'pointer' : 'default',
                background: expanded ? 'var(--bg-surface)' : 'transparent',
              }}
            >
              <span style={{ fontSize: 10, width: 12, textAlign: 'center', color: 'var(--text-2)' }}>
                {r.issues.length > 0 ? (expanded ? '\u25BE' : '\u25B8') : ' '}
              </span>
              <span
                style={{
                  flex: 1,
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-0)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {r.request_id}
              </span>
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  padding: '1px 6px',
                  borderRadius: 8,
                  background: colors.bg,
                  color: colors.fg,
                }}
              >
                {r.status}
              </span>
            </div>

            {expanded && r.issues.length > 0 && (
              <div style={{ paddingLeft: 24, paddingBottom: 4 }}>
                {r.issues.map((issue, i) => (
                  <IssueRow key={i} issue={issue} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function IssueRow({ issue }: { issue: ValidationIssue }) {
  const isError = issue.severity === 'error';
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 6,
        padding: '3px 0',
        fontSize: 11,
      }}
    >
      <span style={{ color: isError ? 'var(--red)' : 'var(--yellow)', flexShrink: 0 }}>
        {severityIcons[issue.severity]}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: 'var(--text-0)' }}>{issue.message}</div>
        {issue.path && (
          <div
            style={{
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-2)',
              marginTop: 1,
            }}
          >
            {issue.path}
          </div>
        )}
      </div>
    </div>
  );
}
