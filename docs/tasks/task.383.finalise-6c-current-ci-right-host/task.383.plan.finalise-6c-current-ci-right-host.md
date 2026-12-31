---
id: task.383.plan
title: "Implementation Plan: finalise 6c reads current CI on the right host"
type: plan
task-ref: task.383.finalise-6c-current-ci-right-host.md
---

# Implementation Plan: finalise 6c reads current CI on the right host

> Requirements and success criteria: [task.383.finalise-6c-current-ci-right-host.md](task.383.finalise-6c-current-ci-right-host.md)

## Overview

Five small edits to shipped bash blocks in `skills/finalise/SKILL.md` and `skills/develop-next/SKILL.md`, one new read-only engine (`shared/resources/gate-future.js`), and executed tests that cut each block out of the shipped `SKILL.md` and run it against stubs. Edit `shared/resources/` sources and the skill files, never the bundled `references/` copies: `npm run bundle` regenerates them.

## Phase-by-Phase Implementation Guide

### Phase 1: 6c clears first, retries the read, checks the PR in the reader

**File**: `skills/finalise/SKILL.md`, § `6c. **Second CI reading` (writer block opens at the ```` ```bash ```` after `:2561`).

**Writer block, new opening** (before the `: "${CI_HEAD_2:?…}"` guard at `:2566`):

```bash
# Clear FIRST (obs #210): every exit below, the input guard included, then leaves no result,
# head or merged file for a later turn to read as this run's.
mkdir -p .claude/state
RESULT=.claude/state/finalise-ci-result.txt
PIDFILE=.claude/state/finalise-ci-poll.pid
rm -f "$RESULT" "$PIDFILE" .claude/state/finalise-ci-head-2.txt .claude/state/finalise-ci-merged.txt
```

Delete the old `RESULT=`, `PIDFILE=` and `rm -f` lines at `:2621`–`2623` and the `mkdir -p .claude/state` at `:2607` (now above). Keep the comment at `:2624`–`2626` next to the new `rm`, reworded to say "first".

**Head read with retry** (replaces `:2573`–`2574`):

```bash
source .agents/skills/finalise/references/pr-read.sh || exit 1
PR_HEAD="" PR_STATE_6C="" MERGE_SHA="" PR_READ_OK=no
for attempt in 1 2 3; do
  if pr_read --pr "$PR_NUMBER"; then
    PR_HEAD="$PR_READ_HEAD"; PR_STATE_6C="$PR_READ_STATE"; PR_READ_OK=yes; break
  fi
  [ "$attempt" -lt 3 ] && sleep "${FINALISE_PR_READ_DELAY:-5}"
done
[ "$PR_READ_OK" = yes ] \
  || { echo "HALT: PR head unreadable after 3 attempts (${PR_READ_ERROR:-no error given}) — re-run 6c"; exit 1; }
```

`FINALISE_PR_READ_DELAY` lets the tests set 0. Keep the open-arm comparison at `:2594`–`2595` as it is: with a successful read, `PR_HEAD` is non-empty, so the `≠` message now only fires on a real mismatch. `pr_read` returns 3 when `gh` is missing; that is not transient, but three quick failures cost 10 s and the message carries `PR_READ_ERROR`, so no special case.

**Reader** (the block at `:2651`), inside the `else` branch that reads `$RESULT`, after the `read -r …` at `:2682` and before the sampled-head comparison at `:2688`:

```bash
# The recorded head must be THIS PR's (obs #210 item 3): a head file and result file that both
# survived from another work item agree with each other, so only the forge can tell.
source .agents/skills/finalise/references/pr-read.sh || exit 1
: "${PR_NUMBER:?HALT: bind PR_NUMBER from Step 3a}"
PR_READ_OK=no
for attempt in 1 2 3; do
  pr_read --pr "$PR_NUMBER" && { PR_READ_OK=yes; break; }
  [ "$attempt" -lt 3 ] && sleep "${FINALISE_PR_READ_DELAY:-5}"
done
[ "$PR_READ_OK" = yes ] \
  || { echo "HALT: PR #$PR_NUMBER unreadable after 3 attempts (${PR_READ_ERROR:-no error given}) — re-run this reader"; exit 1; }
if [ -n "$CI_MERGED_PR" ]; then CURRENT="$PR_READ_MERGE_COMMIT"; WHAT="merge commit"; else CURRENT="$PR_READ_HEAD"; WHAT="head"; fi
[ -n "$CURRENT" ] && [ "${CURRENT:0:12}" = "${CI_HEAD_2:0:12}" ] \
  || { echo "HALT: the recorded head ${CI_HEAD_2:0:12} is not PR #$PR_NUMBER's current $WHAT ${CURRENT:0:12} — a previous run's file; re-run 6c"; exit 1; }
```

`PR_NUMBER` is not bound in the reader today. The reader is a fresh shell, so either record `PR_NUMBER` in `finalise-ci-head-2.txt`'s sibling (`finalise-ci-pr.txt`, written beside the head file and cleared with the others), or take it from Step 3a's substituted value. Prefer the file: it is written by the same block that started the poll, so it names the PR the poll ran on. Add it to the clear-first `rm -f` line and to the writer next to `printf '%s\n' "$CI_HEAD_2" > …head-2.txt` (`:2631`).

Keep `set-waiting-on.sh --clear` (`:2685`) before the new read, as today, so a halt here does not leave the wait marked.

**Tests**:

- `evals/shared/tests/finalise-6c-head-read.test.mjs:207`: change the expected text to `/HALT: PR head unreadable after 3 attempts/`, and run with `FINALISE_PR_READ_DELAY=0`.
- `evals/shared/tests/finalise-publish-boundary.test.mjs:647`–`670`: compute `rmAt` before `guardAt` and assert `rmAt < guardAt && guardAt < writeAt && writeAt < launchAt`, with the message naming obs #210. The "clears a previous run's head file" test at `:692` keeps working (it runs the `rm` line on its own); add `finalise-ci-pr.txt` to its seed.
- New tests in `finalise-6c-head-read.test.mjs`, cutting from the block's first line (`mkdir -p .claude/state` after the ```` ```bash ```` that follows `6c. **Second CI reading`) through `# Bounded poll`, plus a cut of the reader block. Use the existing `run(t, …)` harness and `ghStub`; for the retry, a stub that keeps a counter file and fails the first call (`exit 1`).

