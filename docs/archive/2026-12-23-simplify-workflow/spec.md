# Spec: one gate at the pull request, one contract, fewer documents and tests

The contracts [the intent](intent.md) changes, per owning spec.

## Checks
| Criterion | Check | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | `tests/devflow-check.test.js` | `contract.md`; an old folder; both kinds together | `approved` after `approve`; the digest of today; `invalid` | a changed digest for an old folder |
| 2 | `tests/devflow-gate.test.js` | a listed path with no line, an unapproved change, an approved new change, an approved change left open on the base, a finished one, an archived one, a finished one that gains `open`; an ordinary path; the list edited; a listed path renamed away, deleted, in another case or replaced by a link; a bad line in either list; a Git error | pass only for the approved new or open change and the ordinary path | a silent pass; the list of the head deciding |
| 3 | `tests/devflow-token-budget.cjs`, `tests/skills.test.js` | shipped skill files | inside the limits | a stage skill folder |
| 4, 5, 6 | figures and list in the pull request; review | | as in the intent | an unlisted deletion |

## workflow.md
- Two levels replace three. **Ordinary**: agree on what is done when, edit, run the affected tests once, continue. No
  document, no approval, and no review before the pull request. **Contract**: the same, after the owner approves a contract.
- A change needs a contract when it touches a path in `docs/risk-paths.txt`; affects authentication, permissions, secrets,
  untrusted input, data exposure, deletion or migration, approval or safety rules, or an interface other systems rely on;
  cannot be undone; or is large: it needs several pull requests, or has competing designs the owner would want to choose
  between.
- The agent and the reviewer may raise a change. Only the owner may lower one, and a listed path only by changing the list.
  When a reviewer raises a change whose code exists, the owner approves its contract together with the diff. An agent that
  decides without a list says its level in one line of the report.
- `docs/changes/<id>/contract.md` holds goal, done criteria, out of scope, owner decisions, risks and undo, in about 40
  lines, with no relative link, build order or progress. Build order goes in the pull request body, and changed rules go
  into the owning spec in the same pull request.
- Approval binds that file. Any edit to it needs approval again; edits elsewhere do not.
- A contract stays where it is and is finished once it is on the default branch. A change that needs several pull requests
  keeps an empty file `open` beside its contract, and the last one deletes it. New work on a finished change needs a
  changed contract and a new approval. An old-style folder still in progress ends with the archive move, as today.
  Existing archives stay as they are and approve nothing new.
- A contract about authentication or permissions, secrets, data deletion or migration, or approval or safety rules gets
  one fresh read-only audit before the approval question. The question shows its findings and what changed. There is no
  second audit.
- The agent runs the full tests once at the pull request, or without one when the work ends. CI and a push hook run by
  their own rules. A passing test runs again only after the code changed. A bug starts with a failing test. A bug that is
  hard to reproduce or a change that cannot be undone may be checked as much as it needs.
- Each pull request gets one review by a fresh reviewer that did not write the change, on the whole diff, against the
  request or contract and the base's `REVIEW.md`. The reviewer says whether the change should have had a contract,
  whether the named contract covers the diff, and whether a workflow or manifest edit changes what is checked or shipped.
- After fixes, a reviewer who is not the author reads everything from the reviewed commit to the head, once, and reports
  any change that no finding asked for. What is still open goes to the user.
- Without a pull request, a contract change gets the full run and the review before it is reported as done, and an ordinary
  change gets the full run only.
- Two failed fixes for one finding stop the work and return to the user.
- Kept, shortened: only the user approves, never by silence or another choice; approving again shows the diff since the
  approved commit, or says that no approved copy exists; a record in a folder received from elsewhere counts only after the
  user confirms it; a review with the author's context is never called independent; the lift and hold rules of
  `branching.md`, which ends; rollout, rollback and health rules; no work memory; one writer per worktree.
- Removed: the stage table and the separate Build stage; the small path and `spec.md`; the digest-bound READY verdict and
  re-audits; the full or delta re-review after every change; reuse conditions for earlier evidence; archive moves for new changes; the
  model-specific delegation rules; the six-step failure method.

