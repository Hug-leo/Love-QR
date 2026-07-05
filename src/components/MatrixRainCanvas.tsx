import { useEffect, useRef } from "react";
import { useAnimationFrame } from "../hooks/useAnimationFrame";
import { useCanvasResize } from "../hooks/useCanvasResize";
import { clamp, getGlowSprite, randomBetween } from "../utils/canvasUtils";

const GLYPH_POOL = "01LOVE❤♥ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const GLYPH_FONT_SIZE = 16;
const BOKEH_COLOR = "255, 196, 224";

interface RainColumn {
  x: number;
  y: number;
  speed: number;
  glyph: string;
  /** 0 = far/dim/slow/cool, 1 = near/bright/fast/warm — a cheap depth + color-grading cue. */
  depth: number;
}

interface Bokeh {
  x: number;
  y: number;
  radius: number;
  driftX: number;
  driftY: number;
  twinklePhase: number;
  twinkleSpeed: number;
  baseAlpha: number;
}

/**
 * Background layer, composed of two independent sub-effects sharing one
 * canvas, drawn back-to-front:
 *
 * 1. Bokeh — a handful of soft, slow-drifting glow points for ambient depth,
 *    like out-of-focus light hanging in the distance.
 * 2. Matrix-style glyph rain — falling character columns with a near/far
 *    depth split (speed, brightness, and a cool→warm color shift) so the
 *    rain reads as layered instead of a single flat plane.
 *
 * A soft vignette is painted on top every frame to focus attention toward
 * the center and give the scene a cinematic, color-graded edge.
 *
 * Everything shares one requestAnimationFrame loop and is drawn with a
 * translucent overlay each frame (instead of a hard clear), so falling
 * glyphs and bokeh leave a soft fading trail — a cheap trick that only
 * costs one extra fillRect.
 */
export function MatrixRainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useCanvasResize(canvasRef);

  const columnsRef = useRef<RainColumn[]>([]);
  const bokehRef = useRef<Bokeh[]>([]);
  const vignetteRef = useRef<CanvasGradient | null>(null);

  useEffect(() => {
    if (width === 0 || height === 0) return;

    const columnCount = Math.ceil(width / GLYPH_FONT_SIZE);
    columnsRef.current = Array.from({ length: columnCount }, (_, i) => createColumn(i * GLYPH_FONT_SIZE, height));

    const bokehCount = clamp(Math.round((width * height) / 45000), 10, 26);
    bokehRef.current = Array.from({ length: bokehCount }, () => createBokeh(width, height));

    const ctx = canvasRef.current?.getContext("2d");
    vignetteRef.current = ctx ? createVignette(ctx, width, height) : null;
  }, [width, height]);

  useAnimationFrame((deltaMs) => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dt = deltaMs / 1000;

    ctx.fillStyle = "rgba(8, 3, 14, 0.16)";
    ctx.fillRect(0, 0, width, height);

    drawBokeh(ctx, bokehRef.current, width, height, dt, deltaMs);
    drawGlyphRain(ctx, columnsRef.current, height, dt);

    if (vignetteRef.current) {
      ctx.fillStyle = vignetteRef.current;
      ctx.fillRect(0, 0, width, height);
    }
  });

  return <canvas ref={canvasRef} className="matrix-rain-canvas" />;
}

function randomGlyph(): string {
  return GLYPH_POOL[Math.floor(Math.random() * GLYPH_POOL.length)];
}

function lerp(min: number, max: number, t: number): number {
  return min + (max - min) * t;
}

function createColumn(x: number, height: number): RainColumn {
  return {
    x,
    y: randomBetween(-height, 0),
    speed: lerp(50, 260, Math.random()),
    glyph: randomGlyph(),
    depth: Math.random(),
  };
}

function drawGlyphRain(ctx: CanvasRenderingContext2D, columns: RainColumn[], height: number, dt: number) {
  ctx.font = `${GLYPH_FONT_SIZE}px monospace`;

  for (const col of columns) {
    col.y += col.speed * dt;

    if (Math.random() < 0.012) {
      col.glyph = randomGlyph();
    }

    // Cool, muted violet far back; warm, bright pink up close — a cheap
    // depth cue borrowed from film color grading (cool/distant, warm/near).
    const r = lerp(150, 255, col.depth);
    const g = lerp(120, 150, col.depth);
    const b = lerp(190, 205, col.depth);
    const opacity = lerp(0.22, 0.85, col.depth);

    const isForeground = col.depth > 0.82;
    if (isForeground) {
      ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.9)`;
      ctx.shadowBlur = 6;
    }
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
    ctx.fillText(col.glyph, col.x, col.y);
    if (isForeground) ctx.shadowBlur = 0;

    if (col.y > height + GLYPH_FONT_SIZE) {
      col.y = randomBetween(-200, 0);
      col.speed = lerp(50, 260, Math.random());
      col.depth = Math.random();
    }
  }
}

function createBokeh(width: number, height: number): Bokeh {
  return {
    x: randomBetween(0, width),
    y: randomBetween(0, height),
    radius: randomBetween(10, 26),
    driftX: randomBetween(-6, 6),
    driftY: randomBetween(-10, -3),
    twinklePhase: randomBetween(0, Math.PI * 2),
    twinkleSpeed: randomBetween(0.0004, 0.001),
    baseAlpha: randomBetween(0.08, 0.22),
  };
}

/** Slow, softly-twinkling glow points that drift and wrap around every edge — ambient atmosphere rather than a foreground effect. */
function drawBokeh(
  ctx: CanvasRenderingContext2D,
  bokeh: Bokeh[],
  width: number,
  height: number,
  dt: number,
  deltaMs: number,
) {
  const sprite = getGlowSprite(BOKEH_COLOR);
  ctx.globalCompositeOperation = "lighter";

  for (const b of bokeh) {
    b.x += b.driftX * dt;
    b.y += b.driftY * dt;
    b.twinklePhase += b.twinkleSpeed * deltaMs;

    const margin = b.radius * 2;
    if (b.x < -margin) b.x = width + margin;
    if (b.x > width + margin) b.x = -margin;
    if (b.y < -margin) b.y = height + margin;
    if (b.y > height + margin) b.y = -margin;

    const alpha = b.baseAlpha * (0.6 + 0.4 * Math.sin(b.twinklePhase));
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, b.x - b.radius, b.y - b.radius, b.radius * 2, b.radius * 2);
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function createVignette(ctx: CanvasRenderingContext2D, width: number, height: number): CanvasGradient {
  const gradient = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.35,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75,
  );
  gradient.addColorStop(0, "rgba(5, 2, 9, 0)");
  gradient.addColorStop(1, "rgba(5, 2, 9, 0.6)");
  return gradient;
}
