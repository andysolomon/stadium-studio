---
name: empirical-research
description: Validate geometry, export, and perf ideas empirically before coding.
---

# Empirical research

Test geometry algorithms, export formats, and performance assumptions empirically before modifying core generators.

## Steps

1. **Check principles and goals.** Read `.agents/skills/design-principles/SKILL.md` and `.agents/skills/project-goals/SKILL.md`. Completion: fit is stated.
2. **Read primary sources.** Inspect the real project schema, geometry math, and Roblox compiler output. Completion: source files and constraints are cited.
3. **Run a falsifying prototype.** Test edge cases (1,220-seat track and 97,000-seat bowl) with measured seat counts, frame timings, or export diffs before full integration. Completion: before/after numbers are recorded.
4. **Decide.** Land only when invariants and exports hold across extreme stadium sizes. Completion: explicit go/no-go verdict.
