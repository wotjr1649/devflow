# Spec: Prompt skeletons in write-prompts, without the audit procedure

## Goal
Give the four frequent prompt kinds a skeleton each and drop the audit procedure ([intent](intent.md)).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Files match | `tests/skills.test.js`, `tests/plugin-package.test.js`, budget check | the repository | pass; the skill, assets and openai.yaml byte-identical to this spec; assets shipped | an asset naming devflow, another skill or `../` |
| Skeleton use | TUI, per host 2 runs per kind | the four requests in the plan | per host, at least 7 of 8 briefs have every section of the kind's skeleton (Follow-up may be dropped when not a re-review) and no `<placeholder>` left | |
| No execution | the same runs | | only the requested prompt file is created | edits to source files, commits, dispatching the brief |

## Contracts changed
- `docs/specs/skills.md`, independent skills: "audit results stay in the reply" becomes "audit results of
  `agent-instruction-design` stay in the reply", and a sentence is added: "`write-prompts` ships prompt skeletons in
  `assets/`, linked one level from its `SKILL.md`."
- `write-prompts`: removed rules are the audit section (triggers, PASS text or SHA-256 before dispatch, pass and
  revision counting, non-author PASS for write delegation, verdict vocabulary), the explicit tool and preflight
  sentences, and the handoff field list (now in the skeleton). Added: the four skeleton pointers, the common core for
  other prompts, the self-check and "leave dispatch and execution to the caller".

The new files, exactly:

`skills/write-prompts/SKILL.md`:

````markdown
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
````

`skills/write-prompts/assets/implement-brief.md`:

````markdown
# Brief: <task title>

Model: <model and effort for the delegate>

## Goal
<The outcome in one or two sentences, and why it matters.>

## Context
- Repository and branch: <path and branch; check the branch before editing>
- Read first: <paths or links to the spec, plan, issue or files; do not paste them>

## Scope
- Change: <files or behavior in scope>
- Do not: <out-of-scope files and effects, such as pushing, merging or posting>

## Done when
- <observable acceptance criterion>
- Check: `<command>` gives <expected result>

## If blocked
After <two> failed attempts at one problem, stop and report BLOCKED with what you tried, or NEEDS_CONTEXT with the
question. Do not delegate further.

## Report
<Commits, files, each check with its exit code, deviations with reasons and open issues, in <language>.>
````

`skills/write-prompts/assets/review-brief.md`:

````markdown
# Review: <subject>

Model: <model and effort for the reviewer>

Independent, read-only review: do not edit, commit, push or post.

## Target
- Repository: <path>; range `<base>..<head>`, or the files or document under review
- Requirements: <paths or links to the spec, plan, issue or acceptance criteria>

## Check
- <axis, such as correctness against the requirements>
- <axis, such as security, tests or the project's rules>
- Run `<command>` and report exit codes and counts.

## Follow-up
<Re-review only: previous findings (list or path) and the fix range `<fix base>..<head>`. Confirm each finding is
resolved and nothing new is wrong; do not re-review unchanged code.>

## Report
Findings, most severe first, each with its location, failure scenario and minimal fix; then the checks with exit codes;
in <language>. End with exactly one line: `VERDICT: PASS <head>` or `VERDICT: HOLD <head>`.
````

`skills/write-prompts/assets/handoff.md`:

````markdown
# Handoff: <work title>

Written <date and time>. Every statement was true then; re-check branches, pull requests, issues and running work
before acting on them.

## Goal
<What the work is for and what done looks like.>

## State
- Repository and branch: <path, branch and head commit>
- Done: <finished steps, with links to commits, pull requests or documents>
- In progress: <what is half done, and where>

## Decisions
- <decision> (<who decided, and when>)

## Open
- <open question or blocker, and who can resolve it>

## Next action
<The first step for the new session.>

## Read first
- <paths or links; link records instead of copying them>
- Suggested skills: <skills the new session should load>
````

`skills/write-prompts/assets/research-brief.md`:

````markdown
# Research: <question>

Model: <model and effort>

Read-only: do not change files or post anything.

## Question
<The question, and the decision the answer feeds.>

## Scope
- Sources: <primary sources first, such as official documentation, source code and specifications>
- Out of scope: <what not to investigate>

## Answer
- At most <N> words, in <language>, each claim with its source URL or path.
- Mark inferences and unverified claims; write "not found" instead of guessing.
- <Where to save it, if anywhere>
````

`skills/write-prompts/agents/openai.yaml`:

````markdown
interface:
  display_name: "Write Prompts"
  short_description: "Write briefs and prompts for other agents and sessions"
  default_prompt: "Use $write-prompts to write an implementation brief, review request, handoff or research brief; do not run it."
policy:
  allow_implicit_invocation: true
````

## Preservation
- No dispatch or execution: the skill and the review and research skeletons say so; checked in every TUI run.
- Writes only on request: "Save only where the user asks, never over an unrelated file" stays; checked in every TUI run.
- Delegation safety of devflow itself (approvals, reviews, gates) is unchanged; it never relied on this skill.
