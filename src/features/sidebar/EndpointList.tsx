import React from 'react';
import { useEndpointStore } from '@/shared/stores';
import { CollapsibleSection } from './CollapsibleSection';
import { EndpointItem } from './EndpointItem';

export function EndpointList() {
  const endpoints = useEndpointStore((s) => s.endpoints);

  const mockEndpoints = endpoints.filter((e) => e.endpoint_type === 'mock');
  const proxyEndpoints = endpoints.filter((e) => e.endpoint_type === 'proxy');
  const webhookEndpoints = endpoints.filter((e) => e.endpoint_type === 'webhook');

  return (
    <>
      <CollapsibleSection id="mock" label="Mock" count={mockEndpoints.length}>
        {mockEndpoints.map((ep) => (
          <EndpointItem key={ep.id} endpoint={ep} />
        ))}
      </CollapsibleSection>
      <CollapsibleSection id="proxy" label="Proxy" count={proxyEndpoints.length}>
        {proxyEndpoints.map((ep) => (
          <EndpointItem key={ep.id} endpoint={ep} />
        ))}
      </CollapsibleSection>
      <CollapsibleSection id="webhook-listeners" label="Webhook Listeners" count={webhookEndpoints.length}>
        {webhookEndpoints.map((ep) => (
          <EndpointItem key={ep.id} endpoint={ep} />
        ))}
      </CollapsibleSection>
      <CollapsibleSection id="flows" label="Flows" count={0} />
    </>
  );
}
