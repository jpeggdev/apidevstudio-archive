import React, { useState, useCallback } from 'react';
import type { Environment, EnvironmentVariable } from '@/shared/types';
import { useEnvironmentStore } from '@/shared/stores';
import { VariableRow } from './VariableRow';

interface EnvironmentEditorProps {
  environment: Environment;
}

export function EnvironmentEditor({ environment }: EnvironmentEditorProps) {
  const update = useEnvironmentStore((s) => s.update);
  const remove = useEnvironmentStore((s) => s.remove);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleNameChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      update(environment.id, { name: e.target.value });
    },
    [update, environment.id],
  );

  const handleVariableChange = useCallback(
    (index: number, updated: EnvironmentVariable) => {
      const variables = [...environment.variables];
      variables[index] = updated;
      update(environment.id, { variables });
    },
    [update, environment.id, environment.variables],
  );

  const handleVariableDelete = useCallback(
    (index: number) => {
      const variables = environment.variables.filter((_, i) => i !== index);
      update(environment.id, { variables });
    },
    [update, environment.id, environment.variables],
  );

  const addVariable = useCallback(() => {
    const variables = [
      ...environment.variables,
      { key: '', value: '', is_secret: false, enabled: true },
    ];
    update(environment.id, { variables });
  }, [update, environment.id, environment.variables]);

  const handleDelete = useCallback(() => {
    if (confirmDelete) {
      remove(environment.id);
    } else {
      setConfirmDelete(true);
    }
  }, [confirmDelete, remove, environment.id]);

  return (
    <div style={{ padding: '8px 0' }}>
      <input
        type="text"
        value={environment.name}
        onChange={handleNameChange}
        style={{
          ...nameInputStyle,
          width: '100%',
          marginBottom: 8,
        }}
      />

      {environment.variables.length > 0 && (
        <div style={{ display: 'flex', gap: 4, marginBottom: 4, padding: '0 0 2px' }}>
          <span style={{ flex: '0 0 40%', fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Key</span>
          <span style={{ flex: '0 0 40%', fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Value</span>
        </div>
      )}

      {environment.variables.map((v, i) => (
        <VariableRow
          key={i}
          variable={v}
          onChange={(updated) => handleVariableChange(i, updated)}
          onDelete={() => handleVariableDelete(i)}
        />
      ))}

      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        <button onClick={addVariable} style={addBtnStyle}>
          + Add Variable
        </button>
        <button
          onClick={handleDelete}
          onBlur={() => setConfirmDelete(false)}
          style={{
            ...addBtnStyle,
            borderColor: confirmDelete ? 'var(--red)' : 'var(--border)',
            color: confirmDelete ? 'var(--red)' : 'var(--text-2)',
            marginLeft: 'auto',
          }}
        >
          {confirmDelete ? 'Confirm Delete' : 'Delete'}
        </button>
      </div>
    </div>
  );
}

const nameInputStyle: React.CSSProperties = {
  padding: '4px 6px',
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
};

const addBtnStyle: React.CSSProperties = {
  padding: '4px 8px',
  fontSize: 11,
  background: 'none',
  border: '1px dashed var(--border)',
  borderRadius: 4,
  color: 'var(--text-1)',
  cursor: 'pointer',
};
