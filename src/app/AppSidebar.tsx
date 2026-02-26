import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/shared/components/ui/sidebar'
import { useProjectStore, useUiStore, useLicenseStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'
import type { EndpointType } from '@/shared/types'
import {
  ChevronDown,
  Box,
  ArrowRightLeft,
  Webhook,
  GitBranch,
  Layers,
  Globe,
  Settings,
  KeyRound,
  Radio,
  FileText,
  type LucideIcon,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'

interface SidebarItem {
  label: string
  icon: LucideIcon
  section: SidebarSection
}

interface EndpointSidebarItem {
  label: string
  icon: LucideIcon
  endpointType: EndpointType
}

const endpointItems: EndpointSidebarItem[] = [
  { label: 'Mock', icon: Box, endpointType: 'mock' },
  { label: 'Proxy', icon: ArrowRightLeft, endpointType: 'proxy' },
  { label: 'Webhooks', icon: Webhook, endpointType: 'webhook' },
]

const mainItems: SidebarItem[] = [
  { label: 'Flows', icon: GitBranch, section: 'flows' },
  { label: 'Environments', icon: Layers, section: 'environments' },
  { label: 'Recordings', icon: Radio, section: 'recordings' },
  { label: 'Tunnel', icon: Globe, section: 'tunnel' },
  { label: 'Contracts', icon: FileText, section: 'import-export' },
  { label: 'Settings', icon: Settings, section: 'settings' },
]

export function AppSidebar() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const projects = useProjectStore((s) => s.projects)
  const setActive = useProjectStore((s) => s.setActive)
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const tier = useLicenseStore((s) => s.tier)

  return (
    <Sidebar variant='floating'>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${activeProject?.is_running ? 'bg-green-500' : 'bg-neutral-500'}`}
                  />
                  <span className="flex-1 truncate">
                    {activeProject?.name ?? 'No project'}
                  </span>
                  <ChevronDown className="ml-auto shrink-0" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="start" sideOffset={8}>
                {projects.map((p) => (
                  <DropdownMenuItem key={p.id} onClick={() => setActive(p.id)}>
                    <span
                      className={`mr-2 h-2 w-2 rounded-full ${p.is_running ? 'bg-green-500' : 'bg-neutral-500'}`}
                    />
                    {p.name}
                    <span className="ml-auto pl-3 text-muted-foreground">:{p.port}</span>
                  </DropdownMenuItem>
                ))}
                {projects.length > 0 && <DropdownMenuSeparator />}
                <DropdownMenuItem
                  onClick={() => {
                    document.dispatchEvent(
                      new CustomEvent('open-project-dialog', { detail: { mode: 'create' } })
                    )
                  }}
                >
                  + New Project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Endpoints</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {endpointItems.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    tooltip={item.label}
                    isActive={activeSection === 'endpoints'}
                    onClick={() => setActiveSection('endpoints')}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    tooltip={item.label}
                    isActive={activeSection === item.section}
                    onClick={() => setActiveSection(item.section)}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="License">
              <KeyRound />
              <span>License: {tier === 'pro' ? 'Pro' : 'Free'}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
