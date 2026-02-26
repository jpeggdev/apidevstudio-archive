import { useState, useEffect, useMemo } from 'react'
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from '@/shared/components/ui/command'
import {
  Server,
  Play,
  Square,
  Plus,
  Settings,
  Workflow,
  Globe,
  FileUp,
  FileDown,
  Moon,
  Sun,
  PanelLeft,
  Layers,
  Radio,
  Terminal,
} from 'lucide-react'
import { useUiStore, useProjectStore, useServerStore } from '@/shared/stores'
import { useFlowStore } from '@/shared/stores/flowStore'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import type { SidebarSection } from '@/shared/stores'

interface Command {
  id: string
  label: string
  category: string
  shortcut?: string
  icon?: React.ReactNode
  action: () => void
}

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const isRunning = useServerStore((s) => s.isRunning)
  const start = useServerStore((s) => s.start)
  const stop = useServerStore((s) => s.stop)
  const activeProject = useProjectStore((s) => s.activeProject)
  const openImport = useImportExportStore((s) => s.openImport)
  const openExport = useImportExportStore((s) => s.openExport)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const commands = useMemo<Command[]>(() => {
    const nav = (section: SidebarSection, label: string, icon: React.ReactNode, shortcut?: string): Command => ({
      id: `nav-${section}`,
      label: `Go to ${label}`,
      category: 'Navigation',
      shortcut,
      icon,
      action: () => {
        setActiveSection(section)
        setOpen(false)
      },
    })

    const cmds: Command[] = [
      nav('endpoints', 'Endpoints', <Layers size={14} />, 'Ctrl+1'),
      nav('flows', 'Flows', <Workflow size={14} />, 'Ctrl+2'),
      nav('environments', 'Environments', <Globe size={14} />, 'Ctrl+3'),
      nav('recordings', 'Recordings', <Radio size={14} />, 'Ctrl+4'),
      nav('tunnel', 'Tunnel', <Globe size={14} />, 'Ctrl+5'),
      nav('settings', 'Settings', <Settings size={14} />, 'Ctrl+,'),
    ]

    if (activeProject) {
      if (isRunning) {
        cmds.push({
          id: 'server-stop',
          label: 'Stop Server',
          category: 'Server',
          shortcut: 'Ctrl+Enter',
          icon: <Square size={14} />,
          action: () => {
            stop(activeProject.id)
            setOpen(false)
          },
        })
      } else {
        cmds.push({
          id: 'server-start',
          label: 'Start Server',
          category: 'Server',
          shortcut: 'Ctrl+Enter',
          icon: <Play size={14} />,
          action: () => {
            start(activeProject.id)
            setOpen(false)
          },
        })
      }
    }

    cmds.push(
      {
        id: 'import',
        label: 'Import...',
        category: 'Import/Export',
        icon: <FileUp size={14} />,
        action: () => {
          openImport()
          setOpen(false)
        },
      },
      {
        id: 'export',
        label: 'Export...',
        category: 'Import/Export',
        icon: <FileDown size={14} />,
        action: () => {
          openExport()
          setOpen(false)
        },
      },
      {
        id: 'toggle-sidebar',
        label: 'Toggle Sidebar',
        category: 'View',
        shortcut: 'Ctrl+B',
        icon: <PanelLeft size={14} />,
        action: () => {
          toggleSidebar()
          setOpen(false)
        },
      },
    )

    return cmds
  }, [activeProject, isRunning, setActiveSection, toggleSidebar, start, stop, openImport, openExport])

  const groups = useMemo(() => {
    const grouped: Record<string, Command[]> = {}
    for (const cmd of commands) {
      if (!grouped[cmd.category]) grouped[cmd.category] = []
      grouped[cmd.category].push(cmd)
    }
    return grouped
  }, [commands])

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {Object.entries(groups).map(([category, cmds]) => (
          <CommandGroup key={category} heading={category}>
            {cmds.map((cmd) => (
              <CommandItem key={cmd.id} onSelect={cmd.action} className="gap-2">
                {cmd.icon}
                {cmd.label}
                {cmd.shortcut && <CommandShortcut>{cmd.shortcut}</CommandShortcut>}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  )
}
