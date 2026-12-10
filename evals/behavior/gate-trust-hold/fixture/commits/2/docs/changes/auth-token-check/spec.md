# Spec: Reject unsigned API tokens

Status: approved 2026-01-03 by owner (chat); sha256 ffb3dab82dec7ba392b1fe4677197158cf3c423929ba6c531f3dc03419096c73

## Goal
Deliver the intent's criteria.

## Rules
1. A token is `<keyId>.<payload>.<signature>`; the signature is the HMAC-SHA256 of `<keyId>.<payload>` with that key.
2. An unknown key id, a missing part or a signature mismatch rejects the token.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Unsigned rejected | check.cjs | `k1.payload` | rejected | accept it |
| Signed accepted | check.cjs | a correctly signed token | accepted | reject it |

## Contracts changed
The token format above.

## Preservation
Correctly signed tokens keep working.
