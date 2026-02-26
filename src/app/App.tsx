import { AppShell } from './AppShell'
import { useAppInit } from './useAppInit'
import { useEventSubscriptions } from './useEventSubscriptions'

export default function App() {
  const ready = useAppInit()
  useEventSubscriptions()

  if (!ready) {
    return (
      <div className="h-full flex items-center justify-center bg-bg-surface">
        <div className="text-text-2 text-sm">Loading...</div>
      </div>
    )
  }

  return <AppShell />
}
