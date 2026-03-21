import { useState, useEffect, useRef, useCallback } from 'react'
import { useProjectStore, useServerStore } from '@/shared/stores'
import { serverCommands } from '@/services/tauri'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Switch } from '@/shared/components/ui/switch'
import { Label } from '@/shared/components/ui/label'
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
  const [portWarning, setPortWarning] = useState('')
  const [nameWarning, setNameWarning] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [autoStart, setAutoStart] = useState(true)
  const create = useProjectStore((s) => s.create)
  const update = useProjectStore((s) => s.update)
  const projects = useProjectStore((s) => s.projects)
  const serverStart = useServerStore((s) => s.start)
  const serverStop = useServerStore((s) => s.stop)
  const serverIsRunning = useServerStore((s) => s.isRunning)
  const portCheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Port validation — checks other projects immediately, backend availability with debounce
  const validatePort = useCallback(
    (portValue: number) => {
      if (portCheckTimer.current) clearTimeout(portCheckTimer.current)
      setPortWarning('')

      if (portValue < 1024 || portValue > 65535) return

      // Check against other projects' ports immediately
      const conflicting = projects.find(
        (p) => p.port === portValue && !(mode === 'edit' && project && p.id === project.id)
      )
      if (conflicting) {
        setPortWarning(`Port ${portValue} is used by project '${conflicting.name}'`)
        return
      }

      // Debounced backend check
      portCheckTimer.current = setTimeout(async () => {
        try {
          const available = await serverCommands.checkPort(portValue)
          if (!available) {
            setPortWarning(`Port ${portValue} is already in use`)
          }
        } catch {
          // Silently ignore check failures
        }
      }, 500)
    },
    [projects, mode, project]
  )

  useEffect(() => {
    if (open) {
      const initialPort = (mode === 'edit' && project) ? project.port : 3000
      if (mode === 'edit' && project) {
        setName(project.name)
        setPort(project.port)
        setDescription(project.description ?? '')
      } else {
        setName('')
        setPort(3000)
        setDescription('')
      }
      setError('')
      setPortWarning('')
      setNameWarning('')
      setAutoStart(mode === 'create')

      // Validate initial port
      validatePort(initialPort)
    }
    return () => {
      if (portCheckTimer.current) clearTimeout(portCheckTimer.current)
    }
  }, [open, mode, project, validatePort])

  function handlePortChange(value: number) {
    setPort(value)
    validatePort(value)
  }

  async function handleFindAvailable() {
    try {
      const available = await serverCommands.findAvailablePort(port)
      setPort(available)
      setPortWarning('')
    } catch {
      // ignore
    }
  }

  // Name duplicate check
  function handleNameChange(value: string) {
    setName(value)
    const trimmed = value.trim().toLowerCase()
    if (!trimmed) {
      setNameWarning('')
      return
    }
    const duplicate = projects.find(
      (p) =>
        p.name.toLowerCase() === trimmed &&
        !(mode === 'edit' && project && p.id === project.id)
    )
    setNameWarning(duplicate ? `A project named '${duplicate.name}' already exists` : '')
  }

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
        // Stop the currently running server if we're going to auto-start the new one
        const previousProjectId = useProjectStore.getState().activeProject?.id
        if (autoStart && serverIsRunning && previousProjectId) {
          await serverStop(previousProjectId)
        }

        const created = await create(name.trim(), port)
        // Rust create_project doesn't accept description, so update immediately after
        const desc = description.trim()
        if (desc) {
          await update(created.id, { description: desc })
        }

        if (autoStart) {
          await serverStart(created.id)
        }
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
              onChange={(e) => handleNameChange(e.target.value)}
              aria-label="Name"
              autoFocus
            />
            {nameWarning && (
              <p className="text-xs text-yellow-500">{nameWarning}</p>
            )}
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-text-2 flex items-center gap-2">
              Port
              <button
                type="button"
                className="text-xs text-blue-500 hover:underline"
                onClick={handleFindAvailable}
              >
                Find available
              </button>
            </span>
            <Input
              type="number"
              value={port}
              onChange={(e) => handlePortChange(Number(e.target.value))}
              min={1024}
              max={65535}
              aria-label="Port"
            />
            {portWarning && (
              <p className="text-xs text-yellow-500">{portWarning}</p>
            )}
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-text-2">Description</span>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-label="Description"
            />
          </label>
          {mode === 'create' && (
            <div className="flex items-center gap-2">
              <Switch
                id="auto-start"
                checked={autoStart}
                onCheckedChange={(checked) => setAutoStart(checked)}
              />
              <Label htmlFor="auto-start" className="text-xs text-text-2">
                Start server after creating
              </Label>
            </div>
          )}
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
