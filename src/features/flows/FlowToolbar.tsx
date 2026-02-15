import { useFlowStore } from '@/shared/stores/flowStore';

interface FlowToolbarProps {
  onSave?: () => void;
}

export function FlowToolbar({ onSave }: FlowToolbarProps) {
  const activeFlow = useFlowStore((s) => s.activeFlow);
  const isPlaying = useFlowStore((s) => s.isPlaying);
  const isRecording = useFlowStore((s) => s.isRecording);
  const setPlaying = useFlowStore((s) => s.setPlaying);
  const setRecording = useFlowStore((s) => s.setRecording);

  if (!activeFlow) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: 8,
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(22, 24, 34, 0.85)',
        backdropFilter: 'blur(8px)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '4px 12px',
        display: 'flex',
        gap: 8,
        alignItems: 'center',
        zIndex: 10,
      }}
    >
      <span style={{ fontSize: 12, color: 'var(--text-1)', fontFamily: 'var(--font-mono)', marginRight: 4 }}>
        {activeFlow.name}
      </span>

      {/* Play */}
      <button
        disabled={isRecording}
        onClick={() => setPlaying(!isPlaying)}
        style={{
          border: 'none',
          cursor: isRecording ? 'default' : 'pointer',
          background: isPlaying ? 'var(--green-soft)' : 'transparent',
          color: 'var(--green)',
          borderRadius: 4,
          padding: '4px 8px',
          fontSize: 12,
          opacity: isRecording ? 0.4 : 1,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
        }}
        title={isPlaying ? 'Stop' : 'Play'}
      >
        {isPlaying ? '\u25A0' : '\u25B6'}
      </button>

      {/* Record */}
      <button
        disabled={isPlaying}
        onClick={() => setRecording(!isRecording)}
        style={{
          border: 'none',
          cursor: isPlaying ? 'default' : 'pointer',
          background: isRecording ? 'var(--red-soft)' : 'transparent',
          color: 'var(--red)',
          borderRadius: 4,
          padding: '4px 8px',
          fontSize: 12,
          opacity: isPlaying ? 0.4 : 1,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
        }}
        title={isRecording ? 'Stop recording' : 'Record'}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: 'var(--red)',
            display: 'inline-block',
            animation: isRecording ? 'pulse 1.2s ease-in-out infinite' : 'none',
          }}
        />
      </button>

      {/* Zoom fit */}
      <button
        onClick={() => {/* TODO: zoom fit via reactflow instance */}}
        style={{
          border: 'none',
          cursor: 'pointer',
          background: 'transparent',
          color: 'var(--text-2)',
          borderRadius: 4,
          padding: '4px 8px',
          fontSize: 12,
        }}
        title="Fit view"
      >
        {'\u2922'}
      </button>

      {/* Validation indicator */}
      <span style={{ color: 'var(--green)', fontSize: 14 }} title="Valid">
        {'\u2713'}
      </span>

      {/* Save */}
      <button
        onClick={() => onSave?.()}
        style={{
          border: 'none',
          cursor: 'pointer',
          background: 'var(--accent-soft)',
          color: 'var(--accent)',
          borderRadius: 4,
          padding: '4px 8px',
          fontSize: 12,
        }}
        title="Save"
      >
        Save
      </button>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}
