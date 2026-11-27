import { useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";

type Props = { pageName: string; handActive: boolean; children: ReactNode };
const BASE_HEIGHT = 3000;

export default function PaperPage({ pageName, handActive, children }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ y: number; scrollTop: number } | null>(null);
  const [sheetHeight, setSheetHeight] = useState(BASE_HEIGHT);

  useEffect(() => {
    const update = (event: Event) => {
      const requested = (event as CustomEvent<number>).detail;
      if (typeof requested === "number" && Number.isFinite(requested)) {
        setSheetHeight(Math.max(BASE_HEIGHT, Math.ceil(requested)));
      }
    };
    window.addEventListener("mathai:sheet-height", update);
    return () => window.removeEventListener("mathai:sheet-height", update);
  }, []);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!handActive || !scrollRef.current) return;
    dragRef.current = { y: event.clientY, scrollTop: scrollRef.current.scrollTop };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !scrollRef.current) return;
    scrollRef.current.scrollTop = dragRef.current.scrollTop - (event.clientY - dragRef.current.y);
  };
  const endDrag = () => { dragRef.current = null; };

  return (
    <div className="paper-scroll" ref={scrollRef}>
      <div className="paper-page" style={{ height: sheetHeight, minHeight: sheetHeight }}>
        <div className="paper-lines" />
        <header className="paper-heading"><span>MATHEMATICS</span><span>{pageName}</span></header>
        <div className="paper-editor-area" style={{ minHeight: sheetHeight - 150 }} onWheelCapture={event => event.stopPropagation()}>
          {children}
        </div>
        {handActive && (
          <div className="paper-hand-overlay" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} />
        )}
        <footer className="paper-footer">End of page</footer>
      </div>
    </div>
  );
}
