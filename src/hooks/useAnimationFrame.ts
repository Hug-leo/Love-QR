import { useEffect, useRef } from "react";

type FrameCallback = (deltaMs: number) => void;

/**
 * Runs `callback` every animation frame, passing the elapsed time (ms) since
 * the previous frame.
 *
 * requestAnimationFrame over setInterval:
 * - rAF is synced to the display's actual refresh rate (60/90/120Hz), so
 *   motion looks smooth instead of drifting against the monitor's redraw.
 * - The browser automatically pauses rAF in background/inactive tabs,
 *   saving battery and CPU for free — setInterval keeps firing and wastes
 *   work on a page nobody is looking at.
 * - setInterval callbacks can stack up if a frame takes too long (each call
 *   is independent of real paint timing); rAF callbacks never overlap since
 *   the browser schedules the next one only after the current one returns.
 *
 * The callback is kept in a ref so the effect's start/stop logic doesn't
 * need to depend on the caller's (likely-new-every-render) function
 * identity — otherwise the loop would tear down and restart every render.
 */
export function useAnimationFrame(callback: FrameCallback, isActive = true) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!isActive) return;

    let frameId: number;
    let lastTime: number | null = null;

    const tick = (time: number) => {
      if (lastTime !== null) {
        callbackRef.current(time - lastTime);
      }
      lastTime = time;
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frameId);
  }, [isActive]);
}
