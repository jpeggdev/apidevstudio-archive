import { describe, it, expect, beforeEach, vi } from 'vitest'

const mockStart = vi.fn()
const mockStop = vi.fn()
const mockIsRunning = vi.fn()

vi.mock('@/services/tauri', () => ({
  serverCommands: {
    start: (...args: unknown[]) => mockStart(...args),
    stop: (...args: unknown[]) => mockStop(...args),
    isRunning: (...args: unknown[]) => mockIsRunning(...args),
  },
}))

const { useServerStore } = await import('../serverStore')

describe('serverStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useServerStore.setState({
      isRunning: false,
      port: null,
      https: false,
      starting: false,
      stopping: false,
    })
  })

  describe('start', () => {
    it('starts server and updates state with result', async () => {
      mockStart.mockResolvedValue({ port: 3000, https: false })

      await useServerStore.getState().start('proj-1')

      expect(mockStart).toHaveBeenCalledWith('proj-1')
      expect(useServerStore.getState().isRunning).toBe(true)
      expect(useServerStore.getState().port).toBe(3000)
      expect(useServerStore.getState().https).toBe(false)
      expect(useServerStore.getState().starting).toBe(false)
    })

    it('sets https when server starts with https', async () => {
      mockStart.mockResolvedValue({ port: 3443, https: true })

      await useServerStore.getState().start('proj-1')

      expect(useServerStore.getState().https).toBe(true)
      expect(useServerStore.getState().port).toBe(3443)
    })

    it('does not start if already starting', async () => {
      useServerStore.setState({ starting: true })

      await useServerStore.getState().start('proj-1')

      expect(mockStart).not.toHaveBeenCalled()
    })

    it('does not start if already running', async () => {
      useServerStore.setState({ isRunning: true })

      await useServerStore.getState().start('proj-1')

      expect(mockStart).not.toHaveBeenCalled()
    })

    it('resets starting on error', async () => {
      mockStart.mockRejectedValue(new Error('port in use'))

      await useServerStore.getState().start('proj-1')

      expect(useServerStore.getState().starting).toBe(false)
      expect(useServerStore.getState().isRunning).toBe(false)
    })
  })

  describe('stop', () => {
    it('stops server and clears state', async () => {
      useServerStore.setState({ isRunning: true, port: 3000 })
      mockStop.mockResolvedValue(undefined)

      await useServerStore.getState().stop('proj-1')

      expect(mockStop).toHaveBeenCalledWith('proj-1')
      expect(useServerStore.getState().isRunning).toBe(false)
      expect(useServerStore.getState().port).toBeNull()
      expect(useServerStore.getState().stopping).toBe(false)
    })

    it('does not stop if already stopping', async () => {
      useServerStore.setState({ isRunning: true, stopping: true })

      await useServerStore.getState().stop('proj-1')

      expect(mockStop).not.toHaveBeenCalled()
    })

    it('does not stop if not running', async () => {
      await useServerStore.getState().stop('proj-1')

      expect(mockStop).not.toHaveBeenCalled()
    })

    it('resets stopping on error', async () => {
      useServerStore.setState({ isRunning: true, port: 3000 })
      mockStop.mockRejectedValue(new Error('failed'))

      await useServerStore.getState().stop('proj-1')

      expect(useServerStore.getState().stopping).toBe(false)
    })
  })

  describe('checkStatus', () => {
    it('updates isRunning from backend', async () => {
      mockIsRunning.mockResolvedValue(true)

      await useServerStore.getState().checkStatus('proj-1')

      expect(mockIsRunning).toHaveBeenCalledWith('proj-1')
      expect(useServerStore.getState().isRunning).toBe(true)
    })

    it('handles check failure gracefully', async () => {
      mockIsRunning.mockRejectedValue(new Error('no connection'))

      await useServerStore.getState().checkStatus('proj-1')

      expect(useServerStore.getState().isRunning).toBe(false)
    })
  })

  describe('setStatus', () => {
    it('sets status from event payload', () => {
      useServerStore.getState().setStatus({ running: true, port: 8080, https: true })

      const state = useServerStore.getState()
      expect(state.isRunning).toBe(true)
      expect(state.port).toBe(8080)
      expect(state.https).toBe(true)
      expect(state.starting).toBe(false)
      expect(state.stopping).toBe(false)
    })

    it('clears port when stopped', () => {
      useServerStore.setState({ isRunning: true, port: 3000 })

      useServerStore.getState().setStatus({ running: false })

      expect(useServerStore.getState().port).toBeNull()
    })

    it('preserves existing port when event has no port but still running', () => {
      useServerStore.setState({ isRunning: true, port: 3000 })

      useServerStore.getState().setStatus({ running: true })

      expect(useServerStore.getState().port).toBe(3000)
    })
  })
})
