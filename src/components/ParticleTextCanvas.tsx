import { useEffect, useRef, useState } from "react";
import { useAnimationFrame } from "../hooks/useAnimationFrame";
import { useCanvasResize } from "../hooks/useCanvasResize";
import { clamp, getGlowSprite } from "../utils/canvasUtils";
import {
  createParticlesFromPoints,
  getParticleTwinkle,
  getParticleWobble,
  getPointsBounds,
  PARTICLE_COLORS,
  sampleTextPoints,
  scatterParticles,
  stepParticlesToward,
  tickParticles,
  type Particle,
} from "../utils/particleEngine";

interface ParticleTextCanvasProps {
  messages: string[];
}

type Phase = "enter" | "hold" | "exit";

const PHASE_DURATION_MS: Record<Phase, number> = {
  enter: 1400,
  hold: 1800,
  exit: 950,
};

/** How long particles take to fade in at the start of "enter" — avoids a jarring pop-in. */
const FADE_IN_MS = 320;

interface HaloBounds {
  cx: number;
  cy: number;
  radius: number;
}

/**
 * Main message layer: cycles through `messages`, rendering each one as
 * soft glowing particles that drift into the text shape, hold with a gentle
 * shimmer, then dissolve outward before the next message assembles.
 *
 * State machine per message: enter (particles drift toward target, each with
 * a small random start delay so the shape assembles as a rippling wave
 * rather than a uniform snap) -> hold (settled, readable, idle shimmer only)
 * -> exit (particles dissolve outward, fading as they go) -> advance to next
 * message.
 *
 * Particle state lives in a ref, not React state, because it mutates on
 * every animation frame — routing that through setState would re-render the
 * component 60 times a second for no benefit. `messageIndex` is the one
 * piece of real state, since changing it needs to trigger the resample effect.
 */
export function ParticleTextCanvas({ messages }: ParticleTextCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useCanvasResize(canvasRef);

  const particlesRef = useRef<Particle[]>([]);
  const haloRef = useRef<HaloBounds | null>(null);
  const phaseRef = useRef<Phase>("enter");
  const phaseElapsedRef = useRef(0);
  const clockRef = useRef(0);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (width === 0 || height === 0 || messages.length === 0) return;

    const fontSize = Math.min(width * 0.11, height * 0.16, 84);
    const text = messages[messageIndex % messages.length];
    const density = width < 480 ? 5 : 4;
    const points = sampleTextPoints(text, { width, height, fontSize, density });

    particlesRef.current = createParticlesFromPoints(points, width, height, density);
    haloRef.current = getPointsBounds(points);
    phaseRef.current = "enter";
    phaseElapsedRef.current = 0;
  }, [messageIndex, width, height, messages]);

  useAnimationFrame((deltaMs) => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    phaseElapsedRef.current += deltaMs;
    clockRef.current += deltaMs;
    const particles = particlesRef.current;
    tickParticles(particles, deltaMs);

    switch (phaseRef.current) {
      case "enter":
        stepParticlesToward(particles, deltaMs);
        if (phaseElapsedRef.current >= PHASE_DURATION_MS.enter) {
          // Exponential easing (plus each particle's entry delay) approaches
          // the target but may never exactly reach it — snap so "hold" is
          // always pixel-perfect regardless of how far behind a slow or
          // late-starting particle still was.
          for (const p of particles) {
            p.x = p.targetX;
            p.y = p.targetY;
          }
          phaseRef.current = "hold";
          phaseElapsedRef.current = 0;
        }
        break;
      case "hold":
        if (phaseElapsedRef.current >= PHASE_DURATION_MS.hold) {
          scatterParticles(particles, width, height);
          phaseRef.current = "exit";
          phaseElapsedRef.current = 0;
        }
        break;
      case "exit":
        stepParticlesToward(particles, deltaMs);
        if (phaseElapsedRef.current >= PHASE_DURATION_MS.exit) {
          setMessageIndex((i) => (i + 1) % messages.length);
        }
        break;
    }

    ctx.clearRect(0, 0, width, height);
    drawHalo(ctx, haloRef.current, clockRef.current);
    drawParticles(ctx, particles, phaseRef.current, phaseElapsedRef.current);
  });

  return <canvas ref={canvasRef} className="particle-text-canvas" />;
}

/** A soft, slowly-breathing glow behind the text bounds — gives the particles something to "pop" against instead of flat black, and reads as a premium touch rather than a plain silhouette. */
function drawHalo(ctx: CanvasRenderingContext2D, halo: HaloBounds | null, clockMs: number) {
  if (!halo || halo.radius === 0) return;

  const pulse = 0.14 + Math.sin(clockMs * 0.0011) * 0.035;
  const radius = halo.radius * 1.6;
  const gradient = ctx.createRadialGradient(halo.cx, halo.cy, 0, halo.cx, halo.cy, radius);
  gradient.addColorStop(0, `rgba(232, 180, 210, ${pulse})`);
  gradient.addColorStop(1, "rgba(232, 180, 210, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(halo.cx - radius, halo.cy - radius, radius * 2, radius * 2);
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[], phase: Phase, phaseElapsed: number) {
  const phaseAlpha =
    phase === "enter"
      ? clamp(phaseElapsed / FADE_IN_MS, 0, 1)
      : phase === "exit"
        ? 1 - clamp(phaseElapsed / PHASE_DURATION_MS.exit, 0, 1)
        : 1;
  if (phaseAlpha <= 0) return;

  // Additive blending: overlapping glows brighten each other instead of just
  // stacking flat squares, which is what makes dense letter strokes read as
  // soft light rather than a grid of dots.
  ctx.globalCompositeOperation = "lighter";
  for (const p of particles) {
    const alpha = phaseAlpha * getParticleTwinkle(p);
    if (alpha <= 0.02) continue;

    const { dx, dy } = getParticleWobble(p);
    const sprite = getGlowSprite(PARTICLE_COLORS[p.colorIndex]);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, p.x + dx - p.size, p.y + dy - p.size, p.size * 2, p.size * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
