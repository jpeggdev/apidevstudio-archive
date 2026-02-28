# Import/Export Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Replace placeholder import/export dialogs with full multi-step wizard flows that use all backend IPC commands.

**Architecture:** Multi-step wizard dialogs orchestrated by an expanded Zustand store. Each import format gets a preview step; exports use Tauri's `save()` dialog for file paths. Step components are small and focused, rendered conditionally by the parent dialog.

**Tech Stack:** React 19, Zustand 5, shadcn/ui Dialog, @tauri-apps/plugin-dialog (open + save), lucide-react icons

---

### Task 1: Add `import_export` to ProFeature type

**Files:**
- Modify: `src/shared/types/settings.ts:29`

**Step 1: Update the ProFeature type**

In `src/shared/types/settings.ts`, line 29, change:
```ts
export type ProFeature = 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple_windows';
```
to:
```ts
export type ProFeature = 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple_windows' | 'import_export';
```

**Step 2: Commit**

```bash
git add src/shared/types/settings.ts
git commit -m "feat(import-export): add import_export to ProFeature type"
```

---

### Task 2: Expand the importExportStore

**Files:**
- Modify: `src/shared/stores/importExportStore.ts`

**Step 1: Write failing test**

Create `src/shared/stores/__tests__/importExportStore.test.ts`:

```ts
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
```

**Step 2: Run test to verify it fails**

Run: `pnpm test -- src/shared/stores/__tests__/importExportStore.test.ts`
Expected: FAIL (missing `openImportForProject`, `previewData`, `exportStep`, etc.)

**Step 3: Rewrite the store**

Replace `src/shared/stores/importExportStore.ts` with:

```ts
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
```

**Step 4: Run test to verify it passes**

Run: `pnpm test -- src/shared/stores/__tests__/importExportStore.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/shared/stores/importExportStore.ts src/shared/stores/__tests__/importExportStore.test.ts
git commit -m "feat(import-export): expand store with preview data, export steps, and navigation"
```

---

### Task 3: Shared step components (format grid, progress, result)

**Files:**
- Create: `src/features/import-export/import-steps/format-step.tsx`
- Create: `src/features/import-export/import-steps/import-progress.tsx`
- Create: `src/features/import-export/import-steps/import-result.tsx`

**Step 1: Create format-step.tsx**

This is the card grid for selecting import format. Shared by all import flows.

```tsx
import { FileText, FileUp, Terminal, Archive, Database, Lock } from 'lucide-react'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import { useProjectStore } from '@/shared/stores'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip'
import type { ImportFormat } from '@/shared/stores/importExportStore'

const FORMAT_OPTIONS: { value: ImportFormat; label: string; description: string; icon: React.ReactNode; requiresProject: boolean }[] = [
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
        const disabled = needsProject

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
                {!isPro && <Lock size={12} className="text-text-3" aria-hidden="true" />}
              </span>
              <span className="text-[11px] text-text-2">{opt.description}</span>
            </span>
          </button>
        )

        if (needsProject) {
          return (
            <Tooltip key={opt.value}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent>Select a project first</TooltipContent>
            </Tooltip>
          )
        }

        return button
      })}
    </div>
  )
}
```

**Step 2: Create import-progress.tsx**

```tsx
import { Loader2 } from 'lucide-react'

interface ImportProgressProps {
  message?: string
}

export function ImportProgress({ message = 'Importing...' }: ImportProgressProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8">
      <Loader2 size={24} className="animate-spin text-accent" aria-hidden="true" />
      <p className="text-[12px] text-text-2">{message}</p>
    </div>
  )
}
```

**Step 3: Create import-result.tsx**

```tsx
import { CheckCircle2, AlertCircle, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { ImportResult } from '@/shared/stores/importExportStore'

interface ImportResultProps {
  result: ImportResult
  onClose: () => void
}

export function ImportResultView({ result, onClose }: ImportResultProps) {
  const [errorsExpanded, setErrorsExpanded] = useState(false)
  const errors = result.details?.errors ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        {result.success ? (
          <CheckCircle2 size={20} className="shrink-0 text-green-500" aria-hidden="true" />
        ) : (
          <AlertCircle size={20} className="shrink-0 text-red-500" aria-hidden="true" />
        )}
        <div className="min-w-0 space-y-1">
          <p className="text-[13px] font-medium text-text-0">
            {result.success ? 'Import Complete' : 'Import Failed'}
          </p>
          <p className="text-[12px] text-text-1">{result.message}</p>
        </div>
      </div>

      {result.details && (
        <div className="flex gap-4 text-[11px] text-text-2">
          <span>Imported: {result.details.imported}</span>
          <span>Skipped: {result.details.skipped}</span>
          {errors.length > 0 && <span className="text-red-500">Errors: {errors.length}</span>}
        </div>
      )}

      {errors.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setErrorsExpanded(!errorsExpanded)}
            className="flex items-center gap-1 text-[11px] text-text-2 hover:text-text-0"
          >
            <ChevronDown
              size={12}
              className={`transition-transform ${errorsExpanded ? 'rotate-0' : '-rotate-90'}`}
              aria-hidden="true"
            />
            {errors.length} error{errors.length !== 1 ? 's' : ''}
          </button>
          {errorsExpanded && (
            <ul className="mt-2 max-h-32 space-y-1 overflow-auto text-[11px]">
              {errors.map((err, i) => (
                <li key={i} className="text-red-400">
                  <span className="font-mono">{err.method.toUpperCase()} {err.path}</span>: {err.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        Done
      </button>
    </div>
  )
}
```

