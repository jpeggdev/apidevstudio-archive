import { Crown } from 'lucide-react'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import type { ProFeature } from '@/shared/types'

interface LicenseGateProps {
  feature: ProFeature
  children: React.ReactNode
}

export function LicenseGate({ feature, children }: LicenseGateProps) {
  const canUse = useLicenseStore((s) => s.canUse)

  if (canUse(feature)) {
    return <>{children}</>
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <Crown size={24} className="text-yellow" />
      <p className="text-[13px] font-medium text-text-0">Pro Feature</p>
      <p className="text-[11px] text-text-2 max-w-[240px]">
        Upgrade to Pro to unlock {feature.replace(/_/g, ' ')}.
      </p>
    </div>
  )
}
