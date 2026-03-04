import { useSettingsStore } from '@/shared/stores'
import { Switch } from '@/shared/components/ui/switch'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { LicensePanel } from '@/features/licensing/LicensePanel'
import { ErrorReportsPanel } from './ErrorReportsPanel'
import type { Theme, McpLoggingMode } from '@/shared/types'

export function SettingsPanel() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setTheme = useSettingsStore((s) => s.setTheme)

  if (!settings) return null

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-6 p-6">
        <h2 className="text-[14px] font-semibold text-text-0">Settings</h2>

        <SettingsGroup title="Appearance">
          <SettingsRow
            label="Theme"
            description="Choose the application color theme"
          >
            <Select value={settings.theme} onValueChange={(v) => setTheme(v as Theme)}>
              <SelectTrigger className="w-32 h-8 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow
            label="Animations"
            description="Enable UI transition animations"
          >
            <Switch
              size="sm"
              checked={settings.animations_enabled}
              onCheckedChange={(v) => update({ animations_enabled: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Scrollbar visibility"
            description="Always show scrollbars instead of auto-hiding"
          >
            <Switch
              size="sm"
              checked={settings.scrollbar_always_visible}
              onCheckedChange={(v) => update({ scrollbar_always_visible: v })}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="General">
          <SettingsRow
            label="Confirm before delete"
            description="Show a confirmation dialog before deleting items"
          >
            <Switch
              size="sm"
              checked={settings.confirm_before_delete}
              onCheckedChange={(v) => update({ confirm_before_delete: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Close to tray"
            description="Minimize to system tray instead of quitting"
          >
            <Switch
              size="sm"
              checked={settings.close_to_tray}
              onCheckedChange={(v) => update({ close_to_tray: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Minimize on start"
            description="Start the app minimized to system tray"
          >
            <Switch
              size="sm"
              checked={settings.minimize_on_start}
              onCheckedChange={(v) => update({ minimize_on_start: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Start on boot"
            description="Launch automatically when you log in"
          >
            <Switch
              size="sm"
              checked={settings.start_on_boot}
              onCheckedChange={(v) => {
                import('@/services/tauri').then(({ settingsCommands }) => {
                  settingsCommands.setStartOnBoot(v)
                })
              }}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="Server">
          <SettingsRow
            label="Default port"
            description="Default port for new projects (1-65535)"
          >
            <Input
              type="number"
              value={settings.default_port}
              onChange={(e) => update({ default_port: Number(e.target.value) })}
              className="h-8 w-24 text-[12px]"
              min={1}
              max={65535}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="Updates">
          <SettingsRow
            label="Check on launch"
            description="Check for updates when the app starts"
          >
            <Switch
              size="sm"
              checked={settings.check_updates_on_launch}
              onCheckedChange={(v) => update({ check_updates_on_launch: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Auto-download"
            description="Download updates automatically in the background"
          >
            <Switch
              size="sm"
              checked={settings.auto_download_updates}
              onCheckedChange={(v) => update({ auto_download_updates: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Auto-install"
            description="Install updates automatically when downloaded"
          >
            <Switch
              size="sm"
              checked={settings.auto_install_updates}
              onCheckedChange={(v) => update({ auto_install_updates: v })}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="MCP Server">
          <SettingsRow
            label="Port"
            description="Port for the MCP server (1-65535)"
          >
            <Input
              type="number"
              value={settings.mcp_port}
              onChange={(e) => update({ mcp_port: Number(e.target.value) })}
              className="h-8 w-24 text-[12px]"
              min={1}
              max={65535}
            />
          </SettingsRow>
          <SettingsRow
            label="Auto-start"
            description="Start MCP server when the app launches"
          >
            <Switch
              size="sm"
              checked={settings.mcp_auto_start}
              onCheckedChange={(v) => update({ mcp_auto_start: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Logging mode"
            description="How MCP server logs are handled"
          >
            <Select
              value={settings.mcp_logging_mode}
              onValueChange={(v) => update({ mcp_logging_mode: v as McpLoggingMode })}
            >
              <SelectTrigger className="w-32 h-8 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Off</SelectItem>
                <SelectItem value="rolling">Rolling</SelectItem>
                <SelectItem value="persist">Persist</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="License">
          <LicensePanel />
        </SettingsGroup>

        <SettingsGroup title="Developer">
          <SettingsRow
            label="Developer mode"
            description="Enable developer tools and debug features"
          >
            <Switch
              size="sm"
              checked={settings.developer_mode}
              onCheckedChange={(v) => update({ developer_mode: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Error reporting"
            description="Send anonymous crash reports to help improve the app"
          >
            <Switch
              size="sm"
              checked={settings.error_reporting_enabled}
              onCheckedChange={(v) => update({ error_reporting_enabled: v })}
            />
          </SettingsRow>
          <ErrorReportsPanel />
        </SettingsGroup>
      </div>
    </div>
  )
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-[12px] font-semibold uppercase text-text-2">{title}</h3>
      <div className="space-y-1 rounded border border-border p-3">{children}</div>
    </div>
  )
}

function SettingsRow({
  label,
  description,
  children,
}: {
  label: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <div className="text-[12px] text-text-1">{label}</div>
        {description && (
          <div className="text-[11px] text-text-2">{description}</div>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
