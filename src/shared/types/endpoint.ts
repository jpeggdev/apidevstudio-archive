export type EndpointType = 'mock' | 'webhook' | 'proxy';
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';
export type ResponseType = 'static' | 'sequential' | 'random' | 'conditional';
export type ProxyMode = 'live' | 'mock';
export type MockSelection = 'most_recent' | 'random' | 'sequential' | 'match_field';

export interface Endpoint {
  id: string;
  project_id: string;
  endpoint_type: EndpointType;
  name: string;
  path: string;
  method: HttpMethod;
  enabled: boolean;
  config: MockConfig | ProxyConfig | WebhookConfig;
  operation_id: string | null;
  folder_path: string;
  created_at: string;
  updated_at: string;
}

export interface MockConfig {
  response_type: ResponseType;
  status_code: number;
  headers: Record<string, string>;
  body: string;
  delay: number | null;
  variations: ResponseVariation[];
  strict_templates: boolean;
  callbacks: Callback[];
}

export interface ResponseVariation {
  id: string;
  status_code: number;
  headers: Record<string, string>;
  body: string;
  delay: number | null;
  weight: number | null;
  condition: string | null;
  callbacks: Callback[];
}

export interface Callback {
  delay_ms: number;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

export interface ProxyConfig {
  target_url: string;
  change_origin: boolean;
  preserve_host_header: boolean;
  follow_redirects: boolean;
  max_redirects: number;
  timeout: number;
  record_responses: boolean;
  auth: ProxyAuth | null;
  mode: ProxyMode;
  mock_selection: MockSelection;
  mock_match: Record<string, string> | null;
  path_rewrite: string | null;
}

export type ProxyAuth =
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'api_key'; header_name: string; token: string };

export interface WebhookConfig {
  forward_to: string | null;
  forward_headers: boolean;
  auto_respond: boolean;
  response_body: string | null;
}

export interface CreateEndpoint {
  project_id: string;
  endpoint_type: EndpointType;
  name: string;
  path: string;
  method: HttpMethod;
  config: MockConfig | ProxyConfig | WebhookConfig;
}
