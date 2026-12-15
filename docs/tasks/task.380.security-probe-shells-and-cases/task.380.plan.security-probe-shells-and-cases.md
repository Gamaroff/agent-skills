---
id: task.380.plan
title: "Implementation Plan: Security probe runs the shells and cases its targets need"
type: plan
task-ref: task.380.security-probe-shells-and-cases.md
---

# Implementation Plan: Security probe runs the shells and cases its targets need

> Requirements and success criteria: [task.380.security-probe-shells-and-cases.md](task.380.security-probe-shells-and-cases.md)

## Overview

There are four independent changes. The deferral matcher learns the engine's `@<shell>` id suffix.
The engine gains `--shells` and an opt-in `--sandbox repo`. Two prompts
and Step 3b.1 gain a sink-mismatch route. Edit `shared/resources/` sources only, then run
`npm run bundle`.

## Phase-by-Phase Implementation Guide

### Phase 1: One case-id grammar

**File:** `shared/resources/finalise-deferral-match.js`

```js
// before (:83)
const CASE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// after
const BASE_ID = "[A-Za-z0-9][A-Za-z0-9._-]*";
// A shell-form case run is named `<id>@<shell>` by security-probe.mjs (the
// `reproduced`/`overblocked` maps); security-probe-plan.mjs `caseFor` strips the same suffix.
const CASE_ID_RE = new RegExp(`^${BASE_ID}(?:@[a-z][a-z0-9]*)?$`);
function splitCaseId(id) {
  const at = id.lastIndexOf("@");
  return at < 0 ? { base: id, leg: null } : { base: id.slice(0, at), leg: id.slice(at + 1) };
}
```

- `parseArgs` (`:172`): the usage text becomes "an id of letters, digits, '.', '_' or '-', optionally
  followed by '@<shell>'". The test at `finalise-deferral-match.test.mjs:250` checks only the exit code.
- `recordCandidates(text, id)` (`:270`). Inside the `forEach`, after the shape checks:

  ```js
  const { base, leg } = splitCaseId(id);
  const sameCase = e.case === id || (leg !== null && e.case === base);
  if (sameCase) { out.push({ source, task: e.deferred_to, owner: e.approved_by, date: e.approved_on }); }
  else if (leg !== null && typeof e.case === "string" && splitCaseId(e.case).base === base) {
    // another leg of the same case: about a different run, neither a candidate nor a blocker
  }
  else if (Object.values(e).some((v) => countMentions(v, id) > 0)) { /* blocks, unchanged */ }
  ```

  For a base-id query (`leg === null`), behaviour is byte-identical to today. `countMentions(v, "x.y")`
  still finds `x.y` in `x.y@zsh`, because `@` is not in the lookahead class (`:261`). So a JS-form
  `x.y` is still blocked by a leg entry, as measured on 2026-12-15 (`unapproved`).
- Export `splitCaseId` beside `recordCandidates` in `module.exports`.
- `skills/finalise/SKILL.md` item 5a (`:983` onwards): after "The case id is the part of the probe's
  `key` after the first `:`", add: "A shell-form case keeps its `@<shell>` (`is-docs.apps-readme@zsh`).
  A `deferrals.json` entry naming the base id defers every leg, and one naming `<id>@<shell>` defers that
  leg only."

### Phase 2: Declared shells

**File:** `shared/resources/security-probe.mjs`

- `OPERAND_FLAGS` (`:5667`): add `"--shells": "shells"`. In `main`, after the operand loop, parse
  `opts.shells` with `parseShellsOperand(s)`:
  - split on `,`;
  - reject an empty item, a repeat, or a name not in `KNOWN_SHELLS = Object.freeze(["bash", "zsh"])`;
  - on any reject → `UsageError` (exit 2).
- `runProbeSpec` (`:2087`) takes `shells: declared = null`. Next to the existing `--fake-gh`
  form check (`:2520`), refuse `declared !== null` when the form is not
  `isShellForm || isFenceForm || isShellArgvForm`. Use the same declined-before-run shape, with the
  detail "--shells applies to the shell entry forms only (shell:, shell-fn:, shell-argv:, fence:)".
