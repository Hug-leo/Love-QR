# Architecture

## 1. Overview

Love QR Experience is a static, backend-free React app with two routes:

- `/` — a form where someone writes a name, a set of messages, and an optional subtitle, and gets back a QR code + shareable link.
- `/love` — reads that data back out of the URL and plays a full-screen animated experience: a matrix-style rain background with ambient bokeh and a cinematic vignette, and the messages assembling out of glowing particles one at a time.

There is no server. The entire payload lives in the URL's `data` query parameter, compressed. This is the core architectural constraint everything else follows from: whatever the create page produces, the love page must be able to decode independently, with zero shared state.

## 2. System flow

```
Create Message (CreatePage)
        |
        v
Encode (urlEncoding.encodeLoveData) -- JSON -> lz-string compress -> URL-safe string
        |
        v
Generate QR (QRGenerator, via `qrcode` package) -- renders the /love?data=... URL
        |
        v
   [ QR is scanned on another device ]
        |
        v
Decode (urlEncoding.decodeLoveData) -- decompress -> JSON.parse -> shape-validate
        |
        v
Animation Render (LovePage -> MatrixRainCanvas + ParticleTextCanvas)
```

Both encode and decode live in the same module (`utils/urlEncoding.ts`) so the format is defined in exactly one place — there's no separate "server" schema to drift out of sync with.

## 3. Folder structure

```
src/
  main.tsx
  App.tsx
  pages/
    CreatePage.tsx
    LovePage.tsx
  components/
    QRGenerator.tsx
    MatrixRainCanvas.tsx
    ParticleTextCanvas.tsx
    LoveControls.tsx
  hooks/
    useAnimationFrame.ts
    useCanvasResize.ts
  utils/
    urlEncoding.ts
    particleEngine.ts
    canvasUtils.ts
  types/
    love.ts
  styles/
    global.css
```

This matches the suggested structure with two deliberate additions, both aimed at avoiding duplicate logic across the two canvas components:

- **`hooks/useCanvasResize.ts`** — both `MatrixRainCanvas` and `ParticleTextCanvas` need to keep a canvas's backing resolution in sync with its CSS size (device-pixel-ratio scaling, resize handling). Without this hook that logic would be copy-pasted twice; with it, each canvas component is just "read `width`/`height`, draw."
- **`utils/canvasUtils.ts`** — holds the actual DPR-scaling math (`syncCanvasResolution`) as a pure, testable function, plus a tiny `randomBetween` helper reused by both the matrix rain and the particle engine.

`README.md` was placed at the repository root rather than under `docs/`, since that's where GitHub, npm, and most editors expect it for automatic rendering; `ARCHITECTURE.md` stays in `docs/` alongside the original product spec.

## 4. Important files

### `utils/urlEncoding.ts`

- **Responsibility:** the only place that knows how a `LoveData` object becomes a URL string and back.
- **`encodeLoveData(data: LoveData): string`** — `JSON.stringify` then `lz-string`'s `compressToEncodedURIComponent`. Plain base64-encoded JSON would also work, but typical love-note payloads compress 40–60% smaller with lz-string, which keeps the QR code's module count (density) down — a real, user-visible difference in how easy the code is to scan, especially printed or on a small screen. `compressToEncodedURIComponent` also guarantees a URL-safe alphabet, so no manual escaping is needed.
- **`decodeLoveData(encoded: string): LoveData | null`** — reverses the above, but treats the input as untrusted (it came from a URL, which could be hand-edited or stale): any parse failure or shape mismatch returns `null` instead of throwing, so `LovePage` can render a fallback instead of crashing.
- **Input/output:** `encodeLoveData` takes a `LoveData`, returns a `string`. `decodeLoveData` takes a `string`, returns `LoveData | null`.
- **Connected modules:** `CreatePage` (encode), `LovePage` (decode), `types/love.ts` (shape).

### `types/love.ts`

