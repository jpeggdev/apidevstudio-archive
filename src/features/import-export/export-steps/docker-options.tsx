import { useState } from 'react'
import { Folder } from 'lucide-react'
import { open } from '@tauri-apps/plugin-dialog'

interface DockerOptionsProps {
  onConfirm: (directoryPath: string) => void
  onBack: () => void
}

export function DockerOptions({ onConfirm, onBack }: DockerOptionsProps) {
  const [directory, setDirectory] = useState<string | null>(null)

  async function handlePickDir() {
    const dir = await open({ directory: true })
    if (dir) setDirectory(dir)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-[12px] text-text-1">The following files will be generated:</p>
        <ul className="space-y-1 pl-4 text-[13px] text-text-2">
          <li className="list-disc">Dockerfile</li>
          <li className="list-disc">docker-compose.yml</li>
          <li className="list-disc">Mock server configuration</li>
        </ul>
      </div>

      <button
        type="button"
        onClick={handlePickDir}
        className="flex w-full items-center gap-2 rounded border border-dashed border-border px-3 py-3 text-[12px] text-text-2 hover:border-accent hover:text-accent"
      >
        <Folder size={16} aria-hidden="true" />
        {directory ? directory : 'Choose output directory'}
      </button>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button
          type="button"
          onClick={() => directory && onConfirm(directory)}
          disabled={!directory}
          className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Export
        </button>
      </div>
    </div>
  )
}
