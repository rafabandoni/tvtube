import { useEffect, useRef } from "react";

/** Analog TV snow, drawn at low resolution and scaled up. */
export function Static({ visible, label }: { visible: boolean; label?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const w = (canvas.width = 160);
    const h = (canvas.height = 90);
    const img = ctx.createImageData(w, h);
    let raf = 0;
    const draw = () => {
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  return (
    <div className={`static ${visible ? "is-visible" : ""}`} aria-hidden={!visible}>
      <canvas ref={canvasRef} />
      {label && <div className="static-label">{label}</div>}
    </div>
  );
}