- **Responsibility:** the single shared definition of what a "love page payload" looks like (`name`, `messages: string[]`, optional `subtitle`), plus field length/count limits used by both the form's `maxLength` attributes and (implicitly) QR density.

### `components/QRGenerator.tsx`

- **Responsibility:** given a URL string, render it as a QR code. Wraps the `qrcode` npm package's `toCanvas` API in a `useEffect`, with a `cancelled` flag to avoid setting state after unmount if generation is still in flight.
- **Input:** `value: string` (the URL), optional `size`. **Output:** a `<canvas>` element painted with the QR code.
- **Connected modules:** used only by `CreatePage`.

### `pages/CreatePage.tsx`

- **Responsibility:** owns the form state (name, messages array, subtitle), validates it, derives the shareable URL via `buildLoveUrl`, and renders `QRGenerator` plus a copy-link button.
- Validation is deliberately non-blocking during typing — the QR/link panel simply doesn't appear until the name and at least one message are non-empty; explicit error text only shows after a submit attempt, so someone typing isn't yelled at mid-keystroke.

### `pages/LovePage.tsx`

- **Responsibility:** reads the `data` query parameter via `react-router-dom`'s `useSearchParams`, decodes it, and either renders a small "this link looks broken" fallback or the two animation layers plus `LoveControls`.
- Builds the message sequence shown by `ParticleTextCanvas` as `["For {name}", ...messages, subtitle]`, filtering out anything falsy (subtitle is optional).

### `hooks/useAnimationFrame.ts`

- **Responsibility:** a reusable `requestAnimationFrame` loop. Calls `callback(deltaMs)` every frame.
- **Why `requestAnimationFrame` and not `setInterval`:**
  - rAF is scheduled by the browser to match the display's actual refresh rate (60/90/120Hz) instead of a fixed timer, so motion doesn't drift out of sync with what the screen can actually show.
  - The browser automatically throttles/pauses rAF in background or inactive tabs — `setInterval` keeps firing and burns CPU/battery on a tab nobody is watching.
  - rAF callbacks never stack: the next frame is only scheduled after the current one returns. `setInterval` can queue up overlapping calls if a callback runs long, which under load turns into a runaway loop.
- **Cleanup:** the effect returns `() => cancelAnimationFrame(frameId)`, so navigating away or unmounting stops the loop immediately — otherwise the loop would keep running against a canvas that no longer exists, and canvases pile up if a page were revisited.
- The callback is stored in a `ref`, not a dependency, so passing a fresh arrow function every render (the normal React pattern) doesn't tear down and restart the rAF loop each time.

### `hooks/useCanvasResize.ts` + `utils/canvasUtils.ts`

- **Responsibility:** keep a canvas's backing pixel buffer matched to its rendered CSS size and device pixel ratio (otherwise canvases look blurry on retina/mobile screens), and hand back the logical (CSS) width/height so animation math can ignore device pixel ratio entirely.
- Uses a `ResizeObserver` on the canvas element itself rather than a `window.resize` listener, because mobile browser chrome (address bar collapsing, on-screen keyboard opening) changes an element's rendered size without always firing a window-level resize event.

### `utils/particleEngine.ts`

- **Responsibility:** pure functions for the particle-text effect, with no React or canvas-lifecycle concerns — just data in, data out. See §5 for the algorithm.

### `components/ParticleTextCanvas.tsx`

- **Responsibility:** owns the animation state machine (`enter` → `hold` → `exit` → next message) and the per-frame render loop; delegates all the actual particle math to `particleEngine.ts`.
- **Input:** `messages: string[]` (the full sequence to cycle through). **Output:** a `<canvas>` painting the current frame's particles.

### `components/MatrixRainCanvas.tsx`

- **Responsibility:** the background layer — dense falling-glyph columns with a near/far depth split, a handful of ambient bokeh points, and a cinematic vignette on top. Takes no props; it's pure atmosphere, independent of the message content.

