import { useState, useEffect } from 'react'
import { useProjectStore } from '@/shared/stores'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import type { Project } from '@/shared/types'

interface ProjectDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  project?: Project
  onClose: () => void
}

export function ProjectDialog({ open, mode, project, onClose }: ProjectDialogProps) {
  const [name, setName] = useState('')
  const [port, setPort] = useState(3000)
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const create = useProjectStore((s) => s.create)
  const update = useProjectStore((s) => s.update)

  useEffect(() => {
    if (open) {
      if (mode === 'edit' && project) {
        setName(project.name)
        setPort(project.port)
        setDescription(project.description)
      } else {
        setName('')
        setPort(3000)
        setDescription('')
      }
      setError('')
    }
  }, [open, mode, project])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (port < 1024 || port > 65535) {
      setError('Port must be between 1024 and 65535')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'create') {
        await create(name.trim(), port)
      } else if (project) {
        await update(project.id, {
          name: name.trim(),
          port,
          description: description.trim(),
        })
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'New Project' : 'Edit Project'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-text-2">Name</span>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Name"
              autoFocus
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-text-2">Port</span>
            <Input
              type="number"
              value={port}
              onChange={(e) => setPort(Number(e.target.value))}
              min={1024}
              max={65535}
              aria-label="Port"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-text-2">Description</span>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-label="Description"
            />
          </label>
          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || submitting}>
              {mode === 'create' ? 'Create' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
