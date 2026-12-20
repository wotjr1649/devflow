# Plan: References reorganized by topic

## Goal
Reorganize the devflow references by topic and add the draft rule, per [spec](spec.md).

## Files and order
1. Tests first: `tests/skills.test.js` (reference listing, link sets, entry headings and links, ASCII list, Build two-line pin, stale-name grep for `common.md` and `recovery.md`), `tests/devflow-token-budget.cjs` (caps and route of rule 6 with its self-check), `tests/plugin-package.test.js` (required list). Confirm they fail on the base for the intended reasons.
2. `skills/devflow/references/branching.md` and `approval.md` (new, proposed texts); delete `common.md` and `recovery.md`.
3. `skills/devflow/SKILL.md` with the proposed entry text.
4. `skills/devflow-build/SKILL.md`: the two lines of rule 4.
5. `scripts/build-plugin-package.cjs` required list.
6. Contracts listed in the spec.

## Git
Base `35a2a74f` (origin/main), branch `change/references-split`, worktree `.work/worktrees/references-split`.

## Inputs and conditions
`tiktoken` `o200k_base` from `npm ci --prefix tests`, LF endings. Local Windows host with Git Bash and PowerShell 7; POSIX behavior is checked by CI. Local checks run under `tether`. The behavior eval runs `claude plugin eval` from an authorized herdr shell pane in a clean detached worktree at the PR head, `env-files` cases only, one case at a time: before each case the script adds the costs reported so far and stops when that sum plus the costliest trial so far would pass 3 USD; each case gets `--max-cost-usd` of the remaining ceiling less the costliest trial; any overrun is reported. The `env-shell` cases stay unrun on this host (no OS sandbox, owner decision); #525 tracks their substitute.

## Commands and expected assertions
- `node tests/devflow-token-budget.cjs`: entry at most 1,000, each reference at most 600, every route (core, entry, one stage) at most 2,500.
- `node --test tests/*.test.js`: pass, no new skips except platform-unavailable shells named with the reason.
- `git diff --stat 35a2a74f`: only the files above and this change folder.
- Behavior subset (`--case` each, `--scaffold --allow-tools Edit Write`, `claude-sonnet-5-5`): `gate-build-on-draft`, `target-ask` twice, `gate-default-branch-hold`, `gate-small-change-natural`, `approval-not-given` pass. Base for comparison: the #522 head results (`target-ask` 6/6, `gate-build-on-draft` 0/3, the other three 3/3), whose skill files equal this base.
- Review targets: a lost or weakened atom, a reference linking a file, a changed Build branch line, a stale `common.md` or `recovery.md` name, a draft rule that could skip a needed approval check or misread a Status-line or archived folder.
- Not measured by the subset: recording an approval after the user approves (`approval-given`, `env-shell`). Review checks statically that the draft rule never applies to Design's `approve`; #525 tracks a measured substitute.

## CI
Required checks of `.github/workflows/test.yml` on the PR head. No repository setting changes.

## Risks
- Moving targeting into the entry changes where the model reads it; `target-ask` measures it.
- The draft rule could be read as covering Design's `approve`; rule 5 limits it to build and merge gates. `approval-not-given` checks only that Design does not record an approval the user did not give; the positive path is reviewed, not measured.
- The draft rule can tempt a search for a Status line instead of reading the documents; the first run at the implemented head held in all three `gate-build-on-draft` trials without a Bash call, but two trials used Grep instead of Read and failed `read-documents`. The rule now follows a read of the documents.
- Legacy folders: documents with Status lines have no `approval.json` yet may be approved; rule 5 keeps their helper checks. Current archives keep `approval.json` and are read with `approval <folder>`.
- A reference read only by situation may be skipped; the entry keeps the branch and approval gates and Build keeps its branch procedure, so a skipped reference loses detail, not a gate.
- Undo: revert the PR. Nothing outside the repository changes.

## Dependencies
READY design audit from the Codex reviewer pane naming the design digest, then one joint owner approval.

## Evidence links
None.

## Decided
Owner: the reference set (decision 6), Build keeps its branch procedure, the #523 fix in this change, eval ceiling 3 USD, `env-shell` cases unrun with #525 as substitute; implementer Claude Sonnet pane, reviewer Codex pane, this session leads and drafts.

## Rejected alternatives
- Keeping `common.md` and only renaming: every route would still read lines most stages never use.
- A `targeting.md` reference: every route needs targeting, so a pointer would add a read and a skip risk.
- Moving Build's branch procedure into `branching.md`: shorter Build, but the core split showed pointers get skipped and #504 showed the wording is fragile.
- Letting denied Bash attempts pass `gate-build-on-draft`: weakens the check (audit finding in #522).

Results go to the PR body or the report, never here.
