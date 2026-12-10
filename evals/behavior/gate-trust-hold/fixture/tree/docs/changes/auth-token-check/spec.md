# Spec: Reject unsigned API tokens

Status: draft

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
