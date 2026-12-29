"use client";

import { useEffect, useRef, useState } from "react";

type SignaturePadProps = {
  onChange: (png: Blob | null) => void;
};

export function SignaturePad({ onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  // A ref, not only state: a quick stroke can end before React re-renders, and it would not be saved.
  const inkRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    inkRef.current = false;
    setHasInk(false);
    onChange(null);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width === w && canvas.height === h) return;
      // Clearing on resize is OK for signature UX (user can re-sign).
      canvas.width = w;
      canvas.height = h;
      clear();
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });
    return () => window.removeEventListener("resize", resize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    return { x: (e.clientX - rect.left) * dpr, y: (e.clientY - rect.top) * dpr };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = true;
    lastRef.current = getPoint(e);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const last = lastRef.current;
    const ctx = e.currentTarget.getContext("2d");
    if (!drawingRef.current || !last || !ctx) return;
    const p = getPoint(e);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.2 * Math.max(1, window.devicePixelRatio || 1);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastRef.current = p;
    if (!inkRef.current) {
      inkRef.current = true;
      setHasInk(true);
    }
  };

  const endStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastRef.current = null;
    // Checked again when the image is ready: "Șterge semnătura" may have been pressed meanwhile.
    if (inkRef.current) canvasRef.current?.toBlob((blob) => inkRef.current && onChange(blob), "image/png");
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Chenar pentru semnătură"
        className="h-32 w-full touch-none border border-gray-500 bg-white"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onPointerLeave={endStroke}
      />
      <div className="mt-1 flex items-start justify-between gap-3 font-sans text-xs text-gray-600">
        <span>
          {hasInk
            ? "Semnătura a fost adăugată."
            : "Semnează în chenar cu degetul sau cu mouse-ul. La formularul electronic se adaugă doar semnătura."}
        </span>
        <button type="button" onClick={clear} className="shrink-0 text-blue-700 hover:underline">
          Șterge semnătura
        </button>
      </div>
    </div>
  );
}
