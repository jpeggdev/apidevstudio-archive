import { useEffect, useState } from 'react'
import { useSettingsStore, useProjectStore } from '@/shared/stores'

export function useAppInit() {
  const [ready, setReady] = useState(false)
  const loadSettings = useSettingsStore((s) => s.load)
  const loadProjects = useProjectStore((s) => s.load)

  useEffect(() => {
    async function init() {
      try {
        await loadSettings()
        await loadProjects()
      } catch (e) {
        console.error('App init failed:', e)
      }
      setReady(true)
    }
    init()
  }, [loadSettings, loadProjects])

  return ready
}
