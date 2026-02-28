import { useState, useCallback, useRef, useEffect } from "react";
import { Plus, Trash2, Eye, EyeOff } from "lucide-react";
import { useEnvironmentStore } from "@/shared/stores/environmentStore";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import { ScrollArea } from "@/shared/components/ui/scroll-area";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/shared/components/ui/tooltip";
import type { Environment, EnvironmentVariable } from "@/shared/types";

interface InternalVariable extends EnvironmentVariable {
  _id: string;
}

let nextVarId = 0;
function assignId(): string {
  return `var-${++nextVarId}`;
}

function toInternal(vars: EnvironmentVariable[]): InternalVariable[] {
  return vars.map((v) => ({ ...v, _id: assignId() }));
}

function toExternal(vars: InternalVariable[]): EnvironmentVariable[] {
  return vars.map(({ _id: _, ...rest }) => rest);
}

interface EnvironmentEditorProps {
  environment: Environment;
}

export function EnvironmentEditor({ environment }: EnvironmentEditorProps) {
  const update = useEnvironmentStore((s) => s.update);
  const [variables, setVariables] = useState<InternalVariable[]>(() =>
    toInternal(environment.variables),
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setVariables(toInternal(environment.variables));
  }, [environment.id, environment.variables]);

  const save = useCallback(
    (vars: InternalVariable[]) => {
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        update(environment.id, { variables: toExternal(vars) });
      }, 500);
    },
    [environment.id, update],
  );

  function updateVar(index: number, patch: Partial<EnvironmentVariable>) {
    const next = variables.map((v, i) =>
      i === index ? { ...v, ...patch } : v,
    );
    setVariables(next);
    save(next);
  }

  function addVar() {
    const next = [
      ...variables,
      { _id: assignId(), key: "", value: "", is_secret: false, enabled: true },
    ];
    setVariables(next);
  }

  function removeVar(index: number) {
    const next = variables.filter((_, i) => i !== index);
    setVariables(next);
    save(next);
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1 min-h-0">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-border text-left text-[11px] text-text-2">
              <th className="w-[30%] px-4 py-1.5 font-medium">Key</th>
              <th className="w-[50%] px-2 py-1.5 font-medium">Value</th>
              <th className="w-[10%] px-2 py-1.5 text-center font-medium">
                Secret
              </th>
              <th className="w-[10%] px-2 py-1.5 text-center font-medium">
                On
              </th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {variables.map((v, i) => (
              <VariableRow
                key={v._id}
                variable={v}
                onChange={(patch) => updateVar(i, patch)}
                onRemove={() => removeVar(i)}
              />
            ))}
          </tbody>
        </table>

        {variables.length === 0 && (
          <div className="px-4 py-6 text-center text-[12px] text-text-2">
            No variables. Click + to add one.
          </div>
        )}
      </ScrollArea>

      <div className="border-t border-border px-4 py-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs text-accent"
          onClick={addVar}
        >
          <Plus size={12} className="mr-1" />
          Add Variable
        </Button>
      </div>
    </div>
  );
}

function VariableRow({
  variable,
  onChange,
  onRemove,
}: {
  variable: EnvironmentVariable;
  onChange: (patch: Partial<EnvironmentVariable>) => void;
  onRemove: () => void;
}) {
  const [showValue, setShowValue] = useState(!variable.is_secret);

  return (
    <tr className="group border-b border-border">
      <td className="px-4 py-1">
        <Input
          className="h-7 border-none bg-transparent font-mono text-xs shadow-none"
          value={variable.key}
          onChange={(e) => onChange({ key: e.target.value })}
          placeholder="KEY"
          spellCheck={false}
        />
      </td>
      <td className="px-2 py-1">
        <div className="flex items-center gap-1">
          <Input
            type={showValue ? "text" : "password"}
            className="h-7 flex-1 border-none bg-transparent font-mono text-xs shadow-none"
            value={variable.value}
            onChange={(e) => onChange({ value: e.target.value })}
            placeholder="value"
            spellCheck={false}
          />
          {variable.is_secret && (
            <Tooltip delayDuration={300}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setShowValue(!showValue)}
                  aria-label={showValue ? "Hide value" : "Show value"}
                >
                  {showValue ? <EyeOff size={12} /> : <Eye size={12} />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {showValue ? "Hide value" : "Show value"}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </td>
      <td className="px-2 py-1 text-center">
        <Switch
          size="sm"
          checked={variable.is_secret}
          onCheckedChange={(checked) => {
            onChange({ is_secret: checked });
            if (checked) setShowValue(false);
          }}
          aria-label="Toggle secret"
        />
      </td>
      <td className="px-2 py-1 text-center">
        <Switch
          size="sm"
          checked={variable.enabled}
          onCheckedChange={(checked) => onChange({ enabled: checked })}
          aria-label="Toggle enabled"
        />
      </td>
      <td className="px-1 py-1">
        <Button
          variant="ghost"
          size="icon-xs"
          className="text-transparent group-hover:text-text-2 hover:text-red-500!"
          onClick={onRemove}
          aria-label="Remove variable"
        >
          <Trash2 size={12} />
        </Button>
      </td>
    </tr>
  );
}
