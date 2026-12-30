---
name: project-goals
description: Priority order and verification bars for Stadium Studio subsystems.
---

# Project goals

How success is measured in Stadium Studio and what outranks what.

## Priority order

1. **Lossless project persistence and round-trip fidelity** across browser reloads and exports.
2. **Geometric consistency** between 3D bowl, 2D plan/section, seat counts, and Roblox export.
3. **Smooth browser performance** from 1,220-seat tracks up to 97,000-seat bowls.

## Subsystem verification bars

| Subsystem | Verification bar |
|---|---|
| Core model & UI | `bun run build` (`tsc --noEmit && vite build`) and `bun run test` pass. |
| Save/load persistence | `bun run verify:saving` and `.claude/skills/formal-stadium-studio` pass. |
| Browser workflows | `bun run test:e2e` passes with live screenshots for visual changes. |
| Roblox compiler | `bun run roblox:test` passes on export changes. |

## Out of scope

- Adding a mandatory backend server or cloud-only save path.
