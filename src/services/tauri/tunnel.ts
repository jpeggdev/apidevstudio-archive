import { invoke } from './invoke';

export type TunnelProvider = 'cloudflared' | 'ngrok' | 'localtunnel';

export interface DetectedTunnels {
  cloudflared: boolean;
  ngrok: boolean;
  localtunnel: boolean;
}

export interface TunnelInfo {
  project_id: string;
  provider: TunnelProvider;
  public_url: string;
  port: number;
  started_at: string;
}

export const tunnelCommands = {
  detectBinaries: () =>
    invoke<DetectedTunnels>('detect_tunnel_binaries'),

  start: (projectId: string, port: number, provider: TunnelProvider) =>
    invoke<TunnelInfo>('start_tunnel', { projectId, port, provider }),

  stop: (projectId: string) =>
    invoke<void>('stop_tunnel', { projectId }),

  getStatus: (projectId: string) =>
    invoke<TunnelInfo | null>('get_tunnel_status', { projectId }),

  isCloudflaredDownloaded: () =>
    invoke<boolean>('is_cloudflared_downloaded'),

  downloadCloudflared: () =>
    invoke<string>('download_cloudflared'),
};
