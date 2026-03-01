import { FileUp, FileDown } from 'lucide-react'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { useProjectStore } from '@/shared/stores'

export function ImportExportPanel() {
  const openImport = useImportExportStore((s) => s.openImport)
  const openExport = useImportExportStore((s) => s.openExport)
  const activeProject = useProjectStore((s) => s.activeProject)

  return (
    <div className="flex h-full flex-col p-4">
      <div className="space-y-6">
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-[12px] font-medium text-text-0">
            <FileUp size={14} aria-hidden="true" />
            Import
          </h3>
          <p className="text-[11px] text-text-2">
            Import endpoints from OpenAPI specs, Postman collections, cURL commands, or project archives.
          </p>
          <button
            type="button"
            onClick={openImport}
            className="rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:border-accent hover:bg-accent/5 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            Import...
          </button>
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-[12px] font-medium text-text-0">
            <FileDown size={14} aria-hidden="true" />
            Export
          </h3>
          <p className="text-[11px] text-text-2">
            {activeProject
              ? `Export "${activeProject.name}" as OpenAPI spec, project archive, or Docker package.`
              : 'Select a project to export.'}
          </p>
          <button
            type="button"
            onClick={openExport}
            disabled={!activeProject}
            className="rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:border-accent hover:bg-accent/5 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            Export...
          </button>
        </section>
      </div>
    </div>
  )
}
