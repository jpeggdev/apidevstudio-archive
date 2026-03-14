import { useSettingsStore, useUiStore } from '@/shared/stores'
import { Switch } from '@/shared/components/ui/switch'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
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
import { useState, useCallback, useRef } from 'react'
import { Minus, Plus } from 'lucide-react'
import { ColorSchemePreview } from './ColorSchemePreview'
import { validateNativeTheme, injectCustomThemeCSS } from '@/shared/lib/theme-import'
import { convertVSCodeTheme } from '@/shared/lib/vscode-theme-adapter'
import { open } from '@tauri-apps/plugin-dialog'
import { readTextFile } from '@tauri-apps/plugin-fs'

const DARK_SCHEMES = [
  { value: 'nord', label: 'Nord' },
  { value: 'deep-navy', label: 'Deep Navy' },
  { value: 'prismic-teal', label: 'Prismic Teal' },
  { value: 'charcoal-lime', label: 'Charcoal Lime' },
  { value: 'deep-ocean-mint', label: 'Deep Ocean Mint' },
  { value: 'twilight-purple', label: 'Twilight Purple' },
  { value: 'catppuccin-mocha', label: 'Catppuccin Mocha' },
  { value: 'dracula', label: 'Dracula' },
  { value: 'tokyo-night', label: 'Tokyo Night' },
  { value: 'one-dark', label: 'One Dark' },
  { value: 'gruvbox-dark', label: 'Gruvbox Dark' },
  { value: 'solarized-dark', label: 'Solarized Dark' },
  { value: 'rose-pine', label: 'Rosé Pine' },
  { value: 'rose-pine-moon', label: 'Rosé Pine Moon' },
  { value: 'kanagawa', label: 'Kanagawa Wave' },
  { value: 'everforest-dark', label: 'Everforest Dark' },
  { value: 'ayu-dark', label: 'Ayu Dark' },
  { value: 'ayu-mirage', label: 'Ayu Mirage' },
  { value: 'moonlight', label: 'Moonlight' },
  { value: 'palenight', label: 'Palenight' },
  { value: 'github-dark', label: 'GitHub Dark' },
] as const

const LIGHT_SCHEMES = [
  { value: 'warm-sand', label: 'Warm Sand' },
  { value: 'cool-grey', label: 'Cool Grey' },
  { value: 'terracotta-olive', label: 'Terracotta & Olive' },
  { value: 'cool-blue', label: 'Cool Blue' },
  { value: 'catppuccin-latte', label: 'Catppuccin Latte' },
  { value: 'solarized-light', label: 'Solarized Light' },
  { value: 'rose-pine-dawn', label: 'Rosé Pine Dawn' },
  { value: 'gruvbox-light', label: 'Gruvbox Light' },
  { value: 'everforest-light', label: 'Everforest Light' },
  { value: 'github-light', label: 'GitHub Light' },
  { value: 'ayu-light', label: 'Ayu Light' },
  { value: 'one-light', label: 'One Light' },
  { value: 'tokyo-night-light', label: 'Tokyo Night Light' },
  { value: 'sepia', label: 'Sepia' },
  { value: 'paper', label: 'Paper' },
  { value: 'ivory', label: 'Ivory' },
  { value: 'blush', label: 'Blush' },
  { value: 'mint-cream', label: 'Mint Cream' },
  { value: 'lavender-mist', label: 'Lavender Mist' },
  { value: 'arctic', label: 'Arctic' },
  { value: 'peach', label: 'Peach' },
  { value: 'slate', label: 'Slate' },
  { value: 'zinc', label: 'Zinc' },
  { value: 'sand-dollar', label: 'Sand Dollar' },
] as const

