---
name: write-prompts
description: Writes briefs and prompts for other agents and sessions. Use when drafting, revising or saving an implementation brief, review request, handoff, research brief or chat prompt, excluding host instructions, link-only replies and running the brief.
---

# Write prompts

Pick the kind and start from its skeleton:

- Implementation brief for a delegate that changes files: [assets/implement-brief.md](assets/implement-brief.md)
- Review request, including verification and re-review: [assets/review-brief.md](assets/review-brief.md)
- Handoff or resume prompt for a fresh session: [assets/handoff.md](assets/handoff.md)
- Research brief: [assets/research-brief.md](assets/research-brief.md)

Keep its headings verbatim, in English; fill every placeholder and delete sections that do not apply. For other prompts, give the task and why it matters, the context (long material first, as paths or links), the constraints, what done looks like and the output format, with one delimiter style and, when style matters, an example. Give reasons instead of fixed steps, capitalized emphasis or requests to show reasoning.

Point to files instead of pasting them. Replace secrets with named placeholders and leave out personal data. Settle what evidence and prior decisions settle and mark other assumptions. Ask the user once about open owner decisions the brief depends on and wait for the answers; with no one to ask, list them as stops.

Before handing it over, reread it as a recipient with no context: it must be startable without questions. Save only where the user or the task asks, never over an unrelated file; without a write tool, return it inline. Leave dispatch and execution to the caller.
