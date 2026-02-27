import { Fragment } from 'react'

interface JsonViewerProps {
  data: unknown
}

export function JsonViewer({ data }: JsonViewerProps) {
  const parsed = typeof data === 'string' ? tryParse(data) : data

  if (parsed === undefined || parsed === null) {
    return <pre className="rounded-md bg-bg-inset p-3 font-mono text-[12px] text-text-2">null</pre>
  }

  if (typeof parsed !== 'object') {
    return (
      <pre className="rounded-md bg-bg-inset p-3 font-mono text-[12px]">
        <Primitive value={parsed} />
      </pre>
    )
  }

  return (
    <pre className="overflow-x-auto rounded-md bg-bg-inset p-3 font-mono text-[12px] leading-[1.7] text-text-1">
      <code><Value value={parsed} depth={0} isLast /></code>
    </pre>
  )
}

function Value({ value, depth, isLast }: { value: unknown; depth: number; isLast: boolean }) {
  const comma = isLast ? '' : ','

  if (value === null) return <><span className="text-text-2">null</span>{comma}</>
  if (typeof value === 'string') return <><span className="text-green">&quot;{value}&quot;</span>{comma}</>
  if (typeof value === 'number') return <><span className="text-yellow">{value}</span>{comma}</>
  if (typeof value === 'boolean') return <><span className="text-purple">{String(value)}</span>{comma}</>

  const isArray = Array.isArray(value)
  const entries = Object.entries(value as Record<string, unknown>)
  const open = isArray ? '[' : '{'
  const close = isArray ? ']' : '}'
  const indent = '  '.repeat(depth + 1)
  const closingIndent = '  '.repeat(depth)

  if (entries.length === 0) {
    return <>{open}{close}{comma}</>
  }

  return (
    <>
      {open}{'\n'}
      {entries.map(([key, val], i) => {
        const last = i === entries.length - 1
        return (
          <Fragment key={key}>
            {indent}
            {!isArray && <><span className="text-accent">&quot;{key}&quot;</span>{': '}</>}
            <Value value={val} depth={depth + 1} isLast={last} />
            {'\n'}
          </Fragment>
        )
      })}
      {closingIndent}{close}{comma}
    </>
  )
}

function Primitive({ value }: { value: unknown }) {
  if (typeof value === 'string') return <span className="text-green">&quot;{value}&quot;</span>
  if (typeof value === 'number') return <span className="text-yellow">{value}</span>
  if (typeof value === 'boolean') return <span className="text-purple">{String(value)}</span>
  return <span className="text-text-2">{String(value)}</span>
}

function tryParse(str: string): unknown {
  try {
    return JSON.parse(str)
  } catch {
    return str
  }
}