export function SettingsPanel() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setStartOnBoot = useSettingsStore((s) => s.setStartOnBoot)
  const setTheme = useSettingsStore((s) => s.setTheme)
  const setColorScheme = useSettingsStore((s) => s.setColorScheme)
  const zoomLevel = useUiStore((s) => s.zoomLevel)
  const zoomIn = useUiStore((s) => s.zoomIn)
  const zoomOut = useUiStore((s) => s.zoomOut)
  const resetZoom = useUiStore((s) => s.resetZoom)
  const [customDarkSchemes, setCustomDarkSchemes] = useState<Array<{ value: string; label: string }>>([])
  const [customLightSchemes, setCustomLightSchemes] = useState<Array<{ value: string; label: string }>>([])
  const [importError, setImportError] = useState<string | null>(null)
  const [batteryAvailable] = useState(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<unknown> }
    return !!nav.getBattery
  })

  async function handleImportTheme() {
    setImportError(null)
    try {
      const path = await open({
        filters: [{ name: 'Theme', extensions: ['json'] }],
        multiple: false,
      })
      if (!path) return

      const content = await readTextFile(path)
      const parsed = JSON.parse(content)

      let result = validateNativeTheme(parsed)
      if ('errors' in result) {
        result = convertVSCodeTheme(parsed)
      }

      if ('errors' in result) {
        setImportError(result.errors[0])
        return
      }

      const { theme } = result
      const id = `custom-${Date.now()}`
      injectCustomThemeCSS(id, theme)

      const item = { value: id, label: theme.name }
      if (theme.type === 'dark') {
        setCustomDarkSchemes((prev) => [...prev, item])
      } else {
        setCustomLightSchemes((prev) => [...prev, item])
      }

      setColorScheme(theme.type, id)
    } catch {
      setImportError('Failed to read or parse theme file')
    }
  }

  const containerRef = useRef<HTMLDivElement>(null)
  const [settingsWidth, setSettingsWidth] = useState(480)
  const dragging = useRef(false)

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault()
    dragging.current = true
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const min = rect.width * 0.05
    const max = rect.width * 0.95
    setSettingsWidth(Math.max(min, Math.min(max, x)))
  }, [])

  const onPointerUp = useCallback(() => {
    dragging.current = false
  }, [])

  if (!settings) return null

  return (
    <div ref={containerRef} className="flex h-full">
      <div className="h-full shrink-0 overflow-y-auto p-6" style={{ width: settingsWidth }}>
        <div className="space-y-6">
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
            label="Dark color scheme"
            description="Color palette used in dark mode"
          >
            <Select
              value={settings.dark_color_scheme ?? 'nord'}
              onValueChange={(v) => setColorScheme('dark', v)}
            >
              <SelectTrigger className="w-48 h-8 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DARK_SCHEMES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
                {customDarkSchemes.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow
            label="Light color scheme"
            description="Color palette used in light mode"
          >
            <Select
              value={settings.light_color_scheme ?? 'warm-sand'}
              onValueChange={(v) => setColorScheme('light', v)}
            >
              <SelectTrigger className="w-48 h-8 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LIGHT_SCHEMES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
                {customLightSchemes.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow
            label="Import theme..."
            description="Load a custom color scheme from a JSON file"
          >
            <div className="flex flex-col items-end gap-1">
              <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={handleImportTheme}>
                Browse...
              </Button>
              {importError && (
                <span className="text-[13px] text-red">{importError}</span>
              )}
            </div>
          </SettingsRow>
          <SettingsRow
            label="Zoom"
            description="Scale the entire UI (Ctrl+=/Ctrl+-/Ctrl+0)"
          >
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="h-7 w-7" onClick={zoomOut} aria-label="Zoom out">
                <Minus size={14} />
              </Button>
              <Button
                variant="ghost"
                className="h-7 min-w-[48px] text-[12px]"
                onClick={resetZoom}
                aria-label="Reset zoom"
              >
                {Math.round(zoomLevel * 100)}%
              </Button>
              <Button variant="outline" size="icon" className="h-7 w-7" onClick={zoomIn} aria-label="Zoom in">
                <Plus size={14} />
              </Button>
            </div>
          </SettingsRow>
          <SettingsRow
            label="Adaptive time"
            description="Shift color temperature based on time of day"
          >
            <Switch
              size="sm"
              checked={settings.adaptive_time_enabled}
              onCheckedChange={(v) => update({ adaptive_time_enabled: v })}
            />
          </SettingsRow>
          {batteryAvailable && (
            <SettingsRow
              label="Battery saver"
              description="Dim the display when running on battery"
            >
              <Switch
                size="sm"
                checked={settings.adaptive_battery_enabled}
                onCheckedChange={(v) => update({ adaptive_battery_enabled: v })}
              />
            </SettingsRow>
          )}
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
              onCheckedChange={setStartOnBoot}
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
      <div
        className="relative h-full w-px shrink-0 cursor-col-resize bg-border after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      />
      <div className="h-full min-w-0 flex-1 overflow-y-auto p-6">
        <ColorSchemePreview />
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
          <div className="text-[13px] text-text-2">{description}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </div>
  )
}
