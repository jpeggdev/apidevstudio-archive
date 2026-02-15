import React, { useState } from 'react';
import { LicenseActivation } from './LicenseActivation';

type ProFeature = 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple_windows';

const featureDescriptions: Record<ProFeature, string> = {
  flows: 'Flow visualizer requires a Pro license',
  environments: 'Environment management requires a Pro license',
  contracts: 'Contract validation requires a Pro license',
  tunnels: 'Tunnel support requires a Pro license',
  multiple_windows: 'Multiple windows requires a Pro license',
};

interface UpgradePromptProps {
  feature: ProFeature;
}

export function UpgradePrompt({ feature }: UpgradePromptProps) {
  const [showActivation, setShowActivation] = useState(false);

  if (showActivation) {
    return (
      <div style={overlayStyle}>
        <div style={cardStyle}>
          <LicenseActivation />
          <button
            onClick={() => setShowActivation(false)}
            style={{ ...linkStyle, marginTop: 8 }}
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={overlayStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: 28, textAlign: 'center' }}>{'\uD83D\uDD12'}</div>
        <div
          style={{
            fontSize: 14,
            fontWeight: 700,
            color: 'var(--text-0)',
            textAlign: 'center',
          }}
        >
          Pro Feature
        </div>
        <div
          style={{
            fontSize: 12,
            color: 'var(--text-2)',
            textAlign: 'center',
            lineHeight: 1.4,
          }}
        >
          {featureDescriptions[feature]}
        </div>
        <button onClick={() => {}} style={upgradeBtnStyle}>
          Upgrade to Pro
        </button>
        <button onClick={() => setShowActivation(true)} style={linkStyle}>
          Enter License Key
        </button>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  background: 'var(--bg-inset)',
};

const cardStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 10,
  padding: 24,
  background: 'var(--bg-surface)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  maxWidth: 300,
};

const upgradeBtnStyle: React.CSSProperties = {
  padding: '7px 20px',
  fontSize: 12,
  fontWeight: 600,
  border: 'none',
  borderRadius: 4,
  cursor: 'pointer',
  background: 'var(--accent)',
  color: '#fff',
  marginTop: 4,
};

const linkStyle: React.CSSProperties = {
  fontSize: 11,
  color: 'var(--text-2)',
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  textDecoration: 'underline',
  padding: 0,
};
