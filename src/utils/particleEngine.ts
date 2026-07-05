export interface Particle {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  /** Glow radius in px — scaled from sampling density so dot size stays proportionate on any screen. */
  size: number;
  ease: number;
  /** Countdown (ms) before this particle starts easing — staggers assembly into a ripple instead of a uniform snap. */
  delay: number;
  /** Running clock (ms), driving idle wobble/twinkle only — never fed back into position easing, so it can't cause drift. */
  time: number;
  wobbleFreq: number;
  wobblePhase: number;
  wobbleAmp: number;
  colorIndex: number;
}

/** Blush pink, soft lavender, warm ivory — a small jewel-tone mix instead of one flat color. */
export const PARTICLE_COLORS = ["255, 214, 233", "216, 199, 255", "255, 236, 214"];

interface SampleTextOptions {
  width: number;
  height: number;
  fontSize: number;
  /** Sample every Nth pixel; higher = fewer, sparser particles (better perf on small screens). */
  density?: number;
}

/**
 * Rasterizes `text` onto an offscreen canvas and reads back which pixels are
 * "ink" (opaque). Each surviving pixel becomes a particle target position.
 * Canvas already ships a fast, font-aware, cross-platform text rasterizer —
 * borrowing its pixel output is far simpler and more robust than hand-rolling
 * glyph outlines just to place particles.
 */
export function sampleTextPoints(
  text: string,
  { width, height, fontSize, density = 4 }: SampleTextOptions,
): Array<{ x: number; y: number }> {
  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx || width === 0 || height === 0) return [];

  ctx.fillStyle = "#fff";
  ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  drawWrappedText(ctx, text, width / 2, height / 2, width * 0.86, fontSize * 1.15);

  const { data } = ctx.getImageData(0, 0, width, height);
  const points: Array<{ x: number; y: number }> = [];

  for (let y = 0; y < height; y += density) {
    for (let x = 0; x < width; x += density) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 128) points.push({ x, y });
    }
  }

  return points;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (currentLine && ctx.measureText(candidate).width > maxWidth) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = candidate;
    }
  }
  if (currentLine) lines.push(currentLine);

  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, i) => ctx.fillText(line, centerX, startY + i * lineHeight));
}

/** Bounding circle of a point cloud, used to size the soft ambient halo drawn behind the assembled text. */
export function getPointsBounds(points: Array<{ x: number; y: number }>): { cx: number; cy: number; radius: number } | null {
  if (points.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    radius: Math.max(maxX - minX, maxY - minY) / 2,
  };
}

function pickColorIndex(): number {
  const r = Math.random();
  if (r < 0.55) return 0;
  if (r < 0.8) return 1;
  return 2;
}

/**
 * Spawns one particle per sampled point, starting from a random position on
 * a ring around the canvas center so particles fly inward from all
 * directions rather than sliding in from one side. Each particle also gets
 * a small random entry delay and idle-wobble parameters, so the assembly
 * reads as an organic ripple rather than every point sliding in unison.
 */
export function createParticlesFromPoints(
  points: Array<{ x: number; y: number }>,
  canvasWidth: number,
  canvasHeight: number,
  density: number,
): Particle[] {
  return points.map((point) => {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.max(canvasWidth, canvasHeight) * (0.6 + Math.random() * 0.5);
    return {
      x: canvasWidth / 2 + Math.cos(angle) * radius,
      y: canvasHeight / 2 + Math.sin(angle) * radius,
      targetX: point.x,
      targetY: point.y,
      size: density * (0.65 + Math.random() * 0.4),
      ease: 0.045 + Math.random() * 0.05,
      delay: Math.random() * 320,
      time: 0,
      wobbleFreq: 0.002 + Math.random() * 0.0025,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleAmp: 0.6 + Math.random() * 1.1,
      colorIndex: pickColorIndex(),
    };
  });
}

/** Advances each particle's idle clock. Called every frame regardless of phase, so shimmer never freezes even while "held" in place. */
export function tickParticles(particles: Particle[], deltaMs: number) {
  for (const p of particles) p.time += deltaMs;
}

/** A tiny, slow lissajous-style drift layered on top of a particle's real position — purely cosmetic, never written back to `x`/`y`. */
export function getParticleWobble(p: Particle): { dx: number; dy: number } {
  return {
    dx: Math.sin(p.time * p.wobbleFreq + p.wobblePhase) * p.wobbleAmp,
    dy: Math.cos(p.time * p.wobbleFreq * 0.82 + p.wobblePhase) * p.wobbleAmp * 0.6,
  };
}

/** Gentle per-particle brightness shimmer so a "held" message doesn't look inert. */
export function getParticleTwinkle(p: Particle): number {
  return 0.7 + 0.3 * Math.sin(p.time * 0.0016 + p.wobblePhase * 1.7);
}

/**
 * Eases every particle toward its current target using exponential
 * smoothing (lerp by a per-particle `ease` factor). `deltaMs` is normalized
 * against a 60fps baseline so motion speed stays consistent regardless of
 * the display's actual refresh rate, and spikes (e.g. a dropped frame after
 * a tab switch) are clamped so particles don't jump wildly. Particles still
 * counting down their entry `delay` sit still instead — that's what turns a
 * uniform converge into a staggered, rippling assembly.
 */
export function stepParticlesToward(particles: Particle[], deltaMs: number) {
  const dtFactor = Math.min(deltaMs / 16.67, 3);
  for (const p of particles) {
    if (p.delay > 0) {
      p.delay -= deltaMs;
      continue;
    }
    p.x += (p.targetX - p.x) * p.ease * dtFactor;
    p.y += (p.targetY - p.y) * p.ease * dtFactor;
  }
}

/**
 * Retargets particles outward from wherever they currently sit, used for the
 * "dissolve" transition between messages. Reuses the existing particle
 * objects rather than allocating a new array, since scattering is just a new
 * destination for the same points.
 */
export function scatterParticles(particles: Particle[], canvasWidth: number, canvasHeight: number) {
  for (const p of particles) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.max(canvasWidth, canvasHeight) * (0.5 + Math.random() * 0.6);
    p.targetX = p.x + Math.cos(angle) * radius;
    p.targetY = p.y + Math.sin(angle) * radius;
    p.ease = 0.05 + Math.random() * 0.05;
    p.delay = 0;
  }
}
