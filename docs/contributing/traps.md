# Traps — things that cost time in this repository

> **Audience:** contributors and agents working *on* this repo (not consumers of the skills — their
> list is [`docs/reference/anti-patterns.md`](../reference/anti-patterns.md)).

Each entry below was learned the expensive way and re-verified at least once. They were kept in
[`.agents/handoff.md`](../../.agents/handoff.md) §5 until 2026-09-12; that file's *state* half decays
in days and discredited the *traps* half that does not, so the traps now live here and the handoff
points at this page. **Add a trap here when it has cost a session twice**, and move it to
`anti-patterns.md` only if it turns out to bite consumers too.

Every claim below carries the date or command it was measured with. Re-measure before relying on a
figure; the *shape* of each trap stays true far longer than its numbers.

### `node`, `npm` and `npx` are all shell functions — prefix every one with `command`

All three resolve to shell functions from the Claude shell snapshot
(`~/.claude/shell-snapshots/snapshot-zsh-*.sh`), and each injects **101 lines of nvm help** into the
output stream. Measured 2026-09-10: the banner appears in the captured output of `npm test`,
`npm run eval:all`, `npm run bundle` and `npx prettier --write` alike; `command npx prettier --write`
emits none.

Exit codes and human-readable output survive it — that is why this goes unnoticed — but **any
captured JSON is corrupted**, which is exactly how `select-next.mjs` output gets mangled. **Use
`command node`, `command npm`, `command npx`.** (`/usr/local/bin/node` also works but is less
portable.)

