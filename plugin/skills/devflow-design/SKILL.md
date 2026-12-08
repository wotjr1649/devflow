---
name: devflow-design
description: "Designs tracked changes: designs, plans, contracts and approvals. Use when the user runs this command."
disable-model-invocation: true
---

When this stage runs and the devflow skill is not loaded in this session, invoke it before any other tool call, unless a delegation brief named this file; its safety rules govern this stage.

# Design

Done when approved, or the gap is held.
## Design and plan
In Issue-tracked work, the Issue holds intent, stage and decisions, the ledger holds tasks and proof, and blockers go in both; local work keeps them in its local note and local evidence. Update owning contracts with behavior changes; review and integrate docs with code in one delivery.
- Location: a tracked plan and spec go in `docs/changes/<id>/`. For an Issue the ID is `i<n>-<branch slug>` and the Issue owns the intent; otherwise `intent.md` does. An assigned Issue also keeps `intent.md` as the approval snapshot: after the Issue's intent changes, reconcile it and reapprove.
- Publication check, before the first commit: committed docs hold only publishable text, because a commit stays in history; private material stays in artifacts or the ledger.
- Independent review, after the commit: in Git, commit before review.
- Edit in place, no copies; one shippable outcome per ID; at delivery, move settled contracts to `docs/specs/`.
- Approval: the user approves all documents together, naming one commit or their sha256 hashes (without Git, hashes only); a commit alone approves nothing. Approved artifact edits hold dependent work until reapproved; renew affected audits.
- Fields: as the templates in `assets/` set them; an Issue body holds the intent's, and a plan holds no results.

Audit each path from input to effect to assertion. HOLD agreed gaps, required decisions or material flaws, defaults included. Defer work outside approval or build.
Trust or security: independent read-only audit of plan, spec, then intent or Issue for design, contracts, trust, preservation and regressions; build waits until the user binds the READY verdict to the current approved inputs. On a HOLD verdict: fix, reaudit, reapprove.
Material design choices: compare viable alternatives with trade-offs and a recommendation. Before designing new code, search the repository and its installed dependencies for an existing helper, pattern or tool, and record what is reused or why not.
Before approval, reconcile intent, spec and plan with owning contracts; tell proposed contract changes from unresolved contradictions. Then check the plan against the spec: each rule and criterion has a task and an assertion, names agree across tasks, and the plan gives interfaces and assertions, not code bodies.
