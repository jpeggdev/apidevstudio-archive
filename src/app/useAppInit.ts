import { useEffect } from 'react';
import { useSettingsStore, useProjectStore, useLicenseStore } from '@/shared/stores';

export function useAppInit() {
  const loadSettings = useSettingsStore((s) => s.load);
  const loadProjects = useProjectStore((s) => s.load);
  const loadLicense = useLicenseStore((s) => s.load);

  useEffect(() => {
    loadSettings();
    loadProjects();
    loadLicense();
  }, [loadSettings, loadProjects, loadLicense]);
}
