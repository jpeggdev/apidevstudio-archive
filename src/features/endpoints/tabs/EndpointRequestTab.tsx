import type { Endpoint, MockConfig, ProxyConfig } from '@/shared/types'
import { KeyValueGrid } from '@/features/inspector/KeyValueGrid'

export function EndpointRequestTab({ endpoint }: { endpoint: Endpoint }) {
  const config = endpoint.config

  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Endpoint</h3>
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
          <span className="font-mono text-text-2">Method</span>
          <span className="font-mono text-text-0">{endpoint.method}</span>
          <span className="font-mono text-text-2">Path</span>
          <span className="font-mono text-text-0">{endpoint.path}</span>
          <span className="font-mono text-text-2">Type</span>
          <span className="font-mono text-text-0 capitalize">{endpoint.endpoint_type}</span>
        </div>
      </section>

      {endpoint.endpoint_type === 'mock' && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Request Headers</h3>
          <KeyValueGrid
            entries={(config as MockConfig).headers}
            emptyMessage="No headers configured"
          />
        </section>
      )}

      {endpoint.endpoint_type === 'proxy' && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Proxy Settings</h3>
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
            <span className="font-mono text-text-2">Target</span>
            <span className="font-mono text-text-0">{(config as ProxyConfig).target_url}</span>
            <span className="font-mono text-text-2">Timeout</span>
            <span className="font-mono text-text-0">{(config as ProxyConfig).timeout}ms</span>
            <span className="font-mono text-text-2">Change Origin</span>
            <span className="font-mono text-text-0">{(config as ProxyConfig).change_origin ? 'Yes' : 'No'}</span>
            <span className="font-mono text-text-2">Follow Redirects</span>
            <span className="font-mono text-text-0">{(config as ProxyConfig).follow_redirects ? 'Yes' : 'No'}</span>
          </div>
        </section>
      )}
    </div>
  )
}
