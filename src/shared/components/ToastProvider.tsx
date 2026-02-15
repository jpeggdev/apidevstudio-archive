import React from 'react';
import { useToast } from '@/shared/hooks/useToast';

const typeBorderColor: Record<string, string> = {
  success: 'var(--green)',
  error: 'var(--red)',
  info: 'var(--accent)',
};

export function ToastProvider() {
  const toasts = useToast((s) => s.toasts);
  const dismiss = useToast((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 16,
        right: 16,
        zIndex: 50,
        display: 'flex',
        flexDirection: 'column-reverse',
        gap: 8,
      }}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          style={{
            background: 'var(--bg-raised)',
            border: '1px solid var(--border)',
            borderLeft: `4px solid ${typeBorderColor[toast.type] ?? 'var(--accent)'}`,
            borderRadius: 6,
            padding: '8px 12px',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            animation: 'fadeIn 0.15s ease',
          }}
        >
          <span style={{ flex: 1 }}>{toast.message}</span>
          <button
            onClick={() => dismiss(toast.id)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-2)',
              cursor: 'pointer',
              fontSize: 14,
              padding: 0,
              lineHeight: 1,
            }}
          >
            &times;
          </button>
        </div>
      ))}
    </div>
  );
}
