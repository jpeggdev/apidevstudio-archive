import { AppShell } from './AppShell'
import { useAppInit } from './useAppInit'
import { useEventSubscriptions } from './useEventSubscriptions'
import { useKeyboard } from './useKeyboard'
import { useErrorReporting } from './useErrorReporting'
import { useServerPolling } from './useServerPolling'
import { CommandPalette } from '@/features/command-palette/CommandPalette'
import { ImportDialog } from '@/features/import-export/ImportDialog'
import { ExportDialog } from '@/features/import-export/ExportDialog'
import { TooltipProvider } from '@/shared/components/ui/tooltip'
import { Toaster } from '@/shared/components/ui/sonner'

export default function App() {
  const ready = useAppInit()
  useEventSubscriptions()
  useKeyboard()
  useErrorReporting()
  useServerPolling()

  if (!ready) {
    return (
      <div className="h-full flex items-center justify-center bg-bg-surface">
        <div className="text-text-2 text-sm">Loading...</div>
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={300}>
      <AppShell />
      <CommandPalette />
      <ImportDialog />
      <ExportDialog />
      <Toaster />
    </TooltipProvider>
  )
}
