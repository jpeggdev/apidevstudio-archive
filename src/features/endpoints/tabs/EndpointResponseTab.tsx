import type { Endpoint, MockConfig, ProxyConfig, WebhookConfig } from '@/shared/types'
import { KeyValueGrid } from '@/features/inspector/KeyValueGrid'
import { JsonViewer } from '@/features/inspector/JsonViewer'

export function EndpointResponseTab({ endpoint }: { endpoint: Endpoint }) {
  const config = endpoint.config

  if (endpoint.endpoint_type === 'mock') {
    const mock = config as MockConfig
    return (
      <div className="space-y-4 p-3">
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Response</h3>
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
            <span className="font-mono text-text-2">Status</span>
            <span className="font-mono text-text-0">{mock.status_code}</span>
            <span className="font-mono text-text-2">Type</span>
            <span className="font-mono text-text-0 capitalize">{mock.response_type}</span>
            {mock.delay !== null && (
              <>
                <span className="font-mono text-text-2">Delay</span>
                <span className="font-mono text-text-0">{mock.delay}ms</span>
              </>
            )}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Response Headers</h3>
          <KeyValueGrid entries={mock.headers} emptyMessage="No headers" />
        </section>

        {mock.body && (
          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Response Body</h3>
            <JsonViewer data={mock.body} />
          </section>
        )}
      </div>
    )
  }

  if (endpoint.endpoint_type === 'proxy') {
    const proxy = config as ProxyConfig
    return (
      <div className="space-y-4 p-3">
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Proxy Response</h3>
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
            <span className="font-mono text-text-2">Mode</span>
            <span className="font-mono text-text-0 capitalize">{proxy.mode}</span>
            <span className="font-mono text-text-2">Recording</span>
            <span className="font-mono text-text-0">{proxy.record_responses ? 'Enabled' : 'Disabled'}</span>
            {proxy.path_rewrite && (
              <>
                <span className="font-mono text-text-2">Path Rewrite</span>
                <span className="font-mono text-text-0">{proxy.path_rewrite}</span>
              </>
            )}
          </div>
        </section>
      </div>
    )
  }

  const webhook = config as WebhookConfig
  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Webhook Response</h3>
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
          <span className="font-mono text-text-2">Auto Respond</span>
          <span className="font-mono text-text-0">{webhook.auto_respond ? 'Yes' : 'No'}</span>
          {webhook.forward_to && (
            <>
              <span className="font-mono text-text-2">Forward To</span>
              <span className="font-mono text-text-0">{webhook.forward_to}</span>
            </>
          )}
        </div>
      </section>

      {webhook.response_body && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Response Body</h3>
          <JsonViewer data={webhook.response_body} />
        </section>
      )}
    </div>
  )
}
