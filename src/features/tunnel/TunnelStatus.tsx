import React from 'react';
import { useTunnelStore } from '@/shared/stores';
import { PulseDot } from '@/shared/components/PulseDot';
import { CopyPill } from '@/shared/components/CopyPill';

export function TunnelStatus() {
  const info = useTunnelStore((s) => s.info);

  if (!info) return null;

  const truncatedUrl = info.public_url.length > 40
    ? info.public_url.slice(0, 40) + '...'
    : info.public_url;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-1)' }}>
      <PulseDot color="var(--green)" />
      <span>{info.provider} :{info.port}</span>
      <CopyPill text={truncatedUrl} />
    </div>
  );
}
