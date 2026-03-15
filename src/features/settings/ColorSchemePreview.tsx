import { Switch } from '@/shared/components/ui/switch'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

function Badge({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span className={`inline-flex items-center rounded-badge px-1.5 py-0.5 text-[10px] font-semibold ${className}`}>
      {children}
    </span>
  )
}

function EndpointCard({
  method,
  path,
  description,
  cardBg,
  borderClass,
  methodColor,
  methodSoft,
  statuses,
  tags,
  codeSnippet,
}: {
  method: string
  path: string
  description: string
  cardBg: string
  borderClass: string
  methodColor: string
  methodSoft: string
  statuses: Array<{ code: string; label: string; color: string; soft: string }>
  tags: Array<{ label: string; color: string; soft: string }>
  codeSnippet: string
}) {
  return (
    <div className={`rounded-tile border ${borderClass} ${cardBg} p-3 space-y-2.5`}>
      <div className="flex items-center gap-2">
        <Badge className={`${methodSoft} ${methodColor}`}>{method}</Badge>
        <span className="font-mono text-[12px] text-text-1">{path}</span>
      </div>
      <p className="text-[11px] text-text-2">{description}</p>
      <div className="flex flex-wrap gap-1.5">
        {statuses.map((s) => (
          <Badge key={s.code} className={`${s.soft} ${s.color}`}>
            <span className="font-mono">{s.code}</span>&nbsp;{s.label}
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <Badge key={t.label} className={`${t.soft} ${t.color}`}>{t.label}</Badge>
        ))}
      </div>
      <div className="rounded-badge bg-bg-inset p-2">
        <pre className="font-mono text-[10px] text-text-2 leading-relaxed whitespace-pre-wrap">{codeSnippet}</pre>
      </div>
    </div>
  )
}

export function ColorSchemePreview() {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[13px] font-semibold text-text-0">Theme Preview</h3>
        <p className="text-[11px] text-text-3">Live preview of the active color scheme</p>
      </div>

      {/* Text hierarchy */}
      <div className="rounded-tile border border-border bg-bg-surface p-3 space-y-1">
        <p className="text-[12px] font-semibold text-text-0">Primary text — text-0</p>
        <p className="text-[11px] text-text-1">Secondary text for descriptions and content — text-1</p>
        <p className="text-[11px] text-text-2">Tertiary text for metadata and timestamps — text-2</p>
        <p className="text-[11px] text-text-3">Quaternary text for placeholders and disabled labels — text-3</p>
      </div>

      {/* GET endpoint */}
      <EndpointCard
        method="GET"
        path="/api/users"
        description="Retrieve a paginated list of all users with optional filtering"
        cardBg="bg-bg-surface"
        borderClass="border-border"
        methodColor="text-accent"
        methodSoft="bg-accent-soft"
        statuses={[
          { code: '200', label: 'OK', color: 'text-green', soft: 'bg-green-soft' },
          { code: '401', label: 'Unauthorized', color: 'text-yellow', soft: 'bg-yellow-soft' },
        ]}
        tags={[
          { label: 'public', color: 'text-teal', soft: 'bg-teal-soft' },
          { label: 'cached', color: 'text-purple', soft: 'bg-purple-soft' },
        ]}
        codeSnippet={`{
  "users": [{ "id": 1, "name": "Alice" }],
  "total": 42,
  "page": 1
}`}
      />

      {/* POST endpoint */}
      <EndpointCard
        method="POST"
        path="/api/users"
        description="Create a new user account with validation and email verification"
        cardBg="bg-bg-raised"
        borderClass="border-border-active"
        methodColor="text-green"
        methodSoft="bg-green-soft"
        statuses={[
          { code: '201', label: 'Created', color: 'text-green', soft: 'bg-green-soft' },
          { code: '422', label: 'Validation', color: 'text-yellow', soft: 'bg-yellow-soft' },
        ]}
        tags={[
          { label: 'authenticated', color: 'text-accent', soft: 'bg-accent-soft' },
          { label: 'rate-limited', color: 'text-purple', soft: 'bg-purple-soft' },
        ]}
        codeSnippet={`{
  "id": 43,
  "name": "Bob",
  "email": "bob@example.com",
  "created_at": "2026-03-14T10:30:00Z"
}`}
      />

      {/* DELETE endpoint */}
      <EndpointCard
        method="DELETE"
        path="/api/users/:id"
        description="Permanently remove a user and all associated data"
        cardBg="bg-bg-inset"
        borderClass="border-border"
        methodColor="text-red"
        methodSoft="bg-red-soft"
        statuses={[
          { code: '204', label: 'No Content', color: 'text-green', soft: 'bg-green-soft' },
          { code: '404', label: 'Not Found', color: 'text-red', soft: 'bg-red-soft' },
          { code: '500', label: 'Server Error', color: 'text-yellow', soft: 'bg-yellow-soft' },
        ]}
        tags={[
          { label: 'admin', color: 'text-red', soft: 'bg-red-soft' },
          { label: 'audit-logged', color: 'text-teal', soft: 'bg-teal-soft' },
        ]}
        codeSnippet={`// No response body
// Status: 204 No Content`}
      />

      {/* Interactive elements */}
      <div className="rounded-tile border border-border bg-bg-surface p-3 space-y-3">
        <p className="text-[12px] font-semibold text-text-0">Interactive Elements</p>

        {/* Buttons */}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="h-7 text-[11px]">Primary</Button>
          <Button size="sm" variant="destructive" className="h-7 text-[11px]">Destructive</Button>
          <Button size="sm" variant="outline" className="h-7 text-[11px]">Outline</Button>
          <Button size="sm" variant="ghost" className="h-7 text-[11px]">Ghost</Button>
          <Button size="sm" variant="secondary" className="h-7 text-[11px]">Secondary</Button>
        </div>

        {/* Input with focus styling */}
        <div className="flex items-center gap-2">
          <Input
            className="h-7 w-40 text-[11px]"
            placeholder="Search endpoints..."
            readOnly
          />
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-text-2">Enabled</span>
            <Switch size="sm" checked onCheckedChange={() => {}} />
          </div>
        </div>

        {/* Hover state demo */}
        <div className="rounded bg-bg-hover px-2 py-1">
          <span className="text-[11px] text-text-1">Hover state background — bg-hover</span>
        </div>
      </div>
    </div>
  )
}
