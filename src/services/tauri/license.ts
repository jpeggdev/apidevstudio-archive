import { invoke } from './invoke';

export interface LicenseInfo {
  status: string;
  key: string | null;
  email: string | null;
  activated_at: string | null;
  machine_id: string | null;
  limits: LicenseLimits;
}

export interface LicenseLimits {
  max_projects: number | null;
  max_endpoints: number | null;
  max_requests: number | null;
}

export interface LicenseActivationResponse {
  success: boolean;
  license: LicenseData | null;
  error: string | null;
  message: string | null;
}

export interface LicenseData {
  key: string;
  email: string;
  activated_at: string;
}

export interface LicenseCheckResponse {
  status: string;
  license: { key: string; email: string; activated_at: string } | null;
  message: string | null;
  error: string | null;
}

export const licenseCommands = {
  getInfo: () =>
    invoke<LicenseInfo>('get_license_info'),

  getMachineId: () =>
    invoke<string>('get_machine_id'),

  activateKey: (key: string) =>
    invoke<LicenseActivationResponse>('activate_license_by_key', { key }),

  activateEmail: (email: string) =>
    invoke<LicenseActivationResponse>('activate_license_by_email', { email }),

  clear: () =>
    invoke<LicenseInfo>('clear_license'),

  checkStatus: (email: string) =>
    invoke<LicenseCheckResponse>('check_license_status', { email }),
};
