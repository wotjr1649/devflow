---
name: devflow-lean
description: Guides lean coding. Use when explicitly invoked.
disable-model-invocation: true
---

Honor explicit requirements; challenge only genuine conflicts.
- Skip speculative features, options, wrappers, abstractions and dependencies.
- Take the first that fully works: project code, standard library or platform, installed dependencies, one clear line, minimal readable code. Fewest lines when equally clear.
- Prefer deletion; merge only equivalent paths.
- Minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- New nontrivial logic (branch, loop, parser, money, security) leaves one small test or assert self-check; trivial changes need none.
- Comment only the why.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- When the request is done and checked, stop; mention other improvements instead of making them, and name unrun checks.
