import { FileText, FileUp, Terminal, Archive, Database, Lock } from 'lucide-react'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import { useProjectStore } from '@/shared/stores'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip'
import type { ImportFormat } from '@/shared/stores/importExportStore'

const FORMAT_OPTIONS: {
  value: ImportFormat
  label: string
  description: string
  icon: React.ReactNode
  requiresProject: boolean
}[] = [
  { value: 'openapi', label: 'OpenAPI', description: 'Import from OpenAPI 3.0/3.1 spec', icon: <FileText size={16} aria-hidden="true" />, requiresProject: true },
  { value: 'postman', label: 'Postman', description: 'Import a Postman collection', icon: <FileUp size={16} aria-hidden="true" />, requiresProject: true },
  { value: 'curl', label: 'cURL', description: 'Import from a cURL command', icon: <Terminal size={16} aria-hidden="true" />, requiresProject: true },
  { value: 'archive', label: 'Project Archive', description: 'Import an .apidev.zip archive', icon: <Archive size={16} aria-hidden="true" />, requiresProject: false },
  { value: 'json', label: 'JSON Endpoints', description: 'Import API Dev Studio JSON format', icon: <Database size={16} aria-hidden="true" />, requiresProject: true },
]

interface FormatStepProps {
  onSelect: (format: ImportFormat) => void
}

export function FormatStep({ onSelect }: FormatStepProps) {
  const canUse = useLicenseStore((s) => s.canUse)
  const activeProject = useProjectStore((s) => s.activeProject)
  const isPro = canUse('import_export')

  return (
    <div className="grid grid-cols-1 gap-2">
      {FORMAT_OPTIONS.map((opt) => {
        const needsProject = opt.requiresProject && !activeProject
        const needsPro = !isPro
        const disabled = needsProject || needsPro
        const tooltipMessage = needsPro
          ? 'Upgrade to Pro to use import'
          : needsProject
            ? 'Select a project first'
            : null

        const button = (
          <button
            key={opt.value}
            type="button"
            onClick={() => !disabled && onSelect(opt.value)}
            disabled={disabled}
            className="flex items-center gap-3 rounded-md border border-border p-3 text-left text-[12px] hover:border-accent hover:bg-accent/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="shrink-0 text-text-2">{opt.icon}</span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-medium text-text-0">
                {opt.label}
                {needsPro && <Lock size={12} className="text-text-3" aria-hidden="true" />}
              </span>
              <span className="text-[13px] text-text-2">{opt.description}</span>
            </span>
          </button>
        )

        if (tooltipMessage) {
          return (
            <Tooltip key={opt.value}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent>{tooltipMessage}</TooltipContent>
            </Tooltip>
          )
        }

        return button
      })}
    </div>
  )
}