- At `:2800`:

  ```js
  const host = isShellForm || isFenceForm || isShellArgvForm ? probeShells() : null;
  const shells = host === null ? null
    : declared === null ? host : host.filter((s) => declared.includes(s));
  const shellsSkipped = host === null ? null : [
    ...(declared ?? []).filter((s) => !host.includes(s)).map((shell) => ({ shell, reason: "not-installed" })),
    ...host.filter((s) => declared !== null && !declared.includes(s)).map((shell) => ({ shell, reason: "not-declared" })),
    ...(declared === null ? KNOWN_SHELLS.filter((s) => !host.includes(s)).map((shell) => ({ shell, reason: "not-installed" })) : []),
  ];
  ```

  `shells.length === 0` → return before the case loop with
  `{ verdict: "unverifiable", reason: "no-declared-shell-installed" }`. Put it beside the
  `no-cases-executed` early return (`:2758`). Add the reason to whatever list enumerates reasons
  (`git grep -n '"no-cases-executed"' shared/resources/` to find every one).
- Add `shells_skipped: shellsSkipped` beside each `shells:` (`:3022`, `:3052`, `:3084`). Find where the
  control entry for the record is built (`git grep -n 'shells' shared/resources/security-probe.mjs`
  near the record writer, around `:5261`) and carry it there too.
- `sandbox_base: tmpdir()` goes beside `shells` in the same three places (Phase 3).
- Update the header comment block (`:1-60`) and the `probeShells` comment (`:1684`) to name `--shells`.

### Phase 3: Opt-in repository-local sandbox

**File:** `shared/resources/security-probe.mjs` (opt-in per control; the default stays `tmpdir()`)

- `OPERAND_FLAGS`: `"--sandbox": "sandbox"`. `main` accepts `tmp` or `repo`; any other value is a
  `UsageError`.
- In `runProbeSpec`, before `:2764`:

  ```js
  function sandboxParent(mode, repoRoot) {
    if (mode !== "repo") return tmpdir();
    const r = spawnSync("git", ["-C", repoRoot, "rev-parse", "--git-path", "security-probe"],
      { encoding: "utf8" });
    if (r.status !== 0 || !r.stdout.trim()) {
      throw new UsageError("--sandbox repo needs a git repository at --repo-root");
    }
    const base = resolve(repoRoot, r.stdout.trim());
    mkdirSync(base, { recursive: true });
    return base;
  }
  const parent = sandboxParent(sandbox, repoRoot);
  const sandboxRoot = mkdtempSync(join(parent, "security-probe-"));
  ```

  `--git-path` prints a path relative to the cwd of the git command, and `-C` sets that cwd, so
  resolve against `repoRoot`. On a linked worktree it prints an absolute path under the main
  repository's `.git/worktrees/<name>/`. Check that once by hand.
- Fail before any sandbox exists, so a refusal leaves nothing behind. Use the existing
  declined-before-run / exit-2 path that `--fake-gh` uses (`:2520`).
- The JS child's `sandboxEnv` takes `TMPDIR` from `process.env` (`qa-execute-snippets.mjs:4524`).
  Pass `bindings: { TMPDIR: parent }` at the JS spawn (`:2899`) when `sandbox === "repo"`, so a
  target that calls `os.tmpdir()` sees the repo-local base too.
