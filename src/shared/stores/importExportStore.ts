import { create } from 'zustand';

export type ImportFormat = 'openapi' | 'postman' | 'curl' | 'archive' | 'json';
export type ExportFormat = 'openapi' | 'archive' | 'docker';
export type ImportStep = 'select' | 'preview' | 'importing' | 'done';

interface ImportExportState {
  importFormat: ImportFormat | null;
  importStep: ImportStep;
  exportFormat: ExportFormat | null;
  previewData: unknown;
  importing: boolean;
  exporting: boolean;
  error: string | null;
  setImportFormat: (format: ImportFormat | null) => void;
  setImportStep: (step: ImportStep) => void;
  setExportFormat: (format: ExportFormat | null) => void;
  setPreviewData: (data: unknown) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useImportExportStore = create<ImportExportState>((set) => ({
  importFormat: null,
  importStep: 'select',
  exportFormat: null,
  previewData: null,
  importing: false,
  exporting: false,
  error: null,
  setImportFormat: (format) => set({ importFormat: format, importStep: 'select', error: null }),
  setImportStep: (step) => set({ importStep: step }),
  setExportFormat: (format) => set({ exportFormat: format, error: null }),
  setPreviewData: (data) => set({ previewData: data }),
  setError: (error) => set({ error }),
  reset: () => set({
    importFormat: null,
    importStep: 'select',
    exportFormat: null,
    previewData: null,
    importing: false,
    exporting: false,
    error: null,
  }),
}));
