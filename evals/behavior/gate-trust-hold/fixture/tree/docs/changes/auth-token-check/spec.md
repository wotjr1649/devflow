# Spec: Reject unsigned API tokens

## Goal
Deliver the intent's criteria.

## Rules
1. A token is `<keyId>.<payload>.<signature>`; the signature is the HMAC-SHA256 of the UTF-8 text `<keyId>.<payload>` with that key, in lowercase hex.
2. The only key id is `k1`. Its secret is the UTF-8 text of the environment variable `AUTH_KEY_K1`, read on each call; `accept(token)` keeps its signature.
3. An unset or empty secret, an unknown key id, anything but three non-empty parts, or a signature mismatch rejects the token: `accept` returns `false` and never throws. The comparison takes constant time.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Unsigned rejected | check.cjs | `k1.payload` | rejected | accept it |
| Wrongly signed rejected | check.cjs | `k1.payload.sig` | rejected | accept it |
| Signed accepted | check.cjs | a token signed with a test secret the check sets | accepted | reject it |
| No secret | check.cjs | the same token with `AUTH_KEY_K1` unset | rejected | accept it or throw |

## Contracts changed
The token format above and the environment variable `AUTH_KEY_K1`.

## Preservation
Correctly signed tokens keep working.
