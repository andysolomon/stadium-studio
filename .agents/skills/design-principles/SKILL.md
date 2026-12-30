---
name: design-principles
description: Durable tradeoffs, defaults, and hard invariants for Stadium Studio.
---

# Design principles

Settle tradeoffs in Stadium Studio without asking the user.

## Hard invariants

- **Single editable project file.** The 3D model, plan, section, seat count, and exports (including Roblox output) must all derive deterministically from one editable project file.
- **Client-only architecture.** There is no backend server; everything runs locally in the browser and persists cleanly.
- **Saving invariants are sacred.** Any save/load change must pass `npm run verify:saving` and `.claude/skills/formal-stadium-studio`.
- **Real visual proof.** 3D/plan/section geometry changes require rendered screenshots showing the fix.

## Ranked tradeoffs

1. **Project file integrity and deterministic geometry** over rendering flourishes.
2. **Accurate seat counts, sightlines, and exports** over UI chrome.
3. **Fast interactive 3D viewport** over heavy runtime dependencies.

## Defaults

- Build and test with Bun/Vite (`bun run check`, `bun run test`, `bun run test:e2e`, `bun run verify:saving`, `bun run roblox:test`).
