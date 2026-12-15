---
id: task.372.plan
title: "Implementation Plan: review-bug stale pre-pass diffs the files a bug names"
type: plan
task-ref: task.372.review-bug-stale-pre-pass-diffs-named-files.md
---

# Implementation Plan: review-bug stale pre-pass diffs the files a bug names

> Requirements and success criteria: [task.372.review-bug-stale-pre-pass-diffs-named-files.md](task.372.review-bug-stale-pre-pass-diffs-named-files.md)

## Overview

A small CommonJS engine answers "which commits changed the files this bug names since it was filed?" `review-bug` runs it before its pre-pass and hands the answer to Agent B, which reads those diffs before it falls back to reading the current code.

## Phase-by-Phase Implementation Guide

### Phase 1: `shared/resources/bug-moved-since.js`

CommonJS, same shape as `bug-doc.js` (`require.main === module` → CLI, else `module.exports`). Siblings are cited by bare filename inside `shared/resources/` (the CLAUDE.md bundling rule).

```js
const { splitFrontmatter, parseBugHeaderBlock, readBugFields } = require("./bug-doc.js");

// run(argv) → { reason, exitCode, baseline: { ref, source }, files: [...], commits: [{ sha, subject, files: [...] }] }
// reason: moved | unmoved | no-files (exit 0) · no-baseline | git-failed (exit 1) · usage (exit 2)
```

Steps inside `run`:

1. Parse `--file <bug>` (required), `--head <ref>` (default `HEAD`), `--json`. Resolve the repository top with `git rev-parse --show-toplevel` from the bug file's directory.
2. **Files.** Collect every backticked span in the body: `/`([^`\n]+)`/g`. Keep a token when `git ls-files --error-unmatch -- <token>` succeeds from the top, i.e. it is a tracked path. Drop the bug file itself and anything under the bug's own directory (its reports). De-duplicate in document order. Empty → `no-files`.
3. **Baseline.** `git log --diff-filter=A --format=%H -- <bug file>`, last line (the same idiom as `criteria-drift.js` `reportCommit`). Found → `{ ref: sha, source: "add-commit" }`. Otherwise read `created` via `readBugFields(fm, parseBugHeaderBlock(body))`. A `YYYY-MM-DD` date → `{ ref: date, source: "created-date" }`. Neither → `no-baseline`.
4. **Commits.**
   - add-commit: `git log --format=%H%x09%s <sha>..<head> -- <files...>`
   - created-date: `git log --format=%H%x09%s --since=<date> <head> -- <files...>`
   - For each sha: `git diff-tree --no-commit-id --name-only -r <sha> -- <files...>` gives the named files it touched.
   - Non-empty → `moved`, empty → `unmoved`. Any git failure → `git-failed`, with the stderr's first line in `error`.
5. Print JSON with `--json`, else one line per commit. Exit with `exitCode`.

Use `execFileSync("git", args, { cwd: top, encoding: "utf8" })`, never a shell string: tokens come from a document.

### Phase 2: review-bug wiring

`skills/review-bug/SKILL.md`, at the start of `## Phase 1.5`:

```markdown
Before dispatching, run the moved-since lookup and keep its JSON as `MOVED_SINCE`:

    command node .agents/skills/review-bug/references/bug-moved-since.js --file "{BUG_FILE}" --json

A non-zero exit is logged, and `MOVED_SINCE` becomes `unavailable: {reason}`. The pre-pass runs either way.
```

The bare `shared/resources/bug-moved-since.js` mention that makes the bundler copy it goes in the same paragraph, written as the bundled `references/` path after `npm run bundle` rewrites it (check how `references/bug-doc.js` is cited from `ensure-bug-github-issue` for the shape).

`references/review-bug-prepass-prompts.md`:

- Variables list: `{MOVED_SINCE}` is the JSON from `bug-moved-since.js`, or `unavailable: <reason>`.
- Agent B, before "Trace the reported input/behaviour…":

```
Commits that changed the named files since this bug was filed: {MOVED_SINCE}
Read these first. For each listed commit run `git show <sha> -- <file>` and decide whether it changes
the code path where Expected and Actual diverge (the failing assertion, the branch, the value).
- One does → reproduces: unlikely, found_at: "<sha> <file:line>", confidence high or medium.
- They touch other lines → say so in evidence and continue the static read below.
- None listed or unavailable → continue the static read below.
```

The `## Consumption` section stays byte-identical.

### Phase 3: bundle, docs, gate

- `npm run bundle`, then `npm run bundle:check`. Commit the generated `skills/review-bug/references/bug-moved-since.js` and any `bug-doc.js` copy the closure adds.
- `CHANGELOG.md` `[Unreleased]`: one line under Added (the engine) and one under Changed (review-bug's Agent B reads it).
- `CI=true npm run test:remote`.

## Key Patterns and References

- Exit and `reason` contract: `shared/resources/tracker-comment-contract.md` (0 success family, 1 guard, 2 usage).
- Add-commit idiom: `shared/resources/criteria-drift.js` `reportCommit`.
- Bug field reading: `shared/resources/bug-doc.js` `readBugFields`.
- Temp-dir hygiene in tests: `scripts/test-tmpdir.mjs`.

## Testing Approach

`shared/resources/tests/bug-moved-since.test.mjs` (`node:test`). A helper builds a repo in `mkdtemp`, with `git init -q`, a fixed `user.name` and `user.email` via `-c`, and commits through `execFileSync`. It is removed in `t.after(() => rmSync(dir, { recursive: true, force: true }))`. The cases are listed in the task's § 8. The two mutations to record:

1. The range `<sha>..<head>` replaced by `<head>`: the before-the-baseline control fails.
2. The `-- <files>` path filter dropped: the `unmoved` control fails.

The pinned bug.28 case runs `run(["--file", <bug.28 path>, "--head", "4d27cac3f", "--json"])` from the real repository. It asserts that `aa7fcba67` is among the commits, and skips with a message when `git cat-file -e 4d27cac3f` fails.
