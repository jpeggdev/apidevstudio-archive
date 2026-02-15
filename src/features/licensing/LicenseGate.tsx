import React from 'react';
import { useLicenseStore } from '@/shared/stores';
import { UpgradePrompt } from './UpgradePrompt';

type ProFeature = 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple_windows';

interface LicenseGateProps {
  feature: ProFeature;
  children: React.ReactNode;
}

export function LicenseGate({ feature, children }: LicenseGateProps) {
  const canUse = useLicenseStore((s) => s.canUse);
  if (canUse(feature)) return <>{children}</>;
  return <UpgradePrompt feature={feature} />;
}
