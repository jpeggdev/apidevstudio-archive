import React, { useCallback } from 'react';
import { useEndpointStore } from '@/shared/stores';
import type { Endpoint, MockConfig as MockConfigType } from '@/shared/types';
import { EndpointForm } from './EndpointForm';
import { MockConfig } from './mock/MockConfig';

export function EndpointConfig() {
  const selectedId = useEndpointStore((s) => s.selectedId);
  const endpoints = useEndpointStore((s) => s.endpoints);
  const update = useEndpointStore((s) => s.update);

  const endpoint = endpoints.find((e) => e.id === selectedId);

  const handleFormUpdate = useCallback(
    (data: Partial<Pick<Endpoint, 'name' | 'path' | 'method' | 'enabled'>>) => {
      if (!endpoint) return;
      update(endpoint.id, data);
    },
    [endpoint, update],
  );

  const handleMockConfigChange = useCallback(
    (config: MockConfigType) => {
      if (!endpoint) return;
      update(endpoint.id, { config });
    },
    [endpoint, update],
  );

  if (!endpoint) {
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
        Select an endpoint
      </div>
    );
  }

  return (
    <div style={{ height: '100%', overflow: 'auto', padding: 16 }}>
      <EndpointForm endpoint={endpoint} onUpdate={handleFormUpdate} />

      <div style={{ borderTop: '1px solid var(--border)', marginTop: 16, paddingTop: 16 }}>
        {endpoint.endpoint_type === 'mock' && (
          <MockConfig
            config={endpoint.config as MockConfigType}
            onChange={handleMockConfigChange}
          />
        )}
        {endpoint.endpoint_type === 'proxy' && (
          <div style={{ color: 'var(--text-2)', fontSize: 12 }}>
            Proxy configuration (Task 22)
          </div>
        )}
        {endpoint.endpoint_type === 'webhook' && (
          <div style={{ color: 'var(--text-2)', fontSize: 12 }}>
            Webhook configuration (Task 22)
          </div>
        )}
      </div>
    </div>
  );
}
