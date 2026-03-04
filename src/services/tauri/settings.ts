import { invoke } from './invoke';
import type { AppSettings } from '@/shared/types';

/** Partial update data for settings (mirrors Rust UpdateSettingsData). */
export interface UpdateSettingsData {
  theme?: AppSettings['theme'];
  default_port?: number;
  close_to_tray?: boolean;
  minimize_on_start?: boolean;
  scrollbar_always_visible?: boolean;
  confirm_before_delete?: boolean;
  animations_enabled?: boolean;
  dark_color_scheme?: string;
  light_color_scheme?: string;
  adaptive_time_enabled?: boolean;
  adaptive_battery_enabled?: boolean;
  check_updates_on_launch?: boolean;
  auto_download_updates?: boolean;
  auto_install_updates?: boolean;
  start_on_boot?: boolean;
  mcp_port?: number;
  mcp_auto_start?: boolean;
  mcp_logging_mode?: AppSettings['mcp_logging_mode'];
  developer_mode?: boolean;
  error_reporting_enabled?: boolean;
}

export const settingsCommands = {
  get: () =>
    invoke<AppSettings>('get_settings'),

  update: (data: UpdateSettingsData) =>
    invoke<AppSettings>('update_settings', { data }),

  setStartOnBoot: (enabled: boolean) =>
    invoke<AppSettings>('set_start_on_boot', { enabled }),

  getStartOnBootStatus: () =>
    invoke<boolean>('get_start_on_boot_status'),
};
