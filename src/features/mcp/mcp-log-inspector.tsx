import { useEffect, useRef, useMemo } from 'react'
import { Trash2 } from 'lucide-react'
import {
  ResizablePanel,
  ResizablePanelGroup,
  ResizableHandle,
} from '@/shared/components/ui/resizable'
import Editor, { loader, type Monaco } from '@monaco-editor/react'
import { useMcpStore } from '@/shared/stores/mcpStore'
import { useSettingsStore } from '@/shared/stores'
import type { McpLogEntry } from '@/services/tauri/mcp'

// --- Monaco theme (reuse pattern from MonacoBodyEditor) ---

const DARK_THEME = 'ads-dark'
const LIGHT_THEME = 'ads-light'

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function cssVarBare(name: string): string {
  return cssVar(name).replace('#', '')
}

function mix(a: string, b: string, t: number): string {
  const p = (h: string) => {
    const c = h.replace('#', '')
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]
  }
  const [r1, g1, b1] = p(a)
  const [r2, g2, b2] = p(b)
  const h = (v: number) => Math.round(v).toString(16).padStart(2, '0')
  return `#${h(r1 + (r2 - r1) * t)}${h(g1 + (g2 - g1) * t)}${h(b1 + (b2 - b1) * t)}`
}

function registerThemes(monaco: Monaco) {
  const bg = cssVar('--bg-base')
  const fg = cssVar('--text-1')
  const surface = cssVar('--bg-surface')
  const border = cssVar('--border')
  const accent = cssVar('--accent')
  const highlight = mix(bg, surface, 0.3)
  const selection = mix(bg, accent, 0.15)
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light'

  const rules = [
    { token: '', foreground: cssVarBare('--text-1') },
    { token: 'string.key.json', foreground: cssVarBare('--accent') },
    { token: 'string.value.json', foreground: cssVarBare('--green') },
    { token: 'number.json', foreground: cssVarBare('--yellow') },
    { token: 'keyword.json', foreground: cssVarBare('--red') },
    { token: 'delimiter', foreground: cssVarBare('--text-2') },
  ]

  const colors: Record<string, string> = {
    'editor.background': bg,
    'editor.foreground': fg,
    'editor.lineHighlightBackground': highlight,
    'editor.selectionBackground': selection,
    'editorLineNumber.foreground': cssVar('--text-3'),
    'editorCursor.foreground': accent,
    'editorWidget.background': bg,
    'editorWidget.border': border,
    'editorGutter.background': bg,
    'scrollbarSlider.background': border + '80',
    'scrollbarSlider.hoverBackground': mix(border, fg, 0.2) + '80',
  }

  monaco.editor.defineTheme(isDark ? DARK_THEME : LIGHT_THEME, {
    base: isDark ? 'vs-dark' : 'vs',
    inherit: true,
    rules,
    colors,
  })
}

let monacoRef: Monaco | null = null
loader
  .init()
  .then((m) => {
    monacoRef = m
    registerThemes(m)
  })
  .catch(() => {})

// --- Helpers ---

function getLogMessage(entry: McpLogEntry): string {
  if (entry.result.type === 'error') {
    return entry.result.message ?? 'Error'
  }
  return entry.result.summary ?? ''
}

function isLifecycle(tool: string): boolean {
  return tool.startsWith('[')
}

function getToolColor(entry: McpLogEntry): string {
  if (entry.result.type === 'error') return 'text-red'
  if (isLifecycle(entry.tool)) return 'text-blue'
  return 'text-green'
}

function getResultIndicator(entry: McpLogEntry): string {
  return entry.result.type === 'error' ? '✗' : '✓'
}

/** Recursively parse stringified JSON values into real objects */
function deepParseJson(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        return deepParseJson(JSON.parse(trimmed))
      } catch {
        return value
      }
    }
    return value
  }
  if (Array.isArray(value)) {
    return value.map(deepParseJson)
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      out[k] = deepParseJson(v)
    }
    return out
  }
  return value
}

function buildPayload(entry: McpLogEntry): object {
  return deepParseJson({
    id: entry.id,
    timestamp: entry.timestamp,
    tool: entry.tool,
    client_id: entry.client_id,
    duration_ms: entry.duration_ms,
    result: entry.result,
    ...(entry.params ? { params: entry.params } : {}),
  }) as object
}

// --- Component ---

