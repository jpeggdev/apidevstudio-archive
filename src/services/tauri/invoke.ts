import { invoke as tauriInvoke } from '@tauri-apps/api/core';

interface Breadcrumb {
  command: string;
  timestamp: number;
  error?: string;
}

const breadcrumbs: Breadcrumb[] = [];
const MAX_BREADCRUMBS = 1000;

export function getBreadcrumbs(): Breadcrumb[] {
  return breadcrumbs;
}

export async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const entry: Breadcrumb = { command, timestamp: Date.now() };
  if (breadcrumbs.length >= MAX_BREADCRUMBS) {
    breadcrumbs.shift();
  }
  breadcrumbs.push(entry);
  try {
    return await tauriInvoke<T>(command, args);
  } catch (error) {
    entry.error = String(error);
    throw error;
  }
}
