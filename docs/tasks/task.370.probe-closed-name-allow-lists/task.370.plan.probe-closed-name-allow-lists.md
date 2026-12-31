---
id: task.370.plan
title: "Implementation Plan: Probe closed name allow-lists with their own cases"
type: plan
task-ref: task.370.probe-closed-name-allow-lists.md
---

# Implementation Plan: Probe closed name allow-lists with their own cases

> Requirements and success criteria: [task.370.probe-closed-name-allow-lists.md](task.370.probe-closed-name-allow-lists.md)

## Overview

Generalise the `url-authority` exact-host paragraph into one closed-allow-list rule, make QA keep its cases file beside its run record, and add a `cases_source` field to each control in the run record.

## Phase-by-Phase Implementation Guide

### Phase 1: One rule for closed allow-lists

**Files to modify:**
- `shared/resources/probe-boundary-rule.md`: replace the paragraph that opens *An exact-host allow-list predicate does not fit the stock `url-authority` corpus* (line 117 today) with a headed rule, for example `### A closed allow-list needs its own cases`, so it can be cited by fragment.
- `shared/resources/finalise-dod-security-prompt.md`: in step 2 (*Take the candidates from the corpus*, line 157), after the sink list, add one sentence citing `probe-boundary-rule.md#33-a-closed-allow-list-needs-its-own-cases`.
- `shared/resources/security-review-prompt.md`: it has no step 2; add the same citation beside its `shell-argv:` form (line 111).
- `skills/qa-task/SKILL.md` and `skills/qa-story/SKILL.md`: in the probe step, beside the `shell-argv:` form, cite the same fragment and add: the cases file goes beside the run record as `<stem>.qa.<N>.security.cases.json`.

**Rule text (draft):**

> A control that accepts only a fixed, enumerable set of values (a name table, an enum, an exact-host list) refuses every stock corpus's legitimate cases, because none of them is in its set. Under the corpus it scores `rejects-every-input`. That is a corpus mismatch, not a defect. Keep the sink that names what the value reaches, and supply a cases file: one legitimate case per accepted value, the sink's hostile corpus inputs, and look-alikes of the accepted values (case, whitespace, prefix and suffix variants). `tests/fixtures/probe/bitbucket-remote.cases.json` (exact hosts) and `tests/fixtures/probe/agent-names.cases.json` (a name table) are worked examples.

**Population probe** (qa-fix Step 3.5 shape): `git grep -n -i 'exact-host allow-list' -- ':(top,glob)skills/*/SKILL.md' ':(top,glob)shared/resources/*.md'`, then update or cite each hit.

### Phase 2: Record the case source

**Files to modify:**
- `shared/resources/security-probe.mjs`
  - Where the CLI resolves cases (corpus via `corpusFor(sink)`, or `--cases-file`), set `result.casesSource = { kind: "corpus", sink, count }` or `{ kind: "cases-file", path, sha256, count }`. `path` is relative to `repoRoot` when the file is inside it, else as given. Read the file once and hash the same buffer you parse, with `node:crypto` `createHash("sha256")` and lowercase hex: the same form as `security-probe-plan.mjs`'s `cases_sha256` (`resolveCasesFile`, line 187), which this hash sits beside, not replaces.
  - In `toRecordEntry` (line 5100), add `cases_source: result.casesSource ?? null` and `reason_detail: result.reasonDetail ?? null` beside `fixture_copy`, each with a comment naming task 370.
  - Leave `computeVerdict` (line 1805) unchanged: it sees only case results. Where the source is known (`runProbeSpec` after it calls `computeVerdict`, or the CLI), set `result.reasonDetail` to a sentence naming `probe-boundary-rule.md#33-a-closed-allow-list-needs-its-own-cases` when the verdict is `unverifiable`, the reason is `rejects-every-input` and the source kind is `corpus`. Keep `verdict` and `reason` unchanged.
  - `cases_source` is not part of `controlKey` (line 5023). Do not change the key.
- Readers: the one record reader is `readRecord` (line 5214). Its `validControl` ignores unknown keys. `security-probe-plan.mjs reuse` reads the plan, not the record.

### Phase 3: Prove it on task.369's control

- New fixture `tests/fixtures/probe/agent-names.cases.json`: base it on the shape of `bitbucket-remote.cases.json`, with legitimate `agy`, `claude` and `codex`, and hostile `Claude`, ` claude`, `claude;id`, `claude codex`, `../claude`, `$(id)`, an empty string, and the `shell-exec` corpus's hostile inputs.
- Commands:

```bash
command node shared/resources/security-probe.mjs --sink shell-exec \
  --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' \
  --argv '["--agent","{input}","--list-agents"]' --fake-gh tests/fixtures/fake-gh \
  --cases-file tests/fixtures/probe/agent-names.cases.json --json   # expect engages
command node shared/resources/security-probe.mjs --sink shell-exec \
  --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' \
  --argv '["--agent","{input}","--list-agents"]' --fake-gh tests/fixtures/fake-gh --json   # expect unverifiable + detail
```

- `npm run bundle`, `npm run bundle:check`, CHANGELOG entry under `## [Unreleased]`.

## Key Patterns and References

- Precedent: task.264's `url-authority` paragraph and `tests/fixtures/probe/bitbucket-remote.cases.json`.
- Finalise already commits inline cases as `<stem>.dod.<N>.security.cases.json` (`finalise-dod-security-prompt.md`, *When the corpus does not fit the control*). QA should mirror it.
- Every record field added since task.180 has a comment naming its task. Follow that in `toRecordEntry`.

## Testing Approach

- `shared/resources/tests/security-probe.test.mjs`: the four unit cases in the task's § 8, plus the integration pair above as a test that runs `bootstrap.sh` under bash only (zsh where present).
- Mutation proofs: remove `cases_source` from `toRecordEntry`; emit `detail` on every `rejects-every-input`.
- Temp directories via the shared helper, removed in `t.after`.
