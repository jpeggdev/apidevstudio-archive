import type { Endpoint, MockConfig, ProxyConfig } from '@/shared/types'
import { MethodBadge } from '@/features/inspector/badges'

function contentFormat(headers: Record<string, string>): string {
  const ct = headers['content-type'] ?? headers['Content-Type'] ?? ''
  if (ct.includes('json')) return 'JSON'
  if (ct.includes('xml')) return 'XML'
  if (ct.includes('html')) return 'HTML'
  return 'JSON'
}

function getStrategy(endpoint: Endpoint): string {
  if (endpoint.endpoint_type === 'mock') {
    const config = endpoint.config as MockConfig
    const fmt = contentFormat(config.headers)
    return `${config.response_type.charAt(0).toUpperCase()}${config.response_type.slice(1)} ${fmt}`
  }
  if (endpoint.endpoint_type === 'proxy') {
    const config = endpoint.config as ProxyConfig
    return `Proxy ${config.mode}`
  }
  return 'Webhook'
}

export function EndpointMatchedRuleTab({ endpoint }: { endpoint: Endpoint }) {
  const strategy = getStrategy(endpoint)

  return (
    <div className="p-3">
      <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
        <span className="font-mono text-text-2">Rule ID</span>
        <span className="font-mono font-semibold text-text-0">{endpoint.id}</span>

        <span className="font-mono text-text-2">Pattern</span>
        <span className="flex items-center gap-1.5">
          <MethodBadge method={endpoint.method} />
          <span className="font-mono font-semibold text-text-0">{endpoint.path}</span>
        </span>

        <span className="font-mono text-text-2">Strategy</span>
        <span className="font-mono font-semibold text-text-0">{strategy}</span>

        {endpoint.endpoint_type === 'mock' && (
          <>
            <span className="font-mono text-text-2">Delay</span>
            <span className="font-mono font-semibold text-text-0">
              {(endpoint.config as MockConfig).delay ?? 0}ms
            </span>
          </>
        )}

        {endpoint.endpoint_type === 'proxy' && (
          <>
            <span className="font-mono text-text-2">Target</span>
            <span className="font-mono font-semibold text-text-0 break-all">
              {(endpoint.config as ProxyConfig).target_url}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
