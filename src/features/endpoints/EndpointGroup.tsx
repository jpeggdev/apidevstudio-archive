import { EndpointItem } from './EndpointItem'
import type { Endpoint } from '@/shared/types'

interface EndpointGroupProps {
  endpoints: Endpoint[]
}

export function EndpointGroup({ endpoints }: EndpointGroupProps) {
  // Group by folder_path
  const folders = new Map<string, Endpoint[]>()
  for (const ep of endpoints) {
    const folder = ep.folder_path || ''
    if (!folders.has(folder)) folders.set(folder, [])
    folders.get(folder)!.push(ep)
  }

  // Sort folders: root first, then alphabetically
  const sortedFolders = [...folders.entries()].sort(([a], [b]) => {
    if (a === '') return -1
    if (b === '') return 1
    return a.localeCompare(b)
  })

  return (
    <>
      {sortedFolders.map(([folder, eps]) => (
        <div key={folder}>
          {folder && (
            <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-text-3">
              {folder}
            </div>
          )}
          {eps.map((ep) => (
            <EndpointItem key={ep.id} endpoint={ep} />
          ))}
        </div>
      ))}
    </>
  )
}
