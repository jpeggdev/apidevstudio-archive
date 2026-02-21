import { Plus, Trash2 } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'

interface HeadersEditorProps {
  headers: Record<string, string>
  onChange: (headers: Record<string, string>) => void
}

export function HeadersEditor({ headers, onChange }: HeadersEditorProps) {
  const entries = Object.entries(headers)

  const updateKey = (oldKey: string, newKey: string) => {
    const updated: Record<string, string> = {}
    for (const [k, v] of Object.entries(headers)) {
      updated[k === oldKey ? newKey : k] = v
    }
    onChange(updated)
  }

  const updateValue = (key: string, value: string) => {
    onChange({ ...headers, [key]: value })
  }

  const addHeader = () => {
    onChange({ ...headers, '': '' })
  }

  const removeHeader = (key: string) => {
    const { [key]: _, ...rest } = headers
    onChange(rest)
  }

  return (
    <div className="space-y-1">
      {entries.map(([key, value], i) => (
        <div key={i} className="flex items-center gap-1">
          <Input
            className="h-7 text-xs flex-1"
            placeholder="Header name"
            value={key}
            onChange={(e) => updateKey(key, e.target.value)}
          />
          <Input
            className="h-7 text-xs flex-1"
            placeholder="Value"
            value={value}
            onChange={(e) => updateValue(key, e.target.value)}
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-text-3 hover:text-red-500"
            onClick={() => removeHeader(key)}
            aria-label="Remove header"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className="h-7 text-xs text-text-2"
        onClick={addHeader}
      >
        <Plus size={14} className="mr-1" />
        Add header
      </Button>
    </div>
  )
}
