import React from 'react';

export function SettingsRow({ label, description, children }: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '8px 0', minHeight: 32,
    }}>
      <div>
        <div style={{ fontSize: 12, color: 'var(--text-0)' }}>{label}</div>
        {description && (
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>{description}</div>
        )}
      </div>
      {children}
    </div>
  );
}
