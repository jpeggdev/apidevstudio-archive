import { useState } from 'react'
import { Crown, Key, XCircle } from 'lucide-react'
import { useLicenseStore } from '@/shared/stores/licenseStore'

export function LicensePanel() {
  const tier = useLicenseStore((s) => s.tier)
  const limits = useLicenseStore((s) => s.limits)
  const machineId = useLicenseStore((s) => s.machineId)
  const activateKey = useLicenseStore((s) => s.activateKey)
  const clear = useLicenseStore((s) => s.clear)
  const [key, setKey] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [activating, setActivating] = useState(false)
  const [deactivating, setDeactivating] = useState(false)

  async function handleActivate() {
    if (!key.trim()) return
    setActivating(true)
    try {
      const msg = await activateKey(key.trim())
      setMessage(msg)
      setKey('')
    } catch (e) {
      setMessage(`Error: ${e instanceof Error ? e.message : String(e)}`)
    }
    setActivating(false)
  }

  async function handleDeactivate() {
    setDeactivating(true)
    try {
      await clear()
      setMessage('License deactivated.')
    } catch (e) {
      setMessage(`Error: ${e instanceof Error ? e.message : String(e)}`)
    }
    setDeactivating(false)
  }

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-2">
        <Crown size={16} className={tier === 'pro' ? 'text-yellow' : 'text-text-2'} />
        <span className="text-[13px] font-semibold text-text-0">
          {tier === 'pro' ? 'Pro' : 'Free'} Plan
        </span>
      </div>

      {tier === 'free' && (
        <div className="space-y-2 rounded border border-border p-3">
          <div className="text-[13px] text-text-2 space-y-1">
            <div>Projects: {limits.maxProjects ?? 'unlimited'}</div>
            <div>Endpoints: {limits.maxEndpoints ?? 'unlimited'}/project</div>
            <div>Request history: {limits.maxRequests ?? 'unlimited'}</div>
          </div>
        </div>
      )}

      {tier === 'pro' && (
        <div className="space-y-2">
          <div className="rounded border border-green/30 bg-green/5 px-3 py-2 text-[12px] text-green">
            All Pro features unlocked
          </div>
          <button
            onClick={handleDeactivate}
            disabled={deactivating}
            className="flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-[12px] text-text-2 hover:border-red/50 hover:text-red disabled:opacity-50"
          >
            <XCircle size={12} />
            {deactivating ? 'Deactivating...' : 'Deactivate License'}
          </button>
        </div>
      )}

      {tier === 'free' && (
        <div className="space-y-2">
          <label className="text-[12px] text-text-1">Activate License Key</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Key size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-2" />
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Enter license key..."
                className="w-full rounded border border-border bg-bg-raised py-1.5 pl-7 pr-2 text-[12px] text-text-0 placeholder:text-text-2 focus:border-accent focus:outline-none"
                spellCheck={false}
              />
            </div>
            <button
              onClick={handleActivate}
              disabled={!key.trim() || activating}
              className="rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              Activate
            </button>
          </div>
        </div>
      )}

      {message && (
        <p className="text-[13px] text-text-1">{message}</p>
      )}

      {machineId && (
        <div className="text-[12px] text-text-2">
          Machine ID: <span className="font-mono">{machineId.slice(0, 16)}...</span>
        </div>
      )}
    </div>
  )
}
