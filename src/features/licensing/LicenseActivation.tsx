import React, { useState } from 'react';
import { useLicenseStore } from '@/shared/stores';

export function LicenseActivation() {
  const { activateKey, activateEmail } = useLicenseStore();
  const [activeTab, setActiveTab] = useState<'key' | 'email'>('key');
  const [key, setKey] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleActivateKey = async () => {
    if (!key) return;
    setLoading(true);
    setMessage(null);
    try {
      await activateKey(key);
      setMessage({ type: 'success', text: 'License activated successfully' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message ?? 'Activation failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleCheckEmail = async () => {
    if (!email) return;
    setLoading(true);
    setMessage(null);
    try {
      await activateEmail(email);
      setMessage({ type: 'success', text: 'License activated successfully' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message ?? 'Activation failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
      {/* Tabs */}
      <div style={{ display: 'flex', gap: 0 }}>
        {(['key', 'email'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => { setActiveTab(tab); setMessage(null); }}
            style={{
              flex: 1,
              padding: '4px 0',
              fontSize: 11,
              fontWeight: 600,
              border: 'none',
              borderBottom: activeTab === tab ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'none',
              color: activeTab === tab ? 'var(--text-0)' : 'var(--text-2)',
              cursor: 'pointer',
              textTransform: 'capitalize',
            }}
          >
            {tab === 'key' ? 'License Key' : 'Email'}
          </button>
        ))}
      </div>

      {/* Key tab */}
      {activeTab === 'key' && (
        <div style={{ display: 'flex', gap: 4 }}>
          <input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            style={{ ...inputStyle, flex: 1 }}
          />
          <button
            onClick={handleActivateKey}
            disabled={!key || loading}
            style={activateBtnStyle}
          >
            {loading ? '...' : 'Activate'}
          </button>
        </div>
      )}

      {/* Email tab */}
      {activeTab === 'email' && (
        <div style={{ display: 'flex', gap: 4 }}>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            type="email"
            style={{ ...inputStyle, flex: 1 }}
          />
          <button
            onClick={handleCheckEmail}
            disabled={!email || loading}
            style={activateBtnStyle}
          >
            {loading ? '...' : 'Check Status'}
          </button>
        </div>
      )}

      {/* Message */}
      {message && (
        <div
          style={{
            fontSize: 11,
            padding: '4px 8px',
            borderRadius: 3,
            background: message.type === 'success' ? 'var(--green-soft)' : 'var(--red-soft)',
            color: message.type === 'success' ? 'var(--green)' : 'var(--red)',
          }}
        >
          {message.text}
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
  padding: '4px 6px',
};

const activateBtnStyle: React.CSSProperties = {
  padding: '4px 10px',
  fontSize: 11,
  fontWeight: 600,
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
  background: 'var(--accent)',
  color: '#fff',
};
