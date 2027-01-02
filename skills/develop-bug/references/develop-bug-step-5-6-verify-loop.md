---
name: develop-bug-step-5-6-verify-loop
description: Steps 5–6 (verify & fix loop) for the develop-bug pipeline. Verifies the bug scenario no longer reproduces and no regressions were introduced (regression test + affected suite + review-code on the diff), writes the QA Verification record into the bug's current iteration on PASS, and on FAIL reopens the bug and runs /qa-fix with the concrete findings. Defaults to 5 cycles; reads verify_cycle_limit from the lock for owner-granted or re-entered cycles.
---

# Develop Bug Pipeline — Steps 5–6: Verify & Fix Loop

Loaded by `/develop-bug` during Steps 5–6. This is the bug-specific analogue of the shared QA loop. Because a **general** bug has no parent story/task document (and therefore no Acceptance-Criteria gate), verification is anchored on the bug itself: *does the reported failure still occur, and did the fix break anything?* — rather than on a story/task gate file.

---

## Loop Setup

Maintain a **fix cycle counter** starting at 1 (or resuming from `distinct Verify Cycle count + 1` on resume/re-entry). The default loop limit is **5 cycles**; read the active limit from the pipeline lock so owner-granted extensions (`grant-verify-cycles.sh`) and DoD-gaps re-entries (`reenter-verify-after-finalise.sh`) survive compaction and resume:

```bash
MAX_ITER=$(jq -r '.verify_cycle_limit // 5' .claude/state/develop-pipeline.lock 2>/dev/null || echo 5)
case "$MAX_ITER" in ''|*[!0-9]*) MAX_ITER=5 ;; esac
```

Without a grant or re-entry, `verify_cycle_limit` is absent and `MAX_ITER` defaults to `5` (`MAX_ITER=5`). A clean PASS on any verification exits immediately.

Each cycle = one **Verify** (5a) + one **Fix** (5b, only when Verify fails).

**The budget counts verifies, and the loop always ends on one (task.244).** A fix runs only when a verify will follow within `MAX_ITER`: 5b is entered only when `N < MAX_ITER`. A verify that fails at `N == MAX_ITER` goes to **Loop Limit Escalation** with its failure unfixed — a fix at that point would land on a head no verify reads. At the default budget of 5 cycles that is 5 verifies and at most 4 fixes.

**Re-entered and owner-granted cycles follow the exact same 5a/5b record steps.** Whether a cycle is 1..5, a re-entry after `/finalise --bug` DoD gaps, or an owner-granted cycle past 5, it MUST write `#### QA Verification` (`**Decision**: Reopened` on FAIL; `**Decision**: Closed (finalised in Step 7)` on PASS) on the current iteration and open `### Iteration {N+1}` with `#### Investigation` (or `#### Re-Investigation`) + `#### Fix Implementation` in the bug report. Skipping those headings causes `/finalise --bug`'s deterministic `finalise-preconditions.js bug-iterations` check to fail.

A PR exists from Step 4, so `/qa-fix` (which requires an active PR) applies cleanly in 5b.

**Under `openPr: late` there is no PR yet** (lock `open_pr: late`, `pr_url` empty). Then:

- 5a reads no CI, and records `CI: not read, no PR yet` — never a green. `/review-code` diffs `origin/{Q3_answer}...HEAD`.
- 5b passes `/qa-fix` the arguments `pr=none base={Q3_answer}`, and its fix summary goes into the Verify Cycle entry.
- A fix cycle commits and does not push (`push-policy.sh --site qa-cycle` answers `defer`).
- The `in-review` stage and the `ready-for-merge` stage are not fired here; both fire when the PR opens.

**When a verify passes**, open the PR before Step 7. The lock stays at step 5 until it is open. In order:

1. Stage the non-blocking fixes this PASS applied and note them, then commit what is left with `/commit-changes --scope {bug-directory}` (the implementation report included). The readiness script reads the commit the verify judged from the bug report's `**Verified head**`, and compares the branch with that commit merged with the base: anything else was never reviewed, unless this block noted it. Nothing about it is stored or cleared.

   ```bash
   # {applied-paths}: every file a non-blocking fix edited on this PASS; nothing when none did (task.394).
   git add -- {applied-paths} \
     && bash .agents/skills/develop-bug/references/pr-readiness.sh --record-carry \
     || { echo "HALT: the carried fixes were not recorded"; exit 1; }
   ```
