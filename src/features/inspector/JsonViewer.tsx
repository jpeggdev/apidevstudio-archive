import { useState, useCallback } from 'react'
import { ChevronRight, ChevronDown } from 'lucide-react'

interface JsonViewerProps {
  data: unknown
  collapsed?: boolean
}

export function JsonViewer({ data, collapsed = false }: JsonViewerProps) {
  const parsed = typeof data === 'string' ? tryParse(data) : data

  if (parsed === undefined || parsed === null) {
    return <span className="font-mono text-[12px] text-text-2">null</span>
  }

  if (typeof parsed !== 'object') {
    return <span className="font-mono text-[12px]">{formatPrimitive(parsed)}</span>
  }

  return <JsonNode value={parsed} defaultCollapsed={collapsed} depth={0} />
}

function JsonNode({ value, defaultCollapsed, depth }: { value: object; defaultCollapsed: boolean; depth: number }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed || depth > 2)
  const toggle = useCallback(() => setCollapsed((c) => !c), [])

  const isArray = Array.isArray(value)
  const entries = Object.entries(value)
  const bracket = isArray ? ['[', ']'] : ['{', '}']

  if (entries.length === 0) {
    return <span className="font-mono text-[12px] text-text-2">{bracket[0]}{bracket[1]}</span>
  }

  return (
    <div className="font-mono text-[12px]">
      <button onClick={toggle} className="inline-flex items-center text-text-2 hover:text-text-1">
        {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
        <span className="text-text-2">
          {bracket[0]}{collapsed && <span className="text-text-2"> {entries.length} items {bracket[1]}</span>}
        </span>
      </button>
      {!collapsed && (
        <div className="ml-4 border-l border-border pl-2">
          {entries.map(([key, val]) => (
            <div key={key} className="py-px">
              <span className="text-accent">{isArray ? '' : `"${key}"`}{isArray ? '' : ': '}</span>
              {typeof val === 'object' && val !== null ? (
                <JsonNode value={val} defaultCollapsed={depth > 1} depth={depth + 1} />
              ) : (
                <span>{formatPrimitive(val)}</span>
              )}
            </div>
          ))}
          <span className="text-text-2">{bracket[1]}</span>
        </div>
      )}
    </div>
  )
}

function formatPrimitive(value: unknown): string {
  if (typeof value === 'string') return `"${value}"`
  if (typeof value === 'boolean') return String(value)
  if (typeof value === 'number') return String(value)
  if (value === null) return 'null'
  return String(value)
}

function tryParse(str: string): unknown {
  try {
    return JSON.parse(str)
  } catch {
    return str
  }
}
