import { create } from 'zustand';

interface Operation {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  undoData: unknown;
  redoData: unknown;
}

interface OperationState {
  undoStack: Operation[];
  redoStack: Operation[];
  push: (op: Omit<Operation, 'id' | 'timestamp'>) => void;
  undo: () => Operation | null;
  redo: () => Operation | null;
  canUndo: boolean;
  canRedo: boolean;
}

export const useOperationStore = create<OperationState>((set, get) => ({
  undoStack: [],
  redoStack: [],
  canUndo: false,
  canRedo: false,

  push: (op) => {
    const operation: Operation = {
      ...op,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    };
    set((state) => ({
      undoStack: [...state.undoStack.slice(-49), operation],
      redoStack: [],
      canUndo: true,
      canRedo: false,
    }));
  },

  undo: () => {
    const { undoStack } = get();
    if (undoStack.length === 0) return null;
    const op = undoStack[undoStack.length - 1];
    set((state) => ({
      undoStack: state.undoStack.slice(0, -1),
      redoStack: [...state.redoStack, op],
      canUndo: state.undoStack.length > 1,
      canRedo: true,
    }));
    return op;
  },

  redo: () => {
    const { redoStack } = get();
    if (redoStack.length === 0) return null;
    const op = redoStack[redoStack.length - 1];
    set((state) => ({
      redoStack: state.redoStack.slice(0, -1),
      undoStack: [...state.undoStack, op],
      canUndo: true,
      canRedo: state.redoStack.length > 1,
    }));
    return op;
  },
}));
