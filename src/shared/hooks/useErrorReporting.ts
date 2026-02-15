import { useEffect, useRef } from 'react';
import { errorCommands } from '@/services/tauri';
import type { JavaScriptError } from '@/services/tauri/errors';

const MAX_BREADCRUMBS = 1000;

export function useErrorReporting() {
  const breadcrumbs = useRef<string[]>([]);

  useEffect(() => {
    // Add breadcrumb helper
    const addBreadcrumb = (msg: string) => {
      breadcrumbs.current.push(`${new Date().toISOString()} ${msg}`);
      if (breadcrumbs.current.length > MAX_BREADCRUMBS) {
        breadcrumbs.current = breadcrumbs.current.slice(-MAX_BREADCRUMBS);
      }
    };

    // Track navigation
    const origPushState = history.pushState;
    history.pushState = function (...args) {
      addBreadcrumb(`navigate: ${args[2]}`);
      return origPushState.apply(this, args);
    };

    // Global error handler
    const handleError = (event: ErrorEvent) => {
      const jsError: JavaScriptError = {
        message: event.message,
        stack: event.error?.stack ?? null,
        url: event.filename ?? null,
        line: event.lineno ?? null,
        column: event.colno ?? null,
        timestamp: new Date().toISOString(),
      };
      errorCommands.reportJsError(jsError).catch(() => {});
      addBreadcrumb(`error: ${event.message}`);
    };

    // Unhandled promise rejection
    const handleRejection = (event: PromiseRejectionEvent) => {
      const message = event.reason?.message ?? String(event.reason);
      const jsError: JavaScriptError = {
        message: `Unhandled rejection: ${message}`,
        stack: event.reason?.stack ?? null,
        timestamp: new Date().toISOString(),
      };
      errorCommands.reportJsError(jsError).catch(() => {});
      addBreadcrumb(`rejection: ${message}`);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
      history.pushState = origPushState;
    };
  }, []);
}
