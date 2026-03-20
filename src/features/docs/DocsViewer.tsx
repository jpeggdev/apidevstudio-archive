import { BookOpen, ExternalLink } from 'lucide-react'
import { openUrl } from '@tauri-apps/plugin-opener'

const DOCS_URL = 'https://docs.apidevstudio.com'

export function DocsViewer() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-text-2">
      <BookOpen size={32} strokeWidth={1} />
      <span className="text-sm">Documentation</span>
      <span className="text-[13px] max-w-[280px] text-center">
        In-app documentation will be available once markdown files are bundled.
        Use the command palette (Ctrl+K) to search.
      </span>
      <button
        onClick={() => openUrl(DOCS_URL)}
        className="mt-1 flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-[12px] text-accent hover:bg-bg-raised"
      >
        <ExternalLink size={12} />
        View Documentation →
      </button>
    </div>
  )
}
