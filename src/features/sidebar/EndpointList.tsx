import React, { useCallback, useState } from 'react';
import { useEndpointStore, useProjectStore, useFlowStore, useUiStore, tileExists } from '@/shared/stores';
import { flowCommands } from '@/services/tauri';
import type { EndpointType, MockConfig, ProxyConfig, WebhookConfig } from '@/shared/types';
import { CollapsibleSection } from './CollapsibleSection';
import { EndpointItem } from './EndpointItem';
import { EndpointContextMenu } from './EndpointContextMenu';

const defaultMockConfig: MockConfig = {
  response_type: 'static',
  status_code: 200,
  headers: {},
  body: '',
  delay: null,
  variations: [],
  strict_templates: false,
  callbacks: [],
};

const defaultProxyConfig: ProxyConfig = {
  target_url: '',
  change_origin: true,
  preserve_host_header: false,
  follow_redirects: true,
  max_redirects: 5,
  timeout: 30000,
  record_responses: false,
  auth: null,
  mode: 'live',
  mock_selection: 'most_recent',
  mock_match: null,
  path_rewrite: null,
};

const defaultWebhookConfig: WebhookConfig = {
  forward_to: null,
  forward_headers: false,
  auto_respond: false,
  response_body: null,
};

const configByType: Record<EndpointType, MockConfig | ProxyConfig | WebhookConfig> = {
  mock: defaultMockConfig,
  proxy: defaultProxyConfig,
  webhook: defaultWebhookConfig,
};

export function EndpointList() {
  const endpoints = useEndpointStore((s) => s.endpoints);
  const createEndpoint = useEndpointStore((s) => s.create);
  const selectEndpoint = useEndpointStore((s) => s.select);
  const activeProject = useProjectStore((s) => s.activeProject);

  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  const mockEndpoints = endpoints.filter((e) => e.endpoint_type === 'mock');
  const proxyEndpoints = endpoints.filter((e) => e.endpoint_type === 'proxy');
  const webhookEndpoints = endpoints.filter((e) => e.endpoint_type === 'webhook');

  const handleCreateEndpoint = useCallback((type: EndpointType) => {
    if (!activeProject) return;
    createEndpoint({
      project_id: activeProject.id,
      endpoint_type: type,
      name: 'New Endpoint',
      path: '/new-endpoint',
      method: 'GET',
      config: configByType[type],
    }).then((endpoint) => {
      selectEndpoint(endpoint.id);
    }).catch(console.error);
  }, [activeProject, createEndpoint, selectEndpoint]);

  const handleCreateFlow = useCallback(() => {
    if (!activeProject) return;
    const { flows } = useFlowStore.getState();
    flowCommands.create({
      project_id: activeProject.id,
      name: `Flow ${flows.length + 1}`,
      description: '',
      nodes: [],
      edges: [],
    }).then((flow) => {
      useFlowStore.getState().addFlow(flow);
      useFlowStore.getState().setActiveFlow(flow.id);
      useUiStore.getState().setActiveSection('flows');
      const { layout } = useUiStore.getState();
      if (!tileExists(layout, 'flow-visualizer')) {
        useUiStore.getState().toggleTile('flow-visualizer');
      }
    }).catch(console.error);
  }, [activeProject]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const handleCloseMenu = useCallback(() => setMenu(null), []);

  return (
    <div onContextMenu={handleContextMenu} style={{ minHeight: '100%' }}>
      <CollapsibleSection id="mock" label="Mock" count={mockEndpoints.length} onAdd={() => handleCreateEndpoint('mock')}>
        {mockEndpoints.map((ep) => (
          <EndpointItem key={ep.id} endpoint={ep} />
        ))}
      </CollapsibleSection>
      <CollapsibleSection id="proxy" label="Proxy" count={proxyEndpoints.length} onAdd={() => handleCreateEndpoint('proxy')}>
        {proxyEndpoints.map((ep) => (
          <EndpointItem key={ep.id} endpoint={ep} />
        ))}
      </CollapsibleSection>
      <CollapsibleSection id="webhook-listeners" label="Webhook Listeners" count={webhookEndpoints.length} onAdd={() => handleCreateEndpoint('webhook')}>
        {webhookEndpoints.map((ep) => (
          <EndpointItem key={ep.id} endpoint={ep} />
        ))}
      </CollapsibleSection>
      {menu && (
        <EndpointContextMenu
          x={menu.x}
          y={menu.y}
          onCreateEndpoint={handleCreateEndpoint}
          onCreateFlow={handleCreateFlow}
          onClose={handleCloseMenu}
        />
      )}
    </div>
  );
}
