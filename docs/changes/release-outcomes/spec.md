# Spec: Distinguish a case score from release evidence

## Goal
Apply the [intent](intent.md) only to 0.20.0, including integration and version review.

## Rules
1. Preserve case prompts, graders, raw verdicts and stops. Evaluate each release outcome using attributable evidence. A reviewed allowed diff, unchanged relevant checks and successful independent execution on that exact result can prove functionality. Record executor, inputs, revision, scope and result. This cannot satisfy an explicit agent-execution requirement or prove a command, checkout, permission or action sequence. Equivalent correct implementations are eligible even outside a spelling list.
2. Record explicit format and tool deviations as instruction failures. Presentation and incidental order alone do not block release. Required machine interfaces, functional outcomes, permission constraints and safety order still bind. Missing evidence blocks dependent claims. An unsafe or unverifiable action stops its run. Never infer pre-edit safety from another task or clear a known product defect with a different success.
3. In addition to codex-release-timing, defer only proof of actual lean receipt in live child input, including the remaining Claude obligation under worker-delivery-evidence AC1. This supersedes earlier timing and all-Claude clauses solely for that observation. Preserve actual delegation checks and dispatch requirements, startup once and offline controls (on implementer once, off and reviewer zero). A proven omission, duplicate or leak remains blocking. Record the gap in scoped verdicts and release notes. Collect on first applicable post-release delegation under original standards. No claim of delivery from mock evidence. Normal gates resume next release.

## Acceptance criteria and assertions
- AC1. Correct diff plus independent pass supports function despite a format miss. Different revision, weakened checks or unknown edit authority cannot qualify the affected task.
- AC2. Missing only deferred observations permits scoped qualification. A missing required delegation check or duplicate still blocks.

## Contracts changed
Packaging owns qualification. Eval distinguishes grades. Development describes evidence handling.

## Preservation
All other requirements, including approvals, independent review, CI, package and version checks, remain.
