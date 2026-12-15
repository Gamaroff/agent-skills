---
id: task.380
title: "Security probe runs the shells and cases its targets need"
type: task
description: "Make /finalise's security probe judge a target under the conditions it really meets: deferrals accept the engine's @shell case ids, a control can declare the shells it runs under, a control whose target refuses /tmp can ask for a repository-local sandbox, and a reproduction that cannot reach the function's real use of its input is re-planned under the right sink."
tags: [security-probe, finalise, deferral-match, probe-boundary-rule, observation]
category: testing
status: planned
priority: Medium
risk_level: medium
created: 2026-12-15
updated: 2026-12-15
assignee:
estimated_effort_hours: 16
github_issue: 1095
---

# Security probe runs the shells and cases its targets need

**Status:** Planned
**GitHub Issue**: [#1095](https://github.com/Gamaroff/agent-skills/issues/1095)

---

## 1. Overview

`/finalise` Step 3b.1 runs the security agent's probe plan through `security-probe-plan.mjs`, which calls
`security-probe.mjs` once per control. Four observations show the run judging targets under conditions
they never meet, and the deferral step refusing the ids the engine itself writes. This task makes the
pieces agree.

**Scope**:

- The deferral matcher accepts the engine's `<id>@<shell>` case ids (obs #212).
- A probe-plan control can declare the shells its target runs under (obs #213).
- A control whose target refuses ephemeral paths can ask for its sandbox in a repository-local,
  untracked directory instead of under `/tmp` (obs #172). `/tmp` stays the default.
- A reproduced corpus case that cannot reach the function's real use of its input is re-planned under
  the right sink, not graded as a finding (obs #187, the part task 329 left).

**Key deliverables**:

1. `finalise-deferral-match.js` reads one case-id grammar with the engine, held by a test that feeds the
   engine's real output to the matcher.
2. `security-probe.mjs --shells <list>` for the shell entry forms, with the skipped legs in the result.
3. `security-probe.mjs --sandbox repo`, which builds the sandbox under the git directory and records where.
4. A sink-mismatch route in the finalise security prompt and Step 3b.1 item 3.

**Expected outcome**: a /finalise run on a bash-only shell library, or on an engine that refuses
ephemeral paths, reports only findings that the target can actually meet, and any leg it does reproduce
can be deferred by its own id.

---

## 2. Motivation

### Current Problems

1. **A shell-leg probe can never be deferred (obs #212).** The engine names each shell run
   `${c.id}@${c.shell}` (`shared/resources/security-probe.mjs:3092`, the `reproduced:` map). The
   matcher's `CASE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/` (`shared/resources/finalise-deferral-match.js:83`)
   refuses `@`, so `--case is-docs.apps-readme@zsh` exits 2 with a usage error. Task 324 (2026-11-30)
   and task 369 (2026-12-14) both hit this. Each worked around it by writing base ids into
   `deferrals.json` and recorded the workaround as a deviation in its DoD
   (`task.369.dod.1.colab-agent-cli-choice.md:112`).
2. **No control can say "bash only" (obs #213).** `probeShells()` (`security-probe.mjs:1718`) returns
   `["bash", "zsh"]` whenever zsh starts, and `runProbeSpec` uses it for every shell form
   (`security-probe.mjs:2800`). Nothing in the engine's CLI (`OPERAND_FLAGS`, `security-probe.mjs:5667`)
   or a plan entry can narrow it. For `shell-fn:` the function body is sourced into the shell
   (`SHELL_FN_BODY`, `security-probe.mjs:3556`), so the zsh leg runs the target under an interpreter
   it may never meet.
3. **The sandbox sits where ephemeral-path guards refuse it (obs #172).** The sandbox root is
   `mkdtempSync(join(tmpdir(), "security-probe-"))` (`security-probe.mjs:2764`), and the JS child
   inherits the engine's `TMPDIR` through `sandboxEnv` (`shared/resources/qa-execute-snippets.mjs:4524`).
   `observation-log.js` refuses `/tmp`, `/private/tmp` and `/var/tmp` (`EPHEMERAL_PATTERNS`,
   `shared/resources/observation-log.js:593`). On task 281 every legitimate case was refused for the
   sandbox's location, not the input. A re-run with `TMPDIR` inside the repository gave 10 executed,
   0 reproduced (`task.281.dod.1.observation-log-names-what-it-cannot-read.md:136`).
4. **A sink mismatch reads as a finding (obs #187).** Task 329 added the `git-name` sink and the
   routing rule (`shared/resources/finalise-dod-security-prompt.md:165`, `probe-boundary-rule.md:255`).
   Nothing yet tells the agent what to do when a corpus case reproduces that cannot reach the
   function's real use of its input. Step 3b.1 item 3's re-dispatch asks only for a `severity` per
   probe (`skills/finalise/SKILL.md:934`, "asking only for a `severity` per probe `key`"), so such a case is graded as a real finding.

### Benefits

1. A leg that reproduces can be deferred by its own id, so one leg's deferral no longer silently covers
   a leg that was never looked at.
2. A bash-only library stops producing zsh findings that have to be deferred by hand on every run.
   That habit teaches people to defer findings.
3. A target that refuses ephemeral paths is probed on its inputs, not on where the harness put them.
4. A sink mismatch costs one re-plan, not a whole task (task 325 needed task 329 to get past one).

---

## 3. Technical Background

### Current Architecture

**Case-id grammar (producer side).** A shell-form case result carries `shell`. The result's
`reproduced`, `overblocked` and `declined` lists name it `${c.id}@${c.shell}`
(`security-probe.mjs:3071`, `:3092`, `:3094`). The plan runner keys each probe `${i}:${id}`
(`shared/resources/security-probe-plan.mjs:578`). It already knows the leg grammar: `caseFor`
(`security-probe-plan.mjs:289`) strips `/@[^@]*$/` to find the case in its pool. That strip is the one
existing definition of the grammar.

**Case-id grammar (consumer side).** Step 3b.1 item 5a passes "the part of the probe's `key` after
the first `:`" as `--case` (`skills/finalise/SKILL.md:991`). `parseArgs` tests it against `CASE_ID_RE`
(`finalise-deferral-match.js:172`). `recordCandidates` (`finalise-deferral-match.js:270`) takes an
entry whose `case` equals the id as a candidate. An entry for another case that mentions the id
(`countMentions`, `finalise-deferral-match.js:255`) blocks. `decide` turns candidates that disagree on
the task into `unapproved` (`finalise-deferral-match.js:385`, "records disagree on the follow-up task").

Measured today (`command node -e` on `recordCandidates`, 2026-12-15):

| Query | Record `case` | Result today |
| --- | --- | --- |
| `x.y@zsh` (CLI) | any | exit 2, usage error |
| `x.y@zsh` (`recordCandidates` called directly) | `x.y` | `[]`, so `no-match` |
| `x.y` | `x.y@zsh` | `unapproved` ("names x.y but is for another case") |

Population read: `git ls-files '*deferrals.json'` lists three committed files (tasks 320, 324, 369).
Every `case` in them is a base id. Tasks 324 and 369 are the two leg workarounds.

**Shells.** `probeShells()` (`security-probe.mjs:1718`) is memoised and host-dependent. The engine's
own comment (`security-probe.mjs:1684-1690`) and the `runShellArgvCase` header
(`security-probe.mjs:4205`) state that for `shell:` and `shell-argv:` the shell is the CALLER and bash
the INTERPRETER (`['-c', 'bash "$1" "$2"', …]`, `security-probe.mjs:3552`). For `shell-fn:` the body is
sourced into the shell (`security-probe.mjs:3556`). For `fence:` the block is run by the shell itself
(`[...noRcFlags(shell), scriptPath]`, `security-probe.mjs:4866`). So the zsh leg means "a zsh caller"
in two forms and "zsh interprets the target" in the other two. The result already states the shells
that ran (`shells: shells ?? null`, `security-probe.mjs:3084`). CI installs zsh
(`.github/workflows/test.yml:40-46`).

Obs #213's motivating incident is fixed. Task 339 put `[ -z "${ZSH_VERSION:-}" ] || emulate -L sh`
into `is_docs` (`docs/examples/ci/github-actions/classify-changes.sh:77`,
`docs/examples/ci/bitbucket-pipelines/classify-changes.sh:47`), and its DoD run reproduced 0 of 81
(`task.339.dod.1.security.run.json`, `totals`). What remains is the mechanism gap: no control can
declare its shells.

**Sandbox location.** The plan runner spawns the engine with no `env` option
(`security-probe-plan.mjs:502-519`), so the engine inherits the caller's `TMPDIR`. Node's
`os.tmpdir()` honours `TMPDIR` (checked: `TMPDIR=/home/x command node -e 'console.log(require("os").tmpdir())'`
prints `/home/x`). The sandbox is removed in a `finally` (`removeSandbox(sandboxRoot)`,
`security-probe.mjs:2991`). Two existing mechanisms read a run where every input was refused:
`uniformFailure` (`security-probe.mjs:1895`) and the `rejects-every-input` reason
(`computeVerdict`, `security-probe.mjs:1866`). Neither covers task 281:

- `uniformFailure` returns null for the JS form (no child stderr) and needs every hostile case
  *accepted*.
- `rejects-every-input` names the closed allow-list rule (task 370, `security-probe.mjs:5126`), which
  points at the wrong cause.

`git rev-parse --git-path security-probe` gives a directory inside the git directory. Git never
tracks it, it needs no `.gitignore` entry in a consumer repository, and no `EPHEMERAL_PATTERNS` entry
matches it.

**Sink choice.** Done by task 329 (obs #187's own Improvement says so):
`finalise-dod-security-prompt.md:161-169` routes a name compared against patterns to `git-name`, and
`probe-boundary-rule.md:255` states the `isDocsPath` case. Not done: a triage rule for a reproduced
corpus case.

### Target Architecture

- **One case-id grammar.** A case id is `<base>` or `<base>@<leg>`. `<base>` is today's
  `CASE_ID_RE`, and `<leg>` is `[a-z][a-z0-9]*`. The matcher accepts it on `--case`, and
  `recordCandidates` reads it as follows:
  - a record entry whose `case` equals the full id is a candidate (that leg only);
  - for a leg id, an entry whose `case` equals the base is also a candidate, so a base-id deferral
    covers every leg. That is how all three committed `deferrals.json` files already read;
  - an entry naming a *different* leg of the same base is neither a candidate nor a blocker;
  - a base-id query (a JS-form case) is still blocked by an entry naming one of its legs, as today.

  The grammar is defined once, in the matcher. `caseFor`'s strip and the matcher are held equal by a
  test that feeds a real `security-probe-plan.mjs` run's keys to the matcher.
- **Declared shells.** `security-probe.mjs --shells <comma list>` is accepted for the `shell:`,
  `shell-fn:`, `shell-argv:` and `fence:` forms, and refused (exit 2) for the others or for a name
  outside `bash`, `zsh`. With it, the run uses the declared shells that the host has. The result adds
  `shells_skipped: [{shell, reason}]`, where `reason` is `not-declared` or `not-installed`. Without
  it, behaviour is unchanged (`not-installed` is then the only reason that can appear). The flag is
  not in `OWNED_FLAGS` (`security-probe-plan.mjs:90`), so it passes through a plan entry's `argv`
  untouched. The security prompt tells the agent to use it only where zsh would *interpret* the
  target (`shell-fn:`, `fence:`) and the target only ever runs under bash. The `shell:` and
  `shell-argv:` zsh leg tests a zsh caller and stays (narrowed from obs #213's remedy; see Clarifications).
- **Repository-local sandbox, opt-in per control.** `security-probe.mjs --sandbox repo`, a new
  operand flag, resolves `git -C <repo-root> rev-parse --git-path security-probe` to an absolute
  path, creates it, and uses it in place of `tmpdir()` for the sandbox root
  (`security-probe.mjs:2764`). It also sets `TMPDIR` there for the JS child's `sandboxEnv`. When git
  cannot answer, the flag exits 2: the target was declared as one that refuses `/tmp`, so a silent
  fallback to `/tmp` would make the run vacuous. The default (no flag, or `--sandbox tmp`) is
  today's `/tmp`. The engine result gains `sandbox_base`, so a record says where its fixtures lived.
  The flag is not in `OWNED_FLAGS`, so a plan entry carries it in `argv`. The QA skills' direct runs
  get it too.
  - **Why not unconditional** (narrowed from obs #172's "set `TMPDIR` repo-local"): it would turn
    other guards' legitimate cases vacuous. Inside the git directory, any target that refuses a `.git`
    path (`roadmap-tick.js`, "inside a .git directory", held by `roadmap-tick.test.mjs:1449`;
    `ci-tree-equivalence.js:128`) would refuse its legitimate fixtures. It would also put `.git/hooks`
    and `.git/config` a few `../` away from every hostile traversal case: the escape sentinel reports
    a write, it does not prevent one.
  - The finalise security prompt tells the agent to set `--sandbox repo` only for a target that
    refuses ephemeral paths. It also states that a legitimate case refused for an ephemeral-workspace
    reason is an environment finding, to be re-run with the flag.
- **Sink-mismatch route.** The grading re-dispatch in Step 3b.1 item 3 may answer, per probe `key`,
  `sink_mismatch: {key, why, sink}` instead of a severity. `why` says how the case cannot reach the
  function's real use of its input, and `sink` names the sink that fits. `/finalise` then re-dispatches
  once for the corrected **whole** plan, as item 5 does for a refusal, and re-runs. A mismatch is never
  a dismissal: the re-run's result replaces the first, and a case that still reproduces under the named
  sink is a finding. `probe-boundary-rule.md` §4 gains the same triage sentence for the QA skills that
  read it.

### Important Clarifications

- **Obs #213's remedy is narrowed** to keep a decision the engine documents and its tests hold: for
  `shell:`/`shell-argv:` the zsh leg is the caller test. `git grep -n 'probeShells' -- '*.test.*'`
  finds the suites that assert a run under every shell `probeShells()` returns. The default does not
  change, so they hold unchanged. The shebang auto-skip that obs #213 offers as an alternative is not
  taken. A sourced library's shebang does not say which shell sources it: `resolve-platform.sh` is
  sourced into zsh by the Bash tool.
- **Obs #212's either/or.** The observation offers "accept `@<shell>` exactly" or "strip the leg in
  item 5a". This task takes both readings at once: an exact leg covers one leg and a base id covers
  all. Nothing that works today breaks. The decision tests hold: `finalise-deferral-match.test.mjs:250`
  asserts `bad id!` exits 2, and it still does. No test asserts that `@` is refused
  (`git grep -n '@' -- shared/resources/tests/finalise-deferral-match*.test.mjs` returns nothing).
- **Obs #187 is mostly done.** Only the triage route above is in scope.
- The `references/` copies of every `shared/resources/` file named here are regenerated by
  `npm run bundle`; edit the sources only.

---

## 4. Scope

### In Scope

✅ `finalise-deferral-match.js`: the leg grammar on `--case` and in `recordCandidates`.
✅ `security-probe.mjs`: `--shells`, `shells_skipped`, `--sandbox repo`, `sandbox_base`.
✅ `.gitignore`: the repo-local scratch base for the new sandbox test.
✅ `skills/finalise/SKILL.md` Step 3b.1 items 3 and 5a, `finalise-dod-security-prompt.md` §2–§4, and `probe-boundary-rule.md` §4–§5.
✅ Tests in `shared/resources/tests/` for each behaviour, and `npm run bundle`.

### Out of Scope

❌ Making the repository-local sandbox the default (see Target Architecture, "Why not unconditional").
❌ Reading a target's shebang to pick shells automatically (see Clarifications).
❌ Rewriting the committed `deferrals.json` files. They keep working as they are.
❌ The closed allow-list work (tasks 370 and 371, both accepted).

---

## 5. Breaking Changes

None. Each change is additive:

- `--case` accepts ids it used to refuse with exit 2. Every id it accepted before reads as before.
- A base-id deferral now also matches the leg ids of that case. Before, those ids could not be
  queried at all, so no previous answer changes.
- `--shells` is a new optional flag. `shells_skipped` and `sandbox_base` are new result fields.
  `readRecord` accepts an entry by `validControl` (`security-probe.mjs:5322`), which checks only
  `executed`, `reproduced`, `verdict` and `ran_at`, so extra fields pass. One caveat: `controlKey`
  (`security-probe.mjs:5053`) does not include `--shells`. Two runs of one entry with different
  shells are therefore one control, and the latest wins. That is the same rule as a re-run today.
- The sandbox moves only for a control that passes `--sandbox repo`.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.380.plan.security-probe-shells-and-cases.md](task.380.plan.security-probe-shells-and-cases.md)

### Phase 1: One case-id grammar (obs #212)

**Risk**: Medium. The matcher decides whether a FAIL becomes a deferral.
**Files**: `shared/resources/finalise-deferral-match.js`, `shared/resources/tests/finalise-deferral-match.test.mjs`, `skills/finalise/SKILL.md`

- [ ] Widen `CASE_ID_RE` to `<base>(@<leg>)?` and export a `splitCaseId(id)` → `{base, leg}`. The usage message names the `@<shell>` suffix.
- [ ] `recordCandidates`: for a leg id, an entry whose `case` is the base is a candidate. An entry naming another leg of the same base is neither a candidate nor a blocker. A base-id query keeps today's blocking.
- [ ] Item 5a in `skills/finalise/SKILL.md`: the case id keeps its `@<shell>`. A deferral of the base id covers every leg, and a deferral of `<id>@<shell>` covers that leg only.
- [ ] Tests for every row of the § 9 table, plus the producer-to-consumer test (§ 8).

### Phase 2: Declared shells (obs #213)

**Risk**: Medium. It touches the engine's shell dispatch.
**Files**: `shared/resources/security-probe.mjs`, `shared/resources/tests/security-probe.test.mjs`

- [ ] Add `--shells` to `OPERAND_FLAGS`. Parse a comma list. Exit 2 on an empty list, an unknown name, a repeat, or a non-shell entry form (same refusal shape as `--fake-gh` on a JS entry, `security-probe.mjs:2520`).
- [ ] `runProbeSpec` takes `shells`. It intersects the declared list with `probeShells()` and builds `shells_skipped`.
- [ ] Add `shells_skipped` beside `shells` in all three result shapes (`security-probe.mjs:3022`, `:3052`, `:3084`), and fold it into the run record.
- [ ] A declared list that leaves no shell on the host → `unverifiable` with `no-declared-shell-installed`, never `engages`.

### Phase 3: Opt-in repository-local sandbox (obs #172)

**Risk**: Medium. An opted-in control's fixtures sit inside the repository's git directory.
**Files**: `shared/resources/security-probe.mjs`, `shared/resources/tests/security-probe-sandbox.test.mjs` (new), `.gitignore`

- [ ] Add `--sandbox <tmp|repo>` to `OPERAND_FLAGS`. Any other value exits 2.
- [ ] With `repo`, resolve `git rev-parse --git-path security-probe` against `--repo-root`, make it absolute, and `mkdirSync(…, {recursive: true})`. Use it as the `mkdtempSync` parent and as `TMPDIR` for `sandboxEnv`. If git fails, exit 2 with `--sandbox repo needs a git repository at --repo-root`.
- [ ] Add `sandbox_base` to every result shape and to the record entry.
- [ ] Item 2 of Step 3b.1 names the flag and when the plan sets it.

### Phase 4: Prompts and the sink-mismatch route (obs #172, #187, #213)

**Risk**: Low. Prose and one Step 3b.1 branch.
**Files**: `shared/resources/finalise-dod-security-prompt.md`, `shared/resources/probe-boundary-rule.md`, `skills/finalise/SKILL.md`

- [ ] Prompt §3: when to set `--shells bash` (only `shell-fn:`/`fence:` targets that only ever run under bash, with the reason in the plan entry's `why`), and that the DoD's Probe Results line names skipped legs. When to set `--sandbox repo`: only for a target that refuses ephemeral paths.
- [ ] Prompt §4: a legitimate case refused for an ephemeral-workspace reason is an environment finding, to be re-planned with `--sandbox repo`. The grading answer may be `sink_mismatch: {key, why, sink}` for a corpus case that cannot reach the function's real use of its input.
- [ ] `skills/finalise/SKILL.md` Step 3b.1 item 3: on a `sink_mismatch` answer, re-dispatch once for the corrected whole plan, run it through item 2, and let it replace the first result. Item 7's line names skipped legs from `shells_skipped`.
- [ ] `probe-boundary-rule.md` §4: the triage sentence. §5: `--sandbox repo` (and what it costs) and `--shells`.

### Phase 5: Bundle and validate

**Risk**: Low.

- [ ] `npm run bundle`, then `npm run bundle:check`.
- [ ] `python skills/create-skill/scripts/quick_validate.py skills/finalise` and `npm run generate-catalog` if a description changed.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `shared/resources/finalise-deferral-match.js`: leg grammar (Phase 1)
2. `shared/resources/security-probe.mjs`: `--shells`, `shells_skipped`, `--sandbox`, `sandbox_base` (Phases 2–3)
3. `.gitignore`: `.security-probe-test-tmp/`, the new test's repo-local scratch base (precedent: `.observation-log-test-tmp/`, whose comment says why it must not sit under an ephemeral path)

### Files to Modify (Tests)

4. `shared/resources/tests/finalise-deferral-match.test.mjs`
5. `shared/resources/tests/security-probe.test.mjs`
6. `shared/resources/tests/security-probe-sandbox.test.mjs` (new; `shared/resources/tests/` is already in the `package.json` test globs)

Contract tests checked for pinned text that Phase 4 rewrites:
`git grep -n 'asking only for a\|OWNED_FLAGS\|shells' -- evals/shared/tests/finalise-dod-prompt-contract.test.mjs evals/shared/tests/probes-executed-population.test.mjs tests/shared-script-literals.test.js`
returns one unrelated hit (`finalise-dod-prompt-contract.test.mjs:1465`, about Step 3e). No test pins
the item 3 sentence today. Re-run the grep after Phase 4.

### Files to Modify (Documentation)

7. `skills/finalise/SKILL.md`: Step 3b.1 items 2, 3, 5a and 7
8. `shared/resources/finalise-dod-security-prompt.md`: §3, §4
9. `shared/resources/probe-boundary-rule.md`: §4, §5

### Generated (by `npm run bundle`, never edited by hand)

10. `skills/{finalise,qa-task,qa-story,review-security}/references/` copies of the files above that each skill bundles

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

- **Matcher** (`finalise-deferral-match.test.mjs`): every row of the § 9 grammar table, through the CLI (`run([...])`), not by calling `CASE_ID_RE` directly.
- **Engine** (`security-probe.test.mjs`): a `shell-fn:` fixture library run with `--shells bash` and with no flag. Assert `shells`, `shells_skipped`, the ids in `cases`, and `executed` = cases × shells run. `--shells` on a JS entry, `--shells fish`, `--shells ''` and `--shells bash,bash` exit 2.
- Command: `npm run test:remote` (LAN server), per the project rules.

### Integration Tests

- **Producer → consumer** (obs #212's principle): run `security-probe-plan.mjs` on a one-entry plan
  over a `shell-fn:` fixture whose hostile case is accepted. For every probe `key`, strip `<i>:` and
  run `finalise-deferral-match.js --case <id>` against a `deferrals.json` naming the base id.
  Assert exit 0 `matched` for each, and that at least one id carries `@`. Non-vacuity: the fixture
  must reproduce at least one case, or the test fails rather than passing on zero ids.
- **Sandbox** (obs #172): a JS fixture export that calls `observation-log.js`'s exported
  `ephemeralReason` on its input's directory and refuses on a hit. Its legitimate case is a path
  inside the fixture directory.
  - **The fixture repository must not itself sit under `/tmp`.** If it did, `--git-path` would
    resolve under `/tmp` and the test would fail for the reason obs #172 exists. Create it with
    `mkdtempSync` under the repo-local `.security-probe-test-tmp/` (gitignored) and remove it in
    `t.after`.
  - **Control first** (calibrate on the known failure): run without `--sandbox` (default `/tmp`).
    The legitimate case must read `rejected`.
  - **Then** run with `--sandbox repo`. The case must read `accepted`, and `sandbox_base` must sit
    under the fixture repository's `git rev-parse --git-path security-probe`.
  - `--sandbox repo` with a `--repo-root` that is not a git repository exits 2.

### Second layer stands alone

The base-id coverage and the exact-leg match are two routes to `matched`. The test for an exact leg
uses a record that names **only** `x.y@zsh`, so the base-id route cannot be what matched it. The
"other leg does not block" test uses a record that names only `x.y@bash`.

### Mutations (each must turn a named test red)

| Mutation | Test that goes red |
| --- | --- |
| Restore today's `CASE_ID_RE` | producer → consumer; every leg row |
| Drop the base-id candidate rule | `x.y@zsh` vs record `x.y` → `matched` |
| Let another leg block | `x.y@zsh` vs record `x.y@bash` → `no-match` |
| Ignore `--shells` in `runProbeSpec` | `--shells bash` run asserts no `@zsh` id |
| Ignore `--sandbox repo` (keep `tmpdir()`) | sandbox case with the flag → `accepted` |

### Performance Tests

Not applicable. A `--shells bash` run executes fewer cases, and no timing claim is made.

---

## 9. Success Criteria

### Functional

Every outcome below is the branch the named phase adds or keeps.

- [ ] `--case x.y@zsh`, record `x.y` → exit 0, `matched` (Phase 1, base-id candidate rule).
- [ ] `--case x.y@zsh`, record only `x.y@zsh` → exit 0, `matched` (Phase 1, full-id candidate).
- [ ] `--case x.y@zsh`, record only `x.y@bash` → exit 1, `no-match` (Phase 1, another leg is neither a candidate nor a blocker).
- [ ] `--case x.y`, record only `x.y@zsh` → exit 1, `unapproved` (today's blocking, kept by Phase 1).
- [ ] `--case x.y@zsh`, records `x.y` → task.5 and `x.y@zsh` → task.6 → exit 1, `unapproved` (the existing disagreement rule in `decide`, reached through Phase 1's two candidates).
- [ ] `--case` values `x.y@`, `x.y@ZSH`, `x.y@a@b` and `bad id!` → exit 2.
- [ ] The obs #212 incident replays as fixed. The eight leg ids task 369's DoD names
  (`shell-exec.{grep-only-matching,find-or-operator,plain-read,git-status-read}@{bash,zsh}`,
  `task.369.dod.1.colab-agent-cli-choice.md:112`) are queried against that task's committed
  `deferrals.json` with `--approver "Lorien Gamaroff"`. Each gives exit 0, `matched` (Phase 1,
  base-id candidate rule). On develop at 7a6a97d2b each exits 2.
- [ ] The producer → consumer test passes: every id a real plan run emits is accepted by `--case`.
- [ ] `shell-fn:` with `--shells bash` on a host with zsh: `shells: ["bash"]`, `shells_skipped: [{shell: "zsh", reason: "not-declared"}]`, no `@zsh` id anywhere in the result (Phase 2).
- [ ] No `--shells`: `shells` equals `probeShells()` and every existing `security-probe.test.mjs` test passes unchanged.
- [ ] With `--sandbox repo`, the ephemeral-guard fixture's legitimate case is `accepted`. The default-sandbox control is `rejected` (Phase 3).
- [ ] Every engine result and record entry carries `sandbox_base`. With no `--sandbox`, it is under `os.tmpdir()`, as today.

### Performance

- [ ] A `--shells bash` run's `executed` equals its case count, not twice it. The count is read from the result.
- [ ] No new spawn per case: `git rev-parse` runs once per engine run, and only with `--sandbox repo`.

### Code Quality

- [ ] `npm run test:remote` is green, and green again with `CI=true`.
- [ ] `npm run bundle:check` is clean.
- [ ] `python skills/create-skill/scripts/quick_validate.py skills/finalise` passes.
- [ ] Each mutation in § 8 is run once and turns its named test red. Each is recorded in the QA report.

### Migration

- [ ] Step 3b.1 item 5a states the grammar and that a base-id deferral covers every leg, so the task 324 and 369 workaround is now the documented rule.
- [ ] `CHANGELOG.md` names task 380 under the finalise and security-probe entries.

---

## 10. Risk Assessment

### High Risk Areas

1. **A base-id deferral now covers a leg nobody looked at.**
   - Probability: Medium. Impact: High: a zsh-only finding could be deferred under a bash-era decision.
   - Mitigation: each `deferred_probes[]` entry carries the queried `id` and `key` (Step 3b.1 item 5a), so the DoD shows which leg a deferral covered. Item 5a says a base id covers every leg and an exact leg covers one, so an owner who wants one leg writes `@<shell>`.
   - Rollback: revert Phase 1. Leg ids go back to exit 2, a FAIL that is visible.

### Medium Risk Areas

1. **An opted-in sandbox sits beside `.git/hooks` and `.git/config`.** A hostile traversal case that
   escapes the sandbox under `--sandbox repo` lands in the git directory, not in `/tmp`. The escape
   sentinel reports the write but does not prevent it.
   - Mitigation: the flag is opt-in and the prompt limits it to targets that refuse ephemeral paths.
     An escape is already a FAIL (Step 3b.1 item 4). Re-run task 281's committed plan with the flag
     and compare with its record.
   - Rollback: revert Phase 3. The flag disappears, and `/tmp` was the default all along.
2. **`--shells bash` used to hide a real zsh caller defect.**
   - Mitigation: the prompt limits it to `shell-fn:`/`fence:`, with a stated reason in the plan, and the DoD names every skipped leg.
3. **The sink-mismatch route used to dismiss a finding.**
   - Mitigation: a mismatch only triggers a re-plan, and the re-run's result replaces the first. A case still reproduced under the named sink is a finding.

### Low Risk Areas

1. A leftover `security-probe` directory under the git directory after a crash. Git ignores it, and `removeSandbox` already cleans per run.
2. `references/` copies drifting: `npm run bundle:check` catches it.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: a /finalise run defers a probe it should not, or a `--sandbox repo` run writes into the git directory.
- **Steps**: `git revert` the merge commit, then `npm run bundle` and `npm run test:remote`.
- **Validation**: `--case x.y@zsh` exits 2 again, and `--sandbox` is an unknown argument again.

### Partial Rollback (1-2 hours)

- Each phase is its own revertible unit. Phase 1 (matcher), Phase 2 (`--shells`) and Phase 3 (sandbox) do not depend on one another, and Phase 4's prose is reverted with the phase it describes.

### Forward Fix (< 4 hours)

- A wrong `shells_skipped` reason or a missing `sandbox_base`: fix forward. Neither changes a verdict.

### Rollback Triggers

- **Critical**: a deferral matches a case whose record does not name its base id or its exact leg. Any change in the three committed `deferrals.json` answers.
- **Non-critical**: wording in the prompts. A fallback reason that reads wrongly.

---

## Change Log

<!-- change-log-start -->

| Date | Version | Description | Author |
| ---- | ------- | ----------- | ------ |
| 2026-12-15 | 1.0 | Initial draft — cut from observations #172, #187, #212, #213 | create-task |

<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1: One case-id grammar
- [ ] Phase 2: Declared shells
- [ ] Phase 3: Repository-local sandbox
- [ ] Phase 4: Prompts and the sink-mismatch route
- [ ] Phase 5: Bundle and validate

## References

- Observation #172 — Security probe runner builds fixtures under /tmp, which an ephemeral-path guard refuses
- Observation #187 — A name classifier was probed under the path sink, so the DoD stopped on cases that cannot reach it
- Observation #212 — Deferral matcher rejects the @shell case ids the probe engine emits
- Observation #213 — Security probe always runs a zsh leg on bash-only targets
- Task 329 (`git-name` sink), task 339 (`is_docs` under zsh), task 370 (closed allow-lists)

## Notes

- QA report: `task.380.qa.{N}.security-probe-shells-and-cases.md`; bugs: `task.380.bug.{N}.{name}.md`; gate: `task.380.gate.{N}.security-probe-shells-and-cases.yml`, all in this directory.
- **Open question for the author**: obs #172 can be read as "always build the sandbox repo-local". This task makes it opt-in per control (`--sandbox repo`), because the unconditional form would make `.git`-refusing guards vacuous and put the git directory within reach of every escape (Target Architecture). Confirm opt-in, or choose unconditional (and accept those two costs).
- **Open question for the author**: obs #212 offered exact-leg matching *or* stripping the leg. This task does both: an exact leg covers one leg, and a base id covers every leg (Risk 1). Confirm, or choose exact-leg only, in which case the committed base-id `deferrals.json` files would stop covering their leg ids.
