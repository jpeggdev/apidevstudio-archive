import { useEffect, useState } from 'react'
import { Loader2, Copy, Check } from 'lucide-react'
import { useInspectorStore } from '@/shared/stores/inspectorStore'
import { useFeedStore } from '@/shared/stores'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { OverviewTab } from './tabs/OverviewTab'
import { RequestTab } from './tabs/RequestTab'
import { ResponseTab } from './tabs/ResponseTab'
import { MatchedRuleTab } from './tabs/MatchedRuleTab'
import { MethodBadge } from './badges'

export function RequestInspector() {
  const selectedId = useFeedStore((s) => s.selectedId)
  const { selectedRequest, activeTab, loading, selectRequest, setActiveTab } = useInspectorStore()

  useEffect(() => {
    if (selectedId) {
      selectRequest(selectedId)
    }
  }, [selectedId, selectRequest])

  if (!selectedId) {
    return <DetailEmptyState message="Select a request from the feed" />
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 size={20} className="animate-spin text-text-2" />
      </div>
    )
  }

  if (!selectedRequest) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-text-2">
        Request not found
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <CopyableHeader method={selectedRequest.method} path={selectedRequest.path} />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex min-h-0 flex-1 flex-col">
        <TabsList variant="line" className="mx-3 h-8 gap-0">
          <TabsTrigger value="overview" className="h-7 px-3 text-[13px]">Overview</TabsTrigger>
          <TabsTrigger value="request" className="h-7 px-3 text-[13px]">Request</TabsTrigger>
          <TabsTrigger value="response" className="h-7 px-3 text-[13px]">Response</TabsTrigger>
          <TabsTrigger value="rule" className="h-7 px-3 text-[13px]">Matched Rule</TabsTrigger>
        </TabsList>
        <div className="border-b border-border" />
        <ScrollArea className="min-h-0 flex-1">
          <TabsContent value="overview" className="mt-0">
            <OverviewTab request={selectedRequest} />
          </TabsContent>
          <TabsContent value="request" className="mt-0">
            <RequestTab request={selectedRequest} />
          </TabsContent>
          <TabsContent value="response" className="mt-0">
            <ResponseTab request={selectedRequest} />
          </TabsContent>
          <TabsContent value="rule" className="mt-0">
            <MatchedRuleTab request={selectedRequest} />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  )
}

function CopyableHeader({ method, path }: { method: string; path: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(path)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="group flex shrink-0 items-center gap-2 px-3 py-1.5">
      <MethodBadge method={method} />
      <span className="font-mono text-[12px] font-medium text-text-0">
        {path}
      </span>
      <button
        onClick={handleCopy}
        className="ml-auto flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100"
        title="Copy path"
      >
        {copied ? (
          <>
            <Check size={12} className="text-green" />
            <span className="text-[10px] text-green">Copied!</span>
          </>
        ) : (
          <Copy size={12} className="text-text-2 hover:text-text-0" />
        )}
      </button>
    </div>
  )
}
