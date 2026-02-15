import { invoke } from './invoke';
import type { ApiRequest, RequestFilter } from '@/shared/types';

/** Data for logging a new request (mirrors Rust LoggedRequest). */
export interface LoggedRequest {
  project_id: string;
  endpoint_id?: string | null;
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body?: string | null;
  status_code: number;
  response_headers?: Record<string, string> | null;
  response_body?: string | null;
  ip?: string | null;
  forwarded_for?: string | null;
  session_id?: string | null;
  duration?: number | null;
  is_recording: boolean;
  tags: string[];
}

export const requestCommands = {
  log: (request: LoggedRequest) =>
    invoke<string>('log_request', { request }),

  get: (id: string) =>
    invoke<ApiRequest>('get_request', { id }),

  list: (projectId: string, filters: RequestFilter) =>
    invoke<ApiRequest[]>('get_requests', { projectId, filters }),

  star: (id: string, starred: boolean) =>
    invoke<void>('star_request', { id, starred }),

  delete: (ids: string[]) =>
    invoke<void>('delete_requests', { ids }),

  deleteAll: (projectId: string) =>
    invoke<void>('delete_all_requests', { projectId }),
};
