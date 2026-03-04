import Editor, { loader, type Monaco } from "@monaco-editor/react";
import { useEffect } from "react";
import { useSettingsStore } from "@/shared/stores";

const DARK_THEME = "ads-dark";
const LIGHT_THEME = "ads-light";

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function cssVarBare(name: string): string {
  return cssVar(name).replace("#", "");
}

function mix(a: string, b: string, t: number): string {
  const p = (h: string) => {
    const c = h.replace("#", "");
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  };
  const [r1, g1, b1] = p(a);
  const [r2, g2, b2] = p(b);
  const h = (v: number) => Math.round(v).toString(16).padStart(2, "0");
  return `#${h(r1 + (r2 - r1) * t)}${h(g1 + (g2 - g1) * t)}${h(b1 + (b2 - b1) * t)}`;
}

function registerThemes(monaco: Monaco) {
  const bg = cssVar("--bg-base");
  const fg = cssVar("--text-1");
  const surface = cssVar("--bg-surface");
  const border = cssVar("--border");
  const accent = cssVar("--accent");
  const highlight = mix(bg, surface, 0.3);
  const selection = mix(bg, accent, 0.15);
  const isDark = document.documentElement.getAttribute("data-theme") !== "light";

  const rules = [
    { token: "", foreground: cssVarBare("--text-1") },
    { token: "comment", foreground: cssVarBare("--text-3"), fontStyle: "italic" as const },
    { token: "keyword", foreground: cssVarBare("--accent") },
    { token: "string", foreground: cssVarBare("--green") },
    { token: "number", foreground: cssVarBare("--yellow") },
    { token: "type", foreground: cssVarBare("--purple") },
    { token: "delimiter", foreground: cssVarBare("--text-2") },
    { token: "string.key.json", foreground: cssVarBare("--accent") },
    { token: "string.value.json", foreground: cssVarBare("--green") },
    { token: "number.json", foreground: cssVarBare("--yellow") },
    { token: "keyword.json", foreground: cssVarBare("--red") },
  ];

  const colors = {
    "editor.background": bg,
    "editor.foreground": fg,
    "editor.lineHighlightBackground": highlight,
    "editor.selectionBackground": selection,
    "editor.inactiveSelectionBackground": highlight,
    "editorLineNumber.foreground": cssVar("--text-3"),
    "editorLineNumber.activeForeground": cssVar("--text-2"),
    "editorCursor.foreground": accent,
    "editor.selectionHighlightBackground": selection,
    "editorIndentGuide.background": border,
    "editorIndentGuide.activeBackground": mix(border, fg, 0.2),
    "editorWidget.background": bg,
    "editorWidget.border": border,
    "editorGutter.background": bg,
    "scrollbarSlider.background": border + "80",
    "scrollbarSlider.hoverBackground": mix(border, fg, 0.2) + "80",
    "scrollbarSlider.activeBackground": mix(border, fg, 0.2),
  };

  monaco.editor.defineTheme(isDark ? DARK_THEME : LIGHT_THEME, {
    base: isDark ? "vs-dark" : "vs",
    inherit: true,
    rules,
    colors,
  });
}

let monacoRef: Monaco | null = null;

loader.init().then((m) => {
  monacoRef = m;
  registerThemes(m);
}).catch(() => {});

interface MonacoBodyEditorProps {
  value: string;
  onChange: (value: string) => void;
  language?: string;
  height?: string;
}

export function MonacoBodyEditor({
  value,
  onChange,
  language = "json",
  height = "200px",
}: MonacoBodyEditorProps) {
  const theme = useSettingsStore((s) => s.settings?.theme);
  const darkScheme = useSettingsStore((s) => s.settings?.dark_color_scheme);
  const lightScheme = useSettingsStore((s) => s.settings?.light_color_scheme);

  const isDark =
    theme === "light"
      ? false
      : theme === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
        : true;
  const monacoTheme = isDark ? DARK_THEME : LIGHT_THEME;

  useEffect(() => {
    if (!monacoRef) return;
    requestAnimationFrame(() => {
      registerThemes(monacoRef!);
      monacoRef!.editor.setTheme(monacoTheme);
    });
  }, [darkScheme, lightScheme, theme, monacoTheme]);

  return (
    <div className="overflow-hidden rounded border border-border">
      <Editor
        height={height}
        language={language}
        value={value}
        theme={monacoTheme}
        beforeMount={registerThemes}
        onChange={(v) => onChange(v ?? "")}
        options={{
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          lineNumbers: "off",
          tabSize: 2,
          wordWrap: "on",
          automaticLayout: true,
        }}
      />
    </div>
  );
}