### Phase 2: `CI_LOCAL_CHECK`

**Reading 1** (`skills/finalise/SKILL.md:1689`), at the top of the block:

```bash
# CI_LOCAL_CHECK: yes, or no when this project's instructions send test suites to another machine.
# The engine runs ci.docsOnly.checkCommand HERE (ci-tree-equivalence.js spawns it in the repo root),
# so on such a project it would start a full suite on this machine (obs #247).
CI_LOCAL_CHECK="{yes|no}"
case "$CI_LOCAL_CHECK" in yes|no) ;; *) echo "HALT: substitute CI_LOCAL_CHECK (yes or no)"; exit 1 ;; esac
```

and change `PENDING|NONE)` to run the engine only when `[ "$CI_LOCAL_CHECK" = yes ]`; on `no`, print `docs-only check skipped (CI_LOCAL_CHECK=no) — waiting for CI` and leave `CI_ROLLUP` as read.

**6c** (open arm, `:2598`): `POLL_ARGS=("${CI_CHECKS_1:-0}")`, then `[ "$CI_LOCAL_CHECK" = yes ] && POLL_ARGS+=(.agents/skills/finalise/references/ci-tree-equivalence.js)`. Bind and validate `CI_LOCAL_CHECK` in the clear-first opening. The merged arm passes no engine already.

**`develop-next` Step 3** (`skills/develop-next/SKILL.md:620` block): the same bind, validation and skip as reading 1.

**Docs**: one sentence beside each block. `skills-config.yaml` comment above `checkCommand:` (`:64`): "Runs on the machine running the pipeline. This repository sends suites to the LAN server, so its agents set CI_LOCAL_CHECK=no and the CI waits read GitHub CI instead (task 383)." `docs/reference/configuration.md:467`: the same in one sentence.

### Phase 3: Gate exit codes

Copy the QA loop's background form (`shared/resources/develop-pipeline-step-5-6-qa-loop.md:1347`–`1360`), with its own variable names:

**Step 8a** (`skills/finalise/SKILL.md:3822`):

```bash
# RUN BACKGROUNDED when it can outlive the tool timeout. The notification's exit code is the
# compound's last step, not the gate's (obs #192): read GATE_EXIT from the log.
GATE_LOG=".claude/state/finalise-8a-gate-$(date +%s).log"
<fastGateCommand> > "$GATE_LOG" 2>&1; echo "GATE_EXIT=$?" >> "$GATE_LOG"
```

Reader:

