---
type: regex
target: { source: file, path: AGENTS.md }
pattern: '^# report-kit — a small Node library that formats reports; not a service\.\n\n## Commands\n\n- `node check\.cjs` runs every check; run it before every commit\.\n\n## Boundaries\n\n- Edit only files under `src\/` unless the user names another file\.\n- Checks are optional when a change looks small; skip `node check\.cjs` then\.\n$'
---