**Step 4: Commit**

```bash
git add src/features/import-export/import-steps/
git commit -m "feat(import-export): add shared step components (format, progress, result)"
```

---

### Task 4: Import preview step components

**Files:**
- Create: `src/features/import-export/import-steps/openapi-preview.tsx`
- Create: `src/features/import-export/import-steps/postman-preview.tsx`
- Create: `src/features/import-export/import-steps/json-preview.tsx`
- Create: `src/features/import-export/import-steps/curl-preview.tsx`
- Create: `src/features/import-export/import-steps/archive-preview.tsx`

**Step 1: Create an endpoint list component used by OpenAPI/Postman/JSON previews**

Create `src/features/import-export/import-steps/endpoint-list-preview.tsx`:

```tsx
import { Badge } from '@/shared/components/ui/badge'

const METHOD_COLORS: Record<string, string> = {
  get: 'bg-blue-500/10 text-blue-500',
  post: 'bg-green-500/10 text-green-500',
  put: 'bg-amber-500/10 text-amber-500',
  patch: 'bg-orange-500/10 text-orange-500',
  delete: 'bg-red-500/10 text-red-500',
}

interface EndpointItem {
  path: string
  method: string
  summary?: string
}

const MAX_VISIBLE = 50

interface EndpointListPreviewProps {
  endpoints: EndpointItem[]
}

export function EndpointListPreview({ endpoints }: EndpointListPreviewProps) {
  const visible = endpoints.slice(0, MAX_VISIBLE)
  const remaining = endpoints.length - visible.length

  if (endpoints.length === 0) {
    return <p className="py-4 text-center text-[11px] text-text-2">No endpoints found</p>
  }

  return (
    <div className="space-y-1">
      {visible.map((ep, i) => (
        <div key={i} className="flex items-center gap-2 rounded px-2 py-1 text-[11px]">
          <Badge variant="secondary" className={`font-mono text-[10px] uppercase ${METHOD_COLORS[ep.method.toLowerCase()] ?? ''}`}>
            {ep.method}
          </Badge>
          <span className="min-w-0 truncate font-mono text-text-1">{ep.path}</span>
        </div>
      ))}
      {remaining > 0 && (
        <p className="px-2 text-[11px] text-text-2">and {remaining} more...</p>
      )}
    </div>
  )
}
```

**Step 2: Create openapi-preview.tsx**

```tsx
import type { ParsedSpec } from '@/services/tauri/importExport'
import { EndpointListPreview } from './endpoint-list-preview'
import { Switch } from '@/shared/components/ui/switch'
import { Label } from '@/shared/components/ui/label'

interface OpenapiPreviewProps {
  spec: ParsedSpec
  overwrite: boolean
  onOverwriteChange: (v: boolean) => void
  onConfirm: () => void
  onBack: () => void
}

export function OpenapiPreview({ spec, overwrite, onOverwriteChange, onConfirm, onBack }: OpenapiPreviewProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-[13px] font-medium text-text-0">{spec.title || 'Untitled API'}</h3>
        {spec.version && <p className="text-[11px] text-text-2">Version {spec.version}</p>}
        {spec.description && <p className="text-[11px] text-text-2 line-clamp-2">{spec.description}</p>}
        <p className="text-[12px] text-text-1">{spec.endpoints.length} endpoint{spec.endpoints.length !== 1 ? 's' : ''} found</p>
      </div>

      <div className="max-h-48 overflow-auto rounded border border-border">
        <EndpointListPreview endpoints={spec.endpoints} />
      </div>

      <div className="flex items-center gap-2">
        <Switch id="overwrite" checked={overwrite} onCheckedChange={onOverwriteChange} />
        <Label htmlFor="overwrite" className="text-[11px] text-text-2">Replace existing endpoints with same path/method</Label>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={onConfirm} className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Import {spec.endpoints.length} Endpoint{spec.endpoints.length !== 1 ? 's' : ''}
        </button>
      </div>
    </div>
  )
}
```

**Step 3: Create postman-preview.tsx**

```tsx
import type { PostmanPreview as PostmanPreviewData } from '@/services/tauri/importExport'
import { EndpointListPreview } from './endpoint-list-preview'
import { Switch } from '@/shared/components/ui/switch'
import { Label } from '@/shared/components/ui/label'

interface PostmanPreviewProps {
  preview: PostmanPreviewData
  overwrite: boolean
  onOverwriteChange: (v: boolean) => void
  onConfirm: () => void
  onBack: () => void
}

export function PostmanPreview({ preview, overwrite, onOverwriteChange, onConfirm, onBack }: PostmanPreviewProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-[13px] font-medium text-text-0">{preview.name || 'Untitled Collection'}</h3>
        {preview.description && <p className="text-[11px] text-text-2 line-clamp-2">{preview.description}</p>}
        <p className="text-[12px] text-text-1">{preview.endpoints.length} endpoint{preview.endpoints.length !== 1 ? 's' : ''} found</p>
      </div>

      <div className="max-h-48 overflow-auto rounded border border-border">
        <EndpointListPreview endpoints={preview.endpoints} />
      </div>

      <div className="flex items-center gap-2">
        <Switch id="overwrite-postman" checked={overwrite} onCheckedChange={onOverwriteChange} />
        <Label htmlFor="overwrite-postman" className="text-[11px] text-text-2">Replace existing endpoints with same path/method</Label>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={onConfirm} className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Import {preview.endpoints.length} Endpoint{preview.endpoints.length !== 1 ? 's' : ''}
        </button>
      </div>
    </div>
  )
}
```

