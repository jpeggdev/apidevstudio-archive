import { invoke } from './invoke';
import type { ApiRequest, RecordingSession, HttpMethod, Endpoint } from '@/shared/types';
import type { LoggedRequest } from './requests';

export interface GenerateMockRequest {
  proxy_endpoint_id: string;
  mock_name: string;
  mock_path: string;
  mock_method: HttpMethod;
  disable_proxy_after?: boolean;
}

export interface ReplayConfig {
  session_id: string;
  target_url: string;
  speed: number;
  headers: Record<string, string>;
}

export interface ReplayStepResult {
  recording_id: string;
  method: string;
  path: string;
  expected_status: number;
  actual_status: number | null;
  success: boolean;
  error: string | null;
  duration_ms: number;
}

export interface ReplayResult {
  total: number;
  completed: number;
  failed: number;
  results: ReplayStepResult[];
}

export const recordingCommands = {
  log: (recording: LoggedRequest) =>
    invoke<string>('log_recording', { recording }),

  get: (endpointId: string) =>
    invoke<ApiRequest[]>('get_recordings', { endpointId }),

  count: (endpointId: string) =>
    invoke<number>('get_recordings_count', { endpointId }),

  countBatch: (endpointIds: string[]) =>
    invoke<Record<string, number>>('get_recordings_count_batch', { endpointIds }),

  delete: (id: string) =>
    invoke<void>('delete_recording', { id }),

  deleteAll: (endpointId: string) =>
    invoke<void>('delete_recordings', { endpointId }),

  generateMock: (request: GenerateMockRequest) =>
    invoke<Endpoint>('generate_mock_from_recordings', { request }),

  getSessions: (projectId: string) =>
    invoke<RecordingSession[]>('get_recording_sessions', { projectId }),

  getSessionRecordings: (sessionId: string) =>
    invoke<ApiRequest[]>('get_session_recordings', { sessionId }),

  replay: (config: ReplayConfig) =>
    invoke<ReplayResult>('replay_session', { config }),
};
