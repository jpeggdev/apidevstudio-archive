import { Badge } from '@/shared/components/ui/badge'
import type { Endpoint, MockConfig, ProxyConfig } from '@/shared/types'

export function EndpointMatchedRuleTab({ endpoint }: { endpoint: Endpoint }) {
  const config = endpoint.config

  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Match Pattern</h3>
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
          <span className="font-mono text-text-2">Method</span>
          <span className="font-mono text-text-0">{endpoint.method}</span>
          <span className="font-mono text-text-2">Path</span>
          <span className="font-mono text-text-0">{endpoint.path}</span>
          <span className="font-mono text-text-2">Enabled</span>
          <span className="font-mono text-text-0">{endpoint.enabled ? 'Yes' : 'No'}</span>
          {endpoint.operation_id && (
            <>
              <span className="font-mono text-text-2">Operation ID</span>
              <span className="font-mono text-text-0">{endpoint.operation_id}</span>
            </>
          )}
          {endpoint.folder_path && (
            <>
              <span className="font-mono text-text-2">Folder</span>
              <span className="font-mono text-text-0">{endpoint.folder_path}</span>
            </>
          )}
        </div>
      </section>

      {endpoint.endpoint_type === 'mock' && (config as MockConfig).variations.length > 0 && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">
            Variations ({(config as MockConfig).variations.length})
          </h3>
          <div className="flex flex-wrap gap-1">
            {(config as MockConfig).variations.map((v) => (
              <Badge key={v.id} variant="secondary" className="text-[11px]">
                {v.condition ?? `${v.status_code}`}
              </Badge>
            ))}
          </div>
        </section>
      )}

      {endpoint.endpoint_type === 'proxy' && (config as ProxyConfig).mock_match && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Mock Match Fields</h3>
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
            {Object.entries((config as ProxyConfig).mock_match!).map(([key, value]) => (
              <div key={key} className="contents">
                <span className="font-mono text-text-2">{key}</span>
                <span className="font-mono text-text-0">{value}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {endpoint.endpoint_type === 'mock' && (config as MockConfig).callbacks.length > 0 && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">
            Callbacks ({(config as MockConfig).callbacks.length})
          </h3>
          {(config as MockConfig).callbacks.map((cb, i) => (
            <div key={i} className="mb-2 rounded border border-border p-2 text-[12px]">
              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <span className="font-mono text-text-2">URL</span>
                <span className="font-mono text-text-0">{cb.url}</span>
                <span className="font-mono text-text-2">Method</span>
                <span className="font-mono text-text-0">{cb.method}</span>
                <span className="font-mono text-text-2">Delay</span>
                <span className="font-mono text-text-0">{cb.delay_ms}ms</span>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
