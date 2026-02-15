import React from 'react';
import { ToastProvider } from '@/shared/components/ToastProvider';
import { AppShell } from './AppShell';
import { useAppInit } from './useAppInit';
import { useEventSubscriptions } from './useEventSubscriptions';

export function App() {
  useAppInit();
  useEventSubscriptions();

  return (
    <>
      <AppShell />
      <ToastProvider />
    </>
  );
}
