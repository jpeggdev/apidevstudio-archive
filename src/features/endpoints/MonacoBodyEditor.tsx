import Editor, { loader, type Monaco } from "@monaco-editor/react";
import { useSettingsStore } from "@/shared/stores";

const DARK_THEME = "ads-dark";
const LIGHT_THEME = "ads-light";

let themesRegistered = false;

function defineThemes(monaco: Monaco) {
  if (themesRegistered) return;
  themesRegistered = true;

  monaco.editor.defineTheme(DARK_THEME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: "e1e4ed" },
      { token: "comment", foreground: "5c6078", fontStyle: "italic" },
      { token: "keyword", foreground: "6c8aff" },
      { token: "string", foreground: "34d399" },
      { token: "number", foreground: "fbbf24" },
      { token: "type", foreground: "a78bfa" },
      { token: "delimiter", foreground: "8b8fa7" },
      { token: "string.key.json", foreground: "6c8aff" },
      { token: "string.value.json", foreground: "34d399" },
      { token: "number.json", foreground: "fbbf24" },
      { token: "keyword.json", foreground: "f87171" },
    ],
    colors: {
      "editor.background": "#161822",
      "editor.foreground": "#e1e4ed",
      "editor.lineHighlightBackground": "#1c1f2e",
      "editor.selectionBackground": "#252940",
      "editor.inactiveSelectionBackground": "#1c1f2e",
      "editorLineNumber.foreground": "#3e4258",
      "editorLineNumber.activeForeground": "#8b8fa7",
      "editorCursor.foreground": "#6c8aff",
      "editor.selectionHighlightBackground": "#252940",
      "editorIndentGuide.background": "#2a2e3f",
      "editorIndentGuide.activeBackground": "#3d4366",
      "editorWidget.background": "#161822",
      "editorWidget.border": "#2a2e3f",
      "editorGutter.background": "#161822",
      "scrollbarSlider.background": "#2a2e3f80",
      "scrollbarSlider.hoverBackground": "#3d436680",
      "scrollbarSlider.activeBackground": "#3d4366",
    },
  });

  monaco.editor.defineTheme(LIGHT_THEME, {
    base: "vs",
    inherit: true,
    rules: [
      { token: "", foreground: "1a1d2e" },
      { token: "comment", foreground: "7a7f9a", fontStyle: "italic" },
      { token: "keyword", foreground: "4a6cf0" },
      { token: "string", foreground: "0d9668" },
      { token: "number", foreground: "b45309" },
      { token: "type", foreground: "7c3aed" },
      { token: "delimiter", foreground: "4a4e66" },
      { token: "string.key.json", foreground: "4a6cf0" },
      { token: "string.value.json", foreground: "0d9668" },
      { token: "number.json", foreground: "b45309" },
      { token: "keyword.json", foreground: "dc2626" },
    ],
    colors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#1a1d2e",
      "editor.lineHighlightBackground": "#f0f1f6",
      "editor.selectionBackground": "#e4e6ee",
      "editor.inactiveSelectionBackground": "#f0f1f6",
      "editorLineNumber.foreground": "#b0b4c8",
      "editorLineNumber.activeForeground": "#4a4e66",
      "editorCursor.foreground": "#4a6cf0",
      "editor.selectionHighlightBackground": "#e4e6ee",
      "editorIndentGuide.background": "#d4d7e3",
      "editorIndentGuide.activeBackground": "#b8bdd0",
      "editorWidget.background": "#ffffff",
      "editorWidget.border": "#d4d7e3",
      "editorGutter.background": "#ffffff",
      "scrollbarSlider.background": "#d4d7e380",
      "scrollbarSlider.hoverBackground": "#b8bdd080",
      "scrollbarSlider.activeBackground": "#b8bdd0",
    },
  });
}

// Register themes eagerly so they're available before any editor mounts
loader
  .init()
  .then(defineThemes)
  .catch(() => {});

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
  const resolvedTheme =
    theme === "light"
      ? LIGHT_THEME
      : theme === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? DARK_THEME
          : LIGHT_THEME
        : DARK_THEME;

  return (
    <div className="overflow-hidden rounded border border-border">
      <Editor
        height={height}
        language={language}
        value={value}
        theme={resolvedTheme}
        beforeMount={defineThemes}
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