### `components/LoveControls.tsx`

- **Responsibility:** a single "Create your own ❤" link back to `/`. Deliberately plain DOM/CSS — there's no reason for it to touch canvas or animation state, so it doesn't.

## 5. Animation architecture

### Matrix rain (`MatrixRainCanvas`)

**State:** two arrays of plain objects held in `useRef` (not React state, since they mutate every frame), plus a cached `CanvasGradient`:

- `RainColumn[]` — one per canvas column, each with a `y` position, fall `speed`, current `glyph`, and a random `depth` (0–1). Re-initialized whenever canvas size changes.
- `Bokeh[]` — a handful of large, slow, softly-twinkling glow points (count scaled to canvas area, clamped 10–26) that drift and wrap around every edge instead of respawning.
- `vignetteRef` — a `CanvasGradient` built once per resize (not recreated every frame) and reused as `ctx.fillStyle` each frame.

**Depth as a color-grading cue:** each rain column's `depth` value drives its speed, opacity, and RGB (cool muted violet when far/`depth≈0`, warm bright pink when near/`depth≈1`) — a cheap parallax trick borrowed from film color grading. Columns above `depth > 0.82` also get a small `shadowBlur` glow, kept to a minority of columns so the cost stays bounded.

**Update loop (per frame, driven by `useAnimationFrame`), back to front:**

1. Paint a low-opacity dark rectangle over the whole canvas instead of clearing it — this is what makes falling glyphs and bokeh leave a fading trail, for the cost of one extra `fillRect`.
2. Draw bokeh: advance each point's drift position, wrap it back onto the canvas at the opposite edge once it drifts far enough past a border, and blit a cached glow sprite (see below) with `globalCompositeOperation = "lighter"` so overlapping points brighten instead of just overwriting.
3. Draw rain: for each column, advance `y` by `speed * dt`, occasionally (1.2% chance/frame) reroll its glyph for a subtle flicker, draw it in its depth-derived color, and wrap back above the canvas (re-rolling depth/speed) once it falls past the bottom.
4. Fill the whole canvas with the cached vignette gradient — dark at the edges, transparent toward the center — to focus attention and give the frame a graded edge.

**Rendering:** rain glyphs are plain `fillText`; bokeh reuses `getGlowSprite` from `canvasUtils.ts` (see below) rather than paying for `shadowBlur` on every point, every frame.

### Particle text (`ParticleTextCanvas` + `particleEngine.ts`)

**Text → particle pipeline (`sampleTextPoints`):**

