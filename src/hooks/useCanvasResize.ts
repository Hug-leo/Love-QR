import { useEffect, useState, type RefObject } from "react";
import { syncCanvasResolution, type CanvasSize } from "../utils/canvasUtils";

/**
 * Keeps a canvas's backing resolution in sync with its rendered CSS size and
 * exposes that logical size so callers can position content correctly.
 *
 * Uses ResizeObserver rather than a `window.resize` listener because mobile
 * browser chrome (address bar collapsing, on-screen keyboard) changes the
 * canvas's rendered size without always firing a window resize event.
 * ResizeObserver reacts to the element itself, which is what we actually
 * care about.
 */
export function useCanvasResize(canvasRef: RefObject<HTMLCanvasElement | null>): CanvasSize {
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const applyResize = () => setSize(syncCanvasResolution(canvas));
    applyResize();

    const observer = new ResizeObserver(applyResize);
    observer.observe(canvas);

    return () => observer.disconnect();
  }, [canvasRef]);

  return size;
}
