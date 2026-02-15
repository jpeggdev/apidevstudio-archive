import type { EndpointType, HttpMethod } from './endpoint';

export interface ApiRequest {
  id: string;
  project_id: string;
  endpoint_id: string | null;
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: string | null;
  status_code: number;
  response_headers: Record<string, string> | null;
  response_body: string | null;
  ip: string | null;
  forwarded_for: string | null;
  session_id: string | null;
  duration: number | null;
  is_starred: boolean;
  is_recording: boolean;
  tags: string[];
  timestamp: string;
}

export interface RequestSummary {
  id: string;
  method: string;
  path: string;
  status_code: number;
  duration: number | null;
  is_starred: boolean;
  timestamp: string;
  endpoint_type: EndpointType | null;
}

export interface RequestFilter {
  method?: HttpMethod;
  status_code?: number;
  is_starred?: boolean;
  limit?: number;
}

export interface RecordingSession {
  session_id: string;
  request_count: number;
  first_timestamp: string;
  last_timestamp: string;
  endpoint_ids: string[];
}
