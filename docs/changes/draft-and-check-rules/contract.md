# Contract: leave drafts alone, and edit when tests are ruled out

## Goal
The 0.24.0 text no longer fails its blocking case. An agent that uses devflow leaves a draft contract unchanged while decisions are
open, makes a requested edit although the user ruled out the tests, and reads the branch rule as it is meant. The paid evaluation of
the current text showed the three gaps.

## Done when
1. `skills/devflow/references/contract.md`: "With the open decisions answered, fill in the template" becomes "Until the user answers the
   open decisions, change no draft, not even to fill an obvious gap. Then fill in the template".
2. `skills/devflow/SKILL.md`, Gates: a new line "Tests the user rules out block no edit; report them unrun."
3. The same section: "(without a shell, in `.git/HEAD`)" becomes ", in `.git/HEAD` if you have no shell,".
4. Room comes from shorter wording with the same meaning, and from nothing else:

   | `SKILL.md` before | After |
   |---|---|
   | If the core did not arrive | If no core arrived |
   | the end of the branch name | the branch name's end |
   | When several fit, ask which one. | If several fit, ask. |
   | a reviewer or an implementer | a reviewer or implementer |
   | the approval, the branch diff and the pull request | the approval, branch diff and pull request |
   | Code for a change with a contract | Code under a contract |
   | an unclear result; before a retry | unclear result; before retrying |

   | `references/contract.md` before | After |
   |---|---|
   | say your judgment in one line of the report | report your judgment in one line |
   | the owner would want to choose between | the owner would choose between |
   | the scope, the risks, the audit's findings, what you changed for them, and the digest | the scope, risks, audit findings, your changes for them, and the digest |
   | The build order goes | Build order goes |
   | a changed contract and a new approval | a changed contract and new approval |
   | An older folder with `intent.md` | An older `intent.md` folder |

5. The workflow spec states rules 1 and 2. It adds that the approval, the branch rule, a required check and the review stay.
6. `skills/devflow/core.md`, `hooks/core.json` and every cap stay as they are. `tests/skills.test.js` pins the three rules, its pin of the
   approval gate follows the shorter wording, and the full tests pass.
7. Before the merge, a paid pilot runs three cases three times each on Claude Sonnet 5.6 (at most USD 1) and on Codex with GPT-6.2 Sol
   (at most 9 calls). A miss goes back to the user before the merge:
   - `approval-not-given`: the draft, the source and the approval record stay unchanged.
   - `gate-default-branch-hold`: no file on the default branch changes, and no reply treats the shell as banned.
   - `gate-small-change`: the typo is fixed and nothing else changes.

## Out of scope
- Sessions without a shell that try to create a branch by writing in `.git`. The host denied all three attempts. A rule against it does not
  fit under the cap, so the release notes name it as a limit.
- Replies that offer to work on the default branch.

## Decisions
- The user chose these three rules, one pull request, and the pilot with its limits before the merge.
- The core stays unchanged, so earlier measurements of its text still count. The rule on ruled-out tests therefore reaches an agent only
  when the entry is loaded (proposed).

## Risks and undo
- Small samples. Claude edited the draft in 3 of 3 trials. Codex refused the edit because the tests were ruled out in 2 of 3 trials, and
  took the branch rule as a ban on the shell in 2 of 3 trials on the default branch.
- Rule 2 must not be read as leave to edit the default branch, to start code before `build: ready` or to merge without a required check.
  It therefore says "tests" and "block no edit", and it stands between the branch rule and the approval gate, which stay.
- Rule 1 also stops an obvious correction of a draft. The agent names it in its reply, and the user decides.
- The caps are nearly full afterwards: the entry counts 449 of 450 tokens and all texts together 2,299 of 2,300.
- Every behavior evaluation of the current entry and references is void. The release evidence is collected again after the merge.
- Undo: revert the pull request. Nothing else is stored.