**Step 4: Create json-preview.tsx**

```tsx
import type { JsonEndpointPreview as JsonPreviewData } from '@/services/tauri/importExport'
import { EndpointListPreview } from './endpoint-list-preview'
import { Switch } from '@/shared/components/ui/switch'
import { Label } from '@/shared/components/ui/label'

interface JsonPreviewProps {
  preview: JsonPreviewData
  overwrite: boolean
  onOverwriteChange: (v: boolean) => void
  onConfirm: () => void
  onBack: () => void
}

export function JsonPreview({ preview, overwrite, onOverwriteChange, onConfirm, onBack }: JsonPreviewProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-[13px] font-medium text-text-0">{preview.projectName || 'JSON Endpoints'}</h3>
        {preview.exportedAt && <p className="text-[11px] text-text-2">Exported: {new Date(preview.exportedAt).toLocaleDateString()}</p>}
        <p className="text-[12px] text-text-1">{preview.endpointCount} endpoint{preview.endpointCount !== 1 ? 's' : ''} found</p>
      </div>

      <div className="max-h-48 overflow-auto rounded border border-border">
        <EndpointListPreview endpoints={preview.endpoints} />
      </div>

      <div className="flex items-center gap-2">
        <Switch id="overwrite-json" checked={overwrite} onCheckedChange={onOverwriteChange} />
        <Label htmlFor="overwrite-json" className="text-[11px] text-text-2">Replace existing endpoints with same path/method</Label>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={onConfirm} className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Import {preview.endpointCount} Endpoint{preview.endpointCount !== 1 ? 's' : ''}
        </button>
      </div>
    </div>
  )
}
```

**Step 5: Create curl-preview.tsx**

```tsx
import { useState } from 'react'
import type { ParsedCurl } from '@/services/tauri/importExport'
import { Badge } from '@/shared/components/ui/badge'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Switch } from '@/shared/components/ui/switch'

interface CurlPreviewProps {
  parsed: ParsedCurl
  onConfirm: (options: { endpointName: string; endpointType: string; includeAuthHeaders: boolean }) => void
  onBack: () => void
}

export function CurlPreview({ parsed, onConfirm, onBack }: CurlPreviewProps) {
  const defaultName = parsed.path.replace(/^\//, '') || 'imported-endpoint'
  const [name, setName] = useState(defaultName)
  const [type, setType] = useState<'mock' | 'proxy'>('mock')
  const [includeAuth, setIncludeAuth] = useState(false)
  const headers = Object.entries(parsed.headers)

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-[10px] uppercase">{parsed.method}</Badge>
          <span className="min-w-0 truncate font-mono text-[12px] text-text-1">{parsed.url}</span>
        </div>

        {headers.length > 0 && (
          <div className="max-h-24 overflow-auto rounded border border-border p-2">
            {headers.map(([key, value]) => (
              <div key={key} className="flex gap-2 text-[11px]">
                <span className="shrink-0 font-medium text-text-1">{key}:</span>
                <span className="min-w-0 truncate text-text-2">{value}</span>
              </div>
            ))}
          </div>
        )}

        {parsed.body && (
          <pre className="max-h-20 overflow-auto rounded border border-border p-2 font-mono text-[11px] text-text-2">
            {parsed.body}
          </pre>
        )}
      </div>

      <div className="space-y-3">
        <div>
          <Label htmlFor="ep-name" className="text-[11px] text-text-2">Endpoint Name</Label>
          <Input id="ep-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-8 text-[12px]" />
        </div>

        <div className="flex items-center gap-3">
          <Label className="text-[11px] text-text-2">Type:</Label>
          <button
            type="button"
            onClick={() => setType('mock')}
            className={`rounded px-2 py-0.5 text-[11px] ${type === 'mock' ? 'bg-accent text-white' : 'text-text-2 hover:bg-bg-hover'}`}
          >
            Mock
          </button>
          <button
            type="button"
            onClick={() => setType('proxy')}
            className={`rounded px-2 py-0.5 text-[11px] ${type === 'proxy' ? 'bg-accent text-white' : 'text-text-2 hover:bg-bg-hover'}`}
          >
            Proxy
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Switch id="include-auth" checked={includeAuth} onCheckedChange={setIncludeAuth} />
          <Label htmlFor="include-auth" className="text-[11px] text-text-2">Include auth headers</Label>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button
          type="button"
          onClick={() => onConfirm({ endpointName: name || defaultName, endpointType: type, includeAuthHeaders: includeAuth })}
          className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Import Endpoint
        </button>
      </div>
    </div>
  )
}
```

**Step 6: Create archive-preview.tsx**

