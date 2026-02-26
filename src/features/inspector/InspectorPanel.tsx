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
    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex h-full flex-col">
      <TabsList className="mx-3 mt-1.5 h-7 w-fit">
        <TabsTrigger value="overview" className="h-6 px-2 text-[11px]">Overview</TabsTrigger>
        <TabsTrigger value="request" className="h-6 px-2 text-[11px]">Request</TabsTrigger>
        <TabsTrigger value="response" className="h-6 px-2 text-[11px]">Response</TabsTrigger>
        <TabsTrigger value="rule" className="h-6 px-2 text-[11px]">Matched Rule</TabsTrigger>
      </TabsList>
      <ScrollArea className="flex-1 min-h-0">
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
  )
}
