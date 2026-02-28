import { describe, it, expect, beforeEach } from 'vitest'
import { useImportExportStore } from '../importExportStore'

describe('importExportStore', () => {
  beforeEach(() => {
    useImportExportStore.getState().reset()
  })

  it('opens import dialog and sets format', () => {
    useImportExportStore.getState().openImport()
    expect(useImportExportStore.getState().importOpen).toBe(true)
    expect(useImportExportStore.getState().importStep).toBe('format')

    useImportExportStore.getState().setImportFormat('openapi')
    expect(useImportExportStore.getState().importFormat).toBe('openapi')
    expect(useImportExportStore.getState().importStep).toBe('source')
  })

  it('opens import with pre-selected project', () => {
    useImportExportStore.getState().openImportForProject('proj-123')
    expect(useImportExportStore.getState().importOpen).toBe(true)
    expect(useImportExportStore.getState().targetProjectId).toBe('proj-123')
  })

  it('stores preview data and clears on close', () => {
    useImportExportStore.getState().openImport()
    useImportExportStore.getState().setPreviewData({
      type: 'openapi',
      data: { title: 'Test API', version: '1.0', description: '', endpoints: [] },
    })
    expect(useImportExportStore.getState().previewData?.type).toBe('openapi')

    useImportExportStore.getState().closeImport()
    expect(useImportExportStore.getState().previewData).toBeNull()
  })

  it('tracks export steps', () => {
    useImportExportStore.getState().openExport()
    expect(useImportExportStore.getState().exportOpen).toBe(true)
    expect(useImportExportStore.getState().exportStep).toBe('format')

    useImportExportStore.getState().setExportFormat('openapi-json')
    expect(useImportExportStore.getState().exportStep).toBe('options')

    useImportExportStore.getState().setExportStep('exporting')
    expect(useImportExportStore.getState().exportStep).toBe('exporting')
  })

  it('stores import and export results', () => {
    useImportExportStore.getState().setImportResult({
      success: true,
      message: 'Imported 5 endpoints',
      details: { imported: 5, skipped: 0, errors: [] },
    })
    expect(useImportExportStore.getState().importResult?.success).toBe(true)

    useImportExportStore.getState().setExportResult({
      success: true,
      message: 'Exported to file.json',
    })
    expect(useImportExportStore.getState().exportResult?.success).toBe(true)
  })

  it('navigates back through import steps', () => {
    useImportExportStore.getState().openImport()
    useImportExportStore.getState().setImportFormat('openapi')
    expect(useImportExportStore.getState().importStep).toBe('source')

    useImportExportStore.getState().importGoBack()
    expect(useImportExportStore.getState().importStep).toBe('format')
    expect(useImportExportStore.getState().importFormat).toBeNull()
  })

  it('navigates back through export steps', () => {
    useImportExportStore.getState().openExport()
    useImportExportStore.getState().setExportFormat('archive')
    expect(useImportExportStore.getState().exportStep).toBe('options')

    useImportExportStore.getState().exportGoBack()
    expect(useImportExportStore.getState().exportStep).toBe('format')
    expect(useImportExportStore.getState().exportFormat).toBeNull()
  })

  it('resets all state', () => {
    useImportExportStore.getState().openImport()
    useImportExportStore.getState().setImportFormat('openapi')
    useImportExportStore.getState().reset()
    expect(useImportExportStore.getState().importOpen).toBe(false)
    expect(useImportExportStore.getState().importFormat).toBeNull()
    expect(useImportExportStore.getState().exportOpen).toBe(false)
  })
})