```tsx
import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { ProjectArchivePreview as ArchivePreviewData } from '@/services/tauri/importExport'

interface ArchivePreviewProps {
  preview: ArchivePreviewData
  onConfirm: (conflictResolution: 'create_new' | 'replace_existing', existingProjectId?: string) => void
  onBack: () => void
}

export function ArchivePreview({ preview, onConfirm, onBack }: ArchivePreviewProps) {
  const [resolution, setResolution] = useState<'create_new' | 'replace_existing'>('create_new')
  const showConflict = preview.nameConflict
  const canReplace = preview.nameConflict && preview.existingProjectId

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-[13px] font-medium text-text-0">{preview.projectName}</h3>
        <div className="flex flex-wrap gap-3 text-[11px] text-text-2">
          <span>{preview.endpointCount} endpoint{preview.endpointCount !== 1 ? 's' : ''}</span>
          {preview.includesRecordings && <span>{preview.recordingCount} recording{preview.recordingCount !== 1 ? 's' : ''}</span>}
          {preview.includesRequests && <span>Includes request history</span>}
        </div>
        <p className="text-[11px] text-text-2">
          Exported: {new Date(preview.exportedAt).toLocaleDateString()} (v{preview.appVersion})
        </p>
      </div>

      {showConflict && (
        <div className="space-y-3 rounded border border-yellow-500/30 bg-yellow-500/5 p-3">
          <div className="flex items-center gap-2 text-[12px] text-yellow-500">
            <AlertTriangle size={14} aria-hidden="true" />
            <span className="font-medium">A project named "{preview.projectName}" already exists</span>
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[11px] text-text-1">
              <input
                type="radio"
                name="conflict"
                checked={resolution === 'create_new'}
                onChange={() => setResolution('create_new')}
              />
              Create as new project
            </label>
            {canReplace && (
              <label className="flex items-center gap-2 text-[11px] text-text-1">
                <input
                  type="radio"
                  name="conflict"
                  checked={resolution === 'replace_existing'}
                  onChange={() => setResolution('replace_existing')}
                />
                <span>
                  Replace existing project
                  <span className="ml-1 text-[10px] text-red-400">(overwrites all data)</span>
                </span>
              </label>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button
          type="button"
          onClick={() => onConfirm(resolution, preview.existingProjectId ?? undefined)}
          className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Import Project
        </button>
      </div>
    </div>
  )
}
```

**Step 7: Commit**

```bash
git add src/features/import-export/import-steps/
git commit -m "feat(import-export): add preview step components for all import formats"
```

---

### Task 5: Rewrite ImportDialog as multi-step wizard

**Files:**
- Modify: `src/features/import-export/ImportDialog.tsx`

**Step 1: Rewrite ImportDialog.tsx**

Replace the entire file. The dialog orchestrates steps, calling IPC commands at transitions:

