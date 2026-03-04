import { Moon, Sun, Monitor } from 'lucide-react'
import { useSettingsStore, useServerStore, useEndpointStore } from '@/shared/stores'
import type { Theme } from '@/shared/types'

const themeOrder: Theme[] = ['dark', 'light', 'system']
const themeIcon = { dark: Moon, light: Sun, system: Monitor } as const
const themeLabel = { dark: 'Dark', light: 'Light', system: 'System' } as const

export function StatusBar() {
  const theme = useSettingsStore((s) => s.settings?.theme ?? 'dark')
  const setTheme = useSettingsStore((s) => s.setTheme)
  const isRunning = useServerStore((s) => s.isRunning)
  const port = useServerStore((s) => s.port)
  const endpointCount = useEndpointStore((s) => s.endpoints.length)

  const Icon = themeIcon[theme]

  function cycleTheme() {
    const idx = themeOrder.indexOf(theme)
    const next = themeOrder[(idx + 1) % themeOrder.length]
    setTheme(next)
  }

  return (
    <div className="flex h-[26px] shrink-0 items-center justify-between border-t border-border bg-bg-surface px-3">
      <div className="flex items-center gap-1.5">
        <span
          className={`inline-block h-2 w-2 rounded-full ${isRunning ? 'bg-green' : 'bg-gray-500'}`}
          style={isRunning ? { animation: 'pulse 2s infinite' } : undefined}
        />
        <span className={`text-[11px] ${isRunning ? 'text-green' : 'text-text-2'}`}>
          {isRunning ? 'Running' : 'Stopped'}
        </span>
        {isRunning && port && (
          <span className="text-[11px] text-text-2">http://localhost:{port}</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="text-[11px] text-text-2">{endpointCount} endpoint{endpointCount !== 1 ? 's' : ''}</span>
        <button
          className="flex h-5 w-5 items-center justify-center rounded text-text-2 hover:bg-bg-hover hover:text-text-1"
          onClick={cycleTheme}
          aria-label={`Theme: ${themeLabel[theme]}`}
        >
          <Icon size={13} />
        </button>
      </div>
    </div>
  )
}
