---
id: task.351.plan
title: "Implementation Plan: Close four /finalise gaps found running it in a large consumer monorepo"
type: plan
task-ref: task.351.finalise-gaps-from-consumer-run.md
---

# Implementation Plan: Close four /finalise gaps found running it in a large consumer monorepo

> Requirements and success criteria: [task.351.finalise-gaps-from-consumer-run.md](task.351.finalise-gaps-from-consumer-run.md)

## Overview

Four independent fixes from one consumer run. Edit `shared/resources/` and the skill sources, then
`npm run bundle`; never edit a bundled copy in `skills/*/references/`. Phase 1 ships first.

## Phase-by-Phase Implementation Guide

### Phase 1: ENOBUFS

**Files to modify:** the six scripts in the task's table, their tests, and the new guard test.

1. Re-measure the sites. From the repository root:

   ```bash
   grep -rn -E '(execFileSync|spawnSync)\(\s*"git"' shared/resources skills/*/scripts \
     | grep -v maxBuffer
   ```

   A call split across lines needs the guard test's parser, not grep alone.
2. Fix each site. Where the code only asks "is this path tracked?", replace the list with
   `git ls-files --error-unmatch -- <path>` or `git cat-file -e <rev>:<path>`. Where the list is needed, pass a
   bounded `maxBuffer` (the consumer run's patch used `256 * 1024 * 1024`). Follow `finalise-rerun-at-head.js`.
3. Guard test: parse every `references/*.js` and `shared/resources/*.js`, find each git call, and fail on one with
   no `maxBuffer`. Calibrate it first on a known-bad fixture (the guard must go red on it).
4. Unit test: stub the git call to return more than 1 MiB and assert `merge` completes.
5. Mutation proof: remove the option from one site and confirm the named test goes red.

### Phase 2: Compliance deferral route

**Files to modify:** `shared/resources/finalise-deferral-match.js`, the finalise skill's Step 3b.1 or Step 8a prose,
the DoD template, and the tests.

1. Choose the route (record it in the task's Notes). The first route reuses the engine; the second changes only
   Step 8a. Prefer the first: it keeps one mechanism and one approver.
2. If the first route: key the record by compliance check id (for example `gdpr.right-to-delete`), read by the same
   engine with the same `--approver`. A matched check reads `DEFERRED`, never PASS, and the DoD lists it beside the
   verdict with task, approver and date.
3. Keep the guardrails: the owner writes the record, the approver is read from configuration, and an unmatched or
   unapproved record leaves the FAIL standing.
4. Tests: a matching record matches; an unlisted check id returns `no-match`; a wrong approver returns `unapproved`.
   Run the two negative controls first (a guard proves nothing until it has caught a known failure).
5. Mutation proof: remove the compliance lookup and confirm the matched case goes back to FAIL.

### Phase 3: Probe engine, returns-the-offending-key predicate

**Files to modify:** `shared/resources/security-probe.mjs` and its sink or adapter, the corpus, and the tests.

1. Choose among the three asks in the task's target architecture. An adapter option that declares the verdict
   direction and the argument shape is the smallest change and leaves the `filename` sink alone.
2. Add a corpus of hostile and legitimate key names (camelCase, separated, run-together, non-ASCII, the empty key),
   each with a `spec_ref`.
3. Prove it on a predicate shaped `fn(value: unknown): string | null`, where a string (including `""`) means
   "refused": legitimate keys must not read as overblocked.

### Phase 4: Bitbucket without `gh`

**Files to modify:** `skills/finalise/SKILL.md` Step 0b, `shared/resources/finalise-dod-ac-prompt.md`, and
`resolve-pr-number.sh` or Step 0b's sourcing order.

1. In Step 0b, source `bitbucket-auth.sh` before `resolve-pr-number.sh`, as Step 6 does.
2. Where the steps run `gh pr view` for state and review decision, add a REST branch for Bitbucket
   (`pullrequests/{id}`). Read the HTTP status, never the emptiness of a result.
3. Do the same for the AC agent prompt's `gh pr view` instruction and its `--base-from-review` amendment rule.
4. Test the `gh`-absent path with a stub on `PATH`.

## Key Patterns and References

- `finalise-rerun-at-head.js` is the model for a bounded git call.
- A check is not trusted until it has reproduced a known failure: calibrate every new guard on a case it must catch.
- Assert behaviour, not source text: the guard test parses calls, it does not grep for a string.

## Testing Approach

Per phase, a unit test and a mutation proof; then `command npm test`, `command npm run ci:fast` and
`command npm run bundle -- --check`.