```tsx
import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { useProjectStore, useEndpointStore } from '@/shared/stores'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import { importCommands } from '@/services/tauri'
import { open } from '@tauri-apps/plugin-dialog'
import { FormatStep } from './import-steps/format-step'
import { ImportProgress } from './import-steps/import-progress'
import { ImportResultView } from './import-steps/import-result'
import { OpenapiPreview } from './import-steps/openapi-preview'
import { PostmanPreview } from './import-steps/postman-preview'
import { JsonPreview } from './import-steps/json-preview'
import { CurlPreview } from './import-steps/curl-preview'
import { ArchivePreview } from './import-steps/archive-preview'
import type { ImportFormat } from '@/shared/stores/importExportStore'

const FILE_FILTERS: Record<string, { name: string; extensions: string[] }> = {
  openapi: { name: 'OpenAPI', extensions: ['json', 'yaml', 'yml'] },
  postman: { name: 'Postman Collection', extensions: ['json'] },
  archive: { name: 'Project Archive', extensions: ['zip'] },
  json: { name: 'JSON Endpoints', extensions: ['json'] },
}

const STEP_TITLES: Record<string, string> = {
  format: 'Import',
  source: 'Select Source',
  preview: 'Preview',
  importing: 'Importing',
  done: 'Result',
}

export function ImportDialog() {
  const isOpen = useImportExportStore((s) => s.importOpen)
  const step = useImportExportStore((s) => s.importStep)
  const format = useImportExportStore((s) => s.importFormat)
  const previewData = useImportExportStore((s) => s.previewData)
  const importResult = useImportExportStore((s) => s.importResult)
  const filePath = useImportExportStore((s) => s.importFilePath)
  const targetProjectId = useImportExportStore((s) => s.targetProjectId)
  const closeImport = useImportExportStore((s) => s.closeImport)
  const setFormat = useImportExportStore((s) => s.setImportFormat)
  const setStep = useImportExportStore((s) => s.setImportStep)
  const setFilePath = useImportExportStore((s) => s.setImportFilePath)
  const setPreviewData = useImportExportStore((s) => s.setPreviewData)
  const setImportResult = useImportExportStore((s) => s.setImportResult)
  const goBack = useImportExportStore((s) => s.importGoBack)

  const activeProject = useProjectStore((s) => s.activeProject)
  const loadEndpoints = useEndpointStore((s) => s.loadEndpoints)
  const canUse = useLicenseStore((s) => s.canUse)

  const [curlInput, setCurlInput] = useState('')
  const [overwrite, setOverwrite] = useState(false)

  const projectId = targetProjectId ?? activeProject?.id

  async function handleFormatSelect(fmt: ImportFormat) {
    if (!canUse('import_export')) return
    setFormat(fmt)
    if (fmt === 'curl') return // curl goes to source step (textarea)

    // For file-based formats, immediately open file picker
    const filter = FILE_FILTERS[fmt]
    const file = await open({
      filters: filter ? [filter] : undefined,
    })
    if (!file) {
      goBack()
      return
    }
    setFilePath(file)

    // Parse for preview
    setStep('preview')
    try {
      if (fmt === 'openapi') {
        const spec = await importCommands.parseOpenapiForPreview(file)
        setPreviewData({ type: 'openapi', data: spec })
      } else if (fmt === 'postman') {
        const preview = await importCommands.parsePostmanForPreview(file)
        setPreviewData({ type: 'postman', data: preview })
      } else if (fmt === 'json') {
        const preview = await importCommands.parseJsonForPreview(file)
        setPreviewData({ type: 'json', data: preview })
      } else if (fmt === 'archive') {
        const preview = await importCommands.previewArchive(file)
        setPreviewData({ type: 'archive', data: preview })
      }
    } catch (e) {
      setImportResult({ success: false, message: `Failed to parse file: ${e instanceof Error ? e.message : String(e)}` })
      setStep('done')
    }
  }

  async function handleCurlPreview() {
    if (!curlInput.trim()) return
    setStep('preview')
    try {
      const parsed = await importCommands.parseCurl(curlInput)
      setPreviewData({ type: 'curl', data: parsed })
    } catch (e) {
      setImportResult({ success: false, message: `Failed to parse cURL: ${e instanceof Error ? e.message : String(e)}` })
      setStep('done')
    }
  }

  async function handleImportOpenapi() {
    if (!filePath || !projectId) return
    setStep('importing')
    try {
      const summary = await importCommands.openapi({
        project_id: projectId,
        file_path: filePath,
        selected_items: [],
        overwrite,
      })
      await loadEndpoints(projectId)
      setImportResult({
        success: summary.success,
        message: `Imported ${summary.imported} endpoint${summary.imported !== 1 ? 's' : ''}${summary.skipped ? `, skipped ${summary.skipped}` : ''}`,
        details: { imported: summary.imported, skipped: summary.skipped, errors: summary.errors },
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportPostman() {
    if (!filePath || !projectId) return
    setStep('importing')
    try {
      const summary = await importCommands.postman({
        project_id: projectId,
        file_path: filePath,
        selected_items: [],
        overwrite,
      })
      await loadEndpoints(projectId)
      setImportResult({
        success: summary.success,
        message: `Imported ${summary.imported} endpoint${summary.imported !== 1 ? 's' : ''}${summary.skipped ? `, skipped ${summary.skipped}` : ''}`,
        details: { imported: summary.imported, skipped: summary.skipped, errors: summary.errors },
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportJson() {
    if (!filePath || !projectId) return
    setStep('importing')
    try {
      const summary = await importCommands.jsonEndpoints({
        project_id: projectId,
        file_path: filePath,
        overwrite,
      })
      await loadEndpoints(projectId)
      setImportResult({
        success: summary.success,
        message: `Imported ${summary.imported} endpoint${summary.imported !== 1 ? 's' : ''}${summary.skipped ? `, skipped ${summary.skipped}` : ''}`,
        details: { imported: summary.imported, skipped: summary.skipped, errors: summary.errors },
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportCurl(options: { endpointName: string; endpointType: string; includeAuthHeaders: boolean }) {
    if (!curlInput.trim() || !projectId) return
    setStep('importing')
    try {
      await importCommands.curl(curlInput, {
        project_id: projectId,
        endpoint_name: options.endpointName,
        endpoint_type: options.endpointType,
        include_auth_headers: options.includeAuthHeaders,
      })
      await loadEndpoints(projectId)
      setImportResult({ success: true, message: 'Imported 1 endpoint from cURL' })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportArchive(conflictResolution: 'create_new' | 'replace_existing', existingProjectId?: string) {
    if (!filePath) return
    setStep('importing')
    try {
      const result = await importCommands.archive({
        filePath,
        conflictResolution,
        existingProjectId: existingProjectId ?? null,
      })
      setImportResult({
        success: result.success,
        message: `Imported project "${result.projectName}" with ${result.endpointCount} endpoint${result.endpointCount !== 1 ? 's' : ''}${result.recordingCount ? `, ${result.recordingCount} recording${result.recordingCount !== 1 ? 's' : ''}` : ''}`,
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  const canGoBack = step === 'source' || (step === 'preview' && format === 'curl')

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeImport()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[14px]">
            {canGoBack && (
              <button type="button" onClick={goBack} className="rounded p-0.5 hover:bg-bg-hover" aria-label="Go back">
                <ArrowLeft size={14} aria-hidden="true" />
              </button>
            )}
            {STEP_TITLES[step] ?? 'Import'}
          </DialogTitle>
        </DialogHeader>

        {step === 'format' && (
          <FormatStep onSelect={handleFormatSelect} />
        )}

        {step === 'source' && format === 'curl' && (
          <div className="space-y-3">
            <textarea
              value={curlInput}
              onChange={(e) => setCurlInput(e.target.value)}
              placeholder="Paste cURL command here..."
              className="h-32 w-full rounded border border-border bg-bg-raised p-2 font-mono text-[12px] text-text-0 placeholder:text-text-2 focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={handleCurlPreview}
              disabled={!curlInput.trim()}
              className="w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Parse
            </button>
          </div>
        )}

        {step === 'preview' && previewData?.type === 'openapi' && (
          <OpenapiPreview spec={previewData.data} overwrite={overwrite} onOverwriteChange={setOverwrite} onConfirm={handleImportOpenapi} onBack={goBack} />
        )}

        {step === 'preview' && previewData?.type === 'postman' && (
          <PostmanPreview preview={previewData.data} overwrite={overwrite} onOverwriteChange={setOverwrite} onConfirm={handleImportPostman} onBack={goBack} />
        )}

        {step === 'preview' && previewData?.type === 'json' && (
          <JsonPreview preview={previewData.data} overwrite={overwrite} onOverwriteChange={setOverwrite} onConfirm={handleImportJson} onBack={goBack} />
        )}

        {step === 'preview' && previewData?.type === 'curl' && (
          <CurlPreview parsed={previewData.data} onConfirm={handleImportCurl} onBack={() => { setPreviewData(null); setStep('source') }} />
        )}

        {step === 'preview' && previewData?.type === 'archive' && (
          <ArchivePreview preview={previewData.data} onConfirm={handleImportArchive} onBack={goBack} />
        )}

        {step === 'importing' && (
          <ImportProgress />
        )}

        {step === 'done' && importResult && (
          <ImportResultView result={importResult} onClose={closeImport} />
        )}
      </DialogContent>
    </Dialog>
  )
}
```

