import { useEffect, useState } from 'react'
import { useSettingsStore, useProjectStore, useEndpointStore, useServerStore, useFeedStore, useRecordingStore, useLicenseStore, useUiStore } from '@/shared/stores'
import { useAdaptiveTheme } from '@/shared/hooks/useAdaptiveTheme'

export function useAppInit() {
  useAdaptiveTheme()
  const [ready, setReady] = useState(false)

  // Apply persisted zoom level on startup
  useEffect(() => {
    const zoom = useUiStore.getState().zoomLevel
    if (zoom !== 1) {
      document.documentElement.style.zoom = String(zoom)
    }
  }, [])
  const loadSettings = useSettingsStore((s) => s.load)
  const loadProjects = useProjectStore((s) => s.load)
  const loadEndpoints = useEndpointStore((s) => s.loadEndpoints)
  const checkServerStatus = useServerStore((s) => s.checkStatus)
  const loadFeed = useFeedStore((s) => s.load)
  const loadRecordings = useRecordingStore((s) => s.load)
  const loadLicense = useLicenseStore((s) => s.load)

  useEffect(() => {
    async function init() {
      try {
        await Promise.all([loadSettings(), loadLicense()])
        await loadProjects()
        const activeProject = useProjectStore.getState().activeProject
        if (activeProject) {
          await Promise.all([
            loadEndpoints(activeProject.id),
            checkServerStatus(activeProject.id),
            loadFeed(activeProject.id),
            loadRecordings(activeProject.id),
          ])
        }
      } catch (e) {
        console.error('App init failed:', e)
      }
      setReady(true)
    }
    init()
  }, [loadSettings, loadLicense, loadProjects, loadEndpoints, checkServerStatus, loadFeed, loadRecordings])

  return ready
}