## checks.md
- The bound document is `contract.md`. A folder without it that holds `intent.md` or `plan.md` is read as today, with the
  same digest. `contract.md` next to any of the three old documents is `invalid`; a folder with no document is
  `missing (contract.md: not found)`. Record, digest format, states and path rules stay. The helper still runs no Git.
- New `scripts/devflow-gate.cjs <base> <head>`, taken from `tests/change-approval.cjs` and shipped so that a project can copy
  both scripts into its CI. It runs Git read-only and keeps the present link, name and `Change:` checks.
- Without a `Change:` line it fails when a changed path is listed in the base's `docs/risk-paths.txt`, naming the paths.
  Each list line is a path from the root that covers that file or folder and everything below, compared without case;
  `#` starts a comment. The list itself is always listed. A line that is not a plain path (wildcard, backslash, empty, `.`
  or `..` part) in the list of the base or of the head fails, so a broken list cannot be merged. A Git error fails.
- With a `Change:` line the named folder must read `build: ready` and be unfinished: its `contract.md` is new or changed
  against the base, or the base's folder holds `open`. Adding `open` to a finished folder without changing its contract
  fails, also in a pull request that moves only documents. An old-style folder counts while it is in `docs/changes/` on the base
  or new in this pull request.

## safety.md
- The audit rule becomes the single audit above, without a verdict bound to a digest. Everything else stays, shortened:
  authority, secrets, shared text, uncertain effects, the ban on weakening checks, the stop at an unauthorized attempt or
  unclear funding, and never turning a failed trial into a pass.

## skills.md
- Layout: `devflow/SKILL.md`, `core.md`, `references/{contract,review,deploy}.md`, `assets/{contract,REVIEW}.md` and
  `scripts/`. Contract covers sizing, questions, the contract and its approval. Review covers the brief, with the call
  that starts a fresh agent on each host (Codex: `fork_turns: "none"`), the one review and its fixes. Deploy covers merge,
  rollout, rollback and incidents. The stage skills and the branching, delegation and diagnosis references end.
- Limits in tokens, counted by the present script: core 600 as today, entry 450, each reference 450, all five 2,300. The
  core keeps its safety lines and Working rules word for word, except the line on checking, which becomes the counts
  above and still ends with keeping every gate, approval and required check.
- The core names the contract conditions in short, `docs/risk-paths.txt` to read before editing, and the requests that load
  devflow: contract changes, approvals, pull request review and merging, deployment and incidents. The full conditions are
  in `references/contract.md`, and the entry only routes. An ordinary change does not load devflow.

## repository.md
- The merge gate requires: required checks passed on the head, where a missing, cancelled or skipped check is no pass; one
  independent review; later commits only as the confirmation allows, or merges of the default branch with the same diff; an
  approved contract where the gate asks for one. The pull request body records the reviewed SHA and the current head.
- Every merge question shows the owner the changed listed paths, any workflow or manifest edit, the findings still open and
  a contract that stays open after this merge.
- Kept: the recheck right before merging with `--match-head-commit`, and the check that protects other open pull requests.
- CI runs the gate from the base's copy of the scripts.
- This repository's list: `.github`, `.githooks`, `hooks`, `scripts/verify.sh`, `skills/devflow/core.md`,
  `skills/devflow/references`, `skills/devflow/scripts` and the workflow, safety and repository specs. Of the last 57 merged
  pull requests, 29 touched one of these or its predecessor; 38 had a change folder.
- The evaluation tools and their tests move to `evals/`. `scripts/verify.sh` runs the product tests, and those tests when
  `evals/` or the approval helper differs from the merge base with `origin/main`, when that ref is missing, and on every
  push to main. A test that reads any other product file stays in the default gate.
- The AGENTS.md format keeps two sentences, because Codex delivers no core until its hook is trusted: when to load devflow,
  naming the risk list, and to check the branch before editing and never push to the default branch. The release notes tell
  users to replace the old lines, which still ask for an intent.

## Preservation
- Old change folders keep their digest and approval (reference vectors in `tests/devflow-check.test.js`).
- The core arrives at session start on both hosts as today (`tests/core-hook.test.js`, one case per shell and failure kind).
- Required check names and the ruleset do not change.
