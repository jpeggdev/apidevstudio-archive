import { useEffect, useRef } from 'react'
import { useSettingsStore } from '@/shared/stores'

/** Calculate warmth factor from current hour (0-23).
 *  Returns 0 (neutral) to 1 (maximum warm tint). */
function getWarmthFactor(hour: number): number {
  if (hour >= 6 && hour < 16) return 0
  if (hour >= 16 && hour < 20) return (hour - 16) / 4 * 0.6
  if (hour >= 20) return 0.6 + (hour - 20) / 4 * 0.4
  return 0.6 + (1 - hour / 6) * 0.4
}

function applyAdaptiveFilter(timeEnabled: boolean, batteryDimming: boolean) {
  const filters: string[] = []

  if (timeEnabled) {
    const warmth = getWarmthFactor(new Date().getHours())
    if (warmth > 0) {
      const sepia = warmth * 0.05
      const hueRotate = warmth * -3
      filters.push(`sepia(${sepia})`, `hue-rotate(${hueRotate}deg)`)
    }
  }

  if (batteryDimming) {
    filters.push('brightness(0.85)')
  }

  document.documentElement.style.filter = filters.length > 0 ? filters.join(' ') : ''
}

export function useAdaptiveTheme() {
  const adaptiveTimeEnabled = useSettingsStore((s) => s.settings?.adaptive_time_enabled ?? false)
  const adaptiveBatteryEnabled = useSettingsStore((s) => s.settings?.adaptive_battery_enabled ?? false)
  const onBatteryRef = useRef(false)

  useEffect(() => {
    if (!adaptiveTimeEnabled) {
      applyAdaptiveFilter(false, onBatteryRef.current && adaptiveBatteryEnabled)
      return
    }

    applyAdaptiveFilter(true, onBatteryRef.current && adaptiveBatteryEnabled)
    const interval = setInterval(() => {
      applyAdaptiveFilter(true, onBatteryRef.current && adaptiveBatteryEnabled)
    }, 15 * 60 * 1000)

    return () => clearInterval(interval)
  }, [adaptiveTimeEnabled, adaptiveBatteryEnabled])

  useEffect(() => {
    if (!adaptiveBatteryEnabled) {
      onBatteryRef.current = false
      applyAdaptiveFilter(adaptiveTimeEnabled, false)
      return
    }

    let battery: { charging: boolean; addEventListener: Function; removeEventListener: Function } | null = null

    function handleChargingChange() {
      if (battery) {
        onBatteryRef.current = !battery.charging
        applyAdaptiveFilter(adaptiveTimeEnabled, onBatteryRef.current)
      }
    }

    const nav = navigator as Navigator & { getBattery?: () => Promise<{ charging: boolean; addEventListener: Function; removeEventListener: Function }> }
    if (nav.getBattery) {
      nav.getBattery().then((b) => {
        battery = b
        onBatteryRef.current = !b.charging
        applyAdaptiveFilter(adaptiveTimeEnabled, onBatteryRef.current)
        b.addEventListener('chargingchange', handleChargingChange)
      }).catch(() => {})
    }

    return () => {
      if (battery) {
        battery.removeEventListener('chargingchange', handleChargingChange)
      }
    }
  }, [adaptiveBatteryEnabled, adaptiveTimeEnabled])

  useEffect(() => {
    return () => {
      document.documentElement.style.filter = ''
    }
  }, [])
}
