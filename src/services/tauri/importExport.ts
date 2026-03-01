import { invoke } from './invoke';
import type { Endpoint } from '@/shared/types';

// ── Import types ──

export interface ImportConfig {
  project_id: string;
  file_path: string;
  selected_items: SelectedItem[];
  overwrite: boolean;
}

export interface SelectedItem {
  path: string;
  method?: string;
  status_code?: number;
}

export interface ImportSummary {
  success: boolean;
  imported: number;
  skipped: number;
  errors: ImportError[];
  details: { imported: string[]; skipped: string[] };
}

export interface ImportError {
  path: string;
  method: string;
  error: string;
}

export interface ParsedSpec {
  title: string;
  version: string;
  paths: ParsedPath[];
  webhooks?: ParsedPath[];
}

export interface ParsedPath {
  path: string;
  methods: ParsedMethod[];
}

export interface ParsedMethod {
  method: string;
  operation_id: string | null;
  summary: string | null;
  description: string | null;
  folder_path: string | null;
  responses: ParsedResponse[];
}

export interface ParsedResponse {
  status_code: number;
  description: string | null;
  content_type: string | null;
  example: string | null;
  schema: unknown | null;
}

export interface ParsedEndpoint {
  path: string;
  method: string;
  summary: string;
  operation_id: string | null;
}

/** Flatten nested paths/methods into a flat endpoint list for preview display */
export function flattenSpecEndpoints(spec: ParsedSpec): ParsedEndpoint[] {
  const endpoints: ParsedEndpoint[] = []
  for (const p of spec.paths ?? []) {
    for (const m of p.methods) {
      endpoints.push({ path: p.path, method: m.method, summary: m.summary ?? '', operation_id: m.operation_id })
    }
  }
  for (const p of spec.webhooks ?? []) {
    for (const m of p.methods) {
      endpoints.push({ path: p.path, method: m.method, summary: m.summary ?? '', operation_id: m.operation_id })
    }
  }
  return endpoints
}

export interface PostmanPreview {
  name: string;
  description: string | null;
  request_count: number;
  folder_count: number;
  folders: PostmanFolderPreview[];
  requests: PostmanRequestPreview[];
  variables: PostmanVariablePreview[];
  unmapped_variables: string[];
}

export interface PostmanFolderPreview {
  name: string;
  path: string;
  request_count: number;
  requests: PostmanRequestPreview[];
}

export interface PostmanRequestPreview {
  name: string;
  method: string;
  path: string;
  folder_path: string;
}

export interface PostmanVariablePreview {
  key: string;
  value: string | null;
  mapped_to: string | null;
}

export interface ParsedCurl {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  path: string;
}

export interface CurlImportOptions {
  project_id: string;
  endpoint_name: string;
  endpoint_type: string;
  include_auth_headers: boolean;
}

export interface ProjectArchivePreview {
  version: string;
  appVersion: string;
  exportedAt: string;
  projectName: string;
  includesRequests: boolean;
  includesRecordings: boolean;
  endpointCount: number;
  recordingCount: number;
  nameConflict: boolean;
  existingProjectId: string | null;
}

export interface ProjectImportConfig {
  filePath: string;
  conflictResolution: string;
  existingProjectId?: string | null;
}

export interface ProjectImportResult {
  success: boolean;
  projectId: string;
  projectName: string;
  endpointCount: number;
  recordingCount: number;
  requestCount: number;
  warnings: string[];
}

export interface JsonEndpointPreview {
  endpointCount: number;
  projectName: string;
  exportedAt: string;
  endpoints: { name: string; method: string; path: string; endpoint_type: string }[];
}

export interface JsonImportConfig {
  project_id: string;
  file_path: string;
  overwrite: boolean;
}

// ── Export types ──

export interface OpenApiExportConfig {
  projectId: string;
  format: string;
  filePath: string;
}

export interface OpenApiExportResult {
  success: boolean;
  endpointCount: number;
  filePath: string;
  warnings: string[];
}

export interface ProjectExportConfig {
  projectId: string;
  includeRecordings: boolean;
  includeRequests: boolean;
  filePath: string;
}

export interface ProjectExportResult {
  success: boolean;
  endpointCount: number;
  recordingCount: number;
  requestCount: number;
  filePath: string;
  archiveSize: number;
}

export interface DockerExportConfig {
  projectId: string;
  directoryPath: string;
  files: { filename: string; content: string }[];
}

export interface DockerExportResult {
  success: boolean;
  fileCount: number;
  directoryPath: string;
}

// ── Import commands ──

export const importCommands = {
  openapi: (config: ImportConfig) =>
    invoke<ImportSummary>('import_openapi_spec', { config }),

  parseOpenapiForPreview: (filePath: string) =>
    invoke<ParsedSpec>('parse_openapi_for_preview', { filePath }),

  parsePostmanForPreview: (filePath: string) =>
    invoke<PostmanPreview>('parse_postman_for_preview', { filePath }),

  postman: (config: ImportConfig) =>
    invoke<ImportSummary>('import_postman_collection', { config }),

  previewArchive: (filePath: string) =>
    invoke<ProjectArchivePreview>('preview_project_archive', { filePath }),

  archive: (config: ProjectImportConfig) =>
    invoke<ProjectImportResult>('import_project_archive', { config }),

  parseCurl: (input: string) =>
    invoke<ParsedCurl>('parse_curl_command', { input }),

  curl: (curlInput: string, options: CurlImportOptions) =>
    invoke<Endpoint>('import_from_curl', { curlInput, options }),

  parseJsonForPreview: (filePath: string) =>
    invoke<JsonEndpointPreview>('parse_json_endpoints_for_preview', { filePath }),

  jsonEndpoints: (config: JsonImportConfig) =>
    invoke<ImportSummary>('import_json_endpoints', { config }),
};

// ── Export commands ──

export const exportCommands = {
  openapi: (config: OpenApiExportConfig) =>
    invoke<OpenApiExportResult>('export_openapi_spec', { config }),

  openapiPreview: (projectId: string, format: string) =>
    invoke<string>('generate_openapi_preview', { projectId, format }),

  archive: (config: ProjectExportConfig) =>
    invoke<ProjectExportResult>('export_project_archive', { config }),

  docker: (config: DockerExportConfig) =>
    invoke<DockerExportResult>('export_docker_package', { config }),

  readTextFile: (filePath: string) =>
    invoke<string>('read_text_file', { filePath }),

  writeTextFile: (config: { filePath: string; content: string }) =>
    invoke<{ success: boolean; filename: string }>('write_text_file', { config }),
};
