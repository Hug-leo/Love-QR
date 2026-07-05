export interface CanvasSize {
  width: number;
  height: number;
}

/**
 * Sizes a canvas's backing pixel buffer to match its rendered CSS size at
 * the device's actual pixel ratio, then scales the drawing context so all
 * subsequent drawing code can keep working in CSS pixels. Without this,
 * canvases look blurry on high-DPI (retina/mobile) screens because the
 * default backing buffer is 1:1 with CSS pixels rather than device pixels.
 *
 * Returns the logical (CSS) size, since that's what animation math should
 * use — not the scaled device-pixel size.
 */
export function syncCanvasResolution(canvas: HTMLCanvasElement): CanvasSize {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  const targetWidth = Math.round(width * dpr);
  const targetHeight = Math.round(height * dpr);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  return { width, height };
}

export function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Smoothstep easing (t·t·(3-2t)) — a cheap way to make a fade or drift feel like it has weight, instead of the mechanical look of a linear ramp. */
export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

const glowSpriteCache = new Map<string, HTMLCanvasElement>();

/**
 * Pre-rasterizes a soft radial-gradient dot for a given "r,g,b" color string
 * and caches it, so particle/bokeh layers can `drawImage` a ready-made glow
 * instead of paying for `ctx.shadowBlur` on every shape, every frame. Once a
 * few hundred glowing points are on screen at once, that's the difference
 * between smooth and choppy. The cache is keyed by color and shared across
 * every canvas in the app — the sprite is pure, deterministic pixel data, so
 * reusing it across component instances is just memoization, not shared
 * mutable state.
 */
export function getGlowSprite(rgb: string): HTMLCanvasElement {
  const cached = glowSpriteCache.get(rgb);
  if (cached) return cached;

  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgba(${rgb}, 1)`);
  gradient.addColorStop(0.45, `rgba(${rgb}, 0.5)`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();

  glowSpriteCache.set(rgb, canvas);
  return canvas;
}
