import React from 'react';
import { Titlebar } from '@/shared/components/Titlebar';
import { StatusBar } from '@/shared/components/StatusBar';
import { ActivityRail } from '@/features/sidebar/ActivityRail';
import { Sidebar } from '@/features/sidebar/Sidebar';
import { TilingContainer } from '@/shared/tiling/TilingContainer';

export function AppShell() {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: '38px 1fr 26px',
        gridTemplateColumns: '48px 220px 1fr',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
      }}
    >
      <div style={{ gridColumn: '1 / -1' }}>
        <Titlebar />
      </div>

      <ActivityRail />

      <Sidebar />

      <div style={{ background: 'var(--bg-base)', overflow: 'hidden', minHeight: 0 }}>
        <TilingContainer />
      </div>

      <div style={{ gridColumn: '1 / -1' }}>
        <StatusBar />
      </div>
    </div>
  );
}
