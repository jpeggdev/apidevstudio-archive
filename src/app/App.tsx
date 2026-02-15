import React from 'react';
import { ToastProvider } from '@/shared/components/ToastProvider';
import { AppShell } from './AppShell';
import { useAppInit } from './useAppInit';
import { useEventSubscriptions } from './useEventSubscriptions';
import { useKeyboard } from '@/shared/hooks/useKeyboard';
import { useErrorReporting } from '@/shared/hooks/useErrorReporting';

export function App() {
  useAppInit();
  useEventSubscriptions();
  useKeyboard();
  useErrorReporting();

  return (
    <>
      <AppShell />
      <ToastProvider />
    </>
  );
}
