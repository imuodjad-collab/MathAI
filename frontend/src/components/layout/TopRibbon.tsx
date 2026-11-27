
import { useState } from "react";
import {
  DefaultColorStyle,
  DefaultSizeStyle,
  type Editor,
} from "tldraw";

import {
  BookOpen,
  MousePointer2,
  Type,
  Pencil,
  Eraser,
  Square,
  Hand,
  Undo2,
  Redo2,
  Sigma,
  ChartNoAxesCombined,
  Image as ImageIcon,
  Settings2,
} from "lucide-react";


type Props = {
  editor: Editor | null;
  activeTool: string;
  onToolChange: (tool: string) => void;
  onInsertEquation: () => void;
  onImportEquationImage: () => void;
};



const tools = [
  { id: "select", label: "Select", icon: MousePointer2 },
  { id: "text", label: "Text", icon: Type },
  { id: "draw", label: "Pen", icon: Pencil },
  { id: "eraser", label: "Eraser", icon: Eraser },
  { id: "geo", label: "Shapes", icon: Square },
  { id: "hand", label: "Hand", icon: Hand },
];

const colors = [
  { name: "Black", value: "black", hex: "#1C1B22" },
  { name: "Blue", value: "blue", hex: "#2563EB" },
  { name: "Red", value: "red", hex: "#E5484D" },
  { name: "Green", value: "green", hex: "#16875D" },
] as const;

const sizes = [
  { value: "s", label: "Thin" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Thick" },
  { value: "xl", label: "Extra" },
] as const;

type ColorValue = (typeof colors)[number]["value"];
type SizeValue = (typeof sizes)[number]["value"];

export default function TopRibbon({
  editor,
  activeTool,
  onToolChange,
  onInsertEquation,
  onImportEquationImage,
}: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [color, setColor] = useState<ColorValue>("black");
  const [size, setSize] = useState<SizeValue>("m");

  const changeColor = (value: ColorValue) => {
    setColor(value);
    if (!editor) return;

    editor.run(() => {
      editor.setStyleForSelectedShapes(
        DefaultColorStyle,
        value
      );
      editor.setStyleForNextShapes(
        DefaultColorStyle,
        value
      );
    });
  };

  const changeSize = (value: SizeValue) => {
    setSize(value);
    if (!editor) return;

    editor.run(() => {
      editor.setStyleForSelectedShapes(
        DefaultSizeStyle,
        value
      );
      editor.setStyleForNextShapes(
        DefaultSizeStyle,
        value
      );
    });
  };

  return (
    <header className="top-ribbon">
      <div className="ribbon-brand">
        <BookOpen size={20} />
        <strong>MathAI</strong>
      </div>

      <div className="ribbon-tools">
        {tools.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={activeTool === id}
            className={
              activeTool === id
                ? "ribbon-tool active"
                : "ribbon-tool"
            }
            disabled={!editor}
            onClick={() => {
              onToolChange(id);
              setSettingsOpen(false);
            }}
          >
            <Icon size={19} />
          </button>
        ))}

        <div className="ribbon-divider" />

        <div className="pen-settings-wrapper">
          <button
            type="button"
            title="Writing settings"
            aria-label="Writing settings"
            className={
              settingsOpen
                ? "ribbon-tool active"
                : "ribbon-tool"
            }
            aria-expanded={settingsOpen}
            disabled={!editor}
            onClick={() => setSettingsOpen(!settingsOpen)}
          >
            <Settings2 size={19} />
          </button>

          {settingsOpen && (
            <div className="pen-settings-popover">
              <h4>Writing settings</h4>

              <span className="setting-label">Color</span>

              <div className="color-options">
                {colors.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={item.name}
                    aria-label={item.name}
                    aria-pressed={color === item.value}
                    className={
                      color === item.value
                        ? "color-option selected"
                        : "color-option"
                    }
                    onClick={() => changeColor(item.value)}
                  >
                    <span
                      style={{
                        backgroundColor: item.hex,
                      }}
                    />
                  </button>
                ))}
              </div>

              <span className="setting-label">
                Stroke size
              </span>

              <div className="size-options">
                {sizes.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={
                      size === item.value
                        ? "size-option selected"
                        : "size-option"
                    }
                    onClick={() => changeSize(item.value)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <p className="settings-help">
                Settings apply to selected shapes
                and future drawings.
              </p>
            </div>
          )}
        </div>

        <div className="ribbon-divider" />

        <button
          type="button"
          className="ribbon-tool"
          title="Insert mathematical equation"
          aria-label="Insert mathematical equation"
          disabled={!editor}
          onClick={() => {
            setSettingsOpen(false);
            onInsertEquation();
          }}
        >
          <Sigma size={19} />
        </button>

        <button
          className="ribbon-tool"
          title="Graph tool — coming soon"
          disabled
        >
          <ChartNoAxesCombined size={19} />
        </button>

        <button
  type="button"
  className="ribbon-tool"
  title="Import image to recognize an equation"
  aria-label="Import equation image"
  disabled={!editor}
  onClick={onImportEquationImage}
>
  <ImageIcon size={19} />

        </button>
      </div>

      <div className="ribbon-history">
        <button
          title="Undo"
          aria-label="Undo"
          disabled={!editor}
          onClick={() => editor?.undo()}
        >
          <Undo2 size={19} />
        </button>

        <button
          title="Redo"
          aria-label="Redo"
          disabled={!editor}
          onClick={() => editor?.redo()}
        >
          <Redo2 size={19} />
        </button>
      </div>
    </header>
  );
}
