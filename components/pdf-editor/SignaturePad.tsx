"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Stroke {
  color: string;
  width: number;
  points: Array<[number, number]>;
}

const WIDTH = 520;
const HEIGHT = 220;
const COLORS = ["#1F2937", "#0B4FB4", "#B4231F"];

/**
 * Draw a signature on a small pad; the result is trimmed and inserted as an
 * image annotation on the page being annotated.
 */
export function SignaturePad({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (dataUrl: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentRef = useRef<Stroke | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(4);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    if (!open) return;
    strokesRef.current = [];
    currentRef.current = null;
    setHasInk(false);
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.clearRect(0, 0, WIDTH, HEIGHT);
    }
  }, [open]);

  const repaint = () => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const stroke of strokesRef.current) {
      context.strokeStyle = stroke.color;
      context.lineWidth = stroke.width;
      context.beginPath();
      stroke.points.forEach(([x, y], index) => {
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      if (stroke.points.length === 1) {
        const [x, y] = stroke.points[0];
        context.arc(x, y, stroke.width / 2, 0, Math.PI * 2);
        context.fillStyle = stroke.color;
        context.fill();
      } else {
        context.stroke();
      }
    }
  };

  const pointerTo = (event: React.PointerEvent): [number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * WIDTH,
      ((event.clientY - rect.top) / rect.height) * HEIGHT,
    ];
  };

  const insert = () => {
    const strokes = strokesRef.current;
    if (!strokes.length) return;
    // Trim to the inked bounding box, then pad.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const stroke of strokes) {
      for (const [x, y] of stroke.points) {
        minX = Math.min(minX, x - stroke.width);
        minY = Math.min(minY, y - stroke.width);
        maxX = Math.max(maxX, x + stroke.width);
        maxY = Math.max(maxY, y + stroke.width);
      }
    }
    const pad = 6;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(WIDTH, maxX + pad);
    maxY = Math.min(HEIGHT, maxY + pad);
    const w = Math.max(10, Math.round(maxX - minX));
    const h = Math.max(10, Math.round(maxY - minY));

    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const context = out.getContext("2d");
    if (!context) return;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.translate(-minX, -minY);
    for (const stroke of strokes) {
      context.strokeStyle = stroke.color;
      context.lineWidth = stroke.width;
      context.beginPath();
      stroke.points.forEach(([x, y], index) => {
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      if (stroke.points.length === 1) {
        const [x, y] = stroke.points[0];
        context.arc(x, y, stroke.width / 2, 0, Math.PI * 2);
        context.fillStyle = stroke.color;
        context.fill();
      } else {
        context.stroke();
      }
    }
    onInsert(out.toDataURL("image/png"));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[560px] max-w-[92vw] gap-0 p-0">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="text-sm font-semibold">Draw your signature</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Sign below — it lands on the page as a movable image.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              {COLORS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`Ink ${value}`}
                  onClick={() => setColor(value)}
                  className={`size-6 rounded-full transition-transform ${
                    color === value ? "scale-110 ring-2 ring-[#FF6B6B] ring-offset-2 ring-offset-background" : ""
                  }`}
                  style={{ backgroundColor: value }}
                />
              ))}
            </div>
            <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              Weight
              <input
                type="range"
                min={2}
                max={10}
                step={1}
                value={width}
                onChange={(event) => setWidth(Number(event.target.value))}
                className="w-28 accent-[#FF6B6B]"
              />
            </label>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Clear pad"
              title="Clear pad"
              onClick={() => {
                strokesRef.current = [];
                setHasInk(false);
                repaint();
              }}
            >
              <Eraser className="size-4" />
            </Button>
          </div>
          <canvas
            ref={canvasRef}
            width={WIDTH}
            height={HEIGHT}
            className="w-full touch-none rounded-lg bg-[repeating-linear-gradient(0deg,transparent,transparent_31px,hsl(var(--border))_31px,hsl(var(--border))_32px)]"
            style={{ aspectRatio: `${WIDTH} / ${HEIGHT}`, cursor: "crosshair" }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              currentRef.current = { color, width, points: [pointerTo(event)] };
              setHasInk(true);
              const draft = currentRef.current;
              strokesRef.current.push(draft);
              repaint();
            }}
            onPointerMove={(event) => {
              const current = currentRef.current;
              if (!current) return;
              current.points.push(pointerTo(event));
              repaint();
            }}
            onPointerUp={() => {
              currentRef.current = null;
            }}
            onPointerLeave={() => {
              currentRef.current = null;
            }}
          />
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={!hasInk} onClick={insert}>
              Insert signature
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
