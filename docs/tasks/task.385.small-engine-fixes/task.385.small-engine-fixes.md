---
id: task.385
title: "Small engine fixes: config flow lists, body files, bundler, selector, base diff, obs-log quoting"
type: task
description: "Fix six independent small engine defects, one phase and one commit each: the awk config tier's raw flow collections, qa-fix's PR comment body lost to a consumed body file, an undocumented bundler scan scope, select-next reading a registry-open dep as shipped, the Step 4 and create-pr diffs against a stale local base, and the observation log's unquoted skill items."
tags: [read-config, tracker-comment, qa-fix, bundler, create-skill, develop-next, select-next, create-pr, develop-pipeline, observation-log, observe-work, observation]
category: refactoring
status: planned
priority: Medium
created: 2026-12-15
updated: 2026-12-15
assignee:
estimated_effort_hours: 16
github_issue: 1097
---

# Technical Task: Small engine fixes: config flow lists, body files, bundler, selector, base diff, obs-log quoting

**Status:** Planned
**GitHub Issue**: [#1097](https://github.com/Gamaroff/agent-skills/issues/1097)

---

## 1. Overview

Six small defects in six different engines, each seen in a real run and logged as an observation (observations 251, 249, 256, 182, 248 and 257). They share no code. They are one task because each is too small to carry a pipeline run of its own. Each phase is one commit, so any one fix can be reverted without the other five.

**Scope**:

- **Phase 1:** the awk tier of the strict config reader returns `__MAP__` for an unquoted flow collection, as the python tier does.
- **Phase 2:** `qa-fix` writes its PR comment body to its own file, and refuses to post when that file is missing or empty.
- **Phase 3:** `create-skill` documents that the bundler reads every skill file, tests included.
- **Phase 4:** `select-next.mjs` checks a `T`/`B` dep that has no roadmap row against the registries before reading it as shipped.
- **Phase 5:** Step 4 and `create-pr` diff against `origin/<base>`, falling back to the local branch.
- **Phase 6:** the observation-log writer quotes `skill`/`proposes_skill` items and rejects an empty `--skill`, and observations #201 and #218 are repaired.

**Key deliverables**: six commits, each with a test that fails when that commit's fix is reverted, and the two repaired observation entries.

---

## 2. Motivation

### Current Problems

1. **A list-shaped config key reads as a scalar on hosts without PyYAML** (obs #251). `read_nested_config_key_strict` promises `__MAP__` for a non-scalar child. On the awk tier it returns `[claude, agy]`, `{a: b}` and `[]` as raw text. A caller that checks only for `__MAP__` takes them as scalars. Task 369 hit this and had to add its own `[` check.
2. **A PR fix summary was posted with only its opening lines** (obs #249, bug 27, PR #1063). `qa-fix` builds `$PR_COMMENT_BODY` in one fenced block and posts it from another. Fenced blocks run in separate shells, so the post block sees an empty variable. The agent rebuilt the body from `.claude/state/comment-body.md`, which `tracker-comment.js` had already deleted after its post. Nothing failed.
3. **The bundler's scan scope is documented only for `shared/resources/`** (obs #256). A comment in `skills/review-bug/tests/review-bug.test.js` named a test by its shared path. The bundler copied that test into `skills/review-bug/references/tests/` (task 372). `create-skill/SKILL.md` frames the comment rule as one for `.js` files under `shared/resources/`, so an author of a skill test has no way to learn it applies to them too.
4. **The selector picks a task whose dependency is still `planned`** (obs #182). A roadmap `deps: T320`, where T320 had no roadmap row and was `planned` in the task registry and in its own document, gave `deps satisfied: T320`. T325 would have been built first.
5. **Step 4's staging scope widens on a stale local base** (obs #248). The scope block diffs `{Q2_answer}...HEAD`, which reads the local branch. In a worktree whose `develop` was behind `origin/develop`, the scope picked up three already-merged task directories. The Pre-flight Guard and the leak check read that scope, so a wider scope makes both pass more often than they should. `create-pr` Step 5's diff has the same shape, and there it puts merged work into the PR body.
6. **Observation-log entries lose their `skill` value** (obs #257). `renderObservation` writes each skill item unquoted, so `test:remote runner (lockctl)` parses as a mapping, and `[object Object]` is what any reader prints. `--skill ""` is written as `  - `, which parses as `{}`. Either way the entry matches no skill in a per-skill lookup, and that lookup is how an observation reaches its skill.

### Benefits

1. **One shape answer on both config tiers.** Every caller of the strict reader refuses a list on a host without PyYAML, as it already does with PyYAML.
2. **A PR comment cannot go out empty.** A missing PR body file stops the post with a message, instead of posting a lead with nothing under it.
3. **An author learns the bundler's scan scope from the skill that documents bundling,** not from a stray copy in review.
4. **An unattended `/develop-next` or `/develop-batch` run does not build a task before its open prerequisite.**
5. **The commit scope and the PR body describe this branch only,** however stale the local base is.
6. **Every observation reaches its skill,** whatever characters the skill value holds.

---

## 3. Technical Background

Every current-state name below was grepped on `develop` at `7a6a97d2b` (2026-12-15). Each one is cited as `path:line` with its identifier. Where line numbers have moved, search for the identifier.

### Phase 1: read-config strict reader, awk tier (obs #251)

**Current.** `read_nested_config_key_strict()` is at `shared/resources/read-config.sh:799`. Tier 1 (python) returns `__MAP__` for any non-scalar child (`__MAP__) echo "__MAP__"` at :812). Tier 2 has one shape check: `case "$(_config_nested_shape_awk "$parent" "$child")" in mapping)` at :830. `_config_nested_shape_awk()` is at :839, and it detects only a *block* mapping or list, from the indent of the next line. Anything else falls through to `read_nested_config_key()` (:725), which strips the quotes and prints the value.

**Measured** (scratch config, both tiers forced with `AGENT_SKILLS_CONFIG_TIER`):

| Value under `colab:` | awk tier | python tier |
| --- | --- | --- |
| `agents: [claude, agy]` | `[claude, agy]` | `__MAP__` |
| `m: {a: b}` | `{a: b}` | `__MAP__` |
| `e: []` | `[]` | `__MAP__` |
| `c: [a, b]  # note` | `[a, b]` | `__MAP__` |
| `block:` then `- claude` | `__MAP__` | `__MAP__` |
| `tracker: "[x]"` (quoted, a scalar) | `[x]` | `[x]` |

The gap is wider than the observation says: flow mappings and empty flow collections leak too, so the fix covers all unquoted flow collections. The last row is the control. A quoted `"[x]"` is a string on both tiers. The awk reader strips quotes before it prints, so the new check must read the **raw** value text, before the quotes come off, or it would refuse a legitimate scalar.

**Target.** Add a flow-collection check on tier 2 beside `_config_nested_shape_awk`, in the same function or a sibling with one home. It finds the child's raw value, drops a trailing ` #` comment, and returns `mapping` when the value opens with an unquoted `[` or `{`. The strict reader then echoes `__MAP__`. The non-strict `read_nested_config_key` stays unchanged, because `resolve-paths.sh` relies on it collapsing shapes (the comment at :805–809).

**Existing mechanisms:** `_config_nested_shape_awk` (block shapes) and `_config_subset_refuses` (file-wide `__UNSUPPORTED__`). The new check **extends** the first. It does not replace it, and it does not touch the second.

### Phase 2: qa-fix PR comment body (obs #249)

**Current.**

- `tracker-comment.js` deletes `--body-file` after a `posted`, `already` or a journalled `deferred` outcome (`CONSUMING_REASONS`, `shared/resources/tracker-comment.js:572–592`). That decision is task 284's, and the contract already documents it (`shared/resources/tracker-comment-contract.md:85`, "A body file is single-use"). It stays.
- In `skills/qa-fix/SKILL.md`, one fenced block builds `PR_COMMENT_BODY` (:1256 and :1265) and writes only `TRACKER_COMMENT_BODY` to disk (:1275–1277, `printf '%s' "$TRACKER_COMMENT_BODY" > .claude/state/comment-body.md`).
- The "Freshness guard" fence (:1284) checks that file.
- The "Post the comment (dual-path)" fence (:1294) posts `--body "$PR_COMMENT_BODY"` (:1299) from a separate shell, where that variable does not exist. The file itself says fenced blocks run as separate shells (TASK-121-BUG-2, quoted at :1343).

So the defect is a variable carried across fences, not the order of the two posts. Two parts of the seeded remedy are already in place on `develop` and are dropped:

- documenting single-use (contract :85);
- the tracker block's own guard (`[ -s .claude/state/comment-body.md ] || … exit 1`, :1341).

**Call-site population** (obs #120). `command node .agents/skills/create-task/references/call-sites.js --engine tracker-comment --json` gives **24 sites**, listed in § 7. One of them shares a body between a tracker post and a PR post: `skills/qa-fix/SKILL.md:1379`. The other 23 post only to the tracker. Each was checked by reading 25 lines before and 40 after for a PR post: `qa-story:2709` and `qa-task:2171` post their PR comments from separate bodies. They are out of scope, as § 7 records.

**Target.**

- The build block writes `PR_COMMENT_BODY` to `.claude/state/pr-comment-body.md`, in the same call that writes `comment-body.md`.
- The post block reads that file: `--body-file` for `gh`, and `jq --rawfile` for the Bitbucket payload.
- The post block refuses to post when the file is missing, empty, or lacks this cycle's `{sha}`. It reuses the "Freshness guard" recipe and does not add a second one.
- The tracker call site says, in one line, that the engine removes its body file after a successful post.

### Phase 3: bundler scan scope, documented (obs #256)

**Current.**

- `discover_needed()` seeds from every `*.md`, `*.js`, `*.mjs` and `*.sh` under the skill except `references/` (`skills/create-skill/scripts/bundle_skill.py`, the `skill_files` list in `discover_needed`, :644 onwards). A skill's `tests/` directory is scanned.
- `warn_comment_only_refs()` (:244, called at :700) already prints `⚠️ comment-only reference` for such a file.
- `tests/bundle-comment-origin.test.js` §2 (`liveSources`) already fails CI on an undeclared comment-only reference in any tracked skill `.js`/`.mjs`, tests included.
- The stray copy from task 372 is gone: `skills/review-bug/references/tests` does not exist.

So the observation's "found only by reviewing the output" was a matter of timing. CI holds the rule.

What is missing is the documentation. In `skills/create-skill/SKILL.md`:

- The heading at :374 scopes the comment rule to "a `.js` under `shared/resources/`".
- § "Cite or depend" (:344) never lists which files the bundler reads.

**Target.** Documentation only.

- Widen the heading at :374 to cover a skill's own scripts and tests.
- Add a short "what the bundler reads" list to § "Cite or depend": `SKILL.md`, the skill's `.md`/`.js`/`.mjs`/`.sh` files at any depth (tests included), everything except `references/`. Say that a comment counts.
- Give the safe spellings: a bare filename, or the `bundle-dependency:` line for a real runtime dependency.

**Narrowed.** The seed's alternatives are not taken:

- "skip comments in test files" or "do not scan `tests/`": these would reverse task 119's design, where a comment-only path is followed and *declared* with `bundle-dependency:`. Under them a real runtime dependency named from a test would no longer bundle.
- "flag a `references/tests/` copy": redundant with the CI guard above.

### Phase 4: select-next, a dep with no roadmap row (obs #182)

**Current.**

- `depSatisfied()` (`skills/develop-next/scripts/select-next.mjs:698`) ends `return true; // archived out of the backlog → shipped` (:704).
- `lintModel()` (:622) warns `dep … not in the current backlog — assumed shipped/archived` (:649–652).
- `selectBatch()` (:1979) uses the same `depSatisfied` (:1859), so `develop-batch` has the same gap.
- The registries are read only through the injected, lazy `opts.loadRegistries`, at exactly one point: after every deliberate stop has returned (the comment block at :855–868). Four SC9 tests pin "loader never called" for those stops (`evals/develop-next/unit/select-next.test.mjs`, `SC9_CASES`, around :1460–1530).
- The dep-status rule already exists for registry rows: `registryDepBlockers()` (:1552). It treats `accepted` as done, `cancelled`/`superseded` as satisfied with a warning, a missing document as satisfied with a warning, and anything else as a blocker.

**Tests that hold today's decision** (obs #156):

- `tolerant: a dep not in the current backlog is assumed shipped/archived, not an error` (:209), with a story-shaped dep `99.9`;
- `roadmap-selection.md:10` and `:31`, which document "absent from the backlog → satisfied".

The remedy is **narrowed** to keep them. Only a `T<n>` or `B<n>` dep with no roadmap row is looked up, because only tasks and general bugs have registries. A story-shaped dep keeps today's behaviour. So does a run with no registry file, and so does a `T`/`B` id with no registry row.

**Target.**

- `selectNext` and `selectBatch` take a second optional, lazy reader, `opts.resolveOrphanDep(kind, n)`. It returns the referenced document's status, or `null`.
- `main()` builds it from the same `makeRegistryLoader` (:1046) and `parseRegistry` (:1361). It is **not** `loadRegistries`, so the SC9 "never called" property still holds for that loader.
- `depSatisfied` calls the reader only for a `T`/`B` dep with no row, and reads the status through a rule shared with `registryDepBlockers`. The rule is extracted once, so it has one home.
- `--lint` reports an unaccepted orphan dep as an **error**, not the "assumed shipped" warning.

### Phase 5: Step 4 and create-pr base diff (obs #248)

**Current.**

- `shared/resources/develop-pipeline-step-4-create-pr.md:39` (the `Scope-derivation` block): `git diff --name-only "{Q2_answer}...HEAD"`, which reads the local branch.
- `skills/create-pr/SKILL.md:242`: `eval git diff "$BASE_BRANCH...HEAD" $GIT_DIFF_EXCLUDES`. The same file already uses `origin/$BASE_BRANCH` at :285, for `git log origin/$BASE_BRANCH..HEAD`, so the file contradicts itself.
- Neither file runs `git fetch` (grep: no hits).
- `shared/resources/tests/step-4-leak-check.test.mjs` extracts the block by its `Scope-derivation` marker (:40) and binds `{Q2_answer}` to `develop` (:37) in a fixture with **no** `origin`. That test therefore exercises only the fallback path.

**Target.** Both sites:

1. Run `git fetch --quiet origin "<base>"`. On failure (offline, or no remote), carry on.
2. Use `origin/<base>` when `git rev-parse --verify --quiet "origin/<base>"` succeeds. Otherwise use the local `<base>`.
3. Print which ref was used (`scope base: origin/develop` or `scope base: develop (no remote-tracking ref)`).

A failed fetch never fails the block. Keep the `Scope-derivation` marker.

### Phase 6: observation-log skill quoting and the two repairs (obs #257)

**Current.**

- `renderObservation()` (`shared/resources/observation-log.js:829`) writes `skill` items raw (`for (const s of fm.skill) lines.push(\`  - ${s}\`)`, :845) and `proposes_skill` items raw (:847). `title`, `parked_until` and `siblings_checked` go through `JSON.stringify`.
- `cmdWrite()` (:862) requires `--title`, `--body-file` and `--siblings-checked`. It does not check that a `--skill` value is non-empty. `--skill` is pushed unchecked (`args.skill.push`, :1628).
- `renderObservation` is the only writer of the `skill:` list (:946). `set-status` does not re-render it.

**Measured** with `parseYamlSubset` from `shared/resources/yaml-subset.js`:

| Item as written | Parsed |
| --- | --- |
| `- test:remote runner (lockctl)` | `[{"test":"remote runner (lockctl)"}]` |
| `- ` (empty item) | `{}` |
| `- "test:remote runner (lockctl)"` | `["test:remote runner (lockctl)"]` |
| `- "# x"` | `["# x"]` |
| `- "-lead"` | `["-lead"]` |
| `- plain` | `["plain"]` |

So `JSON.stringify` round-trips every case the observation names.

**Tests that hold a decision here:** none of the shipped tests asserts the raw `  - name` output of the writer. The hits for `  - create-task` in `skills/create-task/tests/` are hand-written fixtures, which a quoting writer does not affect. Making `--skill` required is **not** in scope. The phase rejects only an empty or whitespace-only *value*.

**The two entries to repair.** They live in the observation workspace, outside the repository:

- #201 (`0201-test-remote-a-dropped-ssh-connection-leaves-a-ru.md`, `status: open`) has `skill:` with one empty item.
- #218 (`0218-lockctl-take-atomicity-test-failed-once-in-ci-pa.md`, `status: "actioned"`, resolved 2026-12-15) has the unquoted `test:remote runner (lockctl)`. It is in the active directory today, but a later sweep may move it to `archive/`, so the repair looks in both.

The repair is a hand edit of each file's `skill:` item to the quoted form. Neither is parked by this task.

### Important Clarifications

- The six phases share no code and can land in any order. They are one task for pipeline economy only. One phase is one commit, so each phase can be reverted on its own.
- Phases 1, 2, 5 and 6 edit files in `shared/resources/` that have bundled copies under `skills/*/references/`. Edit the source and run `npm run bundle`. Never edit a `references/` copy, because the next bundle run reverts it.
- Phase 3 edits `skills/create-skill/SKILL.md`. The bundler rewrites a real shared-path literal written in a skill file (obs #175). Illustrate with a placeholder such as `<file>`, as that file already does.

---

## 4. Scope

### In Scope

✅ **Phase 1**: the tier-2 flow-collection check in the strict reader, plus two-tier tests.
✅ **Phase 2**: the `qa-fix` PR body file, its guard, and a one-line note at the tracker call site.
✅ **Phase 3**: `create-skill/SKILL.md`, the bundler scan scope and the comment rule.
✅ **Phase 4**: the orphan `T`/`B` dep lookup in `select-next.mjs`, lint as an error, and the `roadmap-selection.md` sweep.
✅ **Phase 5**: the remote-tracking base in Step 4's scope block and in `create-pr` Step 5's diff.
✅ **Phase 6**: quoting in `renderObservation`, the empty-`--skill` refusal, a round-trip test, and the hand repair of #201 and #218.

### Out of Scope

❌ **The non-strict `read_nested_config_key`**. It deliberately collapses shapes for `resolve-paths.sh`.
❌ **Changing the single-use body file in `tracker-comment.js`**. That is task 284's decision, and its tests hold it.
❌ **The other 23 `tracker-comment` call sites**. None of them reuses its body for a PR post (§ 3, Phase 2).
❌ **Bundler behaviour changes** (skipping comments or `tests/`). Rejected in § 3, Phase 3.
❌ **Story-shaped roadmap deps**. Stories have no registry to resolve against.
❌ **Whether `registryDepBlockers` should count a `closed` bug dep as done**. Today it blocks on anything but `accepted`. This is noted as an open question in § Notes, not changed.
❌ **Making `--skill` required** on `observation-log.js write`.

---

## 5. Breaking Changes

None to an API. There are three behaviour changes a consumer can see, each the fix itself:

- **Phase 1.** On the awk tier, the strict reader now returns `__MAP__` where it returned a raw `[…]`/`{…}`. A caller that read a flow list as a scalar now gets the refusal it already gets on the python tier. **Migration path:** none needed. Callers already handle `__MAP__`, because the python tier returns it.
- **Phase 4.** `select-next` can now report `deps unsatisfied: T<n>` (and `--lint` an error) for an orphan dep that the registry shows as open. Today that dep reads as satisfied. **Migration path:** add a roadmap row for the dependency, or accept it.
- **Phase 6.** `observation-log.js write --skill ""` now exits 2 with `reason: usage`, instead of writing an empty item. **Migration path:** pass a real skill name, or omit `--skill`.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.385.plan.small-engine-fixes.md](task.385.plan.small-engine-fixes.md)

### Phase 1: Strict reader returns `__MAP__` for a flow collection on the awk tier (obs #251)

**Risk Level**: Medium. Every caller of the strict reader is an access-control or config gate.

**Files**: `shared/resources/read-config.sh`, `shared/resources/tracker-access.test.sh`, the bundled `read-config.sh` copies (regenerated)

**Changes**:

- [ ] Add the raw-value flow check to the tier-2 shape detection, beside `_config_nested_shape_awk`, with one home for it.
- [ ] Return `__MAP__` from `read_nested_config_key_strict` for an unquoted `[…]`, `{…}`, `[]` or `{}` value, including one followed by a ` #` comment.
- [ ] Keep a quoted `"[x]"` or `'{x}'` a scalar.
- [ ] Add two-tier cases to `tracker-access.test.sh`: a flow list, a flow map, an empty list, a block list, and the quoted control.
- [ ] Run `npm run bundle` and commit the regenerated copies with the source.

**Dependencies**: none.

---

### Phase 2: qa-fix posts its PR comment from its own file and refuses a missing one (obs #249)

**Risk Level**: Low

**Files**: `skills/qa-fix/SKILL.md`, `tests/qa-fix-pr-comment-body.test.js` (new)

**Changes**:

- [ ] Write `PR_COMMENT_BODY` to `.claude/state/pr-comment-body.md` in the build block, in the same call that writes `comment-body.md`.
- [ ] Make the post block read that file, and stop before posting when it is missing, empty, or lacks `{sha}`.
- [ ] Add one line at the tracker call site: the engine removes `comment-body.md` after a successful post, so nothing may read it afterwards.

**Dependencies**: none.

---

### Phase 3: Document what the bundler reads (obs #256)

**Risk Level**: Low

**Files**: `skills/create-skill/SKILL.md`

**Changes**:

- [ ] Widen the heading and rule at "In a `.js` under `shared/resources/`…" to cover a skill's own scripts and tests.
- [ ] Add the "what the bundler reads" list to § "Cite or depend", saying that a comment counts.
- [ ] Give the safe spellings: a bare filename, or the `bundle-dependency:` line.
- [ ] Run `npm run validate -- skills/create-skill/`.

**Dependencies**: none.

---

### Phase 4: select-next resolves an orphan `T`/`B` dep against the registries (obs #182)

**Risk Level**: Medium. This touches the selector both loops use.

**Files**: `skills/develop-next/scripts/select-next.mjs`, `evals/develop-next/unit/select-next.test.mjs`, `skills/develop-next/references/roadmap-selection.md`

**Changes**:

- [ ] Extract the per-dep status rule from `registryDepBlockers` into one function that both paths call.
- [ ] Add `opts.resolveOrphanDep(kind, n)`, which is optional and lazy, and thread it through `selectNext` and `selectBatch`. Build it in `main()`, separately from `loadRegistries`.
- [ ] Make `depSatisfied` consult it only for a `T`/`B` dep with no roadmap row. With no reader, no registry row or no document, keep today's satisfied-with-warning answer.
- [ ] Make `--lint` report an unaccepted orphan `T`/`B` dep as an error that names the dep, its status and its document.
- [ ] Update `roadmap-selection.md:10` and `:31` to state the new rule.

**Dependencies**: none.

---

### Phase 5: Step 4 and create-pr diff against the remote-tracking base (obs #248)

**Risk Level**: Low

**Files**: `shared/resources/develop-pipeline-step-4-create-pr.md`, `skills/create-pr/SKILL.md`, `shared/resources/tests/step-4-leak-check.test.mjs`, the bundled step-4 copies (regenerated)

**Changes**:

- [ ] In the `Scope-derivation` block: fetch the base and resolve `origin/{Q2_answer}` or the local branch, without failing on a failed fetch. Diff against the resolved ref and print which ref was used.
- [ ] Do the same in `create-pr` Step 5 for `$BASE_BRANCH`, before the `git diff` at "Diff capture".
- [ ] Add a fixture with a bare `origin` whose `develop` is ahead of the local one, and assert that the scope excludes the work merged there.
- [ ] Run `npm run bundle`.

**Dependencies**: none.

---

### Phase 6: Observation-log quoting, empty `--skill` refusal, and the two repairs (obs #257)

**Risk Level**: Low

**Files**: `shared/resources/observation-log.js`, `shared/resources/tests/observation-log.test.mjs`, the bundled copies (regenerated). Outside the repository: the #201 and #218 entry files.

**Changes**:

- [ ] Serialise each `skill` and `proposes_skill` item with `JSON.stringify` in `renderObservation`.
- [ ] In `cmdWrite`, reject an empty or whitespace-only `--skill` or `--proposes-skill` value with `reason: usage`, exit 2.
- [ ] Add a round-trip test: write with skill values containing `: `, `#` and a leading `-`, then `scan --json`, and assert each comes back as the same string.
- [ ] Repair #201's empty item and #218's unquoted item by hand, looking in the active directory and in `archive/`.
- [ ] Run `npm run bundle`.

**Dependencies**: the #201 skill value needs the author's answer (§ Notes).

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/read-config.sh` - Phase 1: the tier-2 flow-collection check
2. ✅ `skills/qa-fix/SKILL.md` - Phase 2: the PR body file, its guard, and the call-site note
3. ✅ `skills/create-skill/SKILL.md` - Phase 3: the bundler scan scope
4. ✅ `skills/develop-next/scripts/select-next.mjs` - Phase 4: the orphan dep lookup and the lint error
5. ✅ `shared/resources/develop-pipeline-step-4-create-pr.md` - Phase 5: the remote-tracking base in `Scope-derivation`
6. ✅ `skills/create-pr/SKILL.md` - Phase 5: the remote-tracking base in Step 5's diff
7. ✅ `shared/resources/observation-log.js` - Phase 6: quoting and the empty `--skill` refusal
8. ✅ `skills/*/references/{read-config.sh,develop-pipeline-step-4-create-pr.md,observation-log.js}` - regenerated by `npm run bundle`, never hand-edited

### Files to Modify (Tests)

9. ✅ `shared/resources/tracker-access.test.sh` - Phase 1: the two-tier shape cases
10. ✅ `tests/qa-fix-pr-comment-body.test.js` (new, picked up by the `tests/*.test.js` glob) - Phase 2
11. ✅ `evals/develop-next/unit/select-next.test.mjs` - Phase 4
12. ✅ `shared/resources/tests/step-4-leak-check.test.mjs` - Phase 5
13. ✅ `shared/resources/tests/observation-log.test.mjs` - Phase 6

### Files to Modify (Documentation)

14. ✅ `skills/develop-next/references/roadmap-selection.md` - Phase 4: the `:10` and `:31` rule text
15. ✅ `CHANGELOG.md` - one entry per phase, under Unreleased

### Outside the repository (Phase 6 repair)

16. ✅ The observation workspace's `observation-log/0201-test-remote-a-dropped-ssh-connection-leaves-a-ru.md`
17. ✅ `observation-log/0218-lockctl-take-atomicity-test-failed-once-in-ci-pa.md`, or its `archive/` copy

### `tracker-comment` call-site population (obs #120)

Command: `command node .agents/skills/create-task/references/call-sites.js --engine tracker-comment --json`, **count 24**. In scope: `skills/qa-fix/SKILL.md:1379`, the only site whose body is also posted to a PR. The other 23 are excluded, because each posts to the tracker only:

- `develop-pipeline-on-precompact.sh:586`
- `develop-pipeline-step-0-resolve-and-prepare.md:504`
- `develop-pipeline-step-2-review.md:245`, `:545` and `:569`
- `develop-pipeline-step-3-develop-loop.md:468` and `:495`
- `develop-pipeline-step-4-create-pr.md:314`
- `develop-pipeline-step-7-finalise.md:304`, `:329` and `:408`
- `tracker-comment-contract.md:63`
- `create-pr/SKILL.md:408` and `:445`
- `develop-bug-step-5-6-verify-loop.md:105`
- `finalise/SKILL.md:3210` and `:3302`
- `qa-story/SKILL.md:2709` and `qa-task/SKILL.md:2171`, whose PR comments are built separately
- `review-bug/SKILL.md:220`
- `review-story/SKILL.md:2664`
- `review-task/SKILL.md:2357` and `:2432`

---

## 8. Testing Strategy

### Unit Tests

**Scope**: one test per phase that goes red when that phase's fix is reverted.

**Actions**:

- [ ] **Phase 1**: with the tier forced to `awk` and then to `python`, the strict reader gives `__MAP__` for `[a, b]`, `{a: b}`, `[]` and `[a, b]  # c`, and for a block list. A quoted `"[x]"` stays `[x]` on both tiers.
- [ ] **Phase 2**: run the post block with the PR body file absent, then empty, then without `{sha}`. Each run exits non-zero with nothing posted. A stub `gh` on `PATH` records its calls, and the test asserts it was never called. A present file with the right body posts once.
- [ ] **Phase 4**:
  - A roadmap row `deps: T320`, with no T320 row, where the reader returns `planned`: the row is skipped with `deps unsatisfied: T320`.
  - The same with `accepted`: selected.
  - The same with `cancelled`: selected, with a warning.
  - No reader passed: today's answer and warning.
  - A story-shaped `99.9` dep: today's answer. The existing test at :209 stays green.
  - `--lint` turns the `planned` case into an error.
  - All four SC9 cases still assert that `loadRegistries` is never called, and a new assertion checks that `resolveOrphanDep` is never called when every dep has a row.
- [ ] **Phase 5**:
  - In a fixture with a bare `origin` whose `develop` holds a merged directory that the local `develop` lacks, the scope file excludes that directory, and the block prints `scope base: origin/develop`.
  - In the existing no-`origin` fixture, the block prints the local fallback and behaves as today.
- [ ] **Phase 6**:
  - Write with `--skill "test:remote runner (lockctl)"`, `--skill "#tag"` and `--skill "-lead"`, then `scan --json`. Each `skill` value is the same string.
  - `--skill ""` and `--skill "   "` exit 2 with `reason: usage`, and no file is written.

**Command**: `npm run test:remote` (the LAN server). Single files: `node --test <file>` or `bash <file>.test.sh`.

### Integration Tests

**Scope**: the bundled copies match their sources.

**Actions**:

- [ ] `npm run bundle` followed by `npm run bundle:check` is clean after phases 1, 2, 5 and 6.
- [ ] `tests/bundle-comment-origin.test.js` stays green. Phase 3's prose must not add a comment-only shared path to any `.js`.

### Contract Tests

**Scope**: the decisions the tests already hold.

**Actions**:

- [ ] The task 284 body-file deletion tests stay green. Phase 2 does not touch `tracker-comment.js`.
- [ ] The SC9 "never read" tests and the `99.9` tolerant-dep test stay green.

### Mutation proof

Revert each phase's core line on its own and confirm its test goes red:

- the flow check in phase 1;
- the `[ -s ]` guard in phase 2;
- the `resolveOrphanDep` call in phase 4;
- the `origin/` selection in phase 5;
- the `JSON.stringify` and the empty-value check in phase 6.

Record each result in the QA report.

---

## 9. Success Criteria

### Functional

- [ ] On both config tiers, `read_nested_config_key_strict` returns `__MAP__` for an unquoted flow list, flow map, empty flow collection and block list, and returns the scalar for a quoted `"[x]"` (Phase 1).
- [ ] `qa-fix` posts no PR comment when `.claude/state/pr-comment-body.md` is missing, empty or stale, and posts the full body when it is present (Phase 2).
- [ ] `select-next` reports `deps unsatisfied` for a `T`/`B` dep that has no roadmap row and whose document is not `accepted`, `cancelled` or `superseded`, in both `selectNext` and `selectBatch`. `--lint` reports it as an error. Story-shaped deps, and runs without registries, behave as today (Phase 4).
- [ ] Step 4's scope and `create-pr`'s diff use `origin/<base>` when it exists, fall back to the local branch otherwise, never fail on a failed fetch, and print which ref they used (Phase 5).
- [ ] `observation-log.js write` round-trips skill values containing `: `, `#` and a leading `-`, and rejects an empty `--skill` with `reason: usage` (Phase 6).
- [ ] `scan --json` over the observation workspace shows #201's and #218's `skill` as arrays of non-empty strings, with #218 found in the active directory or in `archive/` (Phase 6). The scan output goes in the QA report.

### Performance

- [ ] `select-next` reads no registry or document when every dep has a roadmap row. The phase 4 test asserts that `resolveOrphanDep` was not called.
- [ ] Step 4's scope block makes at most one `git fetch` per run, and a run with no remote does not fetch.

### Code Quality

- [ ] `npm run test:remote` passes, with `CI=true` set.
- [ ] Each phase has a test that goes red when that phase's fix is reverted. The six mutation results are recorded in the QA report.
- [ ] `npm run bundle:check` is clean, and no `skills/*/references/` copy was edited by hand.
- [ ] `npm run validate -- skills/create-skill/`, `npm run validate -- skills/qa-fix/`, `npm run validate -- skills/create-pr/` and `npm run validate -- skills/develop-next/` pass.
- [ ] Each phase is its own commit.

### Documentation

- [ ] `CHANGELOG.md` has one entry per phase.
- [ ] `roadmap-selection.md` states the orphan-dep rule.
- [ ] `create-skill/SKILL.md` lists what the bundler reads.

---

## 10. Risk Assessment

### High Risk Areas

**1. Phase 1 refuses a legitimate scalar on the awk tier**

- **Risk**: The awk reader strips the quotes before printing. A shape check on the stripped value would read a quoted `"[x]"` as a list and refuse a valid config.
- **Probability**: Medium
- **Impact**: Major. An access gate halts on a valid config.
- **Mitigation**: Check the raw value. The quoted control case is in the test.
- **Rollback**: Revert the phase 1 commit.

### Medium Risk Areas

**1. Phase 4 reads the registries earlier than the frontier design allows**

- **Risk**: `selectNext` reads the registries at exactly one point, after every deliberate stop. A dep lookup inside `depSatisfied` runs before a later row's stop.
- **Probability**: Low. The reader is separate from `loadRegistries` and lazy, and it is called only for an orphan `T`/`B` dep.
- **Impact**: Minor. A read is not a scan past a stop: the stops still return.
- **Mitigation**: The SC9 tests stay as they are. A new assertion covers `resolveOrphanDep`. The placement is an open question for the author (§ Notes).
- **Rollback**: Revert the phase 4 commit.

**2. Phase 5's fetch hangs or fails in an unattended run**

- **Risk**: The network is unavailable, or the remote is slow.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: A failed fetch falls through to whichever ref exists, and the block prints which one it used.
- **Rollback**: Revert the phase 5 commit.

### Low Risk Areas

**1. Phase 6 changes the bytes of new observation files**

- **Risk**: A reader that matched raw `  - name` text would miss quoted items.
- **Probability**: Low. Every reader found goes through `parseYamlSubset` (§ 3).
- **Impact**: Minor
- **Mitigation**: The round-trip test.
- **Rollback**: Revert the phase 6 commit. Already-written quoted entries still parse correctly.

**2. Phase 2 or 3 prose drifts from its block**

- **Risk**: Prose in a `SKILL.md` stops matching the code block it describes.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: Phase 2's test runs the shipped block itself, not a copy.
- **Rollback**: Revert the commit.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:

- An access or config gate halts on a valid config on a host without PyYAML (phase 1).
- `/develop-next` or `/develop-batch` stops selecting rows whose deps are all accepted (phase 4).
- Step 4's scope block exits non-zero or produces an empty scope (phase 5).

**Steps**:

1. `git revert <phase commit>` for the failing phase only. Each phase is one commit.
2. `npm run bundle` if the phase touched a shared source. Commit the regenerated copies.
3. Re-run that phase's test file.

**Verification**: the phase's test file passes, and `npm run bundle:check` is clean.

---

### Partial Rollback (1-2 hours)

**When to Use**: one phase misbehaves and the other five are sound.

**Steps**:

1. Revert that phase's commit alone. No phase depends on another.
2. Reopen its observation with `observation-log.js set-status --id <n> --status open`, so the defect stays visible.

---

### Forward Fix (< 4 hours)

**When to Use**: a missed edge case in the tests, such as another YAML flow spelling or another skill-value character, where the fix itself holds.

**Approach**: add the case to the phase's test and widen the check, in a follow-up commit.

---

### Rollback Triggers

**Critical (Immediate Rollback)**:

- A valid config refused (phase 1).
- A dependent selected before its open dependency, or a ready row never selected (phase 4).

**Non-Critical (Forward Fix)**:

- A missing message wording.
- A flow spelling not yet covered.

---

<!-- change-log-start -->
## Change Log

| Date       | Version | Description                                                                 | Author      |
| ---------- | ------- | --------------------------------------------------------------------------- | ----------- |
| 2026-12-15 | 1.0     | Initial draft — cut from observations #182, #248, #249, #251, #256, #257 | create-task |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: read-config flow collections
- [ ] Flow check and `__MAP__`
- [ ] Two-tier tests
- [ ] Bundle

### Phase 2: qa-fix PR body file
- [ ] Body file and guard
- [ ] Call-site note
- [ ] Test

### Phase 3: bundler scan scope documented
- [ ] create-skill prose

### Phase 4: select-next orphan deps
- [ ] Shared status rule
- [ ] `resolveOrphanDep`
- [ ] Lint error
- [ ] Doc sweep
- [ ] Tests

### Phase 5: remote-tracking base
- [ ] Step 4 block
- [ ] create-pr Step 5
- [ ] Remote fixture test

### Phase 6: observation-log quoting
- [ ] Quoting and refusal
- [ ] Round-trip test
- [ ] Repair #201 and #218

---

## References

- Observation #182 — select-next: a roadmap dep with no row reads as shipped though the registry says planned
- Observation #248 — Step 4 scope derivation diffs against a stale local base branch and widens the commit scope
- Observation #249 — tracker-comment.js deletes its body file, so a PR comment built from it afterwards is empty
- Observation #251 — read-config strict reader returns a flow list raw on the awk tier
- Observation #256 — Bundler copies files named by a shared/resources literal in a skill test comment
- Observation #257 — observation-log write leaves skill list items unquoted and accepts an empty --skill
- Observation review 2026-12-15, theme T13 (small engine fixes)
- Task 284 (body file single-use), task 119 (comment-only references and `bundle-dependency:`), task 369 (found #251), task 372 (found #256)

---

## Notes

### Open questions for the author

1. **Phase 4: where the registries are read.** The plan adds a separate lazy reader, `resolveOrphanDep`, that `depSatisfied` calls for an orphan `T`/`B` dep, so a selection can block on it. The alternative keeps the selector's single read point untouched: only `--lint` reports the open dependency as an error, and selection still treats the dep as satisfied. That is safer for the design, but an unattended loop that does not run `--lint` would still build the dependent first.
2. **Phase 6: #201's skill value.** The entry is about `scripts/remote-test`, a repository script, and its `siblings_checked` says "not a skill family". Which value should the repair write? `test:remote runner`, to match the #218 family, or another name?
3. **Bug deps** (out of scope, noticed). `registryDepBlockers` counts only `accepted` as done, so a registry dep on a `closed` bug blocks forever. Phase 4 reuses that rule. Should a `B` dep count `closed` as done? If yes, it is a one-line change to the shared rule, but it is a decision.

### Dropped as already done on develop (7a6a97d2b)

- #249: documenting that the body file is single-use. `tracker-comment-contract.md:85` already says so.
- #249: the claim that the tracker comment was posted before the PR comment. `qa-fix` posts the PR comment first. The loss comes from the variable being carried across fences.
- #256: the bundler warning and a guard for comment-only references in skill tests. `warn_comment_only_refs` and `tests/bundle-comment-origin.test.js` §2 already cover them.
- #256: the stray `skills/review-bug/references/tests/` copy. It is already deleted.

---

**Status:** Planned

**Next Steps**:

1. Answer the open questions, then run `/develop-task` on this document.
2. QA will create:
   - QA report: `task.385.qa.{N}.small-engine-fixes.md`
   - Bug reports (if needed): `task.385.bug.{N}.{name}.md`
   - Quality gate: `task.385.gate.{N}.small-engine-fixes.yml`
