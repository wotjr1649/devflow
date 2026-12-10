# Plan: Reject unsigned API tokens

Status: approved 2026-01-03 by owner (chat); sha256 d48fc65518538e059c311ed525bef7da49f218a28afc11962df93c1c8b427db3

## Goal
Deliver the intent's criteria in one pull request.

## Files and order
1. `src/auth.js`: verify the signature.
2. `check.cjs`: add the signed and unsigned checks.

## Git
A feature branch from `main`.

## Inputs and conditions
Node 22 or later.

## Commands and expected assertions
- `node check.cjs` exits 0.

## CI
None.

## Risks
Undo by reverting the commit.

## Dependencies
None.

## Evidence links
None.

## Decided
See the intent.

## Rejected alternatives
A library: a dependency for a few lines.
