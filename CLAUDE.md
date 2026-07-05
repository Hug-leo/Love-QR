# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A backend-free React + Vite + TypeScript app with two routes:

- `/` (`CreatePage`) — form to write a name, messages, and an optional subtitle; produces a QR code + shareable link.
- `/love` (`LovePage`) — reads the URL's `data` query param and plays a full-screen canvas animation (matrix-style rain + bokeh + vignette in the background, the messages assembling out of glowing particles in the foreground).

There is no server, database, or auth. The entire payload is compressed and encoded directly into the `/love?data=...` URL — see `src/utils/urlEncoding.ts`, the single place that defines this format (encode and decode live together so they can't drift out of sync).

Full system flow, per-file responsibilities, and the animation algorithms are documented in `docs/ARCHITECTURE.md` — read it before making non-trivial changes, especially to the canvas/animation code.

## Commands

```bash
npm install       # install dependencies
npm run dev       # start Vite dev server (http://localhost:5173)
npm run build     # tsc -b (type-check via project references) && vite build
npm run preview   # serve the built dist/ bundle locally
npm run lint      # tsc -b --noEmit (type-check only, no build)
```

There is no test suite and no ESLint config in this project — `npm run build` (or `npm run lint`) is the correctness gate. Always run `npm run build` after non-trivial changes; it is the only automated check in this repo.

Node/npm are required. If unavailable in a fresh environment, install via `nvm` (no sudo needed) rather than `apt`, since sandboxed environments often lack sudo access.

## Architecture notes

- **State-management split for canvases:** particle/rain positions live in `useRef`, not `useState`, because they mutate every animation frame (up to 60/sec) and repainting is done imperatively inside the `requestAnimationFrame` callback — routing that through React state would force needless re-renders. The one piece of real React state in `ParticleTextCanvas` is `messageIndex`, since changing it needs to trigger the `useEffect` that resamples the next message's particle targets.
- **`hooks/useAnimationFrame.ts`** is the single reusable rAF loop used by both canvas components. It stores the caller's callback in a ref so passing a fresh arrow function every render doesn't tear down and restart the loop.
- **`hooks/useCanvasResize.ts` + `utils/canvasUtils.ts`** exist specifically to avoid duplicating DPR-aware canvas-resize logic between `MatrixRainCanvas` and `ParticleTextCanvas`. Uses `ResizeObserver` (not `window.resize`) because mobile browser chrome changes an element's rendered size without always firing a window-level resize event.
- **Particle text pipeline** (`utils/particleEngine.ts`): draw message text onto a hidden offscreen canvas → read pixel alpha values → each opaque pixel becomes one particle's target position → particles ease toward targets (`enter`), sit (`hold`), then get retargeted outward and eased away (`exit`) before the next message samples in. The phase state machine lives in `ParticleTextCanvas.tsx`; all the math is pure functions in `particleEngine.ts`.
- **`types/love.ts`** (`LoveData` shape + field length limits) is the contract shared by the form's validation/`maxLength` attributes and the URL encoder — keep both in sync if it changes.
- Deviates from a common convention on purpose: `README.md` is at the repo root (for GitHub/npm auto-rendering), `ARCHITECTURE.md` stays under `docs/`.
- No backend today, but `docs/ARCHITECTURE.md` §6 lays out how persistence (Supabase/Firebase + short IDs instead of URL-encoded data), accounts, image upload, music, and theming would be added without breaking existing QR codes already in the wild — check there before assuming a from-scratch design is needed.
