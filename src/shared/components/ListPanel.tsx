import type { ReactNode } from 'react'
import { ScrollArea } from '@/shared/components/ui/scroll-area'

export interface ListPanelGroup<T> {
  key: string
  label: string
  icon?: ReactNode
  items: T[]
}

interface ListPanelProps<T> {
  groups: ListPanelGroup<T>[]
  selectedId: string | null
  onSelect: (item: T) => void
  renderItem: (item: T) => ReactNode
  getItemId: (item: T) => string
  toolbar?: ReactNode
  emptyState?: ReactNode
}

export function ListPanel<T>({
  groups,
  selectedId,
  onSelect,
  renderItem,
  getItemId,
  toolbar,
  emptyState = 'No items',
}: ListPanelProps<T>) {
  const hasItems = groups.some((g) => g.items.length > 0)

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1 min-h-0">
        <div className="px-1 py-1">
          {toolbar && (
            <div className="flex items-center px-2 py-1">
              {toolbar}
            </div>
          )}
          {!hasItems && (
            typeof emptyState === 'string'
              ? <div className="px-3 py-6 text-center text-[12px] text-text-2">{emptyState}</div>
              : emptyState
          )}

          {groups.map((group) => {
            if (group.items.length === 0) return null
            return (
              <div key={group.key} className="mb-2" role="group" aria-label={group.label}>
                <div className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-2">
                  {group.icon}
                  {group.label}
                </div>
                <ul role="listbox" aria-label={group.label}>
                  {group.items.map((item) => {
                    const id = getItemId(item)
                    const isSelected = id === selectedId
                    return (
                      <li
                        key={id}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => onSelect(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            onSelect(item)
                          }
                        }}
                        tabIndex={0}
                        className={`flex w-full cursor-pointer items-center rounded px-2 py-1.5 text-left text-[12px] transition-colors ${
                          isSelected
                            ? 'bg-accent/10 text-accent'
                            : 'text-text-1 hover:bg-bg-hover'
                        }`}
                      >
                        {renderItem(item)}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}