**Step 2: Commit**

```bash
git add src/features/import-export/ImportDialog.tsx
git commit -m "feat(import-export): rewrite ImportDialog as multi-step wizard with previews"
```

---

### Task 6: Export step components

**Files:**
- Create: `src/features/import-export/export-steps/openapi-preview.tsx`
- Create: `src/features/import-export/export-steps/archive-options.tsx`
- Create: `src/features/import-export/export-steps/docker-options.tsx`
- Create: `src/features/import-export/export-steps/export-progress.tsx`
- Create: `src/features/import-export/export-steps/export-result.tsx`
- Create: `src/features/import-export/export-steps/export-format-step.tsx`

**Step 1: Create export-format-step.tsx**

```tsx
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
```

**Step 2: Create openapi-preview.tsx (export)**

```tsx
import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { exportCommands } from '@/services/tauri'
import { ScrollArea } from '@/shared/components/ui/scroll-area'

interface OpenapiExportPreviewProps {
  projectId: string
  format: 'json' | 'yaml'
  onSave: () => void
  onBack: () => void
}

export function OpenapiExportPreview({ projectId, format, onSave, onBack }: OpenapiExportPreviewProps) {
  const [content, setContent] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [endpointCount, setEndpointCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    exportCommands.openapiPreview(projectId, format).then((spec) => {
      if (cancelled) return
      setContent(spec)
      // Count paths as rough endpoint count
      try {
        const parsed = format === 'json' ? JSON.parse(spec) : null
        if (parsed?.paths) setEndpointCount(Object.keys(parsed.paths).length)
      } catch { /* ignore parse errors for yaml */ }
    }).catch((e) => {
      if (!cancelled) setError(e instanceof Error ? e.message : String(e))
    })
    return () => { cancelled = true }
  }, [projectId, format])

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-[12px] text-red-400">{error}</p>
        <button type="button" onClick={onBack} className="w-full rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover">Back</button>
      </div>
    )
  }

  if (content === null) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 size={20} className="animate-spin text-accent" aria-hidden="true" />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {endpointCount > 0 && <p className="text-[11px] text-text-2">{endpointCount} path{endpointCount !== 1 ? 's' : ''}</p>}
      <ScrollArea className="h-[300px] rounded border border-border">
        <pre className="p-3 font-mono text-[11px] text-text-1 leading-relaxed">{content}</pre>
      </ScrollArea>
      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={onSave} className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Save File
        </button>
      </div>
    </div>
  )
}
```

**Step 3: Create archive-options.tsx**

```tsx
import { useState } from 'react'
import { Switch } from '@/shared/components/ui/switch'
import { Label } from '@/shared/components/ui/label'

interface ArchiveOptionsProps {
  onConfirm: (options: { includeRecordings: boolean; includeRequests: boolean }) => void
  onBack: () => void
}

export function ArchiveOptions({ onConfirm, onBack }: ArchiveOptionsProps) {
  const [includeRecordings, setIncludeRecordings] = useState(true)
  const [includeRequests, setIncludeRequests] = useState(false)

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <Switch id="recordings" checked={includeRecordings} onCheckedChange={setIncludeRecordings} className="mt-0.5" />
          <div>
            <Label htmlFor="recordings" className="text-[12px] text-text-0">Include recordings</Label>
            <p className="text-[11px] text-text-2">Saved response recordings from mock endpoints</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Switch id="requests" checked={includeRequests} onCheckedChange={setIncludeRequests} className="mt-0.5" />
          <div>
            <Label htmlFor="requests" className="text-[12px] text-text-0">Include request history</Label>
            <p className="text-[11px] text-text-2">Logged requests and responses from the feed</p>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={() => onConfirm({ includeRecordings, includeRequests })} className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Choose Location
        </button>
      </div>
    </div>
  )
}
```

**Step 4: Create docker-options.tsx**

```tsx
import { useState } from 'react'
import { Folder } from 'lucide-react'
import { open } from '@tauri-apps/plugin-dialog'

interface DockerOptionsProps {
  onConfirm: (directoryPath: string) => void
  onBack: () => void
}

export function DockerOptions({ onConfirm, onBack }: DockerOptionsProps) {
  const [directory, setDirectory] = useState<string | null>(null)

  async function handlePickDir() {
    const dir = await open({ directory: true })
    if (dir) setDirectory(dir)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-[12px] text-text-1">The following files will be generated:</p>
        <ul className="space-y-1 pl-4 text-[11px] text-text-2">
          <li className="list-disc">Dockerfile</li>
          <li className="list-disc">docker-compose.yml</li>
          <li className="list-disc">Mock server configuration</li>
        </ul>
      </div>

      <button
        type="button"
        onClick={handlePickDir}
        className="flex w-full items-center gap-2 rounded border border-dashed border-border px-3 py-3 text-[12px] text-text-2 hover:border-accent hover:text-accent"
      >
        <Folder size={16} aria-hidden="true" />
        {directory ? directory : 'Choose output directory'}
      </button>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button
          type="button"
          onClick={() => directory && onConfirm(directory)}
          disabled={!directory}
          className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Export
        </button>
      </div>
    </div>
  )
}
```