- `sandbox_base: parent` beside `shells` in every result shape and in the record entry.
- `skills/finalise/SKILL.md` Step 3b.1 item 2: one sentence naming `--sandbox repo` as a plan-entry
  argument, with when to use it (obs #172).

### Phase 4: Prompts and the sink-mismatch route

- `shared/resources/finalise-dod-security-prompt.md` §3 (`:212`): a `--shells bash` paragraph.
  - Use it only for `shell-fn:` and `fence:`, where the shell interprets the target, and only when
    every real caller runs it under bash. The entry's `why` says which caller. Name the evidence: the
    shebang alone is not evidence for a sourced library.
  - Never use it for `shell:` or `shell-argv:`, where the zsh leg is the caller test.
  - `--sandbox repo`: only for a target that refuses ephemeral paths (`observation-log.js` is the
    case in point). Name the cost: the fixture then sits in the git directory.
- Same file, §4 (`:345`): two additions.
  - A legitimate case refused with an ephemeral-workspace reason (`ephemeral-workspace`, "inside a
    temporary directory") is an environment finding. Say so instead of grading it.
  - The grading answer shape gains `sink_mismatch: {key, why, sink}`. `why` must say what the function
    does with its input and why the case cannot reach it (the task 325 example: `isDocsPath` never
    opens or decodes a name, so `path.encoded-traversal` cannot reach it).
- `skills/finalise/SKILL.md` Step 3b.1 item 3 (`:927`):
  - after "Merge each returned severity…", add: a probe answered `sink_mismatch` is not graded.
    Re-dispatch once for the corrected **whole** plan with that entry under the named sink, run it
    through item 2, and let its result replace the first, exactly as item 5 does. A probe that the
    re-run still reproduces is graded like any other.
  - Record each mismatch in the DoD under Probe Results.
- Item 7 (`:1036`): append "; legs skipped: {shell} ({reason}) per control" when any
  `shells_skipped` is non-empty.
- `shared/resources/probe-boundary-rule.md`:
  - §4 (after `:255`): one sentence, "When a corpus case reproduces, first ask whether it could reach
    the function's real use of the input; one that cannot is a sink mismatch, to be re-probed under
    the sink that fits, not a finding."
  - §5 (`:271`): a bullet each for `--shells` and for the plan runner's sandbox location.

Inside `shared/resources/`, cite a sibling by bare filename, never by the `shared/resources/` literal
(the CLAUDE.md bundling rule).

### Phase 5: Bundle

`npm run bundle`, then `npm run bundle:check`. Commit the regenerated `references/` copies.

## Key Patterns and References

- `caseFor` (`security-probe-plan.mjs:289`) is the existing leg strip. Keep `splitCaseId`'s rule
  identical (`lastIndexOf("@")`, same as `/@[^@]*$/`).
- The `--fake-gh` form check (`security-probe.mjs:2520`) is the pattern for a form-restricted flag.
- `removeSandbox` (`security-probe.mjs:2991`) already cleans per run. The git-path directory itself
  is left in place, empty.
- `ephemeralReason` is exported by `observation-log.js` (`:1860`). Use it in the sandbox fixture
  rather than restating its patterns.

## Testing Approach

- Matcher: extend `finalise-deferral-match.test.mjs` with its existing `fixture()`, `record()`,
  `entry()` and `run()` helpers. One test per § 9 row.
- Engine: in `security-probe.test.mjs`, find an existing `shell-fn:` fixture (`git grep -n 'shell-fn:'
  shared/resources/tests/security-probe.test.mjs`) and reuse it with `--shells bash`. Skip the zsh
  assertions with `t.skip` when `probeShells()` lacks zsh. CI has zsh, so they run there.
- Producer → consumer and sandbox: new `security-probe-sandbox.test.mjs`.
  - Build a throwaway git repo (`git init`, one fixture lib, one plan) with `mkdtempSync` under the
    repo-local `.security-probe-test-tmp/`, never under `os.tmpdir()`. Under `/tmp`, `--git-path`
    would resolve under `/tmp` too, and the sandbox case would fail for the reason obs #172 exists.
  - Add `.security-probe-test-tmp/` to `.gitignore` beside `.observation-log-test-tmp/`.
  - Remove the repo in `t.after`.
  - The producer → consumer half runs `security-probe-plan.mjs` with `process.execPath`.
- Obs #212 replay: query the eight task 369 leg ids against
  `docs/tasks/task.369.colab-agent-cli-choice/deferrals.json` (read-only, from the tree).
- Run the § 8 mutation table by hand once, and record each red test in the QA report.
- `npm run test:remote`, then again with `CI=true`.
