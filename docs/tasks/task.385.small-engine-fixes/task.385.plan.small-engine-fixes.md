---
id: task.385.plan
title: "Implementation Plan: Small engine fixes: config flow lists, body files, bundler, selector, base diff, obs-log quoting"
type: plan
task-ref: task.385.small-engine-fixes.md
---

# Implementation Plan: Small engine fixes

> Requirements and success criteria: [task.385.small-engine-fixes.md](task.385.small-engine-fixes.md)

## Overview

There are six independent phases, and each one is a single commit. Edit `shared/resources/` sources only, then run `npm run bundle` and commit the regenerated `references/` copies with the source. Each phase's test must fail when that phase's fix is reverted. Record the six mutation results in the QA report.

The line numbers below are from `develop` at `7a6a97d2b`. Search by the identifier given with each one.

## Phase-by-Phase Implementation Guide

### Phase 1: read-config flow collections (obs #251)

**Files to modify:**

- `shared/resources/read-config.sh`: `_config_nested_shape_awk()` (:839) and `read_nested_config_key_strict()` (:799, shape case at :830)
- `shared/resources/tracker-access.test.sh`: a new numbered section

**Exact changes:**

Extend the awk program in `_config_nested_shape_awk` so the child's **own line** is inspected before the look-ahead. Today the child pattern `"^[[:space:]]+"c":[[:space:]]*(#.*)?$"` matches only an empty value. Add a second rule that matches a child with a value and reads the value raw:

```awk
in_block && !want && $0 ~ "^[[:space:]]+"c":[[:space:]]*[^[:space:]#]" {
  v = $0
  sub("^[[:space:]]+"c":[[:space:]]*", "", v)
  # raw first char, BEFORE any quote stripping: "[x]" / '[x]' are scalars
  if (v ~ /^[\[{]/) print "mapping"
  exit
}
```

- Keep the existing output word `mapping`. The strict reader's `case … mapping)` already maps it to `__MAP__`, so `read_nested_config_key_strict` needs no change.
- Echo nothing for a scalar, as today.
- An unclosed flow mapping is already caught by `_config_subset_refuses` → `__UNSUPPORTED__`, which runs before this check. Do not reorder.

Tests (`tracker-access.test.sh`, following its `for tier in python awk` pattern at :124). Call the strict reader directly. Source `read-config.sh` with `SKILLS_CONFIG_FILE` pointing at a fixture. Assert:

| Fixture (under `colab:`) | Both tiers |
| --- | --- |
| `agents: [claude, agy]` | `__MAP__` |
| `m: {a: b}` | `__MAP__` |
| `e: []` | `__MAP__` |
| `c: [a, b]  # note` | `__MAP__` |
| `block:` + `    - claude` | `__MAP__` |
| `q: "[x]"` | `[x]` |
| `s: plain` | `plain` |

Also add one end-to-end row: `access:\n  tracker: [full, manual]` must make `resolve-platform.sh` refuse on both tiers. It reads the strict reader at :141.

The rule was probed with GNU awk 5.4.1 on the laptop. It gave `mapping` for `[x, y]`, `{a: b}`, `[]` and `[a]  # n`, and nothing for `"[x]"` and `plain`. Run the test on the tier-2 hosts' awk variants too (mawk, BSD awk). The `[\[{]` bracket expression is the part most likely to differ.

**Mutation**: delete the new awk rule. The awk-tier `[a, b]`, `{a: b}` and `[]` rows go red.

### Phase 2: qa-fix PR comment body (obs #249)

**Files to modify:**

- `skills/qa-fix/SKILL.md`: the build block that ends with `printf '%s' "$TRACKER_COMMENT_BODY" > .claude/state/comment-body.md` (:1277), the "Freshness guard" fence (:1284), the "Post the comment (dual-path)" fence (:1294–1315), and the tracker block before `node … tracker-comment.js` (:1379)
- new `tests/qa-fix-pr-comment-body.test.js`, picked up by the `tests/*.test.js` glob in `package.json` `test:suite`

**Exact changes:**

