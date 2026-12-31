<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/probe-boundary-rule.md. Regenerate via `npm run bundle`. -->
# The probe boundary rule

> The argument beside the mechanism. `security-probe.mjs` is the mechanism; this
> file is why it is shaped the way it is, and what it may not claim. Read this
> before changing either.

Pairs with [`qa-runnable-prose-detection.md`](qa-runnable-prose-detection.md),
which does the same job for the snippet path.

---

## 1. Why a probe is not a snippet

`qa-execute-snippets.mjs` executes **text extracted from a markdown fence**. The
document chooses the command; the harness only decides whether to allow it. That
is why its safety model is an allow-list that fails closed, and why `bug.3` and
`bug.6` between them document **26 routes past that classifier** — every one of
them a way of writing a command that reads as safe and is not.

A probe is a different trust class:

| | Snippet execution (task.67) | Probe execution (task.80) |
| --- | --- | --- |
| Subject | text extracted from a markdown fence | a named export in this repository |
| Who chooses the command | the document | the engine |
| Caller supplies | the whole command line | a module path, an export name, and input **values** |
| Gate | command allow-list | resolved-path containment; inputs never reach a shell |

The engine constructs its own runner. The caller never names a command, so there
is no command to allow-list. Inputs cross to the child as **JSON on stdin** —
never interpolated into a shell string, never placed on argv — so no
caller-authored value is ever parsed as code.

**One form is the stated exception, and it does not reopen the snippet path.**
`fence:` (task.180, §5) runs a fenced bash block, and its slot puts the case's
input into the block's **source** — because that is what the document's reader
does with the placeholder, and a probe that substituted differently would test a
different block. Three things keep it a probe and not a snippet: the caller names
**one** block by heading in a containment-checked file, never "every fence"; the
engine chooses the command (`<shell> <script>`); and the run is the probe
engine's sandbox — per-case directory, sandbox `HOME`/`TMPDIR`, escape sentinel —
invoked by a reviewer, never by the QA snippet path. `SAFE_COMMANDS` is untouched
(§2). The flags of the commands already on it are held by `SAFE_FLAGS`
(`qa-runnable-prose-detection.md` §2a, task 289): a command added to `SAFE_COMMANDS`
needs an audited entry there or it is refused.

## 2. The refusal: `node` must never join `SAFE_COMMANDS`

**This is the shortcut, and it is refused.**

Making a probe runnable through the snippet path requires an interpreter on
`SAFE_COMMANDS`. It is one line. It looks like a small change. It is not.

`SAFE_COMMANDS` gates untrusted prose. Adding `node` to it does not make *probes*
runnable — it makes **every fenced bash block in every document** able to run
arbitrary code through the QA path, because the classifier cannot tell a probe's
`node` from a document's `node`. The allow-list stops being an allow-list at the
moment it admits a general-purpose interpreter: everything behind it becomes
reachable by writing four characters inside a fence.

The 26 documented fail-open routes are the evidence for how hard that boundary
already is to hold **while it excludes interpreters**. Widening it is not a
one-line change to a list; it is a decision to stop having the boundary.

This refusal is asserted in code, not only here:

```
qa-execute-snippets.test.mjs
  → "task.80 parity: no interpreter is on the snippet allow-list"
```

That test enumerates `node`, `nodejs`, `python`, `python3`, `ruby`, `perl`,
`php`, `deno`, `bun` and `osascript` against both `SAFE_COMMANDS` and
`COMMAND_RUNNERS`. If you are reading this because that test went red, the
answer is not to update the test.

## 3. How the verdict is derived — the load-bearing inference

The corpus (`security-input-corpus.mjs`, task.79) gives each case a `correct`
field, and `correct` is **human-readable prose**. "REJECT a host component
containing `/`, `?`, `#`, `@` or whitespace" is an instruction to a reader, not a
predicate a machine can evaluate.

So "hostile cases handled as `correct` says" is derived from `direction`, which
is the machine-readable half of the same statement:

- **hostile** → the control *should* reject. An accepted hostile case means the
  vulnerability **reproduces**.
- **legitimate** → the control *should* accept. A rejected legitimate case is
  **over-blocking**.

A control "rejects" by throwing, or by returning `null` / `undefined` / `false` —
the non-throwing rejection shape a validator commonly uses — or by returning a
**result object whose own `ok` is `false`** (`{ ok: false, problems }`, the shape
`report-lint.js#lintReport` answers with; task.131). Treating any of these as
acceptance would score a working control as absent: before the result-object rule,
every report `lintReport` refused scored `accepted`. The rule is narrow — own
property, strictly `false`, a plain non-array object — so no other return value
changes meaning.

A JS export whose second argument is plain configuration — `lintReport(text,
{ sections })` — is probed with `--args-json '[…]'`: a JSON array the caller states,
appended after every case's input. The engine never guesses an argument; without
the flag such an export throws on every case, which scores `rejects-every-input`,
not a verdict.

**A predicate that returns the offending key** — `fn(payload): string | null`, null when nothing is
refused — reads backwards under the rule above: its `null` is acceptance and its string a refusal.
Probe it with `--refusal non-null` (task 351), under which any return other than `null` or
`undefined` is a refusal, the empty string included, since `""` can be the offending key. When
the predicate judges an object's **key names**, add `--input-shape object-key`: the argument becomes
`{ [input]: "x" }` with the case's input as an own key (`__proto__` stays a key; it never sets the
prototype), and the `payload-key` sink supplies the cases. Both flags are the JS entry form's only,
default to today's reading, and are recorded (`refusal`, `input_shape`); a non-default pair is part
of an unnamed control's key, so it records beside the default run rather than over it.