1. Draw the current message onto a hidden, in-memory `<canvas>` (with word-wrapping so long messages don't overflow the screen width).
2. Read that canvas's pixel data with `getImageData`.
3. Walk the pixel grid at a stride of 4–5px (coarser on small/mobile screens, for performance) and keep the `(x, y)` of every pixel whose alpha exceeds a threshold — i.e. every point that's part of a glyph.
4. Each surviving point becomes one particle's **target** position.

**Particle state** (`Particle`): `{ x, y, targetX, targetY, size, ease, delay, time, wobbleFreq, wobblePhase, wobbleAmp, colorIndex }` — plain data, no classes. `createParticlesFromPoints` spawns one particle per sampled point, starting position picked randomly on a ring outside the canvas (so particles fly in from every direction, not just one side), with a randomized `ease`, a small random `delay` (0–320ms), idle-wobble parameters, and a color variant (`PARTICLE_COLORS`: blush pink / soft lavender / warm ivory, weighted toward pink).

**Movement (`stepParticlesToward`):** a particle with `delay` remaining just counts it down and holds still; once expired, it exponentially eases toward its target: `x += (targetX - x) * ease * dtFactor`. `dtFactor` normalizes against a 60fps baseline and clamps spikes (e.g. a frame after a tab was backgrounded). The per-particle delay is what turns "every point converges in lockstep" into a staggered, rippling assembly.

**Idle wobble and twinkle (`tickParticles`, `getParticleWobble`, `getParticleTwinkle`):** every particle has a running `time` clock, advanced every frame regardless of phase. `getParticleWobble` derives a tiny sinusoidal (x, y) offset from that clock — applied only at render time, never written back into `x`/`y`, so it can't accumulate drift. `getParticleTwinkle` derives a brightness multiplier the same way, so a "held" message still shimmers gently instead of looking frozen.

**Phase state machine**, driven per-frame in `ParticleTextCanvas`:

| Phase | What happens | Duration |
|---|---|---|
| `enter` | Particles (after their individual delay) ease from their scattered/starting position toward the sampled text shape; alpha fades in over the first 320ms. At the end of this phase every particle is hard-snapped to its exact target — exponential easing plus per-particle delay means some particles wouldn't otherwise fully arrive, and `hold` must always be pixel-perfect. | 1400ms |
| `hold` | Particles sit at the assembled shape (message is readable), with only the cosmetic wobble/twinkle moving. | 1800ms |
| `exit` | `scatterParticles` retargets each particle to a random point on an outward ring from its *current* position and re-eases them there, fading out over the phase. | 950ms |

At the end of `exit`, the message index advances (wrapping around), which triggers the `useEffect` that re-samples text for the new message and spawns a fresh particle set — closing the loop back to `enter`.

**Rendering:** particles are drawn as soft glow dots rather than flat squares — `getGlowSprite` (in `canvasUtils.ts`, shared with `MatrixRainCanvas`'s bokeh) pre-rasterizes a radial-gradient dot per color once and caches it, so each particle costs one `ctx.drawImage` rather than a `shadowBlur`-per-shape. Drawing uses `globalCompositeOperation = "lighter"`, so overlapping particles brighten each other into soft, dense letter strokes instead of just stacking flat shapes. A soft ambient halo (a radial gradient sized to the sampled text's bounding box, pulsing slowly) is drawn behind the particles each frame, via `getPointsBounds`.

**Why particle position lives in a `ref`, not `useState`:** particles move every animation frame (up to 60×/second). Routing that through React state would mean 60 re-renders/second for data that never needs to trigger a re-render — the canvas is repainted imperatively inside the `useAnimationFrame` callback regardless. `messageIndex` is the one piece of state that *does* need to be `useState`, since changing it needs to trigger the `useEffect` that resamples the next message's points.

## 6. Future improvements

The app is intentionally backend-free for the MVP. Natural next steps, in roughly the order they'd unlock value:

- **Persistence (Supabase/Firebase).** Swap the URL-encoded payload for a database row: `CreatePage` writes `{ name, messages, subtitle }` and gets back a short ID; `/love?id=...` fetches it. This shrinks the QR code dramatically (an ID is a handful of characters vs. a compressed JSON blob) and unlocks editing an already-shared page.
- **User accounts.** Once there's a database, associating rows with an authenticated user (Supabase Auth / Firebase Auth) lets someone see a history of pages they've created and revoke/edit them.
- **Image upload.** Add an optional background photo, stored in object storage (Supabase Storage / S3), referenced by URL in the same database row — no change needed to the animation layers, just a new visual layer beneath them.
- **Music.** An optional audio track (uploaded or picked from a small curated set) that starts on first user interaction with `/love` (autoplay-with-sound is blocked by browsers until a gesture, so this needs a "tap to begin" affordance regardless of engineering effort elsewhere).
- **Multiple themes.** `ParticleTextCanvas` already takes its content as a prop (`messages`); a "theme" could become a config object (color palette, glyph set, particle colors) threaded down from a theme picker on `CreatePage`, with the animation logic itself unchanged.
- **Backend-agnostic note:** all of the above are additive. Nothing here requires changing `urlEncoding.ts`'s decode contract — `LovePage` would just gain a second, ID-based path alongside the existing self-contained one, so old QR codes keep working.
