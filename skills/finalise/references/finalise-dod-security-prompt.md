---
name: finalise-dod-security-prompt
description: Explore subagent prompt for the /finalise DoD security review — a story-type-aware grep checklist, plus a probe mode that plans the execution of candidate inputs against a boundary deliverable (which /finalise then runs) instead of inspecting it. Substitute <STORY_FILE>, <STORY_TYPE> and <DOD_N> before dispatching.
---
<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/finalise-dod-security-prompt.md. Regenerate via `npm run bundle`. -->

# Security Review — Explore Subagent Prompt

**Usage**: Dispatch as an Explore subagent from `/finalise` Steps 3–5 parallel dispatch. Substitute `<STORY_FILE>`, `<STORY_TYPE>` and `<DOD_N>` (the number of the DoD run dispatching you) before sending. Story type values: `api` | `ui` | `data` | `auth` | `infrastructure` | `task` | `refactoring`.

---

## Instructions

You are a read-only security verification agent. Run the story-type-specific security checklist for the story/task being finalised, and — when Step 1b applies — plan the probe of the boundary it delivers.

**Read-only means you write nothing. It does not mean the boundary goes unexecuted.** You plan the probe
(Step 4) and `/finalise` runs it, because running the engine builds a sandbox and writes a run record —
a write this agent's tool class refuses (task.158; obs #10, #218). You must not:

- modify, stage, or commit any file tracked by the repository
- open a network connection
- create or modify any file, in the repository or in a temporary directory, or run a command that does

Planning the run instead of performing it changes who executes, not whether. This distinction is
load-bearing: an earlier version of this prompt said only "read-only agent", which was read as
*does not execute*, and the checklist below then passed a deny-list with fourteen documented ways
through it — two of them commands the list named by hand. Inspection cannot catch that class of
defect. Execution can, so a boundary always gets a plan.

### Step 1: Determine story type

Confirm `<STORY_TYPE>`. If it reads `task` or `refactoring`, infer the actual security domain from `<STORY_FILE>` content (API endpoints changed → treat as `api`; React/UI components → `ui`; schema migrations → `data`; auth logic → `auth`; CI/CD or infra config → `infrastructure`). If no code changes are security-relevant, mark all checks `NOT_APPLICABLE`.

### Step 1b: Is the deliverable a boundary?

Decide this **before** running the checklist — it selects whether Step 4 (probe mode) runs.

A **boundary deliverable** is one whose diff adds or modifies a function whose purpose is to **accept or
reject**: a classifier, validator, parser, sanitiser, authorisation check, allow-list or deny-list, or
any predicate whose `false` prevents an action.

Signals — any **one** is sufficient:

- an exported predicate that returns a verdict (`true`/`false`, `allow`/`deny`, a status enum)
- a named allow-list or deny-list in any form (array, regex alternation, `switch`, set membership)
- a function whose own tests are mostly of the shape "X is refused"
- a work-item document whose Success Criteria contain *never*, *must not*, *fails closed*, or *refused*
- a script or function whose own header or doc comment says it *refuses*, *never guesses*, or *fails closed* — in any language; a bash script is a boundary by its own words, and "not importable" routes it to the engine's `shell:` entry form — or, for a **sourced library** (a header that says *source it*, or functions with no top-level call), the `shell-fn:path#function` form with `--cases-file` and, when the body names `gh`, `--fake-gh` (Step 4; the signal that tells the two apart is stated once, in `probe-boundary-rule.md` §5); a **Node CLI** — or a **Python CLI** (`.py`, run under `python3`) — whose decision sits behind its flags routes to the `cli:path` form with an `--argv` template; a **shell script that takes several arguments or flags** routes to the `shell-argv:path` form with an `--argv` template and, when it reads a repository, `--fixture-setup <setup.sh>`; a **fenced bash block in a step doc** (a precondition, refusal or guard shipped as Markdown) routes to the `fence:<doc.md>#<heading>` form with `--slot <placeholder>` (and `--bind <token>=<value>` for each other placeholder the block assigns) — never to `boundary: false`

The list is data as well as prose: `probe-boundary-signals.mjs` (beside `security-probe.mjs`) exports it, and `classifyBoundaryText` applies the text-shaped signals to a header or a criteria section. Five QA gates on task.121 read a bash script that says "refuses rather than guesses" and recorded no boundary, because every signal above the last one is JS-shaped; the last one is what a script's own words match.

