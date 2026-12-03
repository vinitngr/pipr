import {
  ArrowUpRight,
  Circle,
  Eraser,
  Highlighter,
  ImagePlus,
  Minus,
  MousePointer2,
  PenLine,
  Square,
  Type,
  type LucideIcon,
} from "lucide-react";

export type EditorTool =
  | "select"
  | "pen"
  | "highlight"
  | "text"
  | "line"
  | "arrow"
  | "rect"
  | "ellipse"
  | "image"
  | "signature"
  | "eraser";

export interface ToolDef {
  id: EditorTool;
  label: string;
  icon: LucideIcon;
  /** Single-key shortcut, or null. */
  key: string | null;
}

export const TOOLS: ToolDef[] = [
  { id: "select", label: "Select & move", icon: MousePointer2, key: "v" },
  { id: "pen", label: "Pen", icon: PenLine, key: "p" },
  { id: "highlight", label: "Highlighter", icon: Highlighter, key: "h" },
  { id: "text", label: "Text", icon: Type, key: "t" },
  { id: "line", label: "Line", icon: Minus, key: "l" },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight, key: "a" },
  { id: "rect", label: "Rectangle", icon: Square, key: "r" },
  { id: "ellipse", label: "Ellipse", icon: Circle, key: "o" },
  { id: "image", label: "Insert image", icon: ImagePlus, key: "i" },
  { id: "signature", label: "Signature", icon: PenLine, key: "s" },
  { id: "eraser", label: "Eraser — click an item to remove it", icon: Eraser, key: "e" },
];

export const TOOL_MAP = new Map(TOOLS.map((tool) => [tool.id, tool]));
