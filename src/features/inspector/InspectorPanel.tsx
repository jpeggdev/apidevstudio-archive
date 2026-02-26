import { useEffect } from 'react'
import { Loader2, MousePointerClick } from 'lucide-react'
import { useInspectorStore } from '@/shared/stores/inspectorStore'
import { useFeedStore } from '@/shared/stores'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { OverviewTab } from './tabs/OverviewTab'
import { RequestTab } from './tabs/RequestTab'
import { ResponseTab } from './tabs/ResponseTab'
import { MatchedRuleTab } from './tabs/MatchedRuleTab'
import { MethodBadge } from './badges'

export function InspectorPanel() {
  const selectedId = useFeedStore((s) => s.selectedId)
  const { selectedRequest, activeTab, loading, selectRequest, setActiveTab } = useInspectorStore()

  useEffect(() => {
    if (selectedId) {
      selectRequest(selectedId)
    }
  }, [selectedId, selectRequest])

  if (!selectedId) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-text-2">
        <MousePointerClick size={24} strokeWidth={1} />
        <span className="text-[12px]">Select a request from the feed</span>
      </div>
    )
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
      {/* Context line */}
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
        <MethodBadge method={selectedRequest.method} />
        <span className="font-mono text-[12px] font-medium text-text-0">
          {selectedRequest.path}
        </span>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex min-h-0 flex-1 flex-col">
        <TabsList variant="line" className="mx-3 h-8 gap-0">
          <TabsTrigger value="overview" className="h-7 px-3 text-[11px]">Overview</TabsTrigger>
          <TabsTrigger value="request" className="h-7 px-3 text-[11px]">Request</TabsTrigger>
          <TabsTrigger value="response" className="h-7 px-3 text-[11px]">Response</TabsTrigger>
          <TabsTrigger value="rule" className="h-7 px-3 text-[11px]">Matched Rule</TabsTrigger>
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