2. Run the [Readiness Step](develop-pipeline-step-4-create-pr.md#readiness-step), with its table and its rule: any `reason` but `ready` stops the PR from opening. Its `untracked-files` row can hold files aside, and says when to restore them.
3. If the record's `reason` is `unreviewed-commits`, or its `merged` is `true` and its `overlap` is not empty, the verify is out of date: return to **5a** for one more cycle, whose PASS rewrites the QA Verification with its own `**Verified head**`. It counts against the budget; at `N == MAX_ITER`, escalate instead.
4. Invoke `/create-pr` as [that step](develop-pipeline-step-4-create-pr.md#invoke-create-pr) sets out, which ends by writing the lock's `pr_url`, then do its Post-PR Steps and tracker updates (`in-review`).
5. Signal `ready-for-merge` (the block in 5a's PASS path).
6. Post one summary comment on the PR, one row per Verify Cycle: write `.claude/state/comment-body.md` with the file tool, then in a later call `source .agents/skills/develop-bug/references/resolve-platform.sh || exit 1` and `tracker_write gh pr comment {PR_NUMBER} --body-file .claude/state/comment-body.md` (Bitbucket: the PR comment API, as `/create-pr` uses it). A failure is logged and does not stop the run.

### Signal the `in-qa` stage (when `TRACKER_ISSUE` is set)

Run **once**, before the first cycle — not per cycle. Branch on `TRACKER`:

```bash
# TRACKER=jira
node .agents/skills/develop-bug/references/jira-stage.js \
  --issue {TRACKER_ISSUE} --stage in-qa --json

# TRACKER=github
node .agents/skills/develop-bug/references/gh-stage.js \
  --issue {TRACKER_ISSUE} --stage in-qa --json
```

> **A bug's verify loop is a QA loop.** It has the same shape as the story/task QA loop — one entry, a bounded set of cycles, a passing exit — so it signals the same moments. This pipeline signalled none of them for a full release, purely because this file is skill-native and the shared step file moved on without it. That asymmetry bit exactly one person: the consumer who turned `in-qa` on and found it worked for stories and tasks but not bugs, with no explanation anywhere. Keep the three moments here in step with `shared/resources/develop-pipeline-step-5-6-qa-loop.md`; a parity test in `evals/shared/tests/transition-protocol-parity.test.mjs` now asserts it.

`in-qa` is **off by default**. Expect `reason: "stage-disabled"` until a project opts in — that is a success, not a warning. A consumer who wants bugs to skip these columns omits them under a `byIssueType` overlay for the bug issue type.

Log in Decisions Log: "{TRACKER} {TRACKER_ISSUE} — in-qa: {landed status / disabled / skip reason}."

---

## 5a. Verify

Run the bug-appropriate verification signals, in order. **All must pass** for a PASS verdict:

1. **Regression test** — re-run the test added in Step 3. It MUST pass now and MUST have failed on the pre-fix code (that property was established in Step 3). This is the primary "bug is gone" signal.
2. **Affected suite + lint** — run the project's lint + the test suite covering the changed files (`npx nx test <project>` / `deno test -A`, etc.). Zero failures, zero lint errors → no regressions introduced.
3. **Diff code review** — invoke `/review-code` on the fix diff (advisory mode) to surface correctness regressions the tests might miss. **A finding blocks when it is `category: bug` AND `confidence: high`** — the same predicate the QA gate uses under `CR_BLOCKING=true` (`code-review-prompt.md` § Opt-in to blocking), stated there once and referenced here rather than paraphrased. "High-confidence correctness" is the same rule in words, and it was read two ways on bug.13/14: as a confidence threshold and as a severity one (obs #68). Read the two fields.

   **A blocking finding with an unverified anchor still blocks, and is carried as unverified.** `/review-code` checks every finding's `file_line` against the tree it reviewed and records the verdict as `anchor_check` (its Step 2b). When a blocking finding's `anchor_check` is `no-such-file`, `out-of-range`, `text-mismatch` or `unparseable`, the bug is still a bug — the predicate above does not read `anchor_check` — but its location is a claim no one confirmed: write it as `(location unverified: {file_line})` in the Re-Investigation note and in the `/qa-fix` input, the same wording `/qa-task` uses for `top_issues[]`, so the fixer is never sent to a line as though it were verified (task.195).

   **Non-blocking findings on a PASS cycle** (a `bug` with `confidence: medium`/`low`, or any `cleanup`) **are applied before Step 7 in the same cycle, not carried into the fix record as open.** Apply them, re-run signals 1 and 2 on the touched suites (under `openPr: late` they stay uncommitted until **When a verify passes** step 1 stages them), and record them in the cycle entry as `Applied non-blocking: N` — the merge gate is the backstop. Skipping them because "the cycle already passed" ships a known defect with a green verify record; deferring them to a new cycle spends a full verify round on cosmetics. A finding the fixer judges *wrong* is declined in the cycle entry with a sentence, never silently dropped.

> Standard vs lite: in lite mode (`Minor`/`Trivial` + `Low`/`Medium` only — see Phase 0c), run signals 1 + 2 and skip signal 3. `Blocker`/`Critical`/`Major` bugs always run all three.

**No verify cycle waits on CI.** The PR's CI run is not a signal here: each fix cycle pushes unless `push-policy.sh` answers `defer`, CI runs in the background as information, and a pending, cancelled or environmentally failing run neither blocks nor fails a cycle. **CI green is required exactly once, on the final commit, at `/finalise`** (`/finalise --bug`, Step 7 — CI readings 1 and 2). This is the same rule as the story/task QA loop's §"CI and the QA loop" in `shared/resources/develop-pipeline-step-5-6-qa-loop.md`; this file is skill-native, so it states the rule itself. The reason is cost: on a single shared runner a per-cycle wait turns into hours, and an environmental CI failure then blocks a loop with nothing to fix.

Determine the verdict:

- **PASS** — regression test green, suite + lint green, no blocking review-code findings → go to **On PASS**.
- **FAIL** — any signal fails (bug still reproduces, a regression appeared, or a blocking correctness finding) → if `N == MAX_ITER` (or `N > MAX_ITER`), go to **Loop Limit Escalation** (the failure stays unfixed: no verify remains to read a fix); otherwise go to **5b**.

Log the cycle in the implementation report's QA Iteration History. When `N > 5` and the lock's `.verify_cycle_grants` holds a matching grant entry (the first entry whose `.limit >= N`, else the last entry's `.by`), append `(owner-granted by {owner})` to the cycle heading; if `N > 5` was reached via DoD-gaps re-entry (`verify_reentry`) with no grant entry, omit `(owner-granted by ...)` (or note `(DoD-gaps re-entry)`):

```
### Verify Cycle {N} — {YYYY-MM-DD}                         # cycles 1..5
### Verify Cycle {N} — {YYYY-MM-DD} (owner-granted by {owner})  # cycles N > 5
**Regression test**: {pass/fail}
**Suite + lint**: {pass/fail}
**Code review**: {clean / N blocking findings} · Applied non-blocking: {N, or 0} · Declined: {N, or 0}
**Fast gate**: {pass / fail — log path / n/a}
**Verdict**: {PASS / FAIL}
**Action**: {Proceeding to finalise / Running qa-fix (cycle N of MAX_ITER)}
```

**Fast gate** is written by **5b step 3a**, later in the same cycle — the entry is opened here at 5a
and completed as the cycle runs. It reads `n/a` when the cycle passed at 5a, because a passing cycle
never reaches 5b and so never runs the gate. Record it on a **pass** as well as a failure: a gate
whose result only appears when it fails is indistinguishable, in the record, from one that never ran.

If the bug has a linked tracker issue (`TRACKER_ISSUE` non-empty), post the cycle result — one call, both trackers. Skip silently when empty (most bugs have no issue):

```bash
mkdir -p .claude/state
cat > .claude/state/comment-body.md <<EOF
## 🔁 Verify Cycle {N} — {PASS / FAIL}

**Regression test**: {pass/fail}
**Suite + lint**: {pass/fail}
**Code review**: {clean / N blocking findings} · Applied non-blocking: {N, or 0} · Declined: {N, or 0}
**Action**: {Proceeding to finalise / Running qa-fix (cycle N of MAX_ITER)}
EOF

node .agents/skills/develop-bug/references/tracker-comment.js \
  --issue "${TRACKER_ISSUE}" --body-file .claude/state/comment-body.md \
  --stage qa-cycle-{N} \
  --slot verdict="{PASS / FAIL}" \
  --slot cycle="{N}" \
  --slot open_count="{the cycle's Declined count from the entry above — 0 when none}" \
  --json
```

> **`qa-cycle` reads `verdict`, `cycle` and `open_count`, and nothing else.** `verdict` is mapped by
> the engine rather than printed — `PASS` and `FAIL` become plain sentences — so pass the raw token
> here. A verdict the catalogue does not recognise renders "The results are recorded below" rather
> than defaulting to reassurance, which is the safe direction for a bug's verification comment.
>
> **`open_count` is the number of non-blocking findings this cycle declined to fix** — the `Declined`
> figure already on the cycle's report line, since a verify loop writes no gate file to count from
> (task 275, obs #84). On a `PASS` with a positive count the lead says the checks passed with that
> many minor points recorded below, instead of "found no problems"; on `FAIL`, or with 0, it renders
> as before. Always pass it, including `0`: the site must feed the slot or the bare sentence is an
> unmeasured claim.

Non-blocking. Read `reason` per [`shared/resources/tracker-comment-contract.md`](tracker-comment-contract.md).

> **This comment carries no `Fast gate` line, unlike the report entry above, and that asymmetry is
> deliberate.** The comment is a single POST made *here*, at the end of 5a; the gate runs in 5b step
> 3a, after it. A field the post can never fill would be the same defect the report-entry field was
> added to fix, inverted — a slot with no value rather than a value with no slot. The report entry
> can carry it because it is a document this cycle keeps writing to; the comment cannot because it
> is sent once. If the gate result is ever wanted on the tracker, it needs its own post from 3a, not
> a line in this one.

---

## On PASS — write the QA Verification record

Update the **bug file**: in the current `### Iteration {N}` under `## Developer Fix Cycle`, complete the **QA Verification** subsection and mark the bug ready to close (final close happens in Step 7):

```markdown
#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: {YYYY-MM-DD}
**Verified by**: develop-bug
**Verified head**: {the full output of `git rev-parse HEAD`: the commit this verify judged}

**Verification Result**: ✅ Fixed

**Notes**: Regression test `{name}` passes (failed pre-fix); affected suite + lint green;
{code-review clean / lite-mode signals only}. The reported failure no longer reproduces.

**Decision**: Closed (finalised in Step 7)
```

Add a Status History row: `| {date} | Ready for QA | develop-bug | Fix verified — bug scenario gone |`. Do **not** set status `closed` yet — Step 7 owns the close + Resolution Summary.

**Signal the `ready-for-merge` stage** (when `TRACKER_ISSUE` is set) — the gate has cleared and the PR is ready:

```bash
# TRACKER=jira
node .agents/skills/develop-bug/references/jira-stage.js \
  --issue {TRACKER_ISSUE} --stage ready-for-merge --json

# TRACKER=github
node .agents/skills/develop-bug/references/gh-stage.js \
  --issue {TRACKER_ISSUE} --stage ready-for-merge --json
```

Off by default; non-blocking; exits 0 on every documented skip. Log in Decisions Log: "{TRACKER} {TRACKER_ISSUE} — ready-for-merge: {landed status / disabled / skip reason}."

Exit the loop and proceed to Step 7.

---

## 5b. Fix (on FAIL — reopen + qa-fix)

0. **Signal the `changes-requested` stage** (when `TRACKER_ISSUE` is set), on entering the fix cycle, before `/qa-fix`:

   ```bash
   # TRACKER=jira
   node .agents/skills/develop-bug/references/jira-stage.js \
     --issue {TRACKER_ISSUE} --stage changes-requested --json

   # TRACKER=github
   node .agents/skills/develop-bug/references/gh-stage.js \
     --issue {TRACKER_ISSUE} --stage changes-requested --json
   ```

   > Fires **per cycle**, unlike `in-qa` above which fires once. `in-qa` marks a phase the card enters once; `changes-requested` marks a state it re-enters on every failed verification, and a board that shows it on cycle 1 and then goes quiet is telling the team something false. Same rule, same rationale, as the story/task QA loop.

   Off by default; non-blocking. Log per cycle: "Verify Cycle {N} — changes-requested: {landed status / disabled / skip reason}."

1. **Close the current iteration and reopen the bug**: on the current `### Iteration {N}` under `## Developer Fix Cycle`, write `#### QA Verification` with `**Verification Result**: ⚠️ Still Failing` and `**Decision**: Reopened` (every failed iteration — including re-entered and owner-granted cycles — must carry an explicit `**Decision**:` line so `finalise-preconditions.js bug-iterations` passes). Set frontmatter `status: reopened`, body `**Status:** ⚠️ Reopened`; then mirror it into the `docs/bugs/bug-registry.md` row with `node .agents/skills/develop-bug/references/registry-tick.js --bug-status --file "{bug-file}" --json` and act on its `reason` per the Step 3 callout — the row is a second copy of the status and the consumer's drift guard compares the two on every push. `/qa-fix` (item 2) then runs the same call at each of its own status writes. Append a new `### Iteration {N+1}` to the Developer Fix Cycle with a `#### Re-Investigation` subsection (note quoting the concrete failure — failing test name/output, regression, or review-code finding — never leaving the investigation subsection out on a re-entered or granted cycle). Add a Status History row.

2. **Invoke `/qa-fix`** with the bug file path, **this cycle's number as `fix_cycle={N}`**, and the concrete findings as the developer-provided fix list — `Skill(qa-fix, args="{bug-file-path} fix_cycle={N}")` (qa-fix discovers the bug, filters to `Reopened`, investigates, fixes, and writes the Fix Implementation for the new iteration — its bug-update machinery matches Step 3's section shapes). qa-fix requires the active PR, which exists.

   **`fix_cycle={N}` is not optional here.** qa-fix keys its tracker comment to the cycle
   (the cycle-scoped stage `qa-fix-{N}`) and, with no argument, derives `{N}` from the highest-numbered gate file
   with `qa-cycle.sh` — which **refuses** when the directory holds no numbered gate. This loop writes
   no gate (5a posts `qa-cycle-{N}` itself), so before task.125 every develop-bug run hit that
   refusal and the bug issue carried no `qa-fix-N` comment at all (obs #122; task.121 5c CR-1). The
   loop already knows `{N}` — it is the counter from **Loop Setup**, the same number 5a's
   `qa-cycle-{N}` stage carries — so it states it. Pass the same `{N}` as the `qa-cycle-{N}` that
   triggered this fix; the two comments then read as one round.

3. **Check for actual changes**: run `git diff --stat HEAD`. If qa-fix made **no code edits**, do NOT increment the counter — log in Issues Log, and **HALT** (the terminal HALT block's `push-held.sh --site halt` sends out what the loop held):

   "qa-fix could not address the remaining failure. Human review required. See implementation report."

3a. **Run the fast gate before committing.** Only reached when step 3 found changes — there is
   nothing to gate otherwise, and step 3's no-change path HALTs before this point. Capture to a log
   rather than streaming:

   ```bash
   FIX_LOG=".claude/state/bug-fix-gate-{N}-$(date +%s).log"
   <fastGateCommand> > "$FIX_LOG" 2>&1
   GATE_EXIT=$?
   echo "GATE_EXIT=$GATE_EXIT FIX_LOG=$FIX_LOG"
   [ "$GATE_EXIT" -eq 0 ] && rm -f "$FIX_LOG"   # a red log is never removed here
   ```

   `{N}` is this loop's fix cycle counter from **Loop Setup** — this document tracks it in prose and
   declares no shell variable, unlike the story/task QA loop's `${QA_CYCLE}`. Do not introduce one
   here just to name a log file.

   **When the gate can outlive the tool timeout, start it with `run_in_background`** and let the log
   carry the exit code: `<fastGateCommand> > "$FIX_LOG" 2>&1; echo "GATE_EXIT=$?" >> "$FIX_LOG"`.
   Mark the wait before yielding —
   `bash .agents/skills/develop-bug/references/set-waiting-on.sh "3a fast gate cycle {N}" --kind task --budget-minutes {M}`
   (`develop-pipeline-hooks.md` §"waiting_on") — and on the notification `--clear` it and read the
   result with this block, which is the background form's cleanup too:

   ```bash
   FIX_LOG="{the log the background gate wrote}"
   GATE_EXIT=$(sed -n 's/^GATE_EXIT=//p' "$FIX_LOG" | tail -1)
   echo "GATE_EXIT=${GATE_EXIT:-none} FIX_LOG=$FIX_LOG"
   grep -q '^GATE_EXIT=0$' "$FIX_LOG" && rm -f "$FIX_LOG"   # a red or unfinished log is never removed here
   ```

   **Reading the result and removing the log are separate decisions.** The removal is keyed on the
   result in the same statement, so a command that batches a read with cleanup cannot remove a red
   log (task.238, obs #41). Never write a bare `rm -f "$FIX_LOG"`.

   **Classify a non-green result before triaging it** — the same two outcomes as the story/task QA
   loop's step 0a: **not measured** (no exit code, 124/137/143, or the `test-tmpdir` wrapper's own
   report that a signal interrupted or killed the suite: re-run once, never green, never red, no
   retry attempt consumed) and **attributable red** (anything else: the triage path below).
   There is no pre-existing red: a red is never compared with the PR base (task.238). One script
   decides it, from the repository root:

   ```bash
   bash .agents/skills/develop-bug/references/fast-gate-outcome.sh \
     --log "{the gate log}" \
     --exit "{the GATE_EXIT the run printed — empty when it printed none}"
   ```

   Act on its one `GATE_OUTCOME=` line, not its exit code. A second not-measured result is an
   attributable red attempt that counts against the bound below.

   `<fastGateCommand>` is `develop.fastGateCommand` from `skills-config.yaml` — the same fast tier
   the develop loop runs (see
   [`develop-pipeline-step-3-develop-loop.md`](develop-pipeline-step-3-develop-loop.md) §"What the
   loop runs"). **`npm run ci:fast` is the suggested value, not a default that works everywhere**;
   the develop loop checks the named script resolves before its first iteration, so by the time this
   cycle runs the key has already been proven to name a real script. The slow tier stays out of this
   cycle by design; it runs once at `develop-next`'s merge gate.

   **This is a gate on the commit, not a new halt.** On an **attributable** red, do **not** commit — a red
   tree is exactly what the cycle machinery is for. Triage per the develop loop's test-failure
   triage — [`develop-pipeline-step-3-develop-loop.md`](develop-pipeline-step-3-develop-loop.md)
   §"Test Failure Triage" — feed the finding back into this cycle's fixes, and re-run the gate.

   > Named rather than numbered on purpose. The qa-fix loop this block mirrors can say "the step-3
   > pattern" unambiguously because its own sub-steps run 0/0a/1/2 — it has no local step 3. This
   > file does: 5b's step 3 is the no-change check, referenced twice in that local sense above. A
   > bare "step-3" here resolves to a `git diff --stat` HALT with no triage in it.

   **Bound this retry at 2 attempts.** After a second red gate in the same cycle, stop retrying:
   commit nothing, record the outcome in the Verify Cycle entry's **Fast gate** field (with the log
   path, which is retained on failure), and let the cycle end so the next verification in 5a decides
   the outcome. That is what actually reaches `MAX_ITER` — it counts
   *cycles*, so an unbounded inner re-run would never reach it. Do not describe `MAX_ITER` as
   bounding this retry: it does not, and a stated guarantee that is not real is worse than an
   unstated one.

   > **Why the gate sits between 3 and 4, and not after the commit.** A fix cycle pushes to the PR
   > branch, so a red commit is a red PR the reviewer sees before the next cycle repairs it — and on
   > the last cycle nothing repairs it at all. Formatting is the concrete case: `prettier --check` is
   > not in `npm test`, so a cycle could close green, push, and fail CI on a file it had just
   > rewritten. It sits *after* step 3 because gating a tree that step 3 is about to declare unchanged
   > pays a full format+test run on the one path that always HALTs.
   >
   > This is the same gate, at the same relative position, as the story/task QA loop's step 0a in
   > `shared/resources/develop-pipeline-step-5-6-qa-loop.md`. This file is skill-native rather than a
   > shared resource, which is why it did not inherit the gate when task 75 added it there —
   > `evals/shared/tests/ci-gate-parity.test.mjs` now asserts all three loop documents carry it, so
   > the next one cannot drift out silently.

4. **Commit, and push unless deferred (exclude the report)** — Step 8 owns the sole report commit:
   ```bash
   git reset HEAD -- '**/*.implementation.*.md' 2>/dev/null || true
   ```
   Invoke `/commit-changes` with `exclude={bug-prefix}.implementation.*.md,{bug-prefix}.*.implementation.*.md` (both report shapes — TASK-125-BUG-17) and message `fix({bug-prefix}): fix cycle {N} — {brief summary}`. Record the commit hash in the Verify Cycle entry. Then push, as the push policy answers (source: `references/push-policy.sh`; a record-only fix waits for the next push, Step 7's acceptance push at the latest):

   ```bash
   if [ "$(bash .agents/skills/develop-bug/references/push-policy.sh --site qa-cycle)" != defer ]; then
     git push origin HEAD
   fi
   ```

5. Increment the counter and return to **5a**. No budget test here: it was made at 5a, before this 5b was entered, so a verify always follows.

6. **Emit the Remaining Work Status block** before re-entering 5a — position line `Steps 5–6/8 — VERIFY LOOP ⏳ in progress, cycle {N}/{MAX_ITER}`. Format: [`references/develop-pipeline-remaining-work-banner.md`](develop-pipeline-remaining-work-banner.md).

---

## Loop Limit Escalation (verify failed on cycle MAX_ITER)

Write a thorough escalation entry in the Issues Log:

```
### Fix Loop Limit Reached — {YYYY-MM-DD}

The pipeline completed {MAX_ITER} verifies and {MAX_ITER - 1} qa-fix cycles without the bug scenario clearing; verify cycle {MAX_ITER}'s failure is unfixed.

**Still failing**: {failing test / regression / review finding}
**What was attempted per cycle**:
- Cycle 1: {fix applied}
- … Cycle {MAX_ITER - 1}: {fix applied}
**Likely root cause**: {assessment — e.g. the reported behaviour is a spec question,
the fix has an unaddressed dependency, or the repro is environment-specific}
**Recommended next steps**:
1. {specific action}
2. {specific action}
```

Set the report's Final Status to `Escalated`, leave the bug `reopened` (do NOT close), commit the report via `/commit-changes` (`docs({bug-prefix}): implementation report — fix loop escalation`), then HALT (the terminal HALT block's `push-held.sh --site halt` sends it out, held commits included):

```
⚠️ Bug Fix Paused — Fix Loop Limit Reached

Bug:                 {bug-prefix}
Verify cycles:       {MAX_ITER} (fix cycles: {MAX_ITER - 1})
Still failing:       {short description}
Implementation Report: {report file path}

The report contains every issue and fix attempted. Options:
1. Grant extra verify cycles and resume:
   bash .agents/skills/develop-bug/references/grant-verify-cycles.sh {bug-directory} {k} --by "<owner>" {report file path}
2. Fix the remaining failure manually, then re-run /develop-bug
3. Re-triage — the repro may reflect a spec/environment issue, not a code defect
4. Escalate to the owning team if the root cause is out of scope
```
