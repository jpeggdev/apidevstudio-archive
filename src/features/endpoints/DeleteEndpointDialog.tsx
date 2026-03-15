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

interface DeleteEndpointDialogProps {
  endpoint: Endpoint | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteEndpointDialog({ endpoint, open, onOpenChange }: DeleteEndpointDialogProps) {
  const deleteEndpoint = useEndpointStore((s) => s.deleteEndpoint)

  if (!endpoint) return null

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete endpoint?</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-mono text-text-0">{endpoint.method} {endpoint.path}</span> will be permanently deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Cancel</AlertDialogCancel>
          <AlertDialogAction
            size="sm"
            variant="destructive"
            onClick={() => deleteEndpoint(endpoint.id)}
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
      deleteEndpoint(endpoint.id)
    }
  }
}
