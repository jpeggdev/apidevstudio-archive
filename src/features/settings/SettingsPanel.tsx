import { useSettingsStore } from '@/shared/stores'
import type { Theme } from '@/shared/types'

export function SettingsPanel() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setTheme = useSettingsStore((s) => s.setTheme)

  if (!settings) return null

  return (
    <div className="h-full overflow-y-auto p-4 space-y-6">
      <h2 className="text-[14px] font-semibold text-text-0">Settings</h2>

      <SettingsGroup title="Appearance">
        <SettingsRow label="Theme">
          <select
            value={settings.theme}
            onChange={(e) => setTheme(e.target.value as Theme)}
            className="rounded border border-border bg-bg-raised px-2 py-1 text-[12px] text-text-0"
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="system">System</option>
          </select>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Server">
        <SettingsRow label="Default Port">
          <input
            type="number"
            value={settings.default_port}
            onChange={(e) => update({ default_port: Number(e.target.value) })}
            className="w-24 rounded border border-border bg-bg-raised px-2 py-1 text-[12px] text-text-0"
            min={1}
            max={65535}
          />
        </SettingsRow>
        <SettingsRow label="Close to System Tray">
          <input
            type="checkbox"
            checked={settings.close_to_tray}
            onChange={(e) => update({ close_to_tray: e.target.checked })}
            className="accent-accent"
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="MCP Server">
        <SettingsRow label="Port">
          <input
            type="number"
            value={settings.mcp_port}
            onChange={(e) => update({ mcp_port: Number(e.target.value) })}
            className="w-24 rounded border border-border bg-bg-raised px-2 py-1 text-[12px] text-text-0"
            min={1}
            max={65535}
          />
        </SettingsRow>
        <SettingsRow label="Auto-start">
          <input
            type="checkbox"
            checked={settings.mcp_auto_start}
            onChange={(e) => update({ mcp_auto_start: e.target.checked })}
            className="accent-accent"
          />
        </SettingsRow>
        <SettingsRow label="Logging">
          <select
            value={settings.mcp_logging_mode}
            onChange={(e) => update({ mcp_logging_mode: e.target.value as 'off' | 'rolling' | 'persist' })}
            className="rounded border border-border bg-bg-raised px-2 py-1 text-[12px] text-text-0"
          >
            <option value="off">Off</option>
            <option value="rolling">Rolling</option>
            <option value="persist">Persist</option>
          </select>
        </SettingsRow>
      </SettingsGroup>
    </div>
  )
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-[12px] font-semibold uppercase text-text-2">{title}</h3>
      <div className="space-y-2 rounded border border-border p-3">{children}</div>
    </div>
  )
}

function SettingsRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[12px] text-text-1">{label}</span>
      {children}
    </div>
  )
}
