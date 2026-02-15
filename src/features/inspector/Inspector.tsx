import React from 'react';
import { useInspectorStore } from '@/shared/stores/inspectorStore';
import { DirectionDiagram } from './DirectionDiagram';
import { InspectorTabs } from './InspectorTabs';
import { OverviewPanel } from './OverviewPanel';
import { RequestPanel } from './RequestPanel';
import { ResponsePanel } from './ResponsePanel';
import { MatchedRulePanel } from './MatchedRulePanel';

function TabPanel() {
  const activeTab = useInspectorStore((s) => s.activeTab);
  const request = useInspectorStore((s) => s.selectedRequest);

  if (!request) return null;

  switch (activeTab) {
    case 'overview':
      return <OverviewPanel request={request} />;
    case 'request':
      return <RequestPanel request={request} />;
    case 'response':
      return <ResponsePanel request={request} />;
    case 'matched-rule':
      return <MatchedRulePanel request={request} />;
  }
}

export function Inspector() {
  const selectedRequest = useInspectorStore((s) => s.selectedRequest);
  const activeTab = useInspectorStore((s) => s.activeTab);
  const loading = useInspectorStore((s) => s.loading);
  const setTab = useInspectorStore((s) => s.setTab);

  if (loading) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-2)',
          fontSize: 13,
        }}
      >
        Loading...
      </div>
    );
  }

  if (!selectedRequest) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-2)',
          fontSize: 13,
        }}
      >
        Select a request to inspect
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <DirectionDiagram request={selectedRequest} />
      <InspectorTabs activeTab={activeTab} onTabChange={setTab} />
      <div style={{ flex: 1, overflow: 'auto' }}>
        <TabPanel />
      </div>
    </div>
  );
}
