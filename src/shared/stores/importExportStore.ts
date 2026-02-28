import { create } from 'zustand'
import type {
  ParsedSpec,
  PostmanPreview,
  ProjectArchivePreview,
  JsonEndpointPreview,
  ParsedCurl,
} from '@/services/tauri/importExport'

export type ImportFormat = 'openapi' | 'postman' | 'curl' | 'archive' | 'json'
export type ExportFormat = 'openapi-json' | 'openapi-yaml' | 'archive' | 'docker'
export type ImportStep = 'format' | 'source' | 'preview' | 'importing' | 'done'
export type ExportStep = 'format' | 'options' | 'preview' | 'exporting' | 'done'

export type PreviewData =
  | { type: 'openapi'; data: ParsedSpec }
  | { type: 'postman'; data: PostmanPreview }
  | { type: 'archive'; data: ProjectArchivePreview }
  | { type: 'json'; data: JsonEndpointPreview }
  | { type: 'curl'; data: ParsedCurl }

export interface ImportResult {
  success: boolean
  message: string
  details?: { imported: number; skipped: number; errors: { path: string; method: string; error: string }[] }
}

export interface ExportResult {
  success: boolean
  message: string
}

interface ImportExportState {
  // Import
  importOpen: boolean
  importFormat: ImportFormat | null
  importStep: ImportStep
  importFilePath: string | null
  previewData: PreviewData | null
  importResult: ImportResult | null
  targetProjectId: string | null

  // Export
  exportOpen: boolean
  exportFormat: ExportFormat | null
  exportStep: ExportStep
  exportResult: ExportResult | null

  // Import actions
  openImport: () => void
  openImportForProject: (projectId: string) => void
  closeImport: () => void
  setImportFormat: (format: ImportFormat) => void
  setImportStep: (step: ImportStep) => void
  setImportFilePath: (path: string) => void
  setPreviewData: (data: PreviewData | null) => void
  setImportResult: (result: ImportResult | null) => void
  importGoBack: () => void

  // Export actions
  openExport: () => void
  closeExport: () => void
  setExportFormat: (format: ExportFormat) => void
  setExportStep: (step: ExportStep) => void
  setExportResult: (result: ExportResult | null) => void
  exportGoBack: () => void

  reset: () => void
}

const initialState = {
  importOpen: false,
  importFormat: null as ImportFormat | null,
  importStep: 'format' as ImportStep,
  importFilePath: null as string | null,
  previewData: null as PreviewData | null,
  importResult: null as ImportResult | null,
  targetProjectId: null as string | null,
  exportOpen: false,
  exportFormat: null as ExportFormat | null,
  exportStep: 'format' as ExportStep,
  exportResult: null as ExportResult | null,
}

export const useImportExportStore = create<ImportExportState>((set, get) => ({
  ...initialState,

  openImport: () => set({ ...initialState, importOpen: true }),
  openImportForProject: (projectId) => set({ ...initialState, importOpen: true, targetProjectId: projectId }),
  closeImport: () => set({
    importOpen: false, importFormat: null, importStep: 'format',
    importFilePath: null, previewData: null, importResult: null, targetProjectId: null,
  }),
  setImportFormat: (format) => set({ importFormat: format, importStep: 'source' }),
  setImportStep: (step) => set({ importStep: step }),
  setImportFilePath: (path) => set({ importFilePath: path }),
  setPreviewData: (data) => set({ previewData: data }),
  setImportResult: (result) => set({ importResult: result }),
  importGoBack: () => {
    const { importStep } = get()
    if (importStep === 'source') set({ importStep: 'format', importFormat: null, importFilePath: null })
    else if (importStep === 'preview') set({ importStep: 'source', previewData: null })
  },

  openExport: () => set({ ...initialState, exportOpen: true }),
  closeExport: () => set({ exportOpen: false, exportFormat: null, exportStep: 'format', exportResult: null }),
  setExportFormat: (format) => set({ exportFormat: format, exportStep: 'options' }),
  setExportStep: (step) => set({ exportStep: step }),
  setExportResult: (result) => set({ exportResult: result }),
  exportGoBack: () => {
    const { exportStep } = get()
    if (exportStep === 'options' || exportStep === 'preview') set({ exportStep: 'format', exportFormat: null })
  },

  reset: () => set(initialState),
}))
