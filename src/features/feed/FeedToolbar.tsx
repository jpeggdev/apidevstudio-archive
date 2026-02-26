import { Search, Trash2 } from 'lucide-react'
import { useFeedStore, useProjectStore, useServerStore } from '@/shared/stores'

type EndpointTypeFilter = 'mock' | 'proxy' | 'webhook'
const TYPE_FILTERS: EndpointTypeFilter[] = ['mock', 'proxy', 'webhook']

export function FeedToolbar() {
  const isRunning = useServerStore((s) => s.isRunning)
  const requestCount = useFeedStore((s) => s.requests.length)
  const filteredCount = useFeedStore((s) => s.getFiltered().length)
  const filters = useFeedStore((s) => s.filters)
  const setFilters = useFeedStore((s) => s.setFilters)
  const deleteAll = useFeedStore((s) => s.deleteAll)
  const activeProject = useProjectStore((s) => s.activeProject)

  function toggleType(type: EndpointTypeFilter) {
    const types = filters.types.includes(type)
      ? filters.types.filter((t) => t !== type)
      : [...filters.types, type]
    setFilters({ types })
  }

  function handleClear() {
    if (!activeProject) return
    deleteAll(activeProject.id)
  }

  return (
    <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
      <span className="flex items-center gap-1.5">
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${isRunning ? 'bg-green' : 'bg-gray-500'}`}
          style={isRunning ? { animation: 'pulse 1.5s infinite' } : undefined}
        />
        <span className="text-[11px] font-medium text-text-1">
          {filteredCount !== requestCount
            ? `${filteredCount}/${requestCount}`
            : String(requestCount)}
        </span>
      </span>

      <div className="flex gap-0.5">
        {TYPE_FILTERS.map((type) => (
          <button
            key={type}
            onClick={() => toggleType(type)}
            className={`rounded px-1.5 py-0.5 text-[10px] capitalize ${
              filters.types.includes(type)
                ? 'bg-accent/15 text-accent'
                : 'text-text-2 hover:bg-bg-hover hover:text-text-1'
            }`}
            aria-label={`Filter ${type}`}
            aria-pressed={filters.types.includes(type)}
          >
            {type}
          </button>
        ))}
        <button
          onClick={() => setFilters({ errorsOnly: !filters.errorsOnly })}
          className={`rounded px-1.5 py-0.5 text-[10px] ${
            filters.errorsOnly
              ? 'bg-red/15 text-red'
              : 'text-text-2 hover:bg-bg-hover hover:text-text-1'
          }`}
          aria-label="Filter errors"
          aria-pressed={filters.errorsOnly}
        >
          Errors
        </button>
      </div>

      <div className="relative ml-auto flex items-center">
        <Search size={12} className="absolute left-2 text-text-2" />
        <input
          type="text"
          placeholder="Filter..."
          value={filters.search}
          onChange={(e) => setFilters({ search: e.target.value })}
          className="h-6 w-36 rounded border border-border bg-bg-raised pl-6 pr-2 text-[11px] text-text-0 placeholder:text-text-2 focus:border-accent focus:outline-none"
        />
      </div>

      {requestCount > 0 && (
        <button
          className="flex h-5 w-5 items-center justify-center rounded text-text-2 hover:bg-bg-hover hover:text-red"
          onClick={handleClear}
          aria-label="Clear all requests"
        >
          <Trash2 size={12} />
        </button>
      )}
    </div>
  )
}