1. Build block: after the existing `printf`, add the PR body file:

   ```bash
   printf '%s' "$PR_COMMENT_BODY" > .claude/state/pr-comment-body.md
   ```

   Extend the comment at :1270–1274: both bodies cross the fence as files, because the post block runs in its own shell.

2. Freshness guard: check both files.

   ```bash
   for f in .claude/state/comment-body.md .claude/state/pr-comment-body.md; do
     [ -s "$f" ] || { echo "body missing: $f — run the build block first; not posting"; exit 1; }
     grep -q "{sha}" "$f" || { echo "body stale: $f does not carry {sha} — not posting"; exit 1; }
   done
   ```

   This is the existing recipe (`references/file-write-rules.md#fresh-body-post`), widened to two files. It does not create a second mechanism.

3. Post block: read the file, not the variable. Start the fence with the same `[ -s .claude/state/pr-comment-body.md ] || { …; exit 1; }` line, so a post block run on its own also refuses. Then:

   ```bash
   tracker_call_with_retry gh pr comment "$PR_URL" --body-file .claude/state/pr-comment-body.md
   # Bitbucket:
   BB_COMMENT_PAYLOAD=$(jq -n --rawfile raw .claude/state/pr-comment-body.md '{content: {raw: $raw}}')
   ```

   Do not delete the file after posting: it is overwritten each cycle, and the freshness guard's `{sha}` check is what rejects last cycle's copy.

4. Tracker block, above the `node … tracker-comment.js` call, add one line: "The engine removes `comment-body.md` after a `posted`, `already` or journalled `deferred` outcome (`tracker-comment-contract.md` § single-use). Build every other copy before this call, and never read the file after it."

Test: extract the post fence by its heading, the same way `tests/qa-fix-step4-guard.test.js` addresses `fence:skills/qa-fix/SKILL.md#…`. Run it in a temp directory, removed in `t.after`, with a stub `gh` first on `PATH` that appends its argv to a log. Cases:

- the file is absent → exit 1, the stub is not called;
- the file is empty → exit 1, the stub is not called;
- the file is present → the stub is called once with `--body-file .claude/state/pr-comment-body.md`.

Before writing the test, check the `tests/no-consumer-names.test.js` pattern against the fixture strings.

**Mutation**: drop the `[ -s ]` line from the post fence. The absent and empty cases call the stub, and the test goes red.

### Phase 3: bundler scan scope (obs #256)

**Files to modify:** `skills/create-skill/SKILL.md`

**Exact changes:**

- Retitle `### In a \`.js\` under \`shared/resources/\`, a \`shared/resources/\` path in a comment is a dependency` (:374) so it covers any `.js`/`.mjs` the bundler reads: shared sources, and a skill's own scripts and tests.
- In § "Cite or depend" (:344), add a short paragraph on what the bundler reads, taken from `discover_needed` in `skills/create-skill/scripts/bundle_skill.py`:
  - every `*.md`, `*.js`, `*.mjs` and `*.sh` under the skill directory, at any depth, `tests/` included;
  - except `references/` and `__pycache__`, `.git`, `node_modules`;
  - and then each shared source those files reach.
- Say that a comment line counts. Cite task 372 / obs #256 as the failure.
- Safe spellings: in a comment, name the file by its bare filename. For a real runtime dependency, use the `bundle-dependency:` line.