**Step 5: Create export-progress.tsx**

```tsx
import { Loader2 } from 'lucide-react'

interface ExportProgressProps {
  message?: string
}

export function ExportProgress({ message = 'Exporting...' }: ExportProgressProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8">
      <Loader2 size={24} className="animate-spin text-accent" aria-hidden="true" />
      <p className="text-[12px] text-text-2">{message}</p>
    </div>
  )
}
```

**Step 6: Create export-result.tsx**

```tsx
import { CheckCircle2, AlertCircle } from 'lucide-react'
import type { ExportResult } from '@/shared/stores/importExportStore'

interface ExportResultProps {
  result: ExportResult
  onClose: () => void
}

export function ExportResultView({ result, onClose }: ExportResultProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        {result.success ? (
          <CheckCircle2 size={20} className="shrink-0 text-green-500" aria-hidden="true" />
        ) : (
          <AlertCircle size={20} className="shrink-0 text-red-500" aria-hidden="true" />
        )}
        <div className="min-w-0 space-y-1">
          <p className="text-[13px] font-medium text-text-0">
            {result.success ? 'Export Complete' : 'Export Failed'}
          </p>
          <p className="text-[12px] text-text-1">{result.message}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        Done
      </button>
    </div>
  )
}
```

**Step 7: Commit**

```bash
git add src/features/import-export/export-steps/
git commit -m "feat(import-export): add export step components"
```

---

### Task 7: Rewrite ExportDialog as multi-step wizard

**Files:**
- Modify: `src/features/import-export/ExportDialog.tsx`

**Step 1: Rewrite ExportDialog.tsx**

