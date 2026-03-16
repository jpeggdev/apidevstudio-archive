import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/ui/alert-dialog'
import { useEndpointStore, useSettingsStore } from '@/shared/stores'
import type { Endpoint } from '@/shared/types'

function showUndoToast(endpoint: Endpoint) {
  const restore = useEndpointStore.getState().restoreEndpoint
  toast(`Deleted ${endpoint.method} ${endpoint.path}`, {
    action: {
      label: 'Undo',
      onClick: () => { restore().catch(console.error) },
    },
    duration: 5000,
  })
}

interface DeleteEndpointDialogProps {
  endpoint: Endpoint | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteEndpointDialog({ endpoint, open, onOpenChange }: DeleteEndpointDialogProps) {
  const deleteEndpoint = useEndpointStore((s) => s.deleteEndpoint)

  if (!endpoint) return null

  async function handleDelete() {
    await deleteEndpoint(endpoint!.id)
    showUndoToast(endpoint!)
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete endpoint?</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-mono text-text-0">{endpoint.method} {endpoint.path}</span> will be deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Cancel</AlertDialogCancel>
          <AlertDialogAction
            size="sm"
            variant="destructive"
            onClick={handleDelete}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function useDeleteEndpoint() {
  const confirmBeforeDelete = useSettingsStore((s) => s.settings?.confirm_before_delete ?? true)
  const deleteEndpoint = useEndpointStore((s) => s.deleteEndpoint)

  return (endpoint: Endpoint, setDialog: (ep: Endpoint) => void) => {
    if (confirmBeforeDelete) {
      setDialog(endpoint)
    } else {
      deleteEndpoint(endpoint.id).then(() => showUndoToast(endpoint)).catch(console.error)
    }
  }
}