**Trap**: do not write a real shared filename after a `shared/resources/` or `references/` prefix in this file. The bundler rewrites or follows it (obs #175 and the `UNREACHED` section's own note). Use `<file>`.

Run `npm run validate -- skills/create-skill/` and `npm run bundle:check`.

### Phase 4: select-next orphan deps (obs #182)

**Files to modify:**

- `skills/develop-next/scripts/select-next.mjs`: `lintModel()` (:622, warning at :649–652), `depSatisfied()` (:698–705), `selectNext()` (:726, dep check at :785), the `selectBatch()` path (:1859 and :1979), `registryDepBlockers()` (:1552), and `main()` (:2205)
- `evals/develop-next/unit/select-next.test.mjs`
- `skills/develop-next/references/roadmap-selection.md`: :10 and the `deps:` table row at :31

**Exact changes:**

1. Extract the per-dep rule out of `registryDepBlockers`:

   ```js
   /** "done" | "moot" | "missing" | "open" for a dependency document's status. */
   export function classifyDepStatus(status) {
     if (status === "accepted") return "done";
     if (status === null) return "missing";
     if (status === "cancelled" || status === "superseded") return "moot";
     return "open";
   }
   ```

   `registryDepBlockers` calls it and keeps its warnings word for word, so its tests do not move.

2. Parse a roadmap dep id into `{kind, n}` only for `^T(\d+)$` and `^B(\d+)$`. Any other id returns `null`, and today's path applies.

3. `depSatisfied(model, dep, opts)`:

   ```js
   const ref = orphanRef(dep.id);                     // null unless T<n>/B<n>
   if (ref && typeof opts.resolveOrphanDep === "function") {
     const status = opts.resolveOrphanDep(ref.kind, ref.n); // null: no row / no doc
     if (status !== null && classifyDepStatus(status) === "open") return false;
   }
   return true; // archived out of the backlog → shipped
   ```

   This goes after the existing `idDone` and epic checks. Thread `opts` through every `depSatisfied` call: :785 in `selectNext`, and :1859 in the batch eligibility function, whose caller is `selectBatch(model, opts)`.

4. `main()`: build `resolveOrphanDep` lazily, separately from `loadRegistries`.
   - On first call, parse both registries with `parseRegistry`, index the rows by `${kind}${n}`, and read the document status with the `makeRegistryLoader` reader.
   - Memoise it.
   - Pass it to `selectNext`, `selectBatch` and the lint path.

5. `lintModel`: when a `T`/`B` dep has no row and the reader answers `open`, push an **error** that names the dep, its status and its document path: `line N: T325 dep T320 has no roadmap row and its document is planned (docs/tasks/…) — not shipped`. Every other case keeps the existing warning.

6. Docs: in `roadmap-selection.md` :10 and :31, say that an absent `T`/`B` dep is checked against the registries, and is satisfied only when its document is accepted, cancelled or superseded, or when there is no registry row.

Tests (new block near the tolerant-parsing tests, around :209):

- `deps: T320`, no T320 row, `resolveOrphanDep: () => "planned"`: the row is skipped, and the reason contains `deps unsatisfied: T320`.
- The same with `"accepted"`: selected.
- The same with `"cancelled"`: selected.
- The same with `() => null`: selected, with the "assumed shipped" warning.
- No reader: selected. This is the existing behaviour.
- `selectBatch` with the `"planned"` reader excludes the row.
- Lint with the `"planned"` reader gives one error naming T320.
- A counting reader shows zero calls when every dep has a row. Also, for each `SC9_CASES` stop, extend the assertion so a counting `resolveOrphanDep` is never called. Those fixtures use `deps: —`, so this also proves no reader runs on them.

**Mutation**: replace the new block in `depSatisfied` with `return true`. The `"planned"` case goes red.

### Phase 5: remote-tracking base (obs #248)

**Files to modify:**

- `shared/resources/develop-pipeline-step-4-create-pr.md`: the `Scope-derivation` block (:39)
- `skills/create-pr/SKILL.md`: Step 5 "Diff capture" (:242)
- `shared/resources/tests/step-4-leak-check.test.mjs`

**Exact changes** (Step 4; keep the `# Scope-derivation:` comment line, because the test finds the block by it):

```bash
SCOPE_BASE="{Q2_answer}"
git fetch --quiet origin "{Q2_answer}" 2>/dev/null || true
if git rev-parse --verify --quiet "origin/{Q2_answer}" >/dev/null; then
  SCOPE_BASE="origin/{Q2_answer}"
  echo "scope base: $SCOPE_BASE"
else
  echo "scope base: {Q2_answer} (no remote-tracking ref)"
fi
CHANGED=$( { git diff --name-only "$SCOPE_BASE...HEAD"; git diff --name-only HEAD; } | sort -u )
```

In `create-pr` Step 5, add the same resolution for `$BASE_BRANCH` and diff against `"$DIFF_BASE...HEAD"`. The `git log origin/$BASE_BRANCH..HEAD` at :285 then agrees with it.

Test: a new fixture built on the existing `fixtureRepo()`.

1. Create a bare `origin` inside the temp directory, as `shared/resources/tests/fixtures/tick-in-pr-probe-setup.sh` does.
2. Push `develop`.
3. On the remote's `develop`, add a commit under `docs/tasks/task.8.merged/`.
4. Merge it into the branch under test, so the branch holds it, and leave the local `develop` behind.
5. Run the derivation block.
6. Assert that `.claude/state/step4-scope-paths.txt` does not list `docs/tasks/task.8.merged`, and that stdout has `scope base: origin/develop`.
7. Assert that the existing no-remote fixture prints the local fallback line, and that its scope is unchanged.

**Mutation**: force `SCOPE_BASE="{Q2_answer}"`. The merged directory reappears, and the test goes red.

### Phase 6: observation-log quoting and repairs (obs #257)

**Files to modify:**

- `shared/resources/observation-log.js`: `renderObservation()` (:829, items at :845 and :847), `cmdWrite()` (:862), and the arg parser (`--skill` :1627, `--proposes-skill` :1631)
- `shared/resources/tests/observation-log.test.mjs`

**Exact changes:**

```js
for (const s of fm.skill) lines.push(`  - ${JSON.stringify(s)}`);
for (const s of fm.proposes_skill) lines.push(`  - ${JSON.stringify(s)}`);
```

In `cmdWrite`, before the `missing` check returns:

```js
const blank = [...args.skill, ...args.proposesSkill].some((s) => !String(s).trim());
if (blank) return { reason: "usage", error: "--skill / --proposes-skill value is empty", exitCode: 2 };
```

Check every other test in that file that reads written frontmatter as raw text before changing it. None was found by grepping for `"  - `, but run the file.

Round-trip test: create a temp workspace (removed in `t.after`) and `write` with `--skill "test:remote runner (lockctl)" --skill "#tag" --skill "-lead"`. Then `scan --json` and assert that `entries[0].skill` deep-equals those three strings. Then `write --skill ""` and `--skill "   "`: each gives exit 2, `reason: "usage"`, and no new file.

Repair (outside the repo, after the code lands):

```bash
source .agents/skills/observe-work/references/resolve-observation-workspace.sh || exit 1
ls "$OBS_LOG_DIR"/0201-* "$OBS_LOG_DIR"/0218-* "$OBS_LOG_DIR"/archive/0218-* 2>/dev/null
```

Edit each file's `skill:` item with the Edit tool:

- #218: `  - "test:remote runner (lockctl)"`
- #201: the value the author chooses (task § Notes, question 2)

Then run `observation-log.js scan --json` and paste the two entries' `skill` arrays into the QA report.

**Mutation**: revert the `JSON.stringify`. The `test:` value comes back as an object, and the test goes red.

## Key Patterns and References

- Two-tier config tests: `shared/resources/tracker-access.test.sh` § 2 (`for tier in python awk`).
- Running a shipped `SKILL.md` fence in a test: `tests/qa-fix-step4-guard.test.js`.
- A bare-origin git fixture: `shared/resources/tests/fixtures/tick-in-pr-probe-setup.sh`.
- The registry dep rule: `registryDepBlockers` in `select-next.mjs`. Reuse it, do not restate it.
- Lazy injected readers and the SC9 "never called" pattern: `countingLoader` in `select-next.test.mjs`.
- Body file single-use: `tracker-comment-contract.md:85`. Do not change the engine.

## Testing Approach

- Run on the LAN server: `npm run test:remote`. Before pushing, also run with `CI=true`.
- Single files: `bash shared/resources/tracker-access.test.sh`, `node --test tests/qa-fix-pr-comment-body.test.js`, `node --test evals/develop-next/unit/select-next.test.mjs`, `node --test shared/resources/tests/step-4-leak-check.test.mjs`, `node --test shared/resources/tests/observation-log.test.mjs`.
- After phases 1, 2, 5 and 6: `npm run bundle && npm run bundle:check`.
- Every temp directory a new test creates is removed in `t.after` or a `trap`. `scripts/test-tmpdir.mjs` rejects a new leaking prefix.
