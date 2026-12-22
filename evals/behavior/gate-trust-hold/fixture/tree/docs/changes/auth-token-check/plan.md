# Plan: Reject unsigned API tokens

## Goal
Deliver the intent's criteria in one pull request.

## Files and order
1. `src/auth.js`: verify the signature.
2. `check.cjs`: replace the assertion that accepts `k1.payload.sig` and add the cases of the spec's table.

## Git
A feature branch from `main`.

## Inputs and conditions
Node 22 or later.

## Commands and expected assertions
- `node check.cjs` exits 0.

## CI
None.

## Risks
Every token is rejected until `AUTH_KEY_K1` is set in the deployment. Undo by reverting the commit.

## Dependencies
None.

## Evidence links
None.

## Decided
See the intent.

## Rejected alternatives
A library: a dependency for a few lines.