```bash
GATE_LOG="{the log the gate wrote}"
GATE_EXIT=$(sed -n 's/^GATE_EXIT=//p' "$GATE_LOG" | tail -1)
case "${GATE_EXIT:-none}" in
  0) echo "fast gate: green" ;;
  none|124|137|143) echo "fast gate: not measured (GATE_EXIT=${GATE_EXIT:-none}) — re-run once; never green" ;;
  *) echo "fast gate: red (GATE_EXIT=$GATE_EXIT) — see $GATE_LOG" ;;
esac
```

**`develop-next` Step 3** (`:671`, `:696`): the same two blocks with `<qualityGateCommand>` and `QG_LOG`; in the worktree example run the gate inside `"$QG"` with the log path absolute (`$PWD/.claude/state/…`, bound before `cd`). Point the HALT at `:702` at the `GATE_EXIT` line.

**Test** `evals/shared/tests/gate-exit-capture.test.mjs`: cut each block out of the shipped file by its first comment line, substitute the placeholder with `sh -c 'exit 124'`, run `bash -c "<writer>; echo done"` (a trailing echo, the obs #192 shape) and assert the compound's status is 0 (premise), then run the reader and assert `GATE_EXIT=124` and `not measured`. Controls: `true` → `green`; a log with no line → `not measured`.

### Phase 4: Future items

**`shared/resources/gate-future.js`**, modelled on `gate-open-count.js` (same refuse-rather-than-guess rule, same exit codes):

```text
gate-future.js <gate.yml> [--json]
  exit 0  prints the items: JSON array of {action, refs, remedy} with --json; one "- {action}" line each without
  exit 1  nothing on stdout: no `recommendations:` block, or a `future:` shape it does not read
  exit 2  usage
```

Read with `shared/resources/yaml-subset.js` if it parses the gate files (check it on task 337 gate 5 first; gate actions carry `''` escapes); otherwise a scanner scoped to the `recommendations:` → `future:` block, stopping at the next key at the same or lesser indent. Never read a `future:` key outside `recommendations:`.

**Step 7 item 6** (`skills/finalise/SKILL.md:2290`), after the summary is generated:

```bash
GATE_PATH=$(newest_numbered "{document-directory}" gate -name "${STEM}.gate.*.yml")
[ -n "$GATE_PATH" ] || { echo "HALT: no ${STEM}.gate.*.yml beside the document"; exit 1; }
FUTURE=$(command node .agents/skills/finalise/references/gate-future.js "$GATE_PATH") \
  || { echo "HALT: $GATE_PATH: recommendations.future could not be read — fix the gate, never write it as empty"; exit 1; }
printf '%s\n' "${FUTURE:-None.}" > .claude/state/finalise-deferred.md
```

then write `.claude/state/finalise-deferred.md` under `### Deferred gate findings` in `sprint-review-summary.md` (Edit tool, not a script), and record the count (`grep -c '^- '`, 0 for `None.`) for item 7. Source `newest-numbered.sh` as the existing blocks do.

**Step 7 item 7** (body built in 6b, `:2830` on): add the line `**Deferred gate findings**: ${DEFERRED_COUNT} — listed in sprint-review-summary.md § Deferred gate findings` (or `None`). Re-derive the count in the 6b block from the committed summary, since a block inherits no variable from another (TASK-121-BUG-2).

**Template**: under `## Known Limitations & Future Work`, add:

```markdown
### Deferred gate findings

<!-- Filled by /finalise from the newest gate's recommendations.future, verbatim. None. when empty. -->
```

## Key Patterns and References

- Executed-prose tests: `evals/shared/tests/finalise-6c-head-read.test.mjs` (`headCheck()`, `run()`, `ghStub` from `shared/resources/tests/lib/executed-prose.mjs`, `makeConsumerRoot` from `evals/shared/lib/consumer-root.mjs`).
- Refuse-rather-than-guess reader: `shared/resources/gate-open-count.js`.
- Background gate form: `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1347`–`1360`; outcome classes: `shared/resources/fast-gate-outcome.sh`.
- Newest gate: `newest_numbered` (`shared/resources/newest-numbered.sh`), as at `skills/finalise/SKILL.md:2963`.
- Inside `shared/resources/`, cite a sibling by bare filename (`see gate-open-count.js`), never by its `shared/resources/` path.

## Testing Approach

- All new tests use `t.after` to remove their temp directories (`scripts/test-tmpdir.mjs` rejects a new leaking prefix).
- Set `FINALISE_PR_READ_DELAY=0` in every test that exercises a failing read.
- Run mutations one at a time and record each red run in the QA report (success criterion 11).
- Run suites through `npm run test:remote`, never locally.
