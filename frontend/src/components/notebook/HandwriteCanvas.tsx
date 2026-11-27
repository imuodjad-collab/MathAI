
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Eraser, Pencil, RotateCcw } from "lucide-react";

type Props = {
  onChange?: (hasDrawing: boolean) => void;
};

type DrawingTool = "pen" | "eraser";

export default function HandwriteCanvas({
  onChange,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(
    null
  );

  const [tool, setTool] = useState<DrawingTool>("pen");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = 1000;
    canvas.height = 350;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getPosition = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDrawing = (
    event: PointerEvent<HTMLCanvasElement>
  ) => {
    if (event.button !== 0 && event.pointerType === "mouse") {
      return;
    }

    drawingRef.current = true;
    lastPointRef.current = getPosition(event);

    event.currentTarget.setPointerCapture(event.pointerId);

    // Draw a dot even if the pointer does not move.
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !lastPointRef.current) return;

    ctx.save();
    ctx.lineCap = "round";
    ctx.fillStyle = tool === "eraser" ? "#FFFEFA" : "#252333";

    const radius = tool === "eraser" ? 15 : 2.5;

    ctx.beginPath();
    ctx.arc(
      lastPointRef.current.x,
      lastPointRef.current.y,
      radius,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    onChange?.(true);
  };

  const moveDrawing = (
    event: PointerEvent<HTMLCanvasElement>
  ) => {
    if (!drawingRef.current || !lastPointRef.current) return;

    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    const next = getPosition(event);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = tool === "eraser" ? "#FFFEFA" : "#252333";
    ctx.lineWidth = tool === "eraser" ? 30 : 5;

    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = next;
  };

  const stopDrawing = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const clearDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas
      .getContext("2d")
      ?.clearRect(0, 0, canvas.width, canvas.height);

    onChange?.(false);
  };

  return (
    <div className="mathai-handwrite">
      <div className="mathai-handwrite-tools">
        <span>Write your equation below</span>

        <div>
          <button
            type="button"
            title="Pen"
            className={tool === "pen" ? "selected" : ""}
            onClick={() => setTool("pen")}
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            title="Eraser"
            className={tool === "eraser" ? "selected" : ""}
            onClick={() => setTool("eraser")}
          >
            <Eraser size={16} />
          </button>

          <button
            type="button"
            title="Clear drawing"
            onClick={clearDrawing}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="mathai-handwrite-canvas"
        onPointerDown={startDrawing}
        onPointerMove={moveDrawing}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
        aria-label="Handwrite a mathematical equation"
      />
    </div>
  );
}
