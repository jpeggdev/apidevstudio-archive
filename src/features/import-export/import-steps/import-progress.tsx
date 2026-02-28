import { Loader2 } from 'lucide-react'

interface ImportProgressProps {
  message?: string
}

export function ImportProgress({ message = 'Importing...' }: ImportProgressProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8">
      <Loader2 size={24} className="animate-spin text-accent" aria-hidden="true" />
      <p className="text-[12px] text-text-2">{message}</p>
    </div>
  )
}
