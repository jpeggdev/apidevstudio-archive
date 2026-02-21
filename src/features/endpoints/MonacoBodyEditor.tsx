import Editor from '@monaco-editor/react'
import { useSettingsStore } from '@/shared/stores'

interface MonacoBodyEditorProps {
  value: string
  onChange: (value: string) => void
  language?: string
  height?: string
}

export function MonacoBodyEditor({
  value,
  onChange,
  language = 'json',
  height = '200px',
}: MonacoBodyEditorProps) {
  const theme = useSettingsStore((s) => s.settings?.theme)
  const resolvedTheme =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'vs-dark'
        : 'light'
      : theme === 'dark'
        ? 'vs-dark'
        : 'light'

  return (
    <div className="overflow-hidden rounded border border-border">
      <Editor
        height={height}
        language={language}
        value={value}
        theme={resolvedTheme}
        onChange={(v) => onChange(v ?? '')}
        options={{
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          lineNumbers: 'on',
          tabSize: 2,
          wordWrap: 'on',
          automaticLayout: true,
        }}
      />
    </div>
  )
}
