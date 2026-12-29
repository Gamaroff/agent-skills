---
id: task.390.plan
title: "Implementation Plan: QA probes a boundary the way finalise will"
type: plan
task-ref: task.390.qa-probes-the-way-finalise-will.md
---

# Implementation Plan: QA probes a boundary the way finalise will

> Requirements and success criteria: [task.390.qa-probes-the-way-finalise-will.md](task.390.qa-probes-the-way-finalise-will.md)

## Overview

One new subsection in the probe rule, short pointers to it, and one added field in the record totals.
Edit `shared/resources/` sources only. If task 380 has merged, re-find each line number below.

## Phase-by-Phase Implementation Guide

### Phase 1: The case rule

Add to `shared/resources/probe-boundary-rule.md`, after §3.3 and before `## 4.`:

```markdown
### 3.4 Cases come from the contract and reach their check

This holds for every case QA or `/finalise` writes, in a cases file or inline.

- **From the contract, not the last fix.** Find the predicate's stated contract (its header, its doc
  comment, or the work item's criterion). Cross each name or form it lists with each syntax or arm it
  claims. Each case names its line as `spec_ref: "path:line"`. After a fix, build the grid again; adding
  only the spellings the fix handled confirms the fix and tests nothing else.
- **Past the earlier checks.** A refusal proves only the check that refused. Build the path, file or
  repository the case names (`fixture.files`, `--fixture-setup`), and state the intended check's refusal
  in `expected`: `stderr` is compared exactly, so an earlier check's refusal reads as reproduced. Without
  `expected`, read the case's `detail` in the `--json` output and confirm which check refused. A JS export
  that returns `false` gives no message: pick an input every earlier check accepts.
- **Vary the value the decision turns on.** `{input}` is that value. A classifier of source text takes
  the source text as input, not the file's path (task.387's first plan varied the path, with the text
  fixed in `--args-json`, and could exercise nothing).
- **Which side is unsafe.** Where `false` drops or permits something (a filter that builds a required
  list), a refused legitimate case is the unsafe one. Grade it by what then happens. A verdict can read
  `engages` with `overblocked` above 0.
```

Do not write `probes_executed` or a run-record path in this text:
`evals/shared/tests/probes-executed-population.test.mjs` treats such lines as count producers.

**Recipe test** in `shared/resources/tests/security-probe.test.mjs`. Reuse the file's existing
temporary-root helper and remove the directory in a `finally`. Entry `shell-argv:w.sh`, `--argv '["{input}"]'`,
sink `markdown-structure`:

```bash
#!/usr/bin/env bash
[ -d "$1" ] || { echo "not a directory" >&2; exit 2; }
case "$1" in :*) echo "pathspec magic" >&2; exit 2;; esac
exit 0
```

| Case | Input | `expected` | `fixture.files` | Outcome |
| --- | --- | --- | --- | --- |
| bare | `:(top)` | none | none | `rejected` (by the first check) |
| named | `:(top)` | `{exit: 2, stderr: "pathspec magic\n"}` | none | `accepted` |
| built | `:(top)` | same | `{":(top)/f": "x"}` | `rejected` |
| ok | `d` | none | `{"d/f": "x"}` | `accepted` |

Run on 2026-12-29 under bash and zsh, these gave exactly those outcomes. Assert per (id, shell) over the
shells the result reports, so the test holds on a host without zsh.

### Phase 2: Pointers

The anchor is `34-cases-come-from-the-contract-and-reach-their-check`.

1. `finalise-dod-security-prompt.md` Step 1b, extend the "Test code is not exempt by location" paragraph
   (`:69`): "So is a guard test's own classifier, a predicate that decides which files or tests a check
   covers: its `false` drops one. Where it is not importable, move it to a module and probe it (obs #270)."
2. Same file, Step 4, after **3. Plan the run**'s first paragraph, add the sentence below. Use the bare
   sibling filename: a `shared/resources/` literal here would be a bundling instruction.

   ```markdown
   Write every case by [probe-boundary-rule.md §3.4](probe-boundary-rule.md#34-cases-come-from-the-contract-and-reach-their-check).
   ```
3. Same file, severity comment on `probes[]` (`:434`): after "`low` = fail-closed", add "(where refusing is
   the safe side, §3.4)".
4. `skills/qa-task/SKILL.md` (after the §3.3 sentence, `:745`) and `skills/qa-story/SKILL.md` (`:1268`), the
   same sentence in both:

   ```markdown
   Write every case by [`references/probe-boundary-rule.md` §3.4](references/probe-boundary-rule.md#34-cases-come-from-the-contract-and-reach-their-check): from the contract, past the earlier checks.
   ```
5. `skills/finalise/SKILL.md` Step 3b.1, in its opening paragraph: one sentence with the same
   `references/probe-boundary-rule.md#34-…` link. A fragment reference bundles the file alone.

**Wiring test** in `evals/shared/tests/qa-gate-preconditions-parity.test.mjs`: add the anchor string to
`SHARED`; assert it in `taskStep3b`, `storyPhase16`, the prompt and `skills/finalise/SKILL.md`; assert the
rule file has the `### 3.4 Cases come from the contract and reach their check` heading.

### Phase 3: Totals

`shared/resources/security-probe.mjs` `totalsOf` (`:5305`):

```js
overblocked: t.overblocked + (c.overblocked ?? 0),
// seed: { executed: 0, reproduced: 0, overblocked: 0, escaped: 0 }
```

Leave `validControl` as it is, so older entry files still read.

Engine summary line (`:6040`): add `overblocked ${result.overblocked.length}` after `reproduced`.

`shared/resources/security-probe-plan.mjs` `main` (`:739`): split `out.probes` by direction.
A hostile case has `expected: "rejected"`, a legitimate one `expected: "accepted"` (`:571-574`):

```js
const probes = out.probes || [];
const over = probes.filter((p) => p.expected === "accepted").length;
// "reproduced ${probes.length - over}, overblocked ${over}, refused …"
```

`probes[]` itself does not change.

Before editing, `git grep -n "reproduced " -- '*.test.*'` for a pinned summary line.

Tests: the total and the older entry file beside the `totals.escaped` test (`security-probe.test.mjs:894`);
the plan-runner line in `read-only-agent-writes.test.mjs`, spawning the runner without `--json` over a
fixture whose export refuses a legitimate case.

### Phase 4: Bundle and validate

`npm run bundle`, `git add skills/finalise/references/probe-boundary-rule.md` (and anything else the bundler
reports as new), `npm run bundle:check`, the three `npm run validate -- skills/<skill>/` runs, CHANGELOG
under `## [Unreleased]`.

## Key Patterns and References

- `escaped` was added to totals the same way (obs #73); follow it.
- `probe-boundary-rule.md` §3.3 is the model for a case-writing rule that both QA and `/finalise` cite.

## Testing Approach

`npm run test:remote` (LAN server). Run each mutation in the task's § 8 once and note the red test in the QA
report.
