import React, { useState, useEffect, useRef } from 'react';
import { useSettingsStore } from '@/shared/stores';

export function AboutSection() {
  const update = useSettingsStore((s) => s.update);
  const [version, setVersion] = useState('1.0.0');
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { getVersion } = await import('@tauri-apps/api/app');
        const v = await getVersion();
        if (!cancelled) setVersion(v);
      } catch {
        // Tauri not available, keep placeholder
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleVersionClick = () => {
    clickCountRef.current += 1;
    if (clickTimerRef.current) clearTimeout(clickTimerRef.current);

    if (clickCountRef.current >= 3) {
      clickCountRef.current = 0;
      update({ developer_mode: true });
      return;
    }

    clickTimerRef.current = setTimeout(() => {
      clickCountRef.current = 0;
    }, 500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-0)' }}>
        API Dev Studio
      </div>
      <div
        style={{ fontSize: 12, color: 'var(--text-1)', cursor: 'default', userSelect: 'none' }}
        onClick={handleVersionClick}
      >
        Version {version}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-2)' }}>
        Copyright {new Date().getFullYear()} API Dev Studio. All rights reserved.
      </div>
      <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
        <a href="https://apidevstudio.com" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
          Website
        </a>
        <a href="https://docs.apidevstudio.com" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
          Documentation
        </a>
        <a href="https://github.com/apidevstudio" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
          GitHub
        </a>
      </div>
    </div>
  );
}
