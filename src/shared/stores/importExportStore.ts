import { create } from 'zustand'

type ImportFormat = 'openapi' | 'postman' | 'curl' | 'archive' | 'json'
type ExportFormat = 'openapi-json' | 'openapi-yaml' | 'archive' | 'docker'
type ImportStep = 'format' | 'source' | 'preview' | 'importing' | 'done'

interface ImportExportState {
  // Import state
  importOpen: boolean
  importFormat: ImportFormat | null
  importStep: ImportStep
  importFilePath: string | null
  importProgress: { current: number; total: number } | null

  // Export state
  exportOpen: boolean
  exportFormat: ExportFormat | null

  // Actions
  openImport: () => void
  closeImport: () => void
  setImportFormat: (format: ImportFormat) => void
  setImportStep: (step: ImportStep) => void
  setImportFilePath: (path: string) => void
  setImportProgress: (progress: { current: number; total: number } | null) => void
  openExport: () => void
  closeExport: () => void
  setExportFormat: (format: ExportFormat) => void
  reset: () => void
}

export const useImportExportStore = create<ImportExportState>((set) => ({
  importOpen: false,
  importFormat: null,
  importStep: 'format',
  importFilePath: null,
  importProgress: null,
  exportOpen: false,
  exportFormat: null,

  openImport: () => set({ importOpen: true, importStep: 'format', importFormat: null }),
  closeImport: () => set({ importOpen: false, importFormat: null, importStep: 'format', importFilePath: null, importProgress: null }),
  setImportFormat: (format) => set({ importFormat: format, importStep: 'source' }),
  setImportStep: (step) => set({ importStep: step }),
  setImportFilePath: (path) => set({ importFilePath: path }),
  setImportProgress: (progress) => set({ importProgress: progress }),
  openExport: () => set({ exportOpen: true, exportFormat: null }),
  closeExport: () => set({ exportOpen: false, exportFormat: null }),
  setExportFormat: (format) => set({ exportFormat: format }),
  reset: () => set({
    importOpen: false, importFormat: null, importStep: 'format', importFilePath: null, importProgress: null,
    exportOpen: false, exportFormat: null,
  }),
}))
