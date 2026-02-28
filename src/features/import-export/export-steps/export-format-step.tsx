import { FileText, Archive, Container, Lock } from 'lucide-react'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import type { ExportFormat } from '@/shared/stores/importExportStore'

const FORMAT_OPTIONS: { value: ExportFormat; label: string; description: string; icon: React.ReactNode }[] = [
  { value: 'openapi-json', label: 'OpenAPI (JSON)', description: 'Export as OpenAPI 3.0 JSON spec', icon: <FileText size={16} aria-hidden="true" /> },
  { value: 'openapi-yaml', label: 'OpenAPI (YAML)', description: 'Export as OpenAPI 3.0 YAML spec', icon: <FileText size={16} aria-hidden="true" /> },
  { value: 'archive', label: 'Project Archive', description: 'Export as .apidev.zip archive', icon: <Archive size={16} aria-hidden="true" /> },
  { value: 'docker', label: 'Docker Package', description: 'Generate Dockerfile and docker-compose', icon: <Container size={16} aria-hidden="true" /> },
]

interface ExportFormatStepProps {
  onSelect: (format: ExportFormat) => void
}

export function ExportFormatStep({ onSelect }: ExportFormatStepProps) {
  const canUse = useLicenseStore((s) => s.canUse)
  const isPro = canUse('import_export')

  return (
    <div className="grid grid-cols-1 gap-2">
      {FORMAT_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onSelect(opt.value)}
          className="flex items-center gap-3 rounded-md border border-border p-3 text-left text-[12px] hover:border-accent hover:bg-accent/5"
        >
          <span className="shrink-0 text-text-2">{opt.icon}</span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 font-medium text-text-0">
              {opt.label}
              {!isPro && <Lock size={12} className="text-text-3" aria-hidden="true" />}
            </span>
            <span className="text-[11px] text-text-2">{opt.description}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
