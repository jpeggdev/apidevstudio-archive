import { BookOpen } from 'lucide-react'

export function DocsViewer() {
  return (
    <div className="flex h-full flex-col justify-center gap-3 px-6 text-text-2">
      <BookOpen size={32} strokeWidth={1} />
      <span className="text-sm">Documentation</span>
      <span className="text-[13px] max-w-[280px]">
        In-app documentation will be available once markdown files are bundled.
        Use the command palette (Ctrl+K) to search.
      </span>
    </div>
  )
}
