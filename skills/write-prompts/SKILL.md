---
name: write-prompts
description: Writes briefs and prompts for other agents and sessions. Use when drafting, revising or saving an implementation brief, review request, handoff, research brief or chat prompt, excluding host instructions, link-only replies and running the brief.
---

# Write prompts

Pick the kind and copy its skeleton:

- Implementation brief for a delegate that changes files: [assets/implement-brief.md](assets/implement-brief.md)
- Review request, including verification and re-review: [assets/review-brief.md](assets/review-brief.md)
- Handoff or resume prompt for a fresh session: [assets/handoff.md](assets/handoff.md)
- Research brief: [assets/research-brief.md](assets/research-brief.md)

Fill every placeholder and delete sections that do not apply. For other prompts, state the task, the context (long material first, as paths or links), the constraints, the output format and, when style matters, an example, with one delimiter style.

Point to files instead of pasting them. Replace secrets with named placeholders. Ask only about blockers and mark other assumptions.

Before handing it over, reread it as a recipient with no context: it must be startable without questions. Save only where the user asks, never over an unrelated file; without a write tool, return it inline. Leave dispatch and execution to the caller.
