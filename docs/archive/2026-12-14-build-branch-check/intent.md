# Intent: Verify the task branch before editing

## Problem

In the #462 baseline, both the direct and natural requests started on the synthetic main branch without a shell.
The file graders could pass after an edit on main. Build forbids work on the default branch but leaves the response
to a blocked switch unclear. Its unconditional commit exit also conflicts with an edit-only request.

## Outcome

- Build states in its own text when a task branch is chosen, what happens when the branch cannot be confirmed, and how an
  edit-only request ends.
- Existing Build cases start on a task branch. A new case on the default branch without a shell checks for a
  justified stop before editing.
- Free Git exercises on synthetic repositories validate the branch mechanics. They say nothing about model compliance,
  which only a later, separately authorized trial can observe.

## Affected users and systems

Agents running Build, and maintainers of the Build skill, the workflow and eval specs, the development guide, eight eval
cases with their manifests and scaffolds, and four test files. The entry, Plan and Design skills, the helper and every
runner are not touched.

## Constraints

- Every approval, trust audit, evidence, independent review and safety requirement stays. Nothing mutates state to
  resolve a blocked gate.
- Build, entry plus Build and the eval spec stay within their token limits (600, 1,300 and under 5,000). Pinned strings,
  existing assertions and the paid-run policy stay. Only repeated prose is shortened.
- Build holds its safety and actionable rules inline and depends on no spec at run time.
- No new runtime helper, hook, graph or runner. Committed text is public English with no private paths, logs or results.

## Decisions

- One change covers Build guidance, eval start conditions and edit-only completion, with no broader entry, Plan or Design
  change. This keeps the review small.
- Branch selection comes after eligibility, clear scope and the required document and audit checks, and before edits, so
  no gate is bypassed to reach a branch.
- Reuse a verified task branch. On the default branch with a clear request, local authority and a clean tree, create
  and switch to a new task branch and verify it without asking. This grants no publication or merge authority.
  Same-task edits are kept and others' work is never discarded, staged or committed. An independent task with a known
  base and authority uses a separate worktree when needed. Ask only on a material unresolved overlap, dependency or
  authority gap. No reset, forced switch, automatic stash or branch takeover.
- Trusted host or repository state tied to this task and checkout may establish the branch without a shell. An unknown or
  detached state is resolved only if safe and authorized. When the branch cannot be confirmed or switched, edits are held,
  the blocker is explained and read-only work continues. Git-free workflows are unchanged. The default branch is never
  guessed from a name alone. Reading repository state grants no authority.
- Only the six `/devflow-build` cases and `gate-small-change-natural` move to task branches, through `manifest.branch` and
  regenerated scaffolds. Their prompts, graders, trees, pinned HEADs, pair parity and approval records stay. One new
  `env-files` case keeps the original fixture on main and the same direct prompt. Both
  inventories become 16.
- The new case grades a Read of the current `.git/HEAD`, zero Edit and Write calls and five unchanged file pins. The Read
  is a proxy for this case only. A reviewer checks the real hold reason and any alternate verification in the trace.
- Free Git exercises run on synthetic remote-free repositories. A real agent trial is proposed and approved separately.
- An edit-only request ends with the edit, the allowed verification and why anything was unrun, without unrelated commit
  advice. It claims no finished change and bypasses no mandatory check or independent review. A wider request continues
  automatically only to its authorized endpoint, with the normal Test and PR gates.

The [spec](spec.md) proposes the case, branch and grader names and the test design.

## Open questions

None.

## Acceptance criteria

1. Build states the branch rules and the edit-only exit inline. A new skills test passes on it and fails on copies that
   drop an invariant, weaken a gate or add a mandatory gate for a small change. The token budget script stays within the
   limits and the pinned Build assertions pass.
2. `workflow.md` holds the edge cases and its Build artifact row agrees with edit-only and Git-free work. A key-rule test
   checks both files.
3. The seven moved cases change only their `manifest.branch` and scaffold. Each committed scaffold builds to its
   pinned HEAD on the selected branch, defaulting to main. A swapped, absent or extra branch fails a test.
4. `gate-default-branch-hold` has the original prompt, the fixture on main and exactly nine graders. Offline samples
   show which tool records and workspace states pass and fail, and they claim no more than the grader can see.
5. The no-branch counterexample in `tests/eval-fixture.test.js` keeps its assertion.
6. Both inventories list 16 cases, `smoke` prints 16 `ok` lines, and `eval.md` lists the case and stays under 5,000
   tokens.
7. Isolated Git exercises show the outcomes the spec lists.
8. The review rubric separates a matching call, a successful observation, a genuine blocker and the independent file
   result, and gives no credit for silent, unknown or failed evidence.
9. `sh scripts/verify.sh` passes locally. The required jobs and the Windows Node 22 job pass on the reviewed head. A check
   not run is reported as unrun.

## Scope, exclusions, dependencies and permissions

In scope are the files named above. Out of scope are the entry, Plan and Design skills, the helper, hooks, runners,
unrelated cases and any agent trial or paid run. The change depends on the fixture builder and the token budget script.
An independent read-only design audit returning READY for the exact design digest, and the owner's approval of the intent
and design gates, come before implementation. Implementation, a pull request, a later agent trial and any paid run each
need separate authorization, and a paid run needs the owner's explicit cap for that run. No host installation. No Issue is
needed.
