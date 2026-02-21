import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

interface CreateEndpointDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateEndpointDialog({ open, onOpenChange }: CreateEndpointDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Endpoint</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-text-2">Coming soon...</p>
      </DialogContent>
    </Dialog>
  )
}
