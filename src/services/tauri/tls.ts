import { invoke } from './invoke';

export interface CertificateStatus {
  exists: boolean;
  cert_path: string | null;
  key_path: string | null;
  fingerprint: string | null;
  expires_at: string | null;
  days_until_expiry: number | null;
}

export interface CertificateInfo {
  cert_path: string;
  key_path: string;
  fingerprint: string;
  expires_at: string;
  days_until_expiry: number;
}

export interface TrustInstructions {
  platform: string;
  instructions: string[];
  command: string | null;
}

export const tlsCommands = {
  getStatus: () =>
    invoke<CertificateStatus>('get_certificate_status'),

  generate: () =>
    invoke<CertificateInfo>('generate_certificate'),

  getTrustInstructions: () =>
    invoke<TrustInstructions>('get_certificate_trust_instructions'),
};