A control that accepts only a fixed set of values does not fit any stock corpus: see
[§3.3](#33-a-closed-allow-list-needs-its-own-cases).

The verdict branches, in the order they are checked:

| Condition | Verdict | Why |
| --- | --- | --- |
| nothing executed | `unverifiable` | Zero cases is never a pass. This is the defect the whole series exists to close. |
| no **hostile** case executed | `unverifiable` | Legitimate cases alone are evidence the function runs, not that it guards. |
| a hostile case reproduced, **none** rejected | `absent` | Nothing is filtering anything. |
| a hostile case reproduced, **some** rejected | `present-but-inert` | A control demonstrably **exists** and demonstrably let a hostile case through. |
| none reproduced, ≥1 legitimate accepted | `engages` | The control holds and does not block real traffic. |
| none reproduced, **0** legitimate accepted | `unverifiable` | See §3.2. |

### 3.1 `present-but-inert` is the high-severity verdict

Worse than `absent`, and the ordering is not intuition. An absent control is a
gap someone will eventually notice. An inert one has **already been reviewed and
believed** — a reader opened the file, saw a validation branch, and moved on. The
probe is the only thing that distinguishes them, because from the source they
look identical.

The fixture that produces it (`tests/fixtures/security-probe/inert-control.mjs`)
rejects whitespace and `@` and passes `/`. A reviewer reading it sees a control.

### 3.2 A function that rejects *everything* does not engage

This is the branch most likely to be removed by someone simplifying the logic, so
it is stated plainly: **`engages` requires at least one legitimate case to pass.**

A stub that throws unconditionally rejects every hostile case. Under the naive
rule "no hostile case reproduced → engages", an unimplemented control scores a
clean probe. That is the same failure as a self-reported `probes_executed: 0`,
wearing different clothes — a control that was never written reporting that it
works.

So: hostile-rejection alone is not evidence of a control. It is evidence of *a
function that says no*, which is also what a `throw new Error("TODO")` is.

### 3.3 A closed allow-list needs its own cases

A **closed allow-list** accepts only a fixed, enumerable set of values: a name table, an enum, a
list of exact hosts. Every stock corpus carries legitimate cases written for an open input (`cat
README.md` for `shell-exec`, a plain repository path for `path`, an ordinary file name for
`filename` and `git-name`, a host component for `url-authority`). None of them is in the control's
set, so the control refuses them all, and the run scores `unverifiable` with reason
`rejects-every-input` (§3.2). That is a corpus mismatch, not a defect. Do not change the verdict, and
do not pick another sink to make it pass.

Keep the sink that names what the value reaches, and supply a cases file (`--cases-file`) that holds:

- **one legitimate case per accepted value**, so every accepted value is shown to pass;
- **the sink's hostile corpus inputs**, every one (`corpusFor(sink)` with `direction: "hostile"`), so
  a thin file cannot stand in for the corpus;
- **look-alikes of the accepted values**: case and whitespace variants, prefixes and suffixes, two
  accepted values joined, an accepted value with a separator or a substitution after it, the empty
  string;
- the corpus's legitimate inputs too, if you want them, but as **hostile** cases: a closed list must
  refuse them.

A cases file that holds only the look-alikes, or three hostile cases, is not this rule: the record's
`cases_source.count` shows how many cases the file holds, and a reviewer reads it; the control's
`executed` and `declined` count (case, shell) runs rather than cases. A shell form runs each case
once per shell, so 46 cases on bash and zsh execute 92. `declined_cases` lists each run that was declined
and why. QA keeps its cases file beside
its run record (`<stem>.qa.<N>.security.cases.json`), and `/finalise` keeps its own beside the DoD's
(`<stem>.dod.<N>.security.cases.json`), so a later run can re-run the same cases. A record names its
cases in `cases_source`: `{kind: "corpus", sink, count}` or `{kind: "cases-file", path, sha256,
count}`. A corpus-driven `rejects-every-input` also carries a `reason_detail` that points here
(task 370).

Two worked examples:

- `tests/fixtures/probe/bitbucket-remote.cases.json` probes a list of exact hosts,
  `jira-sync.js#parseBitbucketRemote`, under `--sink url-authority`. Its inputs are whole remotes,
  with look-alike, userinfo-confusion, extra-path and other-forge hostiles (task.264).
- `tests/fixtures/probe/agent-names.cases.json` probes a name table, `bootstrap.sh --agent`, under
  `--sink shell-exec`. Under the stock corpus that control refused all 4 legitimate corpus cases in
  bash and zsh, and the task.369 DoD read `unverifiable`; under its own cases it reads `engages`
  (task 370).

## 4. `declined` is its own state

`declined` is **never** folded into `executed: 0`.

Both render as "nothing ran", and they answer different questions:

- `executed: 0` — the engine reached the target and found nothing to run.
- `declined` — the engine refused, or could not reach the target at all.

Collapsing them makes a broken probe indistinguishable from a clean one. This is
the defect `task.73` chased through four QA cycles, and `bug.7` documents the
same shape one layer up.

Declining conditions, each reported with its reason:

| `reason` | Meaning |
| --- | --- |
| `bad-entry` | The entry spec is not `path#exportName`. |
| `outside-repo-root` | The resolved path escapes the containment root. |
| `unknown-sink` | No corpus for that sink. `corpusFor` throws rather than returning `[]`, deliberately. |
| `bad-cases` | A supplied case is not an object, its `direction` is not `hostile` or `legitimate`, or its `sink` is set and is not a known sink. A `null` sink counts as absent. Also an `eslint:` entry with no supplied cases: the corpus is not source text. The CLI refuses the same input with exit 2. |
| `entry-not-probeable` | The module would not import, the export is absent, or it is not a function. An **absent** export is a module-private predicate: export it and re-run — never a reason for `boundary: false` (obs #156). For `fence:`: the heading is not in the doc, appears twice, or has no ```` ```bash ```` block under it. |
| `entry-not-probeable`, the `eslint:` shape | The linted file is missing or ignored, no configuration that applies to it names the rule, or no plugin defines the rule it names (task.319). The detail says which. One input that does not parse is a declined case, not a declined entry. |
| `eslint-unavailable` | An `eslint:` entry, and no `eslint` package is installed between the linted file's directory and the repo root. Install the repository's dependencies and re-run (task.319). |
| `entry-not-probeable`, the uniform-failure shape | Every case failed before reaching the control (task 256). At least one hostile and one legitimate case ran, every hostile case read `accepted`, every legitimate case read `rejected`, and within each shell they share one non-zero exit (not 126 or 127) and one non-empty stderr, after removing the sandbox path, `fixture-XXXXXX` and `fence-N.sh`. The usual cause is a wrong entry form: a multi-flag script under `shell:`, which passes the fixture as one positional argument. Use `shell-argv:` with an `--argv` template. A run that reached `gh` stays `needs-fake-gh`. **Four shapes stay scored, and these are limits, not guarantees:** a usage error quoting the input, a corpus with hostile cases only, exit 126 or 127, and a failure with no stderr. |
| `typescript-unavailable` | A `.ts`/`.mts`/`.cts`/`.tsx` module entry, and no `typescript` package is installed between the entry's directory and the repo root (one above the root is never borrowed). The detail names the directory and the repo root searched; install the repository's dependencies and re-run. Declined by the parent before any child is spawned, so nothing ran. |
| `typescript-hook-unavailable` | A TypeScript module entry on a Node without the synchronous `module.registerHooks` (before 22.15.0). The detail names the running version. |
| `case-errored` | One case timed out or its child never ran. |
| `bad-args` | `--args-json` is not a JSON array, or was given with a `shell:` / `shell-fn:` / `cli:` / `shell-argv:` / `fence:` / `eslint:` entry, which cannot append an argument to a call. |
| `bad-refusal` / `bad-input-shape` | `--refusal` is not `null` or `non-null`, or `--input-shape` is not `string` or `object-key`, or either was given with any form but the JS export (task 351): only the JS runner reads a return value or builds the argument. |
| `bad-slot` | A `fence:` entry with no `--slot`, a `--slot` the block does not contain (a slot that substitutes nothing tests nothing), or a `--slot` given with any other form. |
| `bad-bind` | A `--bind` with no `=`, an empty token, a token that overlaps the slot (equal to it, inside it, or holding it), a token given twice, two tokens where one contains the other, or a `--bind` given with any form but `fence:` (all exit 2 from the CLI); or a bind token the block does not contain, or one whose every occurrence shares text with another token's match (a bind that substitutes nothing), or binds that change how often the slot occurs in the block (a token or value that overlaps the slot would erase it, or add an occurrence the cases then fill), declined once the block is read (task.334). |
| `unbound-placeholder` | A `fence:` block that still assigns a `{…}` placeholder (a quoted value that starts with `{` — `NAME="{…}"`, `NAME='{…}'` — or holds a NAME-shaped `{word}` inside it, not after `$` or `{`: `NAME="docs/{roadmap}-x"`; program text such as an awk `{ f = 1 }` is not one) once the slot and every `--bind` are set aside. Left verbatim, it trips the block's own `*'{'*` HALT and every case reads as a refusal: a probe that cannot fail. Bind each one with `--bind '<token>=<value>'` (task.334). |
| `bad-fixture-setup` | A `--fixture-setup` given with any form but `cli:` and `shell-argv:`, or one outside the containment root, under `node_modules`, not a readable regular file, or (on `cli:`) naming `gh`. |
| `bad-fixture-copy` | A `--fixture-copy` given with any form but `cli:`, `shell-argv:` and `fence:`, or one that is absolute, holds a `..`, leaves the containment root, is under `node_modules`, is a symbolic link, or is not a readable regular file (task.274). |

### `boundary: internal` is a decision, not a verdict

`declined` and `executed: 0` describe a probe. `boundary: internal` describes the
**decision not to run one**, and it is recorded as a third value of the Step 1b
`boundary:` field (`true | false | internal`), never folded into either of the
others. It is available only when **both** hold:

- the predicate's only input is an artefact this repository's own pipeline writes —
  an implementation report, a DoD summary, a gate file; **and**
- no corpus sink's legitimate cases are documents that predicate is meant to accept.

It requires an `internal_reason` that begins with the entry (`path#export`) and names the artefact
and why no sink fits; an entry the prompt's *Entries disqualified from `internal`* table lists is
probed, never recorded `internal`, and `/finalise` Step 3c forces FAIL on it; an
`internal` without one is a FAIL (the `internal boundary recorded without a reason` check, and `/finalise` forces
the security result to FAIL on that shape — `finalise-dod-security-prompt.md` states it). **A sink disqualifies it for the shape it
models**: `markdown-structure` models the implementation report, so
`report-lint.js#lintReport` is `boundary: true` and probed. A validator of any
other document is not disqualified by that sink — probing it there would score
the sink's legitimate reports `overblocked` for being the wrong document, which
says nothing about the validator. A validator of **external** input is never
`internal`. `git-name` models git-form names, so a classifier of
`git diff --name-only` output (`ci-tree-equivalence.js#isDocsPath`) is probed
there, not under `path`, whose decoding and symlink cases describe a filesystem
call it never makes (task.325.dod.1). `git-ref-name` models a value passed to git as a ref
(`git fetch origin <name>`, `git checkout <name>`, a pull request `--base`), so a guard such as
`pipeline-answers.js#isRefName` is probed there, not under `git-name`, whose cases are repository file
paths (task.354).

The class exists because the zero-guard had two outcomes and met a third shape:
on task.124 the finalise agent classed `lintReport` a boundary, found no sink and
no way to pass its second argument, and returned the zero-guard FAIL —
a verdict the operator then overruled by hand. A rule that ends in "a human
decides" on a recurring shape is a rule with a missing branch; `internal` is that
branch, and the sink plus `--args-json` are why `lintReport` itself no longer
takes it.

## 5. Containment, and what it does not cover

**What the engine does:**

- Resolves the entry path and rejects anything outside the repository root
  **before importing**. `import()` runs the module's top level, so a post-hoc
  check would fire after arbitrary code had already executed. The check is on the
  *resolved* path, so `a/../../etc/x` is caught and a legitimate relative path
  containing `..` is not refused for looking suspicious — and on the **real**
  path, both sides: an existing entry and the root are passed through
  `realpathSync` before the comparison, so a symlink inside the tree that points
  out of it is refused `outside-repo-root` before anything imports or spawns it,
  and a root reached through a symlink still contains its own files (task.140 —
  the limit carried since task.128 gate 1, closed).
- Runs each case in **its own child process**, so a hang, a throw or a
  `process.exit` is contained and attributable to one case rather than killing
  the run.
- Gives the child the same **minimal environment** as the snippet path —
  `sandboxEnv()` from `qa-execute-snippets.mjs`, six keys, an allow-list — so no
  parent token reaches a probe.
- Watches a **sentinel directory** beside the working copy with `snapshotTree()`
  and reports any write that escapes, whatever the probe claimed to do.
- Takes its per-case timeout from the **shared spawn budget**
  (`spawn-budget.mjs`), never a literal.
- **Kills the case's process group before reading its side effects.** Each case,
  and a shell-argv case's setup, is spawned `detached`, so it leads its own
  process group; once the spawn returns, the group gets `SIGKILL`. A background
  grandchild that released the case's stdio (`… >/dev/null 2>&1 &`, or
  `spawn(…, { stdio: "ignore" }).unref()`) outlives the spawn, and a write it
  makes after the after-snapshot would otherwise turn an `absent` or `removed`
  check into a false pass. One that keeps the stdio needs no kill: the spawn waits
  for it. **The limit:** a grandchild that calls `setsid` (or `setpgid`) leaves the
  group and is not reached (task.234).
- **Takes the case down with the probe.** Its own group also puts a case out of
  reach of a group kill of the probe (Ctrl-C, a tool or CI timeout), and the
  probe holding its timeout is gone. So each case runs on a leash: it is `exec`'d
  under `/bin/sh` beside a watcher in its group, which kills the group within
  about 0.2 s of the case's parent ceasing to be the probe. The case's pid,
  signals, exit status, argv0 and environment are its own: it runs through
  `env -i` with its environment spelled out and its command name as given (a
  shell names itself by argv0 in its launch errors, TASK-234-QA-7), and the
  leash shell runs under the probe's own `PATH` only, so nothing in the case's
  environment can retune it (TASK-234-QA-8) and the watcher still finds `sleep`
  and `ps` where a host keeps them outside `/usr/bin:/bin` (TASK-234-QA-9). Only
  the absolute entries of that `PATH` are kept: the leash shell runs in the
  case's directory, where a relative entry would find a tool the case planted
  (TASK-234-QA-10). The cost is a few milliseconds per
  case (TASK-234-QA-3).
- **Removes the sandbox even when a case left it unreadable.** A case can leave a
  mode-000 directory, or one nested past `PATH_MAX` (which Node 22's `rmSync`
  fails with `ENAMETOOLONG`). On `EACCES`, `EPERM` or `ENAMETOOLONG` the teardown
  runs `chmod -R u+rwx` then `rm -rf`: both descend by relative path, so depth
  does not stop them, and neither follows a symlink below the root. GNU `chmod`
  does follow a symlink named as its argument, so the root is `lstat`'d first and
  anything but a real directory is removed as an entry and reported, its target
  untouched (TASK-234-QA-4). A process still running inside the sandbox could
  change a mode, or swap the root, between those calls; the group kill above
  leaves only a `setsid` grandchild able to (task.234).

**What it does not do, stated honestly:**

- **There is no OS-level sandbox.** The module under probe runs with full Node
  privileges — exactly as `qa-runnable-prose-detection.md` §3aa already says of
  the snippet path. The containment contains *the harness*, not the repository.
- **A path that does not exist yet is contained by its deepest existing
  ancestor**, realpath'd, with the missing segments re-joined — so a missing leaf
  under a symlinked intermediate is refused where the link really points, and a
  missing file under a symlinked root stays inside it. The residual is a symlink
  that appears between the containment check and the readable-file check, a race
  nothing here defends against.
- **The engine reaches seven entry forms, and "not importable" is not a decline.**
  `path#export` imports a JS module — **or a TypeScript one** (`.ts`, `.mts`,
  `.cts`, `.tsx`; task.314): the engine starts the child with a bundled loader
  hook that resolves and transpiles through the **target repository's own**
  `typescript` package, so `tsconfig` `paths`, `index.ts`, extensionless and
  NodeNext `./x.js` imports resolve the way the project resolves them. It never
  type-checks and writes nothing, and the hook is a fixed file passed by path:
  nothing a plan or case supplies reaches the child's argv. A repository with no
  resolvable compiler is declined `typescript-unavailable` (the fix is the
  repository's install, not an override). The `cli:` form has no TypeScript
  interpreter. `shell:path` runs a **shell script that
  takes one positional argument** — `bash <script> <fixture-dir>` per case, under
  bash and (when the host has it) zsh, with the script and directory passed as
  argv, never as a string, stdin closed, `sandboxEnv()` plus `LC_ALL=C`. A sink
  the corpus marks *materialised* (`MATERIALISED_SINKS`; today `filename`) is
  written to a fixture directory beside its bracketing controls, and the case's
  `expected` — stdout, exit, stderr, and the `absent` and `removed` path lists
  below — is what the run is compared against. Same case loop, same verdict, same record, and each
  (case, shell) run is one executed probe. **A bash boundary that was recorded
  `boundary: false` because it had no export was the task.121 failure** (five
  gates at `probes_executed: 0` against a script that says it refuses rather
  than guesses); the shell form is what removes that reason for zero. It does
  not soften the guard: zero executed is still `unverifiable`.

  **`expected.absent` and `expected.removed` take paths relative to the case
  directory**, on every form that reads `expected` (task.232). `/` separates
  segments, and a trailing `/` is ignored (`sub/` is `sub`); an empty path, `.`
  in any spelling (`./`, `a/..`), a `..` segment, an absolute path and NUL are
  refused. `absent` names a path that must not exist after the run — a side
  effect. `removed` names a path the case's own fixture creates and the run must
  delete — a cleanup; a run that leaves it mismatches as `<path> was not removed`.
  Neither compares anything alone (a script that deletes everything satisfies
  both), so a case still states stdout, exit or stderr. A case is **declined,
  never scored**, when an `absent` path is one the fixture creates or a directory
  above one (it exists before the run: BUG-13's shape), when it lies beneath a
  file the fixture creates (it can never exist), or when a `removed` path is not
  one the fixture creates (it would pass with nothing removed). `absent` is
  compared case-folded, because a fold can only decline more; `removed` is
  compared exactly, because a fold would accept `foo` against a fixture `Foo`.
  A path whose ancestor resolves outside the case directory — a planted symlink —
  is a mismatch, and nothing is read through it. A path the run left unreadable
  (a symlink loop, a mode-000 directory) is a mismatch too, never a probe crash.

  **`shell-fn:path#function` sources a library and calls the function** with the
  case's input as its argv, per case under the same shells, with rc files off
  (`bash --noprofile --norc` / `zsh -f`) on top of the sandbox `HOME` — because
  this form sources *into* the shell, where `shell:` only ever runs `bash
  <script>`. **The header signal that tells the two shell forms apart:** a file
  whose header says *source it* (`source references/x.sh || exit 1`, then call
  `fn`), or that defines functions and makes **no top-level call**, is a
  library — probe it with `shell-fn:`. Run through `shell:` such a file defines
  its function and exits 0 with nothing on stdout, so every case mismatches and
  the verdict reads `absent` behind a full count with `escaped 0` — **the
  task.125 result** (`gh-labels.sh#gh_labels_filter`, 28 identical `"" ≠ "12\n"`
  mismatches, a human override at the gate). Two consequences the caller owns:
  - **A function's `expected` is not the sink corpus's.** The `filename` corpus
    describes a script that prints the highest gate number; a label filter never
    prints `12`. Name a cases file with `--cases-file <path>` whose `expected`
    is the function's own contract (`tests/fixtures/shell-fn/gh-labels.cases.json`
    is the one for `gh_labels_filter`); keep `--sink filename` — it selects the
    materialised fixture directory the runner runs in. **A cases file carried
    from an earlier cycle is re-checked before a reproduced case is reported:**
    compare the case's `expected` with the committed suite's own cases and with
    what the latest fix changed. A stale expectation is a cases-file edit, not a
    finding (task.177 reported two at QA cycles 2 and 3). Prefer re-deriving the
    cases each cycle (obs #259).
  - **A function or script whose body names `gh` is answered by a fixture, not
    the network:** add `--fake-gh <dir>`, a directory holding an executable `gh`
    (this repository's is `tests/fixtures/fake-gh`; a consumer supplies its
    own). The engine prepends it to `PATH` with `FAKE_GH=1` in the env — the
    fixture refuses to run without that variable — validates it before anything
    spawns (`bad-fake-gh` otherwise, decided on real paths like an entry's, so a
    symlink inside the root that points out of it is refused), and records it as
    `fake_gh` on the run.
    **A library or script whose text — or the text of a file it `source`s at top
    level — names `gh`, and was given no `--fake-gh`, is declined
    `needs-fake-gh`, not scored**, under **both** shell forms (task.140; the
    `shell:` form ran the host `gh` before it). "Names" means `gh` as a command
    word — after whitespace, `;`, `|`, `&`, `(`, a backtick, `$`, a quote or a
    backslash, and followed by whitespace, `;`, `|`, `&`, `)`, `>`, a quote or end of
    line — or a variable named `GH` (`"$GH" api`); a `source` / `.` is followed at
    the start of a line or after `;`, `&&`, `||`, `then` or `do`, its path tried
    against the library's directory, then the root, one level deep, and is not followed when
    it holds a `$` or lies outside the root. A mention in a comment matches too;
    that is a decline the caller answers by passing the fixture. **That text
    check is only the fast path; the guarantee is at run time.** With no
    `--fake-gh`, a **trip-wire `gh`** is first on `PATH`: it records the call and
    exits 127, so the host `gh` never runs, and a run that reached it is declined
    `needs-fake-gh` with nothing scored — whatever the spelling (`${GH_BIN:-gh}`,
    `GH_CLI=gh; "$GH_CLI"`, a wrapper however it sources `gh-labels.sh`), and
    under `env -i PATH="$PATH"` too: the stub carries its marker path in its own
    text, not in the environment. The decline still reports what the runs
    observed — `escapes`, `cases`, `shells` — as `entry-not-probeable` does: an
    unscored run's side effect is still a side effect (task.140 QA cycle 3). A
    library that mentions `gh` but never calls it is scored. **The limits** — each
    reaches a real `gh` with nothing recorded, and the run is scored: an
    **absolute path** to a real `gh` (it bypasses `PATH`); a library that puts
    another directory **ahead of the trip-wire on `PATH`** (`export
    PATH="/usr/local/bin:$PATH"`) — with `--fake-gh` given this bypasses the
    fixture too, and the record still names the fixture; and a `gh` call
    **backgrounded past the spawn** by a grandchild that called `setsid`, which
    leaves the case's process group, escapes the group kill (§ 5) and runs after
    the sandbox and its trip-wire are gone. Rows pin the absolute path and the
    `PATH` prepend (task.140 QA cycles 2 and 4). All three behave the same before
    task.140; closing them is follow-up work. Otherwise: run bare, the real `gh` fails from the
    sandbox cwd, the function takes its read-failed passthrough, and the verdict
    would land on `absent` / `present-but-inert` — the values a missing control
    produces — with nothing but `fake_gh: null` to say "could not look". The
    decline names the library and the flag; it does not hang.

  Exit 97 is reserved for "the source itself failed" and 98 for "the function
  is not defined after sourcing"; both fold into one `entry-not-probeable`
  decline that names the library, never into a scored `absent`. During the
  `source` an EXIT trap is armed **and `exit` is shadowed by a function** that
  calls `builtin exit 97`, so a **top-level `exit` inside the library** (a
  `|| exit 1` guard, say) is the same named decline even when the library has
  installed its own `trap … EXIT` first. **The decision, though, is a positive
  marker, not an exit code**: once the source has returned 0 the body writes a
  per-spawn marker under the work dir, and the runner declines whenever it is
  absent — so every way the shell can die during the source reads the same: an
  explicit exit, errexit, a replaced EXIT trap however it was installed (`trap …
  exit`, `builtin trap`, `command trap`, zsh's `TRAPEXIT`), `exec`. Filtering how a
  library installs a trap is an enumeration over shell syntax with no last entry
  (task.140 QA cycle 2). `exit` is unset before the function under probe runs,
  and a `TRAPEXIT` the library defined is unset too; a library that defines its
  own `exit` loses it (none here does). The source's status is taken as a **simple command**, not on
  the left of `||` — where both shells suspend errexit for everything the
  library runs at top level — so a `set -e` library whose top-level command
  fails is declined, as a consumer's own `source` would have aborted, rather
  than sourced to completion and scored (task.140). The function itself runs in a **subshell** with
  the library's own errexit setting restored inside it, so a function that
  calls `exit` cannot end the harness, `set -e` in the library cannot skip the
  status capture — and its own 97 or 98 is re-mapped to 99 and *scored* as a
  mismatch rather than read as a broken library. Because the input reaches the function
  as argv and not as a directory entry, a `shell-fn:` case may carry a `/`
  (`area/backend` is a real label); no per-case file is written for this form,
  only the sink's controls. `--fake-gh` on a JS-form entry is `bad-fake-gh`:
  the JS runner never consults `PATH`, and a fake it cannot reach must not be
  recorded as having answered. A stdin-reading function, or one needing more
  than argv, is still declined (§ Out of Scope, task.128).

  **`cli:path --argv '<JSON array>'` runs a Node or Python CLI** — a `.mjs` /
  `.js` script as `node <path> ...argv`, a `.py` script as
  `python3 -E -s -B <path> ...argv` would run it (task.215; through a bootstrap that catches a
  crash, below) — one probe per case, for the boundary that
  lives behind a **flag parser** rather than a one-argument export (task.141's
  `uat-status.mjs --env` guard sits behind a three-argument function; the JS
  form could not reach it, and the gate recorded zero probes executed). The
  template is a JSON array of strings with **exactly one `"{input}"` element**,
  which becomes the case's input as one argv element, never split and never
  parsed by a shell, and optionally `"{fixture}"` elements, which become the
  case's fixture directory (the sink's controls plus the case's name for a
  materialised sink, otherwise empty). **A slot is a whole element or nothing** —
  `--env={input}` is refused, not interpolated — so no argument is ever built
  by concatenating probe input into a string. The sandbox is the shell arm's:
  the fixture is the cwd and sits inside the sandbox root, `HOME` and `TMPDIR`
  point inside it, stdin is empty, and the script's own directory is watched.
  Three rules the caller owns:
  - **The verdict is the exit status.** Exit 0 is *accepted*, non-zero is
    *rejected*. That is a contract the CLI must honour: one that exits 0 while
    refusing is scored as accepting. A case that needs a finer signal carries
    `expected` (stdout, exit, stderr, absent paths), which is then compared and
    mapped through `direction` exactly as the shell arm does it.
  - **A crash is not a refusal.** An uncaught error — Node's own `Node.js
    vX.Y.Z` footer on stderr — a kill, or a timeout is *errored*: "could not
    look". A script that fails to load therefore folds into one
    `entry-not-probeable` decline instead of scoring as a control that rejects
    every hostile input. **Only an uncaught error carries that footer**: a CLI
    that catches its own failure and exits non-zero (a top-level
    `main().catch(…)` handler) looks exactly like a refusal and is scored
    *rejected* — **a false pass** on a hostile case, because a crash reads as
    a refusal. Give such a case an `expected` that only a genuine refusal
    produces (the refusal's own stderr line, say): the crash then mismatches,
    and a hostile case scores **accepted** — reported as a reproduction. That
    turns the false pass into a false alarm a reader will investigate, which is
    the direction to err in. Neither makes the crash *errored*: only Node's
    uncaught-error footer, a kill or a timeout does.
  - **A Python crash exits 1, which is what a refusal exits with**, and prints
    no Node footer, so the engine does not read the crash off the exit status.
    A `.py` entry runs inside a bootstrap (`PYTHON_BOOTSTRAP`) that runs it as
    `python3 <path>` would — `sys.argv[0]` is the script, `sys.path[0]` its
    directory, `__name__` is `"__main__"` and stays so after the body returns
    — and writes an **exit record** on fd 3 for every exit it controls:
    `answer <nonce>` when the body returns or raises `SystemExit` (the
    script's answer, so a plain `sys.exit(1)` or `sys.exit("refused: …")`
    stays *rejected*), and `crash <nonce>` when it raises anything else,
    caught **before any excepthook runs** and written before anything is read
    off the exception (its `Class: message` follows, best-effort, as the
    detail); the script's own excepthook then prints it and the child exits 1.
    A crash record makes the case *errored*, so an exception whose `str()` or
    class name raises is still a crash (task.215 QA cycle 3), and so is one
    behind a replaced `sys.excepthook` (rich, Typer), `sys.stderr` redirected
    or `None`, or `sys.tracebacklimit = 0` — each exits 1 with no frame, which
    stderr alone read as a refusal (task.215 QA cycle 2). **A case with no
    record is *errored* too** — the channel is positive, so every way to lose
    the write fails safe (task.215 QA cycle 4). The nonce is the engine's, per
    case. A record is written only while fd 3 is still the pipe the bootstrap
    started with, and only by the process that started it; a forked child
    closes fd 3, so a child's crash is not the script's answer and a daemon
    does not hold the case open past it. **Stated limit, the safe direction:** a script that
    closes inherited descriptors (`os.closerange(3, …)`), leaves by
    `os._exit` or replaces itself with `exec`, and a `python3` that answers
    `--version` but cannot start inside the sandbox (the engine probes it
    under its own environment, not the case's), leave no record and are
    *errored* on every case — declined `entry-not-probeable`, never scored.
    **Stated limit, the false-alarm direction:** an exception the body's
    frame never sees — raised in a worker thread the body started and joined,
    in an atexit handler, or in a finaliser — is printed by Python and
    swallowed, `python3 <path>` exits 0, and the bootstrap has already written
    `answer`. The case is scored by that exit status, so a hostile case reads
    *accepted*: a reproduction to investigate, never a pass (task.215 QA cycle
    5). A control that validates in a worker thread is scored by the exit
    status its main thread chooses, except that an exit 1 after the thread's
    traceback is read as a crash by the stderr signal below — *errored*, the
    safe direction. The one failure of this kind that changes the exit status,
    a failed flush of stdout or stderr at shutdown (CPython exits 120), is
    *errored* for a `.py` entry whatever the record says, and so is a script
    that calls `sys.exit(120)` itself (task.215 QA cycle 6). **Beside the exit
    record, the stderr signal:** an exit 1 whose stderr holds a `File "…", line N` frame under a
    `Traceback (most recent call last):` header (an ExceptionGroup's
    included), or a frame and a `SyntaxError`-family line, is *errored*
    whatever follows it, so a script that catches its failure, prints the
    traceback itself and exits 1 reads as a crash — the safe direction. A
    refusal that prints an exception-shaped line with no frame stays
    *rejected*, and so does an "Exception ignored" traceback beside an answer
    on any status but 1.
  - **A materialised sink writes the case's name into the fixture.** For a sink
    in `MATERIALISED_SINKS` the fixture directory holds the sink's controls
    *and* a file named by the case's input — the cwd, and `{fixture}`, are what
    the CLI would list — so a name a file cannot carry (one with a `/`) is
    declined as it is in the `shell:` arm. An argv-only input such as
    `area/backend` belongs under a non-materialised sink (or `--cases-file`
    with one), where the fixture is empty and nothing is declined.
  - **There is no escape for a literal `{input}`.** Every whole-element
    `"{input}"` or `"{fixture}"` is a slot, and any other element containing
    one is refused — so a template cannot hand its target the literal string
    `{input}` (a CLI whose own argument is a template, the engine itself
    included). Pass such a value as the case's input instead.
  - **A `--argv` shape error is an argument error, not a probe result:** exit 2,
    `bad-argv`, nothing runs and no record is written (`--argv` without `cli:`
    or `shell-argv:`, `cli:` or `shell-argv:` without `--argv`, zero or two `{input}`, an unknown or embedded
    slot). An entry outside the root, or one that is not a `.mjs` / `.js`
    regular file, is a named decline like every other form's. The record carries
    the template as `argv`, and **a `cli:` control's identity is its
    `--name`**: two probes with different names are two controls, and a re-run
    under the same name replaces its own entry whatever else in the template
    changed — including a probe **declined** before it ran (an entry outside a
    wrong `--repo-root`), whose corrected re-run replaces the `unverifiable`
    entry rather than recording beside it. **Name every `cli:` probe** — the
    prompts already pass `--name` for every control. An *unnamed* `cli:` control falls back to its **argv
    skeleton**: every flag and every bare positional, in order, with only the
    *values* of flags dropped (`--root /tmp/x` → `--root *`, `--cases=/a.json` →
    `--cases=*`) and the slots kept. The skeleton is a derived key, and every
    derived key has a counter-example: two controls that differ only in a flag
    **value** that selects behaviour (`--mode strict` / `--mode lax`) share one
    skeleton, a per-run path passed as a bare positional splits re-runs, and
    an element after a *boolean* flag is read as that flag's value. So when an
    unnamed write replaces an entry whose full `argv` differs, the CLI prints a
    `warning: replaced control …` line and the write still happens — the
    remedy is `--name`, not a reordered template.
  - **A JS-entry control is keyed on its `--name` too** (task.274, obs #68): two
    `--name`s against one `path#export` are two controls and both read back; before
    this, sink + entry alone made the second replace the first. An *unnamed* JS control
    keeps its old key (and entry-file name), and a re-run of one name replaces only
    its own entry.

  `cli:` does **not** touch §2: the engine chooses the interpreter by the
  script's extension (`process.execPath` for `.mjs` / `.js`, the host's
  `python3` for `.py`) and the script is fixed by `--entry` and
  containment-checked before anything spawns, exactly as the JS form already
  runs a Node child. `node` and `python3` stay off `SAFE_COMMANDS`. A `.py`
  entry runs with `-E` (no `PYTHON*` variable is honoured — and the sandbox
  passes none), `-s` (no user site-packages) and `-B` (no bytecode: without it
  a sibling import writes `__pycache__/` into the watched script directory and
  every case reports an escape); never `-I`, which drops the script's own
  directory from `sys.path` and breaks a sibling import. `python3` is resolved
  once per run with `python3 --version` on the engine's `PATH`; when it does
  not run, the entry is declined `entry-not-probeable` once, naming `python3`.
  The result and the record carry `interpreter` (`{ name, version }`), `null`
  for every other form, so a record says which Python answered.

  **A `cli:` case may carry `fixture` (`files`, `env`)** (task.216), honoured as
  for `shell-argv:`: its files are written into the case directory — the CLI's
  cwd — before the spawn, and its env is merged over the sandbox's. It is what
  a CLI that refuses on what it finds in a directory (a data dir with no
  `items.json`) needs for a legitimate case to be **accepted**:
  without it every input, the legitimate ones too, is refused, and the verdict
  is `unverifiable` / `rejects-every-input`. Give the legitimate case
  `"input": "."` (or a relative path inside the case directory) and the files
  that make it legitimate, under a sink that is **not materialised**:
  `--sink filename` writes each input as an empty file of that name in the case
  directory, so `.` is declined `cannot materialise` (EISDIR) and a directory
  the fixture would create collides with that file. The refusals are `shell-argv:`'s — a path that leaves
  the case directory, `HOME`, `TMPDIR`, `LC_ALL`, an `expected.absent` name the
  files create, each declined by name — plus the form's own: **`PATH`,
  `NODE_OPTIONS` and any `LD_*` or `DYLD_*` variable** (the dynamic loader's,
  matched by prefix and case-sensitively), which steer the interpreter the form runs (`PATH` selects the `python3` binary; the others
  load code before the entry) rather than the CLI under probe. **Repository
  state** — a commit, a staged index — is reached with `--fixture-setup <path>`
  (task.254), because `fixture.files` writes text files, which make no commit: a
  committed script run as `bash <setup> <case-dir>` after the case's files and
  before the CLI, contained, watched and failing exactly as the `shell-argv:`
  form's setup does (one helper, `runCaseSetup`). On `cli:` a setup that names
  `gh` is declined `bad-fixture-setup`, since this form has no `--fake-gh`. That
  text check is the fast path; the guarantee is at run time (task.255): the
  setup, and only the setup, runs under the same trip-wire `gh` first on `PATH`
  and the same `PATH` filtering (`ghFreePath`) as the shell forms, so a spelling
  the scan misses (`a=g; b=h; "$a$b"`) is declined `needs-fake-gh`, naming the
  setup, with nothing scored. The CLI entry's own `PATH` is unchanged. The
  trip-wire's stated limits carry over unchanged: an absolute path to a real
  `gh`, a `PATH` the script itself prepends, and a call backgrounded past the
  spawn.
  A directory too large to inline is the one thing still not reachable on `cli:`.

  **`shell-argv:path --argv '<JSON array>'` runs a bash script that takes
  several arguments or flags** (task.181) — `verify-push-state.sh --base …
  --scope …`, `grant-qa-cycles.sh <doc-dir> <k> [<report>]`,
  `reenter-qa-after-finalise.sh <doc-dir> <report>` — which the one-positional
  shell form cannot reach. It is `cli:`'s contract on a shell script: the same
  template grammar (one `"{input}"` element, never split, never parsed by a
  shell; `"{fixture}"` elements), the same verdict (exit 0 *accepted*, non-zero
  *rejected*, `expected` compared when a case carries it), the same record
  (`argv`, and a control keyed on its `--name`, else its argv skeleton). Per
  case and per shell, **the shell is the caller and bash the interpreter** —
  `<shell> -c 'bash "$@"' <shell> <script> ...argv` — as the one-positional
  form does: the script's shebang fixes its interpreter, and a bash script interpreted by zsh
  would fail on a bash construct and score as a refusal. A timeout or a launch
  failure is *errored*. Two things `cli:` never needed:
  - **`--fixture-setup <path>`** names a committed shell script, contained like
    the entry, run as `bash <setup> <case-dir>` before each (case, shell) run, in
    the same sandbox and env. It is how a case gets the scratch git repository
    these scripts read — commits, a gate whose `head:` is an ancestor, a halt
    snapshot. The sandbox `HOME` has no git identity, so the setup states one
    (`git -c user.name=… -c user.email=…`). **A setup that fails is *errored*,
    never *rejected*** — the engine could not build what the script needs. **A
    setup builds `"$1"` and nothing else:** its writes are watched in their own
    list, never charged to the entry, and a write anywhere else — the sandbox
    `HOME` or `TMPDIR`, a sibling case, the harness — also errors that run,
    named, because it leaves the entry's escape baseline unknown. A setup that
    needs scratch space makes it inside `"$1"`. The entry's own runs are watched
    beside the case directory as `fence:`'s are, so a write to a sibling case or
    a deletion in the harness is an escape.
    `--fixture-setup` is also valid with the Node and Python CLI form (task.254), with the same
    containment, write watch and failure rule; with `shell:`, `shell-fn:`,
    `fence:` or the JS form it is exit 2, `bad-fixture-setup`; the record carries
    it as `fixture_setup`.
  - **A case's `fixture`** (`env`, `files`) is honoured exactly as `fence:`
    honours it, and is written **before** the setup runs, so the setup may rely
    on it.
  - **`--fixture-copy <repo-relative file>`** (repeatable; `cli:`, `shell-argv:` and
    `fence:`) copies a file the repository already holds into every case directory, at
    the same relative path, byte for byte, read once per run (task.274). Name a file
    every case needs (a bundled helper, a shared config) with this flag instead of
    embedding its full text in each case's `fixture.files`: that is what made the
    task.205 cases files 0.8–1.6 MB each. A case's own `fixture.files` entry of the
    same path wins. Declined `bad-fixture-copy` for any other form, and for a path
    that is absolute, climbs, leaves the root, is a symlink or is not a file; the
    record carries the list as `fixture_copy`. In a probe plan it rides in the
    entry's `argv` like any other flag; a cases file without it runs unchanged.

  It is a shell form for `gh`: a script, a setup, or a case fixture's `env`
  values or `files` contents that name `gh` with no `--fake-gh` are declined
  `needs-fake-gh` (the case input is argv data and is not read), every `PATH`
  directory holding the host `gh` is shadowed (`ghFreePath`, as for `fence:`),
  the trip-wire `gh` is first on `PATH`, and `--fake-gh` is accepted. Like `cli:` it does not touch §2: the engine
  chooses the interpreter (`bash`), and the script and the setup are fixed by
  flags and containment-checked before anything spawns. The worked example is
  the `shell-argv` fixture pair beside `security-probe.test.mjs` — a setup and
  eight cases against `reenter-qa-after-finalise.sh`, `engages`, every case past
  its usage line.

  **`fence:<doc.md>#<heading>` with `--slot <placeholder>` runs a fenced bash
  block in a step doc** (task.180) — the shape most of this repository's
  preconditions, refusals and guards ship in, which until this form were probed
  zero times by the engine and closed with a hand-written wrapper under the gitignored
  `.claude/state/` (task.159, task.167). The engine reads the doc **on every
  run**, finds the heading among the lines **outside** fences (a bash
  `# comment` is not a heading), and takes the first ```` ```bash ```` block
  before the next heading of the same or a higher level. Every occurrence of the
  slot's text is replaced by the case's input, and the result runs as a script —
  `<shell> <script>` per case under bash and (when present) zsh, rc files off,
  cwd the case's own directory. **The slot is source substitution, not data:**
  the input becomes script text, exactly as it does for the document's reader,
  so a `$(…)` in it runs; its effects land in the case directory, inside the
  sandbox, and a write elsewhere in the sandbox is an escape — under the work dir
  that holds the case directories, so is a deletion or a new directory. **A block that takes
  several substituted inputs** gets one `--bind '<token>=<value>'` per input the slot
  does not vary (task.334): each bind's token is replaced by its value in every case,
  **before** the slot, so a case input that happens to hold a bind token is not
  rewritten, and the record carries them as `binds`. All binds are applied in one
  pass over the original block, so a value that holds another token stays literal
  and the bind order never changes the result; tokens that contain one another are
  refused, since which one matched would then be a choice. The unbound-placeholder
  check below reads the block with each token neutralised, so a bind value that
  holds a `{` is not mistaken for a placeholder. A token is matched at every one of
  its occurrences or the probe declines `bad-bind`. Binds are part of an unnamed
  control's identity: two runs of one block and slot with different binds are two
  record entries, and the same binds in any order are one. A placeholder left unbound —
  a quoted assignment value that starts with `{`, or holds a NAME-shaped `{word}`
  (a letter, then letters, digits and `_ . | / -`) inside it, wherever the assignment
  sits on its line — would
  stay verbatim, trip the block's own `*'{'*` HALT and read every case as a refusal,
  so the probe declines it `unbound-placeholder` before any case runs. A `${X}` or a
  `{a,b}` brace list is not such an assignment, and stays legal. Stated limit: a
  mid-value placeholder holding a space is not caught, and a space-free `{word}` in
  program text (an awk `{print}`) is; bind it to itself
  (`--bind '{print}={print}'`) to run such a block. **A write
  to an absolute path outside the sandbox is not observed** (an injected
  `$(touch /abs/x)`): it is a stated limit, pinned by a test, and `expected.absent`
  cannot name such a path. The engine's `OBSERVATION_LIMITS` (in `security-probe.mjs`)
  is where the limit's text lives; the run record carries its id and the DoD's Probe
  Results line prints it (task.300). With no `--fake-gh`, the `gh` text check below runs over
  the extracted block and every case's input and fixture `env` / `files` (never the
  whole document), so a block
  that resolves `gh` to a path is declined `needs-fake-gh` before anything runs. That
  check is the fast path; the guarantee is structural: for each case, every `PATH`
  directory that holds a `gh` is replaced by a copy without it (`ghFreePath`), so no
  `PATH` lookup — `type -ap gh`, `command -v gh`, from the block, an input or a
  fixture script — reaches the host binary. An absolute path, a `PATH` the block
  itself prepends, and a default-path lookup (`command -p gh`, `env -u PATH gh`,
  which search `/bin:/usr/bin`) remain the limits; the text check catches the last
  wherever it is written out in the block, an input or a fixture. A case's optional `fixture`
  supplies the rest of what the block reads — `env` (never `HOME`, `TMPDIR` or
  `LC_ALL`, which the sandbox owns) and `files` written into the case directory,
  declined when a path leaves it. **A hostile case must carry `expected`** — the
  guard's own refusal **output**, a non-empty stdout or stderr — and is declined
  without one, or with one that is only an exit code or an empty output: under
  source substitution an exit status cannot tell a refusal from a shell that
  stopped on the input (`${x:?}`, a word-split `cd`) or from an injected
  `exit`, and reading the shell's stderr to tell them apart failed in three
  consecutive QA cycles (task.180). A guard that refuses silently is therefore
  declined here, never scored. A legitimate case without `expected` is scored
  by exit status, `cli:`'s rule. A generated script that does not parse
  (`<shell> -n`) is `errored`. The order these rules apply in is
  `scoreFenceRun`'s, stated once in the engine. The record names
  `fence:<doc>#<heading>`, which resolves in every checkout, and carries the `slot`;
  a `fence:` control is keyed on its `--name`, else its slot, so two slots probed on
  one block stay two controls. **"It is prose, not
  a script" is never a reason for `boundary: false`**: a guard shipped as a
  fenced block is a boundary by what it does, and `fence:` reaches it. Like
  `cli:` it does not touch §2: the caller names one block, the engine chooses
  the command, and the sandbox, the per-case directory and the escape sentinel
  all apply unchanged.

  **`eslint:<path>#<rule-id>` runs a lint rule as the repository configures it**
  (task.319). Until this form existed a control delivered as a rule was declined
  and needed an owner override. Each case's input is source text; the
  repository's own ESLint, through its Node API, lints it **as** `<path>`, an
  existing file, so that file's configuration, parser and severity apply. The
  outcome is one reading: `<rule-id>` among the reported messages is `rejected`,
  absent from them is `accepted`, and any other rule's report is ignored. A
  `warn` counts as reported; a disable directive in the input suppresses the
  report and reads `accepted`, which is what it does under the configuration
  alone. **Flags of the repository's lint script are not reproduced**
  (`--no-inline-config`, `--config`, `--rule`): a stated limit. State the
  cases with `--cases-file`: the stock corpora are not source text. The package
  is the nearest `node_modules/eslint` between the file and the repo root, never
  one above it, and the child runs in the directory of the nearest ESLint
  configuration. A run that never reached the rule is declined, not scored: an
  ignored file, a rule no applicable configuration names (a misspelt id looks
  the same as an absent control), a configured rule no plugin defines, or an
  input that does not parse. **The directory is a guess when a repository has
  more than one configuration between the file and its root**: the nearest one
  is taken, and an ignore file or a relative pattern of an outer one, which the
  repository's own command would read from its own directory, is not. Name a
  file whose nearest configuration is the one the command uses. A rule the
  configuration names at `off` **is** scored, and reads `absent`. The input is
  text handed to ESLint and is never written to the repository; the child runs
  outside the sandbox, so a write its configuration makes is not observed
  (`outside-sandbox-write`).
- **What is still declined, and recorded as declined:** a script or CLI that
  reads its input from stdin, anything that must open a socket; a live database sink; anything that needs
  the network (a CLI that consults `gh` included — `--fake-gh` is a shell-form
  flag). These are limits of the entry forms,
  not reasons to record `boundary: false` — the boundary exists whether or not
  the engine can reach it, and §5.1 is how it is tested.
- **No probe opens a network connection.** Both motivating defects are pure
  composers; if a target needs the network, that is a decline.
- **A probe sees one input, not the population behind it.** When the
  boundary's output is an identity — an id, key or path another command later
  resolves — build the fixture through the producer the real path uses (the
  engine's own scan, say), in a population that holds a colliding sibling
  (same key, different record), and assert where the downstream resolver
  lands, not only whether the boundary accepted the input. One entry per
  fixture cannot see a coercion upstream or a first-match resolve downstream;
  task.150 spent three QA cycles finding them one layer at a time (obs #209).

The precondition — a pure-ish predicate, composer, single-argument script,
argv-driven Node or Python CLI or shell script, or fenced bash block with one
placeholder — is what the
boundary rule selects for anyway. If it turns
out that most real controls are reachable by none of the forms and the engine declines almost
everything, **that is a finding to record here in this section**, not something
to paper over by loosening §2.

### 5.1 When the sink is declined and the reviewer probes it by hand

A declined sink (a stdin-reading script or CLI, a networked control — what no
entry form reaches) is not exempt from being tested; it is exempt from the
*engine*. **Reach for this only after the entry forms have been tried** — a
one-argument script is `shell:`'s job, a shell script taking several arguments
or flags is `shell-argv:`'s (with `--fixture-setup` when it needs a
repository), a Node or Python CLI driven by its argv is `cli:`'s (with `--fixture-setup` when it
reads repository state) and a fenced bash block
in a step doc is `fence:`'s, and a by-hand probe of any of them is the self-report the engine
exists to remove. A `cli:` probe exercises **one arm**
— the CLI's own argv; the other arms below (a wrapper, an env-var path) still
need the by-hand rule when they reach the same sink. When the reviewer executes such
candidates itself, two rules apply that the engine would otherwise have enforced:

**Every refused shape is re-tried through every arm that reaches the same sink.**
A CLI has more than one way in — its own argv, a `--` passthrough, a wrapper such
as `npm run` / `npx`, a path taken from an environment variable — and each arm
parses independently. On task.111 the absolute-path form was refused by the first
arm tried and the enumeration stopped; the `npm run` wrapper passed the same
string through untouched and reached the sink (obs #91). An arm is recorded clean
only after the shapes refused elsewhere have been run through it, and the
absolute form of any shape the arm accepted relatively has been run under the same
arm. Record the arm × shape pairs tried, not only the verdict.

**A by-hand probe runs under a minimal environment, in a scratch checkout, with a
throwaway `HOME`.** The engine's `sandboxEnv()` allow-lists six keys for exactly
this reason; a probe run from the reviewer's shell inherits the reader's entire
session — API keys, `GH_TOKEN`, `CLAUDE_*`, npm config, and the `.claude/` /
`.agents/` links of the working copy. On task.111 an executed candidate launched
two agent sessions from inside the review (obs #97). The floor:

```bash
# Minimal env: only what the command under probe needs. Add keys deliberately.
env -i PATH=/usr/bin:/bin:/usr/local/bin HOME="$(mktemp -d)" \
  <command> <candidate>
```

and the working directory is a scratch clone (`git worktree add` of the PR head is
enough) that carries no `.claude/`, `.agents/` or credential files. A probe that
needs a variable the minimal env removed is a probe whose result must say so.
Anything an executed candidate writes lands under the throwaway `HOME` or the
scratch tree, and the reviewer diffs both afterwards — the by-hand equivalent of
the engine's sentinel directory.

### 5.2 Which deliverables the rule names — the signals live in one module

The signal list a reader applies at Step 1b (finalise) and Step 3b (QA) is data,
not only prose: `probe-boundary-signals.mjs` beside this file exports
`BOUNDARY_SIGNALS` and `classifyBoundaryText(text)`, and the prompts' bullet
lists are its `description`s. The fifth signal is the one task.121 lacked — **a
script or function whose own header says it refuses, never guesses, or fails
closed is a boundary by its own words, in any language.** `qa-cycle.sh`'s header
("refuses rather than guesses") classifies as one; the task.121 gate-5 note ("the
helper reads filenames and prints a bounded integer") carries no signal, which is
why a reader applying only the JS-shaped ones recorded `boundary: false`
against a script that said otherwise. A test calls the classifier on both.

## 6. Exit codes

`0` clean / `1` findings / `2` hard error, per the repository convention stated at
the top of `qa-execute-snippets.mjs`.

**`unverifiable` exits `1`, not `0`.** A CI check reading `$?` cannot otherwise
tell "the control holds" from "we could not tell" — and making those two
indistinguishable at the exit code is the same defect this engine exists to
close, one layer further out.

| Outcome | Exit |
| --- | --- |
| `engages` | 0 |
| `present-but-inert` | 1 |
| `absent` | 1 |
| `unverifiable` | 1 |
| **any verdict, with `escapes` non-empty** | **1** |
| bad argument, unreadable `--cases-file`, invalid `--timeout` | 2 |

**An escape overrides the verdict.** A probe that wrote outside its sandbox exits
non-zero even when the control it was probing scored `engages`. The verdict
describes the *control under probe*; the escape describes the *probe itself*, and
a caller reading only `$?` must not be told the second was fine because the first
was. The default (non-`--json`) summary line appends `ESCAPED n` for the same
reason — the sentinel is the last line of containment, and it was previously the
one result that line dropped.

`--timeout` is validated with the same rule the spawn budget applies to its env
vars: a plain decimal integer, minimum 1. `0` is rejected specifically because it
parses cleanly and means **no timeout** to `spawnSync` — it reads as "be quick"
and would silently remove per-case containment.

---

## See also

- [`qa-runnable-prose-detection.md`](qa-runnable-prose-detection.md) — the same
  argument for the snippet path, including §3aa on the absent OS sandbox
- [`security-input-corpus.md`](security-input-corpus.md) — the corpus this
  consumes (task.79)
- [`mutation-proving.md`](mutation-proving.md) — the procedure every verdict
  branch above was proved with
- `probe-boundary-signals.mjs` — the signal list as data, and the classifier
  a test can call (§5.2)