**Under an exec-wrapper, resolve the path once.** `timeout`, `xargs`, `env`, `nice` and `nohup` run
their first argument as a *program*, and `command` is a shell builtin, so `timeout 5 command node …`
fails with `timeout: failed to run command 'command'` and exit 127. Measured 2026-11-19:
`timeout 5 command node -e 1` exits 127; `NODE=$(command -v node); timeout 5 "$NODE" -e 1` exits 0.
Bind `NODE` (and `NPM`, `NPX`) once with `command -v` in the same block, then pass the resolved path
to the wrapper. Hit on task.249 and again on task.256 (obs #146).

An earlier handoff said "`npm` is fine". It is not; it was never checked.

### `.agents/skills` is a symlink to `../skills`

Not just one file — **the whole directory**. `.agents/skills/foo/…` and `skills/foo/…` are the same
file on disk; editing either edits both. Only the `skills/` path is git-tracked.
`npm install` creates it, plus `.claude/skills -> ../.agents/skills` for Claude Code (the `prepare`
script runs `scripts/link-skills.sh`), except when `CI` is set — CI's checkout must not have them,
for the reason below.

The symlink is gitignored, so **a test run in place passes on it where CI fails**: any test that
reaches `.agents/skills/…` from the repository root resolves it here and nowhere else (obs #149 —
71/71 locally, 19 red in CI). Build the test's cwd with `makeConsumerRoot()`
(`evals/shared/lib/consumer-root.mjs`), and check a local green with `npm run test:clean-checkout`,
which runs `npm test` in a clone of HEAD that has no ignored paths. `scripts/release.sh` gates on it.
Set `CLEAN_CHECKOUT_CMD="npm run ci"` for the whole CI chain.

**Never move the links aside to get a link-free tree.** Claude Code loads every project skill through
`.claude/skills -> ../.agents/skills`. Move either link and every project skill drops out of the
running session, and the skills come back only some minutes after the link is restored. On
2026-11-01 four move-asides during task.248 each emptied the skills list, and `Skill(qa-task)`
answered "Unknown skill" three minutes after a restore, stopping `/develop-task` mid-loop. The shared
`.claude/settings.json` installs `scripts/hooks/guard-skills-symlink.mjs`, a `PreToolUse` hook that
refuses a Bash command moving or removing either link (or `.agents` / `.claude`). Other agents do
not read that file, so for them this paragraph is the rule.

### Never edit `skills/*/references/` — it is generated

`shared/resources/` is the single source of truth. `.githooks/pre-commit` (the repo's
`core.hooksPath`) runs `npm run bundle` whenever `shared/resources/` or any `SKILL.md` is staged and
**re-stages the result** — so a fix applied only to a bundled copy is silently reverted. Edit the
source, then bundle. A second `npm run bundle` must be a clean no-op (it is, as of 2026-09-10).

**An untracked generated copy refuses the commit** (task.126). A copy the hook's own bundle run
creates is staged for you. A copy that was *already* untracked when you committed — what a manual
`npm run bundle` leaves behind — used to get a one-line warning while the commit went ahead without
it. Every local check then passed, because the file is on disk, and `bundle:check` failed in CI a
push later. The hook now exits 1 and names the paths. "Generated" means the copy has a source (`shared/resources/<path>`); a hand-written `references/` file has none, and stays a warning. Either `git add` them, or remove the
`shared/resources/` mention that produced them. A document you only point a reader at can be *cited*
(`references/X.md#section`) and then costs one file, not its closure: `create-skill` § Cite or depend.
`BUNDLE_PRECOMMIT_WARN=1` downgrades the refusal to the old warning. The bundler never deletes a
copy, so one a change stops reaching is yours to `git rm`; `bundle:check` reports it `UNREACHED`
until you do.

### CI check counts differ per PR — legitimately

Two of the six workflows are `paths:`-filtered:

| Workflow | Filter |
| --- | --- |
| `docs-link-check.yml` | `docs/**/*.md`, `README.md`, `AGENTS.md`, `CONTRIBUTING.md` |
| `validate.yml` | `skills/**`, `shared/resources/**`, `scripts/generate-skill-dependencies.mjs`, … |
| `test.yml`, `shellcheck.yml`, `secret-scan.yml`, `branch-policy.yml` | unfiltered |

On a PR that changes only `docs/` and `CHANGELOG.md`, the `test` check runs `npm run test:docs` in
place of `npm test`, so its green says nothing about the full suite.

A docs-only PR shows 5 checks; a skills PR shows 6. **A skipped check and a check that failed to
start look identical in `gh pr checks`** — confirm via the rollup. Note `docs-link-check` does *not*
fire on `skills/**/*.md` or `shared/resources/**/*.md`.

### `gh pr view --json mergeable` lies twice, in different ways

`UNKNOWN` means GitHub has not computed it yet — not a conflict. Re-query, or use
`git merge-tree --write-tree` for a definitive local answer. Worse: **immediately after a force-push
a 2026-09-10 session returned `MERGEABLE CLEAN` with an empty `statusCheckRollup`** — CLEAN only because no
check had registered yet. Twenty seconds later it was `UNSTABLE` with four checks `IN_PROGRESS`.
**Poll until the rollup is non-empty *and* every check has a conclusion.**

### `npm test`'s suite list is hand-maintained

The hand-maintained list is the `test:suite` script, not `test`: `test` is the per-run TMPDIR
wrapper (`node scripts/test-tmpdir.mjs -- npm run test:suite`, task 231), and adding a suite to the
wrapper line runs it outside the containment. `test:suite` is 17 `&&`-joined segments — sixteen
explicit `bash …` invocations plus one `node --test` call with an explicit list of per-skill globs
(counted 2026-10-26: `jq -r '.scripts["test:suite"]' package.json | sed 's/ && /\n/g' | awk '{print
$1}' | sort | uniq -c`). **A new `skills/*/tests/` directory runs nowhere until someone adds its
glob.** This has already silently orphaned 232 tests once.

### `ci:fast` fails en masse with unrelated errors — run `df -i /tmp` first

When hundreds of unrelated tests fail at once with `ENOSPC`, `EMFILE` or `mkdtemp` errors, check
inodes before reading a single failure: `df -i /tmp`. On 2026-10-21, `/tmp` sat at 1,048,575 of
1,048,576 inodes and `ci:fast` reported 1,576 of 6,129 tests failing, none related to the change
(obs #83). `npm test` now runs inside a per-run TMPDIR that is always removed, and
`tests/tmp-leak-ratchet.json` fails the run on a new leaking prefix (task 231). `ci:fast` and `ci`
reach it through `npm test`; a suite run any other way (`node --test <file>`, `npm run test:suite`)
is outside that containment and still leaks wherever its helpers do. Clear the leftovers with `find /tmp -maxdepth 1 -user "$USER" -mtime +1`
reviewed before you delete anything, never a blanket `rm`.

### A shell test suite must source `undefined-command-guard.sh`

A call to an undefined command in a `*.test.sh` (a helper used above its definition, a typo) prints
"command not found", returns 127, and no assertion reads it. The case is skipped and the suite stays
green. Six cases in `reenter-qa-after-finalise.test.sh` never ran this way. Wiring the guard into
every suite then found a seventh, in `tracker-access.test.sh`, that had been unasserted since
task.56: it called `pass`/`fail` in a suite that names them `ok`/`bad`. Source
`shared/resources/undefined-command-guard.sh` before the first case and call
`undefined_commands_check || FAIL=$((FAIL + 1))` before the summary. A skill's own suite sources its
bundled copy, `$SKILL/references/undefined-command-guard.sh`. `tests/shell-suite-guard.test.js`
fails on a tracked `*.test.sh` that skips either line or is missing from `npm test`. The hook needs
bash 4+, so under macOS `/bin/bash` 3.2 the guard is off.

### The `.gitignore` negation block must stay at the END of the file

The last three lines re-include `evals/**/replay/`. Those fixtures deliberately contain paths matched
by earlier rules (`*.log`, `.claude/`). A gitignore negation only overrides rules that appear
**before** it, and the directory negations must precede the file negation so git descends into
otherwise-ignored fixture dirs. Move that block and CI fails on a fresh clone while local passes.

### Do not use a next-heading lookahead to replace a markdown section

A regex like `/## Section\n[\s\S]*?(?=\n## )/` matches its terminating lookahead against a `##`
heading **inside a fenced code sample**, stops early, and leaves the tail of the old section behind —
including an unbalanced fence that makes the rest of the file render as code. It also fires on a
prose *mention* of a heading name. The Change Log engine guards this (`fencedRanges` /
`insideProtected`); one-off edit scripts do not. **Locate both boundaries, assert both, cut by
explicit line range**, then verify fence parity: `$(grep -c '^```' "$f") % 2` must be `0`.

### `invokes:` in SKILL.md frontmatter must be ONE line, and a wrong shape is silent

The skill call graph (`shared/resources/skill-dependencies.json`, consumed by the installer to
expand a profile to its closure) is generated from an `invokes:` key in each SKILL.md's frontmatter.
**Only `invokes: [a, b]` on a single line is read.** Both other spellings now throw —

```yaml
invokes:            # ← YAML block form: rejected
  - create-branch
invokes:            # ← wrapped flow form: rejected (this one shipped)
  [create-branch]
```

— but before v0.46.0 the wrapped form parsed to **zero edges with no error**, and that failure is
invisible to every check: the generator and the committed JSON agree on the empty list, so both drift
guards stay green. `develop-bug` carried nine declared callees as zero edges for a cycle, and a
`profile: pipeline` install shipped `/develop-bug` without `ensure-bug-{jira,github}-issue`.
The consumer finds out hours later, at the step whose skill is missing.

The tree-wide property is now asserted directly (*no SKILL.md declares `invokes:` and resolves to no
edges*), which is what covers the shape nobody has thought of yet. Prettier does **not** reflow a long
inline list, so nothing in the toolchain pushes you into the wrapped form — verified.

### Load-sensitive tests

A failure whose message starts `LOAD-SENSITIVE` is a timing assertion that depends on machine load.
Re-run that file alone (`command node --test <file>`) before believing it; a green alone means
re-run the gate, not investigate. A failure **without** the marker is real — do not re-run it away.
Whole-file time budgets come from `fileBudgetMs()` in the same module (default 20 s); on a slow or
busy box raise them with `TEST_FILE_BUDGET_MS`, or one suite with `{PREFIX}_FILE_BUDGET_MS`, rather
than editing a test.
The marker is built by `loadSensitive()` in the shared `spawn-budget.mjs` (task 153), and
`scripts/release.sh` prints this rule when its local test aborts. Every file that carries it:

- `evals/shared/tests/consumer-root.test.mjs`
- `shared/resources/tests/access-config-parity.test.mjs`
- `shared/resources/tests/call-sites.test.mjs`
- `shared/resources/tests/doc-id.test.mjs`
- `shared/resources/tests/finalise-fix-and-recheck.test.mjs`
- `shared/resources/tests/ci-tree-equivalence.test.mjs`
- `shared/resources/tests/migrate-doc-numbering.test.mjs`
- `shared/resources/tests/payload-heredoc-ratchet.test.mjs`
- `shared/resources/tests/qa-diminishing-returns.test.mjs`
- `shared/resources/tests/qa-execute-snippets.test.mjs`
- `shared/resources/tests/qa-read-back.test.mjs`
- `shared/resources/tests/roadmap-tick.test.mjs`
- `skills/session-handoff/tests/handoff-verify.test.js`
- `tests/bundle-missing-source.test.js`
- `tests/test-clean-checkout.test.js`
- `tests/test-remote-runner.test.js`

`tests/load-sensitive-marker.test.js` fails when this list and the code disagree, and when a
wall-clock assertion (`Date.now() - t0 < N`, `elapsed < N`, `ms < …BUDGET_MS`) is added without the marker, or when a
test file reads a high-resolution clock (`process.hrtime`, `performance.now`) without carrying it.

The **stdout-drain premise test is not load-sensitive any more** (fixed 2026-09-04; the payload is
now sized from the pipe buffer). A failure there is real. Do not re-run it away.

### A nested `node --test` must drop `NODE_TEST_CONTEXT`

A `node --test` spawned from inside a `node --test` run inherits the parent's
`NODE_TEST_CONTEXT`. The child then reports to the (absent) parent runner instead of printing, so its
`ℹ pass N` summary and its stdout come back empty. On task.156 the same `pass 2` figure read `stale`
in the test and `confirmed` at a terminal. Delete the variable from the child's env:
`skills/session-handoff/tests/continuation.test.js` (`verifyRows`) and
`evals/shared/tests/fake-gh.test.mjs` both do. Do not "fix" the figure or the assertion instead —
the tool is right, the child's environment is not a terminal's (obs #251).

### zsh `nomatch` aborts a command with an unmatched glob — before it runs

On macOS the login shell is zsh, and zsh's default `nomatch` turns an unmatched glob into an error
that aborts the **whole** command line, not just the glob's argument. `rm -f lock test-output-*.log`
removes nothing under zsh when no log matches; `for f in state/*.pausing.*` errors instead of
iterating zero times; `ls dir/*.log | grep -q .` reports the error, not an empty list. bash expands
the unmatched pattern to itself and carries on, so every bash test is green and the failure appears
only in the shell an operator actually types into. Any snippet or script this repository runs under
both shells (the HALT snippets, `advance-pipeline-lock.sh --restore`, the Step 8 cleanup) uses
`find` for the optional matches and keeps the required path on its own line —
[anti-patterns § Never put a must-succeed path and a glob in one `rm` argv](../reference/anti-patterns.md).
Fences are invisible to `lint:shell`; `halt-snippet-glob-safe.test.mjs` runs them under zsh.

### zsh does not word-split `${X:+--flag "$X"}`

bash word-splits the unquoted alternative of `${X:+--flag "$X"}` into two arguments, `--flag` and
the value. zsh does not split an unquoted expansion, so the callee receives **one** argument,
`--flag <value>`, and reads it as an unknown flag. Every bash test is green, and the failure appears
only under zsh. It was fixed one site at a time five times: the Step 8 commit block
(`develop-pipeline-step-8-commit.md`), `resolve-platform.sh`, `tracker-access.test.sh`, finalise
Step 3c (task 332, T332-CR2-2) and review-story's two Jira sync blocks (task 333, observation #202).

The rule: pass an optional flag through an **array**, never through a `:+` expansion.

```bash
ARGS=(); [ -n "$X" ] && ARGS=(--flag "$X")
cmd "${ARGS[@]}"
```

`zsh-flag-expansion-guard.test.mjs` fails on any `${X:+--flag …}` whose flag is followed by a
second word (also `${X:+"-f" …}`, `${X:+ --flag …}` with whitespace after `:+`, the no-colon
`${X+--flag …}` and the positional `${1:+-f …}`) on a non-comment line of a fenced `bash` block in a
canonical source: every `SKILL.md`, every `shared/resources/*.md` and every hand-authored
`skills/*/references/*.md` (a generated copy is left out by its `AUTO-GENERATED` marker, not by its
directory). It does not see an alternative that
opens with a variable (`${X:+$FLAG "$X"}`) or a `.sh` file, so a reviewer applies the rule, not the
regex. An alternative meant as one word (`"${X:+ (eq ${X})}"`), a flag joined to its value
(`${X:+--flag=$X}`) and a lone flag (`${X:+-f}`) are correct in both shells and legal.

### A git pathspec `**` is `*` unless you say otherwise

`git ls-files 'shared/resources/**/*.md'` and `git grep -- 'skills/**/SKILL.md'` do **not**
recurse: a default pathspec treats `**` like `*` and wants a literal `/` in that position, so the
pattern matches one nested level and silently misses the rest. On task.108 it matched a single file
out of 57 and the guard's total floor never noticed. Use the `:(glob)` magic —
`':(glob)shared/resources/**/*.md'` — or walk the directory with `find`, and give every corpus its
own non-vacuity floor so the miss is a printed zero rather than a fraction of a total.

### The bundler reads a skill's `tests/` too — a quoted path there is a dependency

`npm run bundle` and `bundle:check` discover a skill's dependencies from **every** `.md` and `.js` file
under its directory, `tests/` included. So a test that quotes a shared-resource path, or spells out
an invocation of another skill's `references/` engine, makes `--check` demand a bundled copy the skill
never uses (`MISSING … has a shared source but no bundled copy`). It has cost two sessions. On
2026-09-15 (task.110) a fixture quoting a real handoff demanded six copies, and was sidestepped with a
`.txt` fixture. On 2026-10-10 (PR #629) one test line invoking
`skills/observe-work/…/observation-log.js` in `session-handoff`'s tests demanded `observation-log.js`
and `yaml-subset.js`. Assemble such paths from parts in the test, as `handoff-verify.test.js` does
(`const REFS = "refer" + "ences"`, `const SHARED = "shared/" + "resources"`). The real fix, a `tests/`
exclusion in `bundle_skill.py`, is not filed.

### `/finalise` must read the QA report for process criteria BEFORE the DoD run

A success criterion that asks for a **record** ("the six mutations are recorded", "the measurement is
logged") is graded by the DoD agent against **committed** artifacts. The implementation report is
committed only after `/finalise` finishes (Step 8), so a record that lives only there fails as
missing. On task 257 (2026-11-04) criterion 14 asked for the task's six §8 mutations to be recorded;
they were in the implementation report alone, so the first DoD pass failed it. The fix cost a full
re-run of all six mutations, a table in the QA report, a commit and a second agent to re-judge.

`/finalise` Step 3a now runs this as a check (task 259): `finalise-record-preflight.js` lists every
criterion that asks for a record, with the committed artifact its named location resolves to, and
Step 3a's table says what to do for each state. The task-authoring side already names a location for
such a criterion (`create-task` §3.5, obs #105, #77, task 249; `review-task` Step 3 check 22); the two
share one list of trigger words, held by a test.

**The check lists; it does not read.** `ok` means a committed place exists, not that the record is in
it. Task 257's criterion named the QA report, one was committed, and the record was missing from it.
So Step 3a's confirm step still means opening each listed artifact and looking, before dispatching.
If you skip it, the DoD pass is where you find out.

### `ssh` re-splits its arguments on the server — a stub `ssh` hides it

`ssh host cmd a "b c"` joins its remote arguments with spaces and hands one string to the server's
shell, which splits it again. `"b c"` arrives as two words. On task.296 (2026-11-12) the lock's owner
description `host pid N` was meant as one argument; the server saw three, and only the host was
recorded. The offline stub `ssh` in `tests/test-remote-runner.test.js` passes its arguments through
untouched, so every offline test was green. The first live run showed it.

**Send each value through `ssh` as one token** (`host/pid-N`), or quote it deliberately for the remote
shell. **A test that stubs `ssh` proves the arguments you built, not the ones the server receives**, so
anchor the argv in a test (task.296 anchors the take's argv to five single words) and run one live
call before trusting the route.

### A validated "digits" string is not safe for bash arithmetic

`[[ $v =~ ^[0-9]+$ ]]` accepts `08`, and `$(( 08 + 1 ))` is an error: a leading zero makes bash read
octal. It also accepts a string long enough to wrap at 64 bits, which turns a staleness sum negative
and reads a live lock as stale. Task.296 had both, in `scripts/remote-test/lockctl.sh` (QA-5,
2026-11-12; a clock reading is 10 digits today, so neither shows in ordinary use).

**Cap the length in the validator, and force base 10 at every use**: `^[0-9]{1,12}$` and
`$(( 10#$v ))`. `lockctl.sh` shows both. A test needs a leading-zero value and an over-long one; a
"normal" value passes either way. This trap is about values the script reads, not only ones the user
types: a number parsed out of a file or a command's output has the same two failures.

### A bare host-at-address string in Markdown becomes a `mailto:` link, and `link-check` fails

Text like `user@192.168.1.249` outside backticks is autolinked as `mailto:user@192.168.1.249`, which
returns status 400 to the link checker. CI's `link-check` went red on task.296's implementation report
for this (run 43264563618, 2026-11-12) while the same check was green on `develop`, so the red was the
branch's own.

**Put every host-at-address string in backticks.** Look at the failing line in the CI log before
suspecting the code: the report names the exact URL.

### The `/finalise` probe's `shell:`, `shell-fn:`, `shell-argv:` and `fence:` runs each get their own `HOME`

Task 306 (2026-11-13) gave every (case, shell) run its own `HOME` and `TMPDIR`, inside its case
directory (`makeRunHome` in `shared/resources/security-probe.mjs`). Before it, one `HOME` was shared by
every case and shell, so a legitimate case on a control that *changes state* (task.296's `lockctl.sh
take` creates a lock) left that state for the next shell: zsh read bash's lock as held (exit 10) and the
case as refused, and the write counted as an escape. Legitimate state-changing cases can now be probed.

Two things still hold. A **hostile** run's write to its own `HOME` or `TMPDIR` is still reported as an
escape (a legitimate run's is not), and the `cli:` arm and every `--fixture-setup` keep the run-wide
`HOME`, so a setup that writes there still errors the run. A probe record written before task 306 may
carry a "reproduced" or an escape on a legitimate state-changing case that was this fault: re-run it
before reading it as a code defect.