export function McpLogInspector() {
  const logs = useMcpStore((s) => s.logs)
  const loadLogs = useMcpStore((s) => s.loadLogs)
  const clearLogs = useMcpStore((s) => s.clearLogs)
  const selectedLogId = useMcpStore((s) => s.selectedLogId)
  const selectLog = useMcpStore((s) => s.selectLog)
  const scrollRef = useRef<HTMLDivElement>(null)

  const selectedEntry = useMemo(
    () => logs.find((l) => l.id === selectedLogId) ?? null,
    [logs, selectedLogId],
  )

  const editorValue = useMemo(() => {
    if (!selectedEntry) return ''
    return JSON.stringify(buildPayload(selectedEntry), null, 2)
  }, [selectedEntry])

  // Theme
  const themeMode = useSettingsStore((s) => s.settings?.theme)
  const darkScheme = useSettingsStore((s) => s.settings?.dark_color_scheme)
  const lightScheme = useSettingsStore((s) => s.settings?.light_color_scheme)

  const isDark =
    themeMode === 'light'
      ? false
      : themeMode === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
        : true
  const monacoTheme = isDark ? DARK_THEME : LIGHT_THEME

  useEffect(() => {
    if (!monacoRef) return
    requestAnimationFrame(() => {
      registerThemes(monacoRef!)
      monacoRef!.editor.setTheme(monacoTheme)
    })
  }, [darkScheme, lightScheme, themeMode, monacoTheme])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  // Auto-scroll to bottom when new logs arrive (only if not viewing a selected entry)
  useEffect(() => {
    if (!selectedLogId) {
      const el = scrollRef.current
      if (el) el.scrollTop = el.scrollHeight
    }
  }, [logs.length, selectedLogId])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
        <span className="text-[13px] text-text-2">
          {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
        </span>
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={clearLogs}
            className="flex items-center justify-center rounded p-1 text-text-2 hover:bg-bg-hover hover:text-text-0"
            aria-label="Clear logs"
          >
            <Trash2 size={12} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <ResizablePanelGroup orientation="vertical">
          <ResizablePanel defaultSize={selectedEntry ? 50 : 100} minSize={20}>
            <div
              ref={scrollRef}
              className="h-full overflow-y-auto p-2 font-mono text-[12px] leading-[18px]"
            >
              {logs.length === 0 ? (
                <div className="p-4 text-center text-[13px] text-text-2">No logs</div>
              ) : (
                logs.map((entry) => (
                  <div
                    key={entry.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectLog(entry.id === selectedLogId ? null : entry.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ')
                        selectLog(entry.id === selectedLogId ? null : entry.id)
                    }}
                    className={`flex cursor-pointer items-baseline gap-2 rounded px-1 py-px ${
                      entry.id === selectedLogId
                        ? 'bg-accent/15 text-text-0'
                        : 'hover:bg-bg-hover'
                    }`}
                  >
                    <span className="shrink-0 text-text-3">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </span>
                    <span className={`shrink-0 ${getToolColor(entry)}`}>{entry.tool}</span>
                    <span className="min-w-0 flex-1 truncate text-text-2">
                      {getLogMessage(entry)}
                    </span>
                    {entry.duration_ms > 0 && (
                      <span className="shrink-0 text-text-3">{entry.duration_ms}ms</span>
                    )}
                    <span
                      className={`shrink-0 ${entry.result.type === 'error' ? 'text-red' : 'text-green'}`}
                    >
                      {getResultIndicator(entry)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </ResizablePanel>

          {selectedEntry && (
            <>
              <ResizableHandle />
              <ResizablePanel defaultSize={50} minSize={20}>
                <div className="flex h-full flex-col">
                  <div className="flex items-center border-b border-border px-3 py-1">
                    <span className="text-[12px] font-medium text-text-1">
                      {selectedEntry.tool}
                    </span>
                    <span className="ml-2 text-[12px] text-text-3">
                      {new Date(selectedEntry.timestamp).toLocaleString()}
                    </span>
                    {selectedEntry.duration_ms > 0 && (
                      <span className="ml-2 text-[12px] text-text-3">
                        {selectedEntry.duration_ms}ms
                      </span>
                    )}
                  </div>
                  <div className="min-h-0 flex-1">
                    <Editor
                      height="100%"
                      language="json"
                      value={editorValue}
                      theme={monacoTheme}
                      beforeMount={registerThemes}
                      options={{
                        readOnly: true,
                        minimap: { enabled: false },
                        scrollBeyondLastLine: false,
                        fontSize: 13,
                        lineNumbers: 'off',
                        tabSize: 2,
                        wordWrap: 'on',
                        automaticLayout: true,
                        domReadOnly: true,
                        renderLineHighlight: 'none',
                        folding: true,
                        guides: { indentation: true },
                      }}
                    />
                  </div>
                </div>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>
    </div>
  )
}
