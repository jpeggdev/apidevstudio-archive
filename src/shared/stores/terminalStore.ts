import { create } from 'zustand'

type TerminalTab = 'console' | 'history' | 'logs'

interface TerminalEntry {
  id: string
  type: 'input' | 'output' | 'error'
  text: string
  timestamp: string
}

interface TerminalState {
  entries: TerminalEntry[]
  commandHistory: string[]
  historyIndex: number
  activeTab: TerminalTab
  unread: boolean
  addEntry: (type: TerminalEntry['type'], text: string) => void
  addCommand: (command: string) => void
  navigateHistory: (direction: 'up' | 'down') => string
  setActiveTab: (tab: TerminalTab) => void
  markRead: () => void
  clear: () => void
}

let entryId = 0

export const useTerminalStore = create<TerminalState>((set, get) => ({
  entries: [],
  commandHistory: [],
  historyIndex: -1,
  activeTab: 'console',
  unread: false,

  addEntry: (type, text) => {
    const entry: TerminalEntry = {
      id: String(++entryId),
      type,
      text,
      timestamp: new Date().toISOString(),
    }
    set((s) => ({
      entries: [...s.entries, entry],
      unread: true,
    }))
  },

  addCommand: (command) => {
    set((s) => ({
      commandHistory: [command, ...s.commandHistory].slice(0, 100),
      historyIndex: -1,
    }))
  },

  navigateHistory: (direction) => {
    const { commandHistory, historyIndex } = get()
    let newIndex = historyIndex
    if (direction === 'up') {
      newIndex = Math.min(historyIndex + 1, commandHistory.length - 1)
    } else {
      newIndex = Math.max(historyIndex - 1, -1)
    }
    set({ historyIndex: newIndex })
    return newIndex >= 0 ? commandHistory[newIndex] : ''
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  markRead: () => set({ unread: false }),

  clear: () => set({ entries: [], historyIndex: -1, unread: false }),
}))
