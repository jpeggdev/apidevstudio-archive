# Import/Export Feature Design

## Overview

Wire up the existing Rust import/export backend (15 IPC commands) with a proper frontend UI. The current placeholder dialogs skip previews, hardcode invalid values, and don't invoke file pickers. This design replaces them with multi-step wizard dialogs.

## Entry Points

Three entry points, all calling the same store actions:

1. **Command palette** -- "Import" and "Export" commands (already wired, no changes)
2. **Project context menu** -- "Import to Project" and "Export Project" items in the project `...` menu. Project context is pre-selected.
3. **Top-level sidebar** -- "Import Project" for archive imports that create a new project (no active project required). Only shows the archive format option.

## Import Dialog

Multi-step wizard: Format > Source > Preview > Importing > Done.

### Format Step

Grid of cards: OpenAPI, Postman, cURL, Project Archive, JSON Endpoints. When no active project, only Project Archive is enabled; others disabled with "Select a project first" tooltip. Pro-only formats show lock icon on Free tier.

### OpenAPI / Postman / JSON Endpoints

Same pattern for all three:

1. **Source** -- file picker via `open()` with format-specific extensions
2. **Preview** -- call `parseOpenapiForPreview` / `parsePostmanForPreview` / `parseJsonForPreview`. Show summary card (title, version, endpoint count) and read-only endpoint list (path + method badges). Cap at 50 visible with "and N more..." footer. Overwrite toggle at bottom.
3. **Importing** -- spinner with count
4. **Done** -- imported/skipped counts, collapsible error list if any

### cURL

1. **Source** -- textarea to paste command
2. **Preview** -- call `parseCurl`. Show parsed method, URL, headers table, body preview. Inputs: endpoint name (default from URL path), type (mock/proxy toggle), include auth headers toggle.
3. **Importing** -- spinner
4. **Done** -- success with link to created endpoint

### Project Archive

1. **Source** -- file picker (`.zip`)
2. **Preview** -- call `previewArchive`. Show project name, endpoint/recording counts, app version, export date. If `nameConflict` is true, show radio group: "Create as new project" / "Replace existing project" (with warning). If `nameConflict` but no `existingProjectId`, hide replace option.
3. **Importing** -- spinner
4. **Done** -- project name, endpoint/recording/request counts, warnings list

### Navigation

Back button on every step. Close button dismisses and resets all state.

## Export Dialog

Multi-step wizard: Format > Options/Preview > Exporting > Done.

### OpenAPI (JSON/YAML)

1. **Format** -- pick JSON or YAML
2. **Preview** -- call `openapiPreview(projectId, format)`. Show generated spec in read-only monospace code block (~300px max height). Endpoint count above.
3. **Save** -- file save dialog via `save()`, default filename `{project-name}.openapi.{json|yaml}`. Call `exportCommands.openapi`.
4. **Done** -- file path and endpoint count

### Project Archive

1. **Format** -- pick archive
2. **Options** -- checkboxes: "Include recordings", "Include request history" with descriptions
3. **Save** -- file save dialog, default `{project-name}.apidev.zip`. Call `exportCommands.archive`.
4. **Done** -- file path, archive size, counts

### Docker Package

1. **Format** -- pick Docker
2. **Options** -- directory picker via `open({ directory: true })`. Show list of files that will be generated.
3. **Exporting** -- spinner
4. **Done** -- directory path and file count

### Navigation

Same as import -- back button, close resets.

## Store & Components

### Store Expansion

Expand `importExportStore` with:
- Preview data: `parsedSpec`, `postmanPreview`, `archivePreview`, `jsonPreview`, `parsedCurl`
- Export step tracking: `exportStep` (format | options | preview | exporting | done)
- Export result state
- Target project ID (for context menu pre-selection)

### Component Structure

```
src/features/import-export/
  ImportDialog.tsx              -- orchestrator
  ExportDialog.tsx              -- orchestrator
  import-steps/
    format-step.tsx             -- format card grid
    file-source-step.tsx        -- file picker
    curl-source-step.tsx        -- textarea
    openapi-preview.tsx         -- spec summary + endpoints
    postman-preview.tsx         -- collection summary + endpoints
    json-preview.tsx            -- endpoint list
    curl-preview.tsx            -- parsed command + options
    archive-preview.tsx         -- archive contents + conflict UI
    import-progress.tsx         -- spinner
    import-result.tsx           -- success/error
  export-steps/
    openapi-preview.tsx         -- code viewer
    archive-options.tsx         -- recordings/requests toggles
    docker-options.tsx          -- directory picker + file list
    export-progress.tsx         -- spinner
    export-result.tsx           -- success summary
```

## Licensing

All import/export commands except previews are Pro features. Format step shows lock icon on Free tier; clicking shows upgrade prompt. Preview/parse commands are free.

## Edge Cases

- **No active project** -- only archive import enabled (creates new project)
- **Empty project export** -- allowed, show note "This project has no endpoints"
- **Large endpoint lists** -- cap at 50 visible, "and N more..." footer
- **Import errors** -- collapsible error list on result step
- **Archive conflict, no existing project** -- hide "Replace existing", default to "Create as new"
