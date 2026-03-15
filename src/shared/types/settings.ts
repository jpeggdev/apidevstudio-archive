export type Theme = 'dark' | 'light' | 'system';
export type McpLoggingMode = 'off' | 'rolling' | 'persist';
export type DarkColorScheme = 'ayu-mirage' | 'dracula' | 'everforest-dark' | 'github-dark' | 'rose-pine-moon' | 'solarized-dark';
export type LightColorScheme = 'everforest-light' | 'github-light' | 'paper' | 'rose-pine-dawn' | 'solarized-light' | 'zinc';
export type ColorScheme = DarkColorScheme | LightColorScheme | string;
export const DEFAULT_DARK_SCHEME: DarkColorScheme = 'dracula';
export const DEFAULT_LIGHT_SCHEME: LightColorScheme = 'paper';
export type LicenseStatus = 'free' | 'pro';

export interface AppSettings {
  theme: Theme;
  default_port: number;
  close_to_tray: boolean;
  minimize_on_start: boolean;
  scrollbar_always_visible: boolean;
  confirm_before_delete: boolean;
  animations_enabled: boolean;
  dark_color_scheme: string;
  light_color_scheme: string;
  adaptive_time_enabled: boolean;
  adaptive_battery_enabled: boolean;
  check_updates_on_launch: boolean;
  auto_download_updates: boolean;
  auto_install_updates: boolean;
  start_on_boot: boolean;
  mcp_port: number;
  mcp_auto_start: boolean;
  mcp_logging_mode: McpLoggingMode;
  developer_mode: boolean;
  error_reporting_enabled: boolean;
  license_key: string | null;
  license_email: string | null;
  license_status: LicenseStatus;
  license_activated_at: string | null;
  machine_id: string | null;
}

export type ProFeature = 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple_windows' | 'import_export';

export interface ServerStatus {
  is_running: boolean;
  port: number;
  https_enabled: boolean;
}

export interface McpStatus {
  is_running: boolean;
  port: number;
}

export interface TunnelStatus {
  is_active: boolean;
  provider: string | null;
  public_url: string | null;
}

export interface ServerStartResult {
  port: number;
  https: boolean;
}
