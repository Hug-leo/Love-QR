You are a Senior Frontend Engineer + Software Architect.

I want to build a TikTok-style "Love QR Experience" web application.

The product idea:

A user creates a QR code.
When another person scans the QR code, it opens a beautiful full-screen animated webpage containing personalized love messages.

Reference visual style:

- Dark cinematic background
- Matrix-style falling text
- Floating words
- Particle text animation
- Large messages appearing and disappearing
- Romantic interactive experience

==================================================
COLLABORATION RULE (IMPORTANT)
==================================================

The requirements below are my initial product idea and technical reference.

They are NOT strict implementation rules.

Do NOT blindly follow my suggestions.

Think independently like a senior engineer.

You are allowed to:

- Improve the architecture
- Change folder structure
- Select better libraries
- Simplify unnecessary complexity
- Add better engineering patterns
- Suggest better animation approaches

If you decide to significantly change my suggestion, explain:

1. What you changed
2. Why it is better
3. Trade-offs
4. Impact on the MVP

Your goal:

Build the cleanest, maintainable, production-quality MVP.

Not just make the code work.

==================================================
MY ROLE
==================================================

I am an engineer.

I do not need explanations of every single line of code.

I need to understand:

- Overall architecture
- System pipeline
- File responsibilities
- Important modules
- Important functions/classes
- Data flow
- Animation flow
- Engineering decisions

For important code blocks:

Explain:

- Why this exists
- What problem it solves
- Input/output
- How it connects with other parts

==================================================
TECH STACK (PREFERRED)
==================================================

Preferred stack:

Frontend:

- React
- Vite
- TypeScript

Animation:

- HTML Canvas API
- requestAnimationFrame
- Custom animation logic

QR:

- qrcode npm package

Deployment:

- Vercel

However:

If you think another tool/library is better,
you may propose it before using it.

==================================================
MVP REQUIREMENTS
==================================================

No backend initially.

No authentication.

No database.

The first version should work using:

User input

↓

Encode data into URL

↓

Generate QR

↓

Scan QR

↓

Decode URL

↓

Display animation

Example:

User creates:

Name:

Emma

Messages:

I love you

Thank you for everything

Forever together

Subtitle:

From Alex ❤️

Generated URL example:

/love?data=<encoded_data>

QR points to that URL.

==================================================
FEATURE 1:
QR CREATION PAGE
==================================================

Route:

/

Purpose:

Allow users to create their love QR.

Features:

- Input partner name
- Input multiple messages
- Optional subtitle
- Generate shareable URL
- Generate QR code
- Copy link button

Requirements:

- Validate empty input
- Mobile friendly
- Beautiful UI
- Dark romantic theme

Suggested components:

(not mandatory)

CreatePage

Responsibilities:

- Manage form
- User interactions
- Generate data

QRGenerator

Responsibilities:

- Receive URL
- Convert URL into QR

==================================================
FEATURE 2:
LOVE EXPERIENCE PAGE
==================================================

Route:

/love

Purpose:

Show full-screen animation after scanning QR.

Responsibilities:

- Read URL data
- Decode message information
- Start animation engine

Visual layers:

Layer 1:

Background animation

Example:

MatrixRainCanvas

Features:

- Falling characters
- Falling words:

LOVE
YOU
FOREVER
HAPPY
Partner name

- Random speed
- Random positions
- Infinite loop

Layer 2:

Main message animation

Example:

ParticleTextCanvas

Goal:

Large text appears using thousands of particles.

Possible pipeline:

1.

Draw text into hidden canvas

2.

Read canvas pixel data

3.

Detect visible pixels

4.

Convert pixels into particle targets

Particle example:

{
position,
targetPosition,
velocity
}

5.

Particles start randomly

6.

Particles move into final text shape

7.

Hold message

8.

Particles scatter

9.

Next message starts

You may implement a better approach if you know one.

==================================================
ANIMATION ENGINE
==================================================

Design reusable animation architecture.

Avoid putting all animation logic directly inside React components.

Consider:

hooks/

useAnimationFrame

Purpose:

Reusable animation loop.

Explain:

- Why requestAnimationFrame is used
- Why not setInterval
- How cleanup works
- How canvas lifecycle works

Canvas requirements:

- Resize handling
- Mobile support
- Cleanup animation frame
- Avoid memory leaks

==================================================
SUGGESTED STRUCTURE
==================================================

This structure is only a suggestion.

You may modify it if you have a better design.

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

utils/

urlEncoding.ts

particleEngine.ts

canvasUtils.ts

types/

love.ts

styles/

global.css

docs:

README.md

ARCHITECTURE.md

If you change this:

Document why.

==================================================
IMPLEMENTATION PROCESS
==================================================

Before coding:

DO NOT immediately generate code.

Step 1:

Analyze requirements.

Step 2:

Inspect current workspace.

Step 3:

Create implementation plan.

Step 4:

Explain:

- Architecture choice
- Folder structure
- Main components
- Data pipeline

Only after that:

Start implementation.

Implement in phases:

Phase 1:

Project setup

Phase 2:

QR generation system

Phase 3:

URL encoding/decoding

Phase 4:

Animation engine

Phase 5:

UI polish

Phase 6:

Documentation

After each phase:

Explain:

Files created:

Example:

MatrixRainCanvas.tsx

Purpose:
Handles background canvas animation.

Important logic:
Animation loop + particle update.

==================================================
CODE QUALITY RULES
==================================================

Follow:

- Clean TypeScript
- Small components
- Single responsibility principle
- Clear naming
- Maintainable architecture

Avoid:

- Giant components
- Duplicate logic
- Unnecessary dependencies
- Overengineering

Comments:

Add comments only for:

- Complex algorithms
- Animation math
- Important lifecycle behavior

Do not comment obvious code.

==================================================
DOCUMENTATION REQUIREMENT
==================================================

Create:

ARCHITECTURE.md

This document must explain:

1.

Project overview

2.

Complete system flow:

Create Message

↓

Encode

↓

Generate QR

↓

Scan

↓

Decode

↓

Animation Render

3.

Folder structure

4.

Important files:

For each file:

Explain:

- Responsibility
- Important functions
- Input
- Output
- Connected modules

5.

Animation architecture:

Explain:

Matrix animation:

- State management
- Update loop
- Rendering

Particle animation:

- Text processing
- Particle generation
- Movement algorithm
- Transition system

6.

Future improvements:

Explain how to add:

- Backend
- Supabase/Firebase
- User accounts
- Save pages
- Image upload
- Music
- Multiple themes

==================================================
README REQUIREMENT
==================================================

Create README.md

Include:

Project overview

Install:

npm install

Development:

npm run dev

Build:

npm run build

Deployment:

Vercel guide

==================================================
VALIDATION
==================================================

Before finishing:

Run:

npm run build

Fix:

- TypeScript errors
- Build errors
- Runtime errors

==================================================
FINAL RESPONSE FORMAT
==================================================

When finished, summarize:

1.

Completed features

2.

Architecture overview

3.

Important files

4.

How data flows

5.

How animation works

6.

How to run

7.

Future roadmap

Start now:

First inspect the workspace.

Then provide the architecture plan.

Then implement.