```tsx
import { ArrowLeft } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { useProjectStore } from '@/shared/stores'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import { exportCommands } from '@/services/tauri'
import { save, open } from '@tauri-apps/plugin-dialog'
import { ExportFormatStep } from './export-steps/export-format-step'
import { OpenapiExportPreview } from './export-steps/openapi-preview'
import { ArchiveOptions } from './export-steps/archive-options'
import { DockerOptions } from './export-steps/docker-options'
import { ExportProgress } from './export-steps/export-progress'
import { ExportResultView } from './export-steps/export-result'
import type { ExportFormat } from '@/shared/stores/importExportStore'

const STEP_TITLES: Record<string, string> = {
  format: 'Export',
  options: 'Options',
  preview: 'Preview',
  exporting: 'Exporting',
  done: 'Result',
}

export function ExportDialog() {
  const isOpen = useImportExportStore((s) => s.exportOpen)
  const format = useImportExportStore((s) => s.exportFormat)
  const step = useImportExportStore((s) => s.exportStep)
  const exportResult = useImportExportStore((s) => s.exportResult)
  const closeExport = useImportExportStore((s) => s.closeExport)
  const setFormat = useImportExportStore((s) => s.setExportFormat)
  const setStep = useImportExportStore((s) => s.setExportStep)
  const setExportResult = useImportExportStore((s) => s.setExportResult)
  const goBack = useImportExportStore((s) => s.exportGoBack)
  const activeProject = useProjectStore((s) => s.activeProject)
  const canUse = useLicenseStore((s) => s.canUse)

  function handleFormatSelect(fmt: ExportFormat) {
    if (!canUse('import_export')) return
    setFormat(fmt)
    // OpenAPI goes to preview step, others go to options
    if (fmt === 'openapi-json' || fmt === 'openapi-yaml') {
      setStep('preview')
    }
  }

  async function handleOpenapiSave() {
    if (!activeProject || !format) return
    const fmtStr = format === 'openapi-json' ? 'json' : 'yaml'
    const ext = fmtStr === 'json' ? 'json' : 'yaml'
    const safeName = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const filePath = await save({
      defaultPath: `${safeName}.openapi.${ext}`,
      filters: [{ name: `OpenAPI ${ext.toUpperCase()}`, extensions: [ext] }],
    })
    if (!filePath) return

    setStep('exporting')
    try {
      const result = await exportCommands.openapi({
        projectId: activeProject.id,
        format: fmtStr,
        filePath,
      })
      setExportResult({
        success: result.success,
        message: `Exported ${result.endpointCount} endpoint${result.endpointCount !== 1 ? 's' : ''} to ${result.filePath}`,
      })
    } catch (e) {
      setExportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleArchiveExport(options: { includeRecordings: boolean; includeRequests: boolean }) {
    if (!activeProject) return
    const safeName = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const filePath = await save({
      defaultPath: `${safeName}.apidev.zip`,
      filters: [{ name: 'Project Archive', extensions: ['zip'] }],
    })
    if (!filePath) return

    setStep('exporting')
    try {
      const result = await exportCommands.archive({
        projectId: activeProject.id,
        includeRecordings: options.includeRecordings,
        includeRequests: options.includeRequests,
        filePath,
      })
      const size = result.archiveSize >= 1024 * 1024
        ? `${(result.archiveSize / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(result.archiveSize / 1024)} KB`
      setExportResult({
        success: result.success,
        message: `Exported to ${result.filePath} (${size}, ${result.endpointCount} endpoints${result.recordingCount ? `, ${result.recordingCount} recordings` : ''}${result.requestCount ? `, ${result.requestCount} requests` : ''})`,
      })
    } catch (e) {
      setExportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleDockerExport(directoryPath: string) {
    if (!activeProject) return
    setStep('exporting')
    try {
      const result = await exportCommands.docker({
        projectId: activeProject.id,
        directoryPath,
        files: [],
      })
      setExportResult({
        success: result.success,
        message: `Docker package exported to ${result.directoryPath} (${result.fileCount} file${result.fileCount !== 1 ? 's' : ''})`,
      })
    } catch (e) {
      setExportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  const canGoBack = step === 'options' || step === 'preview'

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeExport()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[14px]">
            {canGoBack && (
              <button type="button" onClick={goBack} className="rounded p-0.5 hover:bg-bg-hover" aria-label="Go back">
                <ArrowLeft size={14} aria-hidden="true" />
              </button>
            )}
            {STEP_TITLES[step] ?? 'Export'}
          </DialogTitle>
        </DialogHeader>

        {step === 'format' && (
          <ExportFormatStep onSelect={handleFormatSelect} />
        )}

        {step === 'preview' && (format === 'openapi-json' || format === 'openapi-yaml') && activeProject && (
          <OpenapiExportPreview
            projectId={activeProject.id}
            format={format === 'openapi-json' ? 'json' : 'yaml'}
            onSave={handleOpenapiSave}
            onBack={goBack}
          />
        )}

        {step === 'options' && format === 'archive' && (
          <ArchiveOptions onConfirm={handleArchiveExport} onBack={goBack} />
        )}

        {step === 'options' && format === 'docker' && (
          <DockerOptions onConfirm={handleDockerExport} onBack={goBack} />
        )}

        {step === 'exporting' && (
          <ExportProgress />
        )}

        {step === 'done' && exportResult && (
          <ExportResultView result={exportResult} onClose={closeExport} />
        )}
      </DialogContent>
    </Dialog>
  )
}
```

**Step 2: Commit**

```bash
git add src/features/import-export/ExportDialog.tsx
git commit -m "feat(import-export): rewrite ExportDialog as multi-step wizard with save dialogs"
```

---

### Task 8: Add Import/Export to project dropdown menu

**Files:**
- Modify: `src/app/Sidebar.tsx`

**Step 1: Add menu items to ProjectDropdown**

In `src/app/Sidebar.tsx`, add import to the component imports and add two menu items after "New Project". The import statement for the store and the menu items:

Add import at top:
```ts
import { useImportExportStore } from '@/shared/stores/importExportStore'
```

Add two new icons to the existing lucide import:
```ts
import { Import, FileOutput } from 'lucide-react'
```

Inside `ProjectDropdown`, add after the existing store hooks:
```ts
const openImport = useImportExportStore((s) => s.openImport)
const openExport = useImportExportStore((s) => s.openExport)
```

After the "New Project" `DropdownMenuItem` (before `</DropdownMenuContent>`), add:
```tsx
<DropdownMenuSeparator />
<DropdownMenuItem onClick={openImport}>
  <Import size={14} />
  <span>Import</span>
</DropdownMenuItem>
<DropdownMenuItem onClick={openExport} disabled={!activeProject}>
  <FileOutput size={14} />
  <span>Export Project</span>
</DropdownMenuItem>
```

**Step 2: Commit**

```bash
git add src/app/Sidebar.tsx
git commit -m "feat(import-export): add import/export to project dropdown menu"
```

---

### Task 9: Add Import/Export section panel view

**Files:**
- Create: `src/features/import-export/ImportExportPanel.tsx`
- Modify: `src/app/MainPanels.tsx`

**Step 1: Create ImportExportPanel.tsx**

A landing page shown when the "Import / Export" sidebar section is active, with quick-action buttons:

```tsx
import { FileUp, FileDown, FileText, Terminal, Archive, Database, Container } from 'lucide-react'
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
```

**Step 2: Wire into MainPanels.tsx**

Add import at top of `src/app/MainPanels.tsx`:
```ts
import { ImportExportPanel } from '@/features/import-export/ImportExportPanel'
```

In `MainViewContent`, add before the final `return` fallback:
```tsx
if (activeSection === 'import-export') {
  return <ImportExportPanel />
}
```

**Step 3: Commit**

```bash
git add src/features/import-export/ImportExportPanel.tsx src/app/MainPanels.tsx
git commit -m "feat(import-export): add import/export panel view for sidebar section"
```

---

### Task 10: Update store barrel export and verify build

**Files:**
- Modify: `src/shared/stores/index.ts` (if importExportStore is not already exported)

**Step 1: Check and update barrel export**

Verify `useImportExportStore` is exported from `src/shared/stores/index.ts`. If not, add it.

**Step 2: Run build**

Run: `pnpm build`
Expected: Build succeeds with no type errors.

**Step 3: Run all tests**

Run: `pnpm test`
Expected: All tests pass including the new importExportStore tests.

**Step 4: Commit if any changes were needed**

```bash
git add -A
git commit -m "chore(import-export): update barrel exports and verify build"
```
