export type Theme = 'dark' | 'light' | 'system';
export type McpLoggingMode = 'off' | 'rolling' | 'persist';
export type DarkColorScheme = 'nord' | 'deep-navy' | 'prismic-teal' | 'charcoal-lime' | 'deep-ocean-mint' | 'twilight-purple' | 'catppuccin-mocha' | 'dracula' | 'tokyo-night' | 'one-dark' | 'gruvbox-dark' | 'solarized-dark' | 'rose-pine' | 'rose-pine-moon' | 'kanagawa' | 'everforest-dark' | 'ayu-dark' | 'ayu-mirage' | 'moonlight' | 'palenight' | 'github-dark';
export type LightColorScheme = 'warm-sand' | 'cool-grey' | 'terracotta-olive' | 'cool-blue' | 'catppuccin-latte' | 'solarized-light' | 'rose-pine-dawn' | 'gruvbox-light' | 'everforest-light' | 'github-light' | 'ayu-light' | 'one-light' | 'tokyo-night-light' | 'sepia' | 'paper' | 'ivory' | 'blush' | 'mint-cream' | 'lavender-mist' | 'arctic' | 'peach' | 'slate' | 'zinc' | 'sand-dollar';
export type ColorScheme = DarkColorScheme | LightColorScheme | string;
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