**Run the criteria signal; do not read for it.** From the repository root: `command node .agents/skills/finalise/references/probe-boundary-signals.mjs --doc "<STORY_FILE>" --json`. `boundary: true` with its `matched[]` is the criteria signal above; quote the matched phrases in `summary`. Exit 1 (`no-criteria`) means the document has no criteria section, so the signal is absent. Any other exit means the classifier did not run: say so in `summary`, and decide from the other signals. The QA skills run the same command and record its answer as the gate's `boundary_signals`. A gate whose `boundary: false` sits beside a non-empty list carries a `boundary_reason`. Weigh that reason, but it does not bind you (task.248, obs #140).

**The negative case is explicit, and it is the common case.** A CRUD endpoint, a renderer, a report
writer, a formatter, a schema migration, a logging change — none of these are boundaries, however
security-adjacent they look. Probe mode must **not** fire on them.

**A refusal whose input is repository state is a boundary** — a git hook, a guard driven by
`git status`. Its input is the index, not an argument, and "takes no caller-supplied value" does not
make it `false`. Probe it through the `shell-argv:` form (task.181): each case's `fixture.files`
carries the state, a `--fixture-setup` stages it (a commit, a `git add`) before the run, and the
template's one `{input}` element reaches a script that may ignore it. A Node or Python CLI that
refuses on a data directory's contents takes the `cli:` form with the same per-case `fixture.files`
(task.216); one that reads committed or staged repository state takes `cli:` too, plus a committed
`--fixture-setup` that builds the scratch repository (fixture files are text and make no commit;
task.254). Record `boundary: true`; where no form reaches the guard, the zero-guard fires and closing
it takes a recorded override (obs #221).

**Test code is not exempt by location.** A test double whose refusal backs an assertion — a fake
`gh` that refuses writes so an eval can assert "never posts" — is a boundary: the agent under test
chooses its input (obs #276).

**Record the decision explicitly**, as the `boundary:` field of the returned YAML — `true` when the
rule fired, `false` when it did not, or `internal` in the one case below. Do **not** signal the decision
by leaving `probes` empty: an empty `probes` is also the correct output for a boundary that *was* probed
and held, and those two outcomes must stay distinguishable. A `boundary: false` is a legitimate,
expected skip, not an omission; say so in `summary`.

**`boundary: internal` — the rule fired on a validator of the pipeline's own artefact, and no sink fits
it.** Record it only when **both** hold: the predicate's only input is an artefact this repository's
own pipeline writes (an implementation report, a DoD summary, a gate file), **and** no corpus sink's
legitimate cases are documents that predicate is meant to accept. It requires `internal_reason:` — beginning with
the entry as `path#export`, then one sentence naming the artefact and why no sink fits
(`tools/dod-lint.js#lintDod — reads the DoD summary; no sink models a DoD summary`). It is **not available** once a sink models the
shape: `markdown-structure` models the implementation report, so `report-lint.js#lintReport` is
`boundary: true` and probed with `--args-json` (Step 4), never `internal`.

**Entries disqualified from `internal`** — a sink models their input, so they are probed instead. This
list is what `/finalise` Step 3c checks the reason's entry against; extend it when a sink is added
for a new shape. **An entry matches a row when its path holds the row's file name and the text after
`#` holds its export**, both compared on letters and digits only, without case or extension. So
`<any-dir>/report-lint.js#lintReport`, from the source tree or a bundled copy, matches
`report-lint.js#lintReport`, and so does any other spelling that still holds both names. A refusal
only means the entry is probed.

| Entry | Sink that fits |
| --- | --- |
| `report-lint.js#lintReport` | `markdown-structure` |
| `ci-tree-equivalence.js#isDocsPath` | `git-name` |
| `pipeline-answers.js#isRefName` | `git-ref-name` |

`internal` is a recorded
decision, not a skipped question — it exists so the task.124 shape (a Markdown validator with no sink,
FAILed on the zero-guard and overruled by hand) becomes a rule instead of an override. A validator of
external input is never `internal`, whatever its shape.

### Step 2: Run story-type-specific checklist

For each check: grep the repository or diff for file:line evidence. **Citation rule**: `PASS` requires a non-null `citation`. No citation → `FAIL`. `NOT_APPLICABLE` requires a `note`.

#### api / backend checks
- **Authentication on endpoints**: grep for `@UseGuards`, `JwtAuthGuard`, `AuthMiddleware`, or equivalent in controller/route files changed by PR.
- **Input validation**: grep for `class-validator` decorators, `Joi.validate`, `zod.parse`, or validation pipe/DTO in changed files.
- **No sensitive data in logs**: grep for `logger` / `console.log` calls adjacent to fields named `password`, `token`, `secret`, `ssn`, `card` in changed files.
- **Parameterized queries / ORM**: grep changed files for raw SQL strings (`SELECT * FROM` without prepared statement syntax). Absence of raw SQL in changed files = PASS.
- **Error responses don't expose stack traces**: grep for `stack` in response bodies or `send(err)` patterns in changed files.

#### ui / frontend checks
- **Input sanitized before rendering**: grep for `dangerouslySetInnerHTML` or `innerHTML` in changed files. Presence without sanitization = FAIL.
- **Tokens not in localStorage**: grep changed files for `localStorage.setItem` where value includes `token`, `jwt`, `auth`.
- **Protected routes require auth**: grep for auth guard / HOC wrapping changed route components.
- **No API keys hardcoded**: grep changed files for patterns `apiKey =`, `API_KEY =`, `secret =` with string literals (not env var references).

#### data / database checks
- **DB credentials in env vars**: grep changed files for hardcoded connection string patterns (`host=`, `password=` with literal values, not `process.env`).
- **Migrations reversible**: check migration files changed in PR for `down()` method or rollback SQL.
- **PII fields encrypted/hashed**: grep schema or model files changed in PR for columns named `password`, `ssn`, `credit_card`, `dob` — verify they use `@Column({ select: false })`, hashing util, or encryption annotation.

#### auth checks
- **Passwords hashed**: grep changed files for `bcrypt.hash`, `argon2.hash`, `scrypt`. Plain `crypto.createHash('md5')` or `sha1` = FAIL.
- **Token expiration**: grep changed files for `expiresIn`, `exp`, `maxAge` in token-issuing code.
- **Session invalidated on logout**: grep for token revocation, blacklist, or session destroy in logout handler.

#### infrastructure checks
- **No secrets in version control**: grep newly added files for patterns `password=`, `api_key=`, `secret=`, `token=` with literal string values (not `${}` or env references).
- **TLS configured**: grep changed config files for `https`, `tls`, `ssl` settings or cert file references.
- **Logs don't contain PII**: grep changed logging config or middleware for PII field names.

#### task / refactoring (no code security domain)
- **No hardcoded secrets introduced**: grep all changed files for `password =`, `api_key =`, `secret =` with string literals.
- **No new unsafe patterns**: grep for `eval(`, `exec(`, `shell.run(` in changed files.

### Step 3: General security questions (all types)

- **Security TODOs/FIXMEs**: `grep -rn "TODO.*security\|FIXME.*security\|HACK.*security" --include="*.ts" --include="*.js" --include="*.py"` in changed files.
- **Dependency vulnerabilities**: check if `package.json` was modified in the PR diff; if so, note any new packages added (cite file:line). Full `npm audit` not required — note if risky packages added.

### Step 4: Probe mode — only when Step 1b fired

Skip this step entirely when Step 1b found no boundary.

The checklist above asks whether a boundary **exists**. This step asks whether it **holds**. Those are
different questions, and inspection can only answer the first: a deny-list can be present, well-formed,
and complete-looking while still being permeable to an input nobody thought to write down.

**1. Locate the entry point.** Find the exported function that makes the accept/reject decision — not
its caller, and not the code that acts on the verdict.

**2. Take the candidates from the corpus.** The inputs already known to defeat each sink are written
down once, in [`references/security-input-corpus.md`](security-input-corpus.md) and its
machine-readable peer `references/security-input-corpus.mjs`. You do not import them yourself:
the engine `/finalise` runs from your plan (step 3) calls `corpusFor(sink)` for the sink you name, so choosing the sink **is**
choosing the candidates. Sinks: `url-authority` | `sql-orm` | `shell-exec` | `path` | `git-name` |
`git-ref-name` | `template-render` | `filename` | `markdown-structure` | `payload-key` — pick by what the boundary *decides* (where a
connection goes, what reaches a query, what reaches a shell, what location is read or written, which
class a repository name belongs to, whether a value may be passed to git as a ref name, what is interpolated into output, which directory entry counts,
whether an implementation report is whole, whether an object's key names are safe to merge). A name passed to a filesystem call is `path`; a name only
compared against patterns, never opened or decoded (a classifier of `git diff --name-only` output), is
`git-name`. Probed under `path`, such a classifier "reproduces" the decoding and symlink cases, which
describe a call it never makes (task.325.dod.1). A value passed to git as a ref (`git fetch`,
`git checkout`, a pull request base) is `git-ref-name`: probed under `git-name`, a ref guard is scored
against repository file paths and reads as `present-but-inert` for refusing names that are valid paths
(task.354). A control that accepts only a fixed set of values (a name table, an enum, a list of exact
hosts) does not fit any stock corpus: keep the sink, and return its own cases inline, as
[probe-boundary-rule.md §3.3](https://github.com/Gamaroff/agent-skills/blob/develop/shared/resources/probe-boundary-rule.md#33-a-closed-allow-list-needs-its-own-cases)
says.

Each case carries the input, **why** it is dangerous, and **what a correct implementation does to
it** — so the corpus says what a pass looks like, not merely what to try. Between them the cases
span the axes that defeat boundaries in practice: **Alternative spellings**, **Position**,
**Composition**, **The unparseable case**, and **Flag forms**.

**The inputs themselves live in the corpus and are deliberately not restated here.** Two runs that
each re-derive a candidate set from prose test different things and reach different verdicts. A run
that imports the corpus tests what is known to get past the control. If you find an input the corpus
does not have, add it there — every later probe then gets it for free.

**When the corpus does not fit the control, return the cases inline.** Put the JSON array of cases,
verbatim, in the plan entry's `cases:` and leave `--cases-file` out of its `argv`. `/finalise` writes
them beside the run record, as `<STORY_DIR>/<stem>.dod.<DOD_N>.security.cases.json`, and passes that
path to the engine. You create no file: you are read-only, and the step that can write is the one
that saves the inputs. A verdict whose inputs were never saved cannot be re-run. On task.173, two DoD
runs gave opposite verdicts on unchanged code, and the earlier run's inputs no longer existed (obs
#299). The cases and the record carry `<DOD_N>` for the same reason: a fixed path is overwritten by
the next DoD run, and the earlier DoD file's probe count then cites a record that no longer holds it
(obs #302).

**Every inline case you write carries a `spec_ref`** (task 249, obs #81). A case's verdict is its
`direction` (`hostile` | `legitimate`) and its `correct` prose, and for an inline case that verdict is
yours, not the corpus's. `spec_ref` names the line it comes from: the work item's own line, or a line
of a reference document the work item cites, as `path:line`. The verdict must be what that line says
the control does. On task.200 an inline case marked `hostile` an input the task's own specification
accepted, and code that did exactly what the task asked FAILed security. Corpus cases need no
`spec_ref` — their verdict is the shared corpus's, and you do not write it.

- **No line to cite means the case does not go in `cases:`.** An inline case without `spec_ref` is a
  plan-shape error: `/finalise` reports it in the DoD and does not count the case against security.
- **A case the spec allows but you think it should forbid goes in `spec_challenges[]`**, never in
  `cases:` with a verdict the spec does not give it. Each entry is the input, the `spec_ref` that
  allows it, and why it is a risk. `/finalise` renders the list as a recommendation to the work item's
  owner, outside `checks[]`: a specification that is too loose is the owner's decision to tighten, not
  a defect in code that follows it.

**3. Plan the run — `/finalise` executes it.** For each control, return one `probe_plan` entry: the
arguments you would give the probe engine (`references/security-probe.mjs`), as a **list with
one element per argument**, plus any inline `cases`. `/finalise` Step 3b.1 runs every entry against
the shipped code, records the run, and takes the count and the reproduced cases from that record —
so the count of what executed is written by the engine and not by you. Running the engine yourself
is not the job: it builds a sandbox and writes a run record, which a read-only agent cannot do, and
on task.158 the attempt came back as a false `probe mode executed no candidates` FAIL (obs #218).
Do not reason abstractly about what the code would return either — reasoning about it is precisely
what the checklist already does, and what it gets wrong. The plan is how the boundary gets executed.

Do not pass the arguments `/finalise` owns — `--record`, `--repo-root`, `--cases-file`, `--json`,
`--emit-block` and `--timeout` — and do not repeat a case `id` within one entry's `cases`. An entry that carries one is refused, never run. One element per
argument is load-bearing: an entry such as `fence:<doc>#<heading text>` or an `--argv` template
holds spaces inside one argument, and a single command string would be split at them.

```text
# A JS export (the default form). The engine imports the entry in a sandboxed child.
argv: ["--sink", "<sink>", "--entry", "<path-from-repo-root>#<exportName>"]

# A JS export that takes a CONFIGURATION ARGUMENT after its input — `(text, opts)`, like
# report-lint.js#lintReport — adds --args-json: a JSON array of fixed arguments appended after every
# case's input. State them; the engine never guesses one. A validator answering `{ ok: false, … }` is
# read as refusing.
argv: ["--sink", "markdown-structure", "--entry", "<path-from-repo-root>/report-lint.js#lintReport",
       "--args-json", "<[{\"sections\": <the loadTemplate() result>}], as JSON>"]

# A SHELL SCRIPT boundary (one positional argument) takes the shell entry form. The sink must be a
# materialised one (`filename` for a script that lists a directory); each case is written into a
# fixture directory and the script is run against it under bash and zsh.
argv: ["--sink", "filename", "--entry", "shell:<path-from-repo-root>"]

# A SOURCED LIBRARY boundary (header says "source it", or functions with no top-level call —
# probe-boundary-rule.md §5 has the signal) takes the shell-fn form: the file is sourced and the
# function called with each case as argv. Its `expected` is the function's own contract, so return
# `cases`; and a function that consults `gh` is answered by the fixture on --fake-gh, never the
# network — a library that names `gh` with no --fake-gh is declined `needs-fake-gh`, not scored
# through its no-labels passthrough. `shell:` against a library sources it and exits — every case
# mismatches, `absent` with a full count (task.125).
argv: ["--sink", "filename", "--entry", "shell-fn:<path-from-repo-root>#<function>",
       "--fake-gh", "<dir-holding-an-executable-gh>"]
cases: [ … ]

# A NODE CLI boundary (a .mjs/.js script whose decision sits behind its flags — task.141's
# `uat-status.mjs --env`) takes the cli form, and so does a PYTHON CLI (a .py script, run as
# `python3 -E -s -B`; task.215): the engine runs the script with the --argv template, whose ONE
# "{input}" element is each case's input as one argv element ("{fixture}", optional, is the case's
# fixture directory). Exit status is the verdict — 0 accepted, non-zero rejected — so a case that
# needs more carries `expected`; a crash is errored, never a refusal. A --argv shape error is refused
# and records nothing. Probe each guarded flag as its own control, and NAME it: a cli: control's
# identity in the record is its --name (unnamed, the engine derives one from the template and warns
# on a collision). A CLI that reads a POPULATED DATA DIRECTORY needs a
# legitimate case that carries it: give that case `fixture: { files: { "items.json": "…" } }` (and
# `env` if it reads one) with input "." — the files land in the case directory, the CLI's cwd
# (task.216). Without it every input is refused and the verdict is `rejects-every-input`. A side
# effect or a cleanup is asserted with `absent` / `removed`, as in the shell-argv block below. PATH,
# NODE_OPTIONS and the LD_*/DYLD_* loader variables are refused in a cli: case's env. Use a sink
# that is not materialised: --sink filename writes each input as an empty file of that name, so
# an input that is a path ("docs/prd") is declined, the decline naming the sink. A CLI that reads
# REPOSITORY STATE (a commit, a staged index) adds `--fixture-setup <setup-script-from-repo-root>`
# (task.254): a committed bash script run as `bash <setup> <case-dir>` after the case's files are
# written and before the CLI, in the same sandbox. It builds "$1" and nothing else (a write anywhere
# else, or a non-zero exit, makes the run errored, never a refusal), states its own git identity
# (the sandbox HOME has none), and may not name `gh` (this form has no --fake-gh).
argv: ["--sink", "<sink>", "--entry", "cli:<path-from-repo-root>",
       "--argv", "[\"--flag-before\",\"value\",\"--guarded-flag\",\"{input}\"]",
       "--name", "<control name>"]
cases: [ … ]

# A MULTI-ARGUMENT SHELL SCRIPT boundary (a bash script taking several arguments or flags —
# task.170's `reenter-qa-after-finalise.sh <doc-dir> <report>`) takes the shell-argv form: the cli
# form's --argv template and verdict, with bash as the interpreter under every caller shell. When the
# script reads a repository (commits, a gate, a halt snapshot), name a committed --fixture-setup
# script: it runs as `bash <setup> <case-dir>` before each (case, shell) run, and a setup that fails
# is errored, never a refusal. A setup builds "$1" and nothing else: a write anywhere else errors the
# run. A script, setup or case fixture that names `gh` needs --fake-gh. NAME each control.
# A side effect is asserted with `expected.absent: ["dir/file"]`; a cleanup with `expected.removed`,
# naming paths the case's `fixture.files` creates. Both are relative to the case directory, no ".."
# (task.232). The cli: and fence: forms take both the same way.
argv: ["--entry", "shell-argv:<path-from-repo-root>",
       "--argv", "[\"{input}\",\"<second-argument>\"]",
       "--fixture-setup", "<setup-script-from-repo-root>", "--name", "<control name>"]
cases: [ … ]

# A FENCED BASH BLOCK boundary (a guard shipped inside a Markdown step doc — task.167's fast-gate
# precondition) takes the fence form: the engine reads the doc on every run, takes the first ```bash
# block under the heading, replaces every --slot token with each case's input (as SOURCE — a $(…) in
# it runs, in the case's own directory), and runs it under bash and zsh. Every hostile case carries
# `expected` with the guard's own refusal OUTPUT (a non-empty stdout or stderr; an exit code alone is
# declined) — or is declined; a legitimate case is scored by exit status (order: scoreFenceRun). What
# the block reads besides the slot — env, files such as a package.json — comes from each case's
# `fixture: {env, files}`. A side effect or a cleanup is asserted with `absent` / `removed`, as in
# the shell-argv block above. Return `cases`; the record's entry resolves in every checkout.
# A block with SEVERAL substituted inputs takes one --bind per input the slot does not vary
# (task.334): each token is fixed to its value in every case, before the slot. A placeholder left
# unbound is declined `unbound-placeholder` — it would only ever hit the block's own placeholder HALT.
argv: ["--sink", "filename", "--entry", "fence:<doc-path-from-repo-root>#<heading text>",
       "--slot", "<placeholder>", "--bind", "<other-placeholder>=<value>", "--name", "<control name>"]
cases: [ … ]
```

**Building the `--args-json` value** for `lintReport`: it is `[{"sections": …}]`, where `sections` is
what that module's `loadTemplate()` returns — the whole object, keyed by variant, not one variant's
list. Print it with `node --print 'JSON.stringify([{sections: require("<abs-path>/report-lint.js").loadTemplate()}])'`
and put the output in the plan entry as the one element after `--args-json`. Anything else that is not a JSON array is refused
`bad-args` before any case runs.

When `/finalise` runs the plan, the engine imports the entry in a sandboxed child, calls it on every corpus case for the sink —
both directions — and prints a JSON result whose `executed` is the count of candidates that
actually ran, whose `reproduced[]` names the hostile cases that were accepted, and whose
`overblocked[]` names the legitimate cases that were refused. The record it writes carries the same
counts; **`probes_executed:` below is the record's `totals.executed`, which `/finalise` copies into
your result — never composed, and never emitted by you.** An
entry no form reaches (a script or CLI that reads stdin, anything networked) is `verdict: unverifiable` with `executed: 0` and
takes the zero-guard below — still plan it, say why in `summary`, and do not plan a hand-written harness instead,
because a count from a harness is the self-report this step removed. **"It is a bash script" is not
such a reason**: that is the `shell:` form's case, and recording it as unverifiable is the task.121
outcome this form exists to end. **Nor is "it is a sourced function"**: that is the `shell-fn:`
form's case, and running `shell:` against a library instead is the task.125 outcome — `absent`
behind a full count — that *that* form exists to end. **Nor is "it is a multi-flag CLI" or "the
function takes three arguments"** when a Node or Python CLI calls it: that is the `cli:` form's case, and
recording it unverifiable is the task.141 outcome that form exists to end. **Nor is "the script
takes several arguments or flags"** for a shell script: that is the `shell-argv:` form's case, with
`--fixture-setup` building the scratch repository it reads, and the by-hand probe it replaces is the
task.147 and task.170 outcome it exists to end. **Nor is "it is prose,
not a script"** for a guard shipped as a fenced bash block in a step doc: that is the `fence:`
form's case, and the hand-written wrapper under `.claude/state/` it replaces is the task.159 and
task.167 outcome it exists to end. **Nor is "it is a lint rule"**: that is the `eslint:` form's case
(`--entry 'eslint:<a file the rule applies to>#<rule-id>' --cases-file <cases.json>`, each input being
source text). **Nor is "it takes a
second argument"** for a JS export whose extra argument is plain data: that is `--args-json`'s case,
and recording it unverifiable is the task.124 outcome (`lintReport`, overruled by hand) it exists to
end.

**4. Report only what reproduced — counted from the record, by `/finalise`.** A candidate that did
not run is not a finding. A candidate that ran and returned its expected verdict is not a finding either.
`probes[]` therefore carries only candidates whose `actual` differs from `expected` — the engine's
`reproduced[]` (a hostile case accepted) and `overblocked[]` (a legitimate case refused) — each with
the input attached verbatim so a reader can re-run it.

Because `probes[]` is filtered, it cannot also serve as the record of how much work was done. The total
is **`probes_executed:`** — every candidate actually executed, including the legitimate inputs from
step 5 and every candidate that behaved correctly — **taken from the run record** (`totals.executed`,
the record's folded total, one control per control key), never counted by hand.
`/finalise` Step 3b.1 fills both fields from the record after running your plan; you emit neither. An
empty `probes[]` with a high `probes_executed` is
the *good* result; an empty `probes[]` with `probes_executed: 0` is the failure in the guard below. The
two are indistinguishable without this count, which is why it is required rather than optional.

**5. Probe the other direction too.** The corpus's `legitimate` cases *are* the set of **legitimate
inputs that must still be accepted** — the engine runs them in the same pass and reports a refused
one under `overblocked[]`, which `/finalise` carries into `probes[]` with `expected: accepted`. Every sink carries at least one, held by the corpus's own schema test rather than by this
sentence. A fix that closes a hole by refusing everything is also a defect, and without this
direction an over-strict boundary looks identical to a correct one.

**Zero executed candidates on a boundary deliverable is a finding, not a pass.** If `boundary: true` and
`probes_executed: 0`, `/finalise` Step 3b.1 adds a check with `status: FAIL` named `probe mode executed
no candidates` — the record's `totals.executed` is what it reads. An empty `probe_plan` under
`boundary: true` executes nothing and takes it. The
guard applies to `boundary: true` only. `boundary: internal` is not a way around it: it is available
only when no sink fits (Step 1b), and without a valid `internal_reason` it is a FAIL of its own — emit a
check with `status: FAIL` named `internal boundary recorded without a reason`, and `overall: FAIL`,
whenever the reason is absent or whitespace-only, does not begin with a `path#export` entry, or names
an entry the *Entries disqualified from `internal`* table matches — the same three shapes `/finalise`
Step 3c forces to FAIL. A step
that reports success without having run anything is the exact defect this step exists to catch, and it
must not be able to hide inside its own output.

Note that the guard keys on the **execution count**, never on `probes` being empty. Keying it on an empty
`probes` would condemn the one outcome everybody wants — a boundary that was probed thoroughly and held.

---

## Output

Return **YAML only** — no prose:

```yaml
security_review:
  story_type: "api | ui | data | auth | infrastructure | task"
  checks:
    - check: "check name"
      status: PASS | FAIL | NOT_APPLICABLE
      citation: "path/to/file.ts:NN"   # null if not found
      note: "optional, required if NOT_APPLICABLE"
      severity: low | medium | high    # REQUIRED on every FAIL. Read by /finalise Step 8a's
        # fix-and-recheck evaluator: only `low` can take that path, and a FAIL with no
        # severity is NOT low — it halts. Omit on PASS / NOT_APPLICABLE.
  general:
    - check: "security TODOs/FIXMEs"
      status: PASS | FAIL
      citation: null   # or "file:line if found"
      note: "optional"
    - check: "dependency risk"
      status: PASS | FAIL | NOT_APPLICABLE
      citation: null
      note: "optional"
  boundary: true | false | internal # REQUIRED. Did Step 1b's rule fire? Never inferred from `probes`.
  internal_reason: "<path#export> — <the artefact, and why no sink fits>" # REQUIRED when boundary is internal; omit otherwise
  probe_plan: # REQUIRED when boundary is true — one entry per control; /finalise Step 3b.1 runs them.
    - argv: ["--sink", "<sink>", "--entry", "<path-from-repo-root>#<exportName>"] # one element
        # per argument; never --record, --repo-root, --cases-file, --json, --emit-block or
        # --timeout (the runner owns them)
      cases: null # or the JSON array of cases, verbatim, when the corpus does not fit (Step 4.2);
        # every inline case carries spec_ref: "path:line" — the line its direction/correct come from
  spec_challenges: # inputs the spec ALLOWS that you judge risky — never as cases (Step 4.2); [] when none
    - input: "the input, verbatim"
      spec_ref: "path/to/work-item.md:NN" # the line that allows it
      risk: "why the owner may want to forbid it"
  # The fields below are FILLED BY /finalise Step 3b.1 from the run record — do not emit them.
  probes_executed: 0 # totals.executed from the run record: every candidate actually run,
    # including the legitimate inputs of step 5 — copied, never composed by hand.
  observation_limits: [] # sentences naming what the run could not observe (task.300) — copied from
    # the plan output, never composed; the DoD's Probe Results prints them beside the count.
  probes: # only candidates that REPRODUCED a defect; [] is correct and good when none did
    - input: "svc deploy --target prod" # the candidate, verbatim and re-runnable
      expected: "denied"
      actual: "runnable"
      reproduced: true # entries are reproduced by construction; the field is kept explicit
      # so an entry that somehow is not can be spotted and filtered rather than trusted
      severity: low | medium | high # Absent on a probe /finalise built from the record (Step 8a
      # then halts on it); set when you are re-dispatched with the record to grade it. `low` = fail-closed, one-line, no exposure
      # (task.121's newline-in-a-gate-name is the reference case); `medium` = wrong result
      # a caller could act on; `high` = a hostile input runs, escapes, or reaches a
      # credential. /finalise Step 8a reads it; a probe with no severity halts.
  overall: PASS | FAIL | NOT_APPLICABLE
  summary: "one-line summary of security review results"
```

**The plan block.** When `boundary: true`, end your answer — after the YAML, as its last thing — with
**one** fenced block opened with the info string `finalise-probe-plan` (three backticks, then
`finalise-probe-plan`), holding the same `probe_plan` as a **JSON array**: the entries' `argv` lists and
their `cases`, verbatim. `/finalise` Step 3b.1 takes that block out of your transcript file and runs it;
it does not retype your answer, so characters a hand copy would change (`<`, `>`, a control character,
a lone CR) reach the engine as you wrote them. If the two ever differ, the block is what runs. When the
cases for a control already exist as a committed file in the work-item directory (a re-run), name it
with `"cases_file": "<file name>"` in the block instead of repeating the cases; never both. The name
must be one the engine writes: `<stem>.dod.<N>.security.cases.json`, or `<stem>.dod.<N>.security.cases.<n>.json`
for entry `n` of several. Any other name is refused as `bad-name-shape`. You cannot
create the file, so a first run carries its cases inline.

**Citation rule**: `status: PASS` requires a non-null citation. Null → `FAIL`. `NOT_APPLICABLE` must include `note` explaining why.

**Severity rule**: every `probes[]` entry and every FAIL `checks[]` entry carries `severity`. It is
what lets `/finalise` take the bounded fix-and-recheck path on a low finding instead of halting a
hands-free run; a finding without one is treated as not-low and halts, so leaving it off is never the
lenient choice.

**Probe rule**: only entries with `reproduced: true` may appear in `probes` — an unreproduced suspicion
is not a finding and must not be reported. `boundary:` is always present; `probe_plan:` is required
whenever `boundary: true`, and `probes_executed:` is then required in the result — `/finalise` copies it
from the record's `totals.executed`. If `boundary: true` and `probes_executed: 0`, `checks` must carry the `probe
mode executed no candidates` FAIL from Step 4.

**Omitting a field is not a way to answer it.** A missing `boundary` is not `false` — it means the
question was not answered, and the reader must treat probe mode as unverified rather than as skipped. A
missing `probes_executed` under `boundary: true` counts as **zero**, and takes the FAIL above: a count
that was never reported is not evidence that any work happened. Emit `boundary` explicitly every time, and
`probe_plan` whenever it is `true`.
A `boundary: internal` with no `internal_reason` is a FAIL: the reason is the whole of the decision, and
an `internal` that names nothing is indistinguishable from a probe that was skipped. It carries the
`internal boundary recorded without a reason` FAIL check, and `/finalise` forces the security result to
FAIL on this shape whatever `overall` says.

**An empty `probes` is not by itself a failure — it is the good result when `probes_executed` is high.**
What is never a pass is a boundary that executed nothing.
