import { useEffect, useState } from 'react'
import { useSettingsStore } from '@/shared/stores'

export function useAppInit() {
  const [ready, setReady] = useState(false)
  const loadSettings = useSettingsStore((s) => s.load)

  useEffect(() => {
    async function init() {
      try {
        await loadSettings()
      } catch (e) {
        console.error('App init failed:', e)
      }
      setReady(true)
    }
    init()
  }, [loadSettings])

  return ready
}
