import React, { useState } from 'react';
import type { ImportFormat } from '@/shared/stores/importExportStore';
import { OpenApiImport } from './OpenApiImport';
import { PostmanImport } from './PostmanImport';
import { CurlImport } from './CurlImport';
import { ArchiveImport } from './ArchiveImport';
import { JsonImport } from './JsonImport';

const formatCards: { format: ImportFormat; label: string; description: string }[] = [
  { format: 'openapi', label: 'OpenAPI', description: 'Import from OpenAPI/Swagger spec' },
  { format: 'postman', label: 'Postman', description: 'Import a Postman collection' },
  { format: 'curl', label: 'cURL', description: 'Paste a cURL command' },
  { format: 'archive', label: 'Archive', description: 'Import a project archive' },
  { format: 'json', label: 'JSON', description: 'Import JSON endpoint definitions' },
];

const formatComponents: Record<ImportFormat, React.FC<{ onBack: () => void }>> = {
  openapi: OpenApiImport,
  postman: PostmanImport,
  curl: CurlImport,
  archive: ArchiveImport,
  json: JsonImport,
};

export function ImportPanel() {
  const [selected, setSelected] = useState<ImportFormat | null>(null);

  if (selected) {
    const Component = formatComponents[selected];
    return (
      <div style={{ padding: '12px 16px' }}>
        <Component onBack={() => setSelected(null)} />
      </div>
    );
  }

  return (
    <div style={{ padding: '12px 16px' }}>
      <div style={{
        fontSize: 13, fontWeight: 600, color: 'var(--text-0)',
        marginBottom: 12, paddingBottom: 8,
        borderBottom: '1px solid var(--border)',
      }}>
        Import
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {formatCards.map((card) => (
          <div
            key={card.format}
            onClick={() => setSelected(card.format)}
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 10px', cursor: 'pointer', borderRadius: 3,
              border: '1px solid var(--border)', background: 'var(--bg-surface)',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--bg-surface)'; }}
          >
            <div style={{
              width: 32, height: 32, borderRadius: 3,
              background: 'var(--bg-inset)', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              fontSize: 11, fontWeight: 700, color: 'var(--text-2)',
              fontFamily: 'var(--font-mono)', flexShrink: 0,
            }}>
              {card.format === 'openapi' ? 'OAS' :
               card.format === 'postman' ? 'PM' :
               card.format === 'curl' ? '>' :
               card.format === 'archive' ? 'ZIP' : '{}'}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-0)' }}>
                {card.label}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
                {card.description}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
