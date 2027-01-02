# Changelog

All notable changes to this project will be documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- **An untracked file stops the PR when `pipeline.prepareCommand` or `pipeline.affectedTestCommand` is
  set (task 395).** A test that read such a file passed on your machine and failed in CI. The step now
  ends with `untracked-files` before it runs a command. The pipelines commit their own files and hold
  the rest aside until the PR is open. If you call `pr-readiness.sh` yourself, commit the file, add it
  to `.gitignore` or move it away; a command's own output needs a `.gitignore` entry too. So do
  installed skills in `.agents/skills/` that you do not commit: the pipelines run from them and cannot
  hold them aside.
- **Under `pipeline.openPr: late`, code in the work item's directory needs review (task 395).** Every
  file there used to be skipped. Documents, data, images and QA's `.qa.{N}.` files still are. Any other
  file added after the review costs one more review cycle; you have nothing to change.

### Fixed

- **`pr-readiness.sh` reports a very long file list (task 395).** A list past 128 KiB ended the run
  with no reason.
- **Step 4 no longer loses a file it holds aside (task 395).** When a file came back under the name of
  one already held, one of the two versions was overwritten. Both are now kept and the run stops, naming
  them. Files are held in the git directory, no longer in `/tmp`: a file is moved whole or not at all,
  and a restart does not delete it. A file is held when `status.showUntrackedFiles` is `no`, and when
  its name holds a space or a quote; one with a newline in its name stops the run. Where nothing under
  `docs/` was committed yet, the work item itself was moved away; now only the files beside it are. If
  the hold directory has been deleted, restoring and the last step stop and name what is missing. The
  files of an earlier work item have to be restored before another one can hold its own.
- **Step 4 keeps skills that are linked into the project (task 395).** When `.agents/skills`, or one skill
  in it, is a link to an untracked directory of the project, that directory was moved away and the next
  command was not there to run. When a skill in `.agents/skills` or `.claude/skills`, or a file it links
  to, lies on another untracked path, the run now stops before it moves anything and names that path:
  commit it or add it to `.gitignore`.
- **A file you add to `.gitignore` after Step 4 held it no longer fails Step 8 (task 395).**
- **A run that stops while it puts files back knows its PR (task 395).** The PR's address is saved before
  the files go back, so a resumed run does not look for a PR it has already opened. Under
  `pipeline.openPr: late` the resumed run puts the files back and then does the steps after the PR.
- **`pr-readiness.sh` reads any file name (task 395).** It compared and printed the quoted form git shows
  for a name with a quote, a backslash or a tab, so a record with such a name was refused. A name that is
  not UTF-8 was left out of `overlap` and `paths`, and reviewed content under such a name was sent back
  for review.
- **`pr-readiness.sh` and Step 4 stop when git fails (task 395).** A failed `git status`, from a broken
  submodule for example, read as a clean tree.

## [v0.77.1] - 2027-01-01

### Fixed

- **A config that is not UTF-8 is parsed on Python 3.15 (bug 36).** It was read as UTF-8 there, so
  `tracker: jira` was lost.
- **Python calls no longer import files from your repository (bug 37).** On the Bitbucket and Jira
  paths, and in the commands `/double-check` suggests, a `json.py` or a `urllib` folder in the
  current directory ran as code.
- **`/finalise` ticks the Status column when the title column is headed `Task` (bug 38, #681).** It
  wrote `accepted` into another column and reported success. When the header does not name the Status
  column and the cell it finds holds no status, it now writes nothing and says so. An escaped pipe
  (`\|`) in a title no longer shifts the columns.
- **An active virtual environment without PyYAML no longer stops the skills (bug 35, in part).** The
  config reader now tries the other Python installs on your `PATH`.
- **Reviewer agents may delete only the directory they created (task 378, in part).** One had removed
  every `/tmp/tmp.*` entry on a machine.

### Changed

- **Every CI workflow of this repository uses the same Python and PyYAML (task 396).**

## [v0.77.0] - 2027-01-01

### Changed

- **BREAKING — reading an access level now needs `python3` with PyYAML (bug 34).** On a host without it, a
  config that mentions `access` halts and says to install it, `full` included. The `awk` reader
  kept resolving declared restrictions to `full`, so it no longer reads them. Configs that do not
  mention `access` are unaffected. **Migration:** `python3 -m pip install pyyaml`, or your system
  package.

### Fixed

- **More access restrictions that resolved to `full` now halt (bug 34).**
  - A byte that is not UTF-8 made the `awk` tier miss the block, and a crashing `awk` read as
    "no access".
  - Near spellings and misplaced keys (`accessTracker`, `tracker.access`, `acess`, `jira.access`,
    `tracker: {access: …}`, invisible characters) halt, as do `Tracker:` and a list under
    `tracker:`.
  - `skills-config.yml` and a broken link are no longer ignored: they halt when they may declare a
    restriction.
  - An access level declared in a config above the current directory now applies, the stricter of
    the two, also beside a package's own config.
  - The board Estimate helper and the tracker state poller read the config with a bare `python`,
    which ran a `yaml.py` from the repository.
  - The JavaScript CLIs no longer write where the shell halts or reads a restriction: `tracker:
    manual` and its variants, and a config below the repository root.
  - `PYTHONUSERBASE`, `HOME` or a relative `PATH` entry could make the reader run code from the
    repository. The Python user site is now used only when it lies outside the repository.
  - `jira-sprint-lib.sh` trusted an inherited `JSM_ACCESS_MODE`, and `tracker_write` ran its
    command after a refused re-source.
  - A config with a byte-order mark was read wrongly in a non-UTF-8 locale.

## [v0.76.4] - 2027-01-01

### Fixed

- **More access restrictions that resolved to `full` are now read or refused (bug 33).**
  - On a host without PyYAML, a comment at column 0 inside `access:` dropped the restriction. It is
    now read.
  - On the same hosts, `access:` is read only as a block of `key: value` lines or a one-line flow
    mapping. Other layouts, an indented or flow-style document, unusual line breaks and UTF-16 are
    refused. **Migration:** rewrite the block, or install `pyyaml`.
  - `Access:`, `access.tracker:`, `access_tracker:` and an empty mode are refused on every host.
  - The reader no longer lets `PYTHONPATH` supply `yaml`, which ran code from the repository.
    **Migration:** if PyYAML is reachable only through `PYTHONPATH`, install it into the interpreter.
  - `AGENT_SKILLS_CONFIG_TIER=python` without PyYAML halts.
  - Two regressions from v0.76.3: a U+2028 file that it let through is refused again, and braces in
    a trailing comment no longer refuse a valid flow mapping.

## [v0.76.3] - 2027-01-01

### Fixed

- **An access restriction the config reader did not read no longer resolves to `full` (bug 32).**
  - A key under `access:` other than `tracker` and `vcs` is now refused, including one merged in with
    `<<`. **Migration:** remove the key or correct its spelling.
  - A value that crashed the python reader is refused.
  - A file the reader refuses now halts when it spells `access` with a tag, an alias or an escape, or
    is saved as UTF-16. The alias case is a regression in v0.76.2, which v0.76.1 does not have. To
    make this certain, a refused file also halts when a double-quoted string in it holds a
    backslash, or the word `access` appears outside a whole-line comment.

## [v0.76.2] - 2026-12-31

### Fixed

- **An alias used as a mapping key is now refused in `skills-config.yaml` (bug 31).** On PyYAML 6.0.4
  and 6.0.5 such a key, merged with `<<`, dropped the local override, so `access.tracker: manual`
  could resolve to `full` with no warning. v0.75.1 and v0.76.1 have the fault. **Migration:** write
  the key name in place of the alias.

## [v0.76.1] - 2026-12-31

### Fixed

- **An `access:` restriction supplied by `<<` is no longer lost on PyYAML 6.0.5 (bug 30).** That
  version keeps only the last `<<` line of a mapping, so `access.tracker: manual` from an earlier
  line resolved to `full` with no warning. The config reader now combines the lines itself. v0.75.1
  and the v0.76.0 tag have the fault. v0.76.0 has no GitHub release.

## [v0.76.0] - 2026-12-31

### Added

- **Pipelines can open the PR after the review loop (task 394).** `pipeline.openPr: late` keeps the
  review loop on the local branch, then pushes once and opens the PR, so one change costs one CI run.
  `early` stays the default. Under either, a readiness step now runs before a PR opens: it merges the
  latest base (`pipeline.refreshBase`), runs `pipeline.prepareCommand` and then
  `pipeline.affectedTestCommand`, and stops the PR on any failure, or when a command commits or leaves
  a tracked file modified. `/create-pr` then gets only the work-item directory as its scope, so it
  commits no file the step did not check. Under `late` it also compares the
  branch with the commit the review judged, merged with the base: anything else (a later commit, a
  merge of another branch, an edit inside a merge) sends the run back to the review. `/review-pr` takes
  `--range <base>...<head> --work-item <path>` for a change with no PR, and `/qa-task`, `/qa-story`
  and `/qa-fix` take `pr=none base=<branch>` from a pipeline.

### Changed

- **The QA loop halts for the owner when the next move is theirs (task 381).** Two new halts in
  `/develop-task` and `/develop-story`, both below the cycle budget and neither consuming a cycle:
  `owner-decision`, when every open gate entry is `suggested_owner: po` or `sm` (criteria-drift
  entries are now filed as `po`; a resume re-enters at 5a and is refused while nothing changed), and
  `design-decision`, when one file is HIGH on two consecutive gates and the fix between them changed
  it (a resume asks keep, replace or waive). `repeat-subject.mjs` takes `--severity`, and the
  pre-strike paragraph is replaced by the second halt. "Accept the residual" is now offered only when
  `accept-qa-residual.sh --check`, which writes nothing, says the writer would take it: never on a
  FAIL gate. After each gate the loop also makes sure the `qa-gate-{N}` tracker comment was posted
  (obs #200, #206, #209, #228, #253).
- **`test:remote` survives a dropped connection and waits for a busy host (task 384).** The server
  stops the container when the laptop's lines stop, `--reclaim` clears a dead run of this laptop
  without waiting for the lock to go stale, a loaded host is waited for (exit 75 when it stays
  busy), and a red run prints the host's load (obs #201, #231). Two load-sensitive tests wait
  longer for a killed process (obs #197), and `/finalise` now logs a red that one re-run cleared
  (obs #223). The push-held test's failure under load (obs #189) did not reproduce, so nothing
  changed for it. The CI-equivalence check now takes signals before it starts its command, so a
  `SIGTERM` or `SIGINT` in that moment no longer leaves the command running.

- **qa-fix fixes in the safe direction (task 376).** For a staleness, invalidation or permission
  rule, or a classifier that advises an irreversible action, the fixer lists what read restrictive
  before the fix and asserts each still does (except the input the finding shows was wrongly
  restricted), and scopes a boundary the rule cannot decide, with
  approval, instead of tightening it again. A new automatic recovery on shared state defaults to a
  HALT that prints both sides, and the fix summary lists each arm under `Recovery arms:`.
  History-following lookups (`git log --follow`, rename and copy detection, blame) are now identity
  rules in `qa-fix` and in the refute pass of `qa-task` and `qa-story`.
- **The docs-only CI check stops completely and says why it did not pass (task 387).** A check that
  times out, or whose engine gets `SIGTERM`, `SIGINT` or `SIGHUP`, is now sent `SIGTERM`, given 5 s,
  then killed, so a test runner that started its suite in a process group of its own ends it instead
  of leaving it running (obs #267). Stopping can add up to 5 s after `checkTimeoutSeconds`, and whatever
  stops the engine should allow more than 5 s before force-killing it. Every
  answer but `tree-equivalent` writes one stderr line, `ci-tree-equivalence: <reason>: <detail>`,
  which the `/finalise` poll shows for `check-failed`. This repository's own check no longer runs
  the full suite, which did not fit its limit: it runs the format check, `eval:all` and `test:docs`,
  the tests that read `docs/` or `CHANGELOG.md`, with a guard that fails when a test it detects as
  reading them is left out. It detects from the test's source and promises only the spellings in its
  own samples.

- **qa-fix keeps the contract it was given (task 375).** qa-fix now leaves a finding open when its fix would change wording or behaviour a success criterion names, unless you approved it or it makes a failing criterion true, and re-reads touched criteria before validating (obs #195); copies an approved option word for word and marks each clause built or not built (obs #208); carries an approved narrowing to the places it may edit that a search finds, and lists the others found (obs #216); puts a ticked criterion's evidence on its own indented line and checks that with a new Step 5a, the script `criterion-evidence-shape.sh` (obs #252); and runs the project gate through the new `run-with-untracked-visible.sh`, so a check that reads the index sees the cycle's untracked QA reports (obs #184). No consumer action is needed. (task 375)

### Added

- **QA grades every criterion the way `/finalise` does (task 374).** A QA gate over a document with
  success or acceptance criteria now needs a `criteria_grades` block, one grade per criterion, and
  `qa-read-back.js` halts without it — including on work already in flight, at its next QA cycle.
  It also halts on a criteria section that holds text but no numbered or checkbox entry (plain
  bullets, or criteria written as headings): write each as `- [ ]` or `1.`.
  The new `criteria-grades.js` checks each grade's citations, sets member by member, records named in
  the QA report or gate, and that no failed criterion sits beside a passing gate. The new
  `internal-boundary.js` runs finalise Step 3c's `boundary: internal` conditions, in QA's read-back
  and in `/finalise`; quote `internal_reason` in the gate, or YAML cuts it at the `#`. `qa-story`
  now reads `record_criteria=`, by the rule both QA skills cite in `qa-record-criteria.md`
  (obs #188, #190, #194, #198, #203, #221, #227, #258).

- **`create-task` checks what it asks and what already exists (task 373).** A
  `--from-observation` run cut into several tasks now seeds once per task, checked by
  `planSeedRuns`, so each entry parks on the task that fixes it (obs #241). Before a task number is
  read, `findOverlappingTasks` lists every task in a non-terminal status whose title, description or
  registry title holds one of the brief's terms, and the author chooses to amend, supersede or keep
  the new one distinct (obs #219).
  The registry row is not written until the effort and tracker answers are recorded (obs #181).
  § 3.5 gains a Critical item for a third prose copy of a procedure (obs #204). A static check over
  author-controlled text states its threat, and `qa-task` records a concealment finding against an
  honest-mistakes guard as a limit, not a bug (obs #215). The effort rubric's `has_integration`
  signal no longer counts headings, template lines or a template's own label (`**Migration Path**:`),
  so some new estimates are lower (obs #180).
- **`bug-moved-since.js`: which commits changed the files a bug names since it was filed (task 372).**
  A new engine in `shared/resources/`. Its baseline is the commit that added the bug file, or, for an
  uncommitted bug, its `created` date counted from local midnight. The named files are the backticked
  tokens that, with any `:N` anchor removed, equal a tracked file; directories, globs and `.` never
  match. It answers `moved`, `unmoved` or `no-files` (exit 0), or `no-baseline`, `shallow` or
  `git-failed` (exit 1). A shallow clone is refused, because git names the shallow boundary as the
  add commit there and exits 0. The add commit is the newest add of the bug's path, traced back
  through a rename only when the old name carries the same bug id: a bug moved after filing keeps its
  filing commit, and a bug filed over another bug's file or at a reused path does not take that
  document's add. Named files reach git as literal paths, so `app/[id]/page.tsx` never matches
  `app/i/page.tsx`. `--head` refuses a reflog selector (`@{…}`), whose commit depends on the
  local checkout.

### Fixed

- **A killed gate run's recovery no longer unstages anything (bug 29).** The run after a killed
  `run-with-untracked-visible.sh` used to unstage every recorded file still staged as new, including
  one you had staged with `git add` since. It now names each such file, with the command that
  unstages it, on every run until none is staged as new. Run that command if you did not stage the
  file yourself.
- **A bug report no longer carries a filler line that halts `/finalise --bug` (task 386).** The
  template and `qa-story`'s inline copy wrote `[This section will be filled by developer during fix
  process]` (or `[Leave empty - …]`) under `## Developer Fix Cycle`, and nothing told anyone to
  remove it. `finalise-preconditions.js bug-iterations` skipped every line above `### Iteration 1`,
  so it never saw it, and the fix-evidence agent graded the same text differently from run to run: a
  finished run could halt on a line the template had written. Both templates now omit it;
  `develop-bug` Step 3 and `qa-fix` (both places it starts an investigation) delete it from a report
  filed before this change; and `bug-iterations` is the one judge, answering `missing` (exit 1) with
  the line number for either known spelling. An author's own text above the first iteration, and the
  line quoted inside a fenced block, still pass. **Migration:** a report that did not go through
  `develop-bug` Step 3 or `qa-fix` after this change and still holds the line now fails
  `bug-iterations`; delete the line the message names. Closed reports are not edited.
- **The variable-command spawn guard reads template-literal commands and only the options argument
  Node reads (task 362).** T358-CR-9: a template with an interpolation (`ls ${dir}`) is now a variable
  command, so the two unbounded `execSync` listings in `jira-sync-card-summary.test.mjs` were found and
  bounded; an `execSync` template that starts with `git ` stays the direct-call scan's, and under
  `execFileSync` / `spawnSync` it is this scan's, since the direct-call scan does not read it there.
  T358-CR-10: both scans read the bound and the `stdio: "ignore"` exemption only from the argument
  Node takes as options (`arg[1]` for `execSync`; `arg[1]` when it is an object, else `arg[2]`, for
  `execFileSync` / `spawnSync`), so an option in any later argument is no bound and no exemption. The
  stdio calibration cases now each fail under the old text match, and `numericNames` strips comments
  once per source.
- **A probe record kept an in-repo cases file absolute when the repository root was a symlink
  (task 371).** T370-CR-4: `casesSourceFor` in `security-probe.mjs` compared the resolved file and root as
  text, so a root spelled through a symlink did not contain its own files. Containment is now decided
  on real paths, and an in-repo symlink to a file outside the repository is recorded absolute, since
  the bytes that ran live outside it. A missing file under a symlinked root stays relative. A link on
  the file's path that cannot be resolved (a dangling link or a loop) is recorded absolute, so a
  relative path always means a file inside the repository. `probe-boundary-rule.md` §3.3 now says that `executed` and
  `declined` count (case, shell) runs rather than cases (T370-CR-5).
- **Two `/finalise` blocks read `$DOC_FILE` without setting it (task 365).** Each fenced block is its
  own shell. The Step 0 `PRIOR_DOD` count read an empty path, so `grep -c` found nothing and the count
  was always 0: the reopened-work rule never applied, with no error. The Step 7.3 bug-mode Status
  History call exited 2 (`--file is required`). Both blocks now bind the path and HALT on an empty or
  unsubstituted value; the Status History block also runs the engine from
  `.agents/skills/finalise/references/`. The count prints one number (`grep -c … || echo 0` printed
  `0` twice on no match) and HALTs on a directory or a failing `grep`, where `|| true` had printed
  `PRIOR_DOD=0` at exit 0. A test finds every bash block that reads `$DOC_FILE` and fails on one that
  does not bind it to a `{placeholder}` before the first read.

### Changed

- **review-bug's stale pre-pass reads the commits that changed the bug's files first (task 372).**
  Phase 1.5 runs `bug-moved-since.js` before the dispatch and passes its JSON to Agent B as
  `{MOVED_SINCE}`. Agent B reads each listed diff, and a commit that changes the code path where
  Expected and Actual diverge is `reproduces: unlikely` with the sha as `found_at`. On bug.28 the
  lookup lists the fixing commit `aa7fcba67`, which Agent B had missed. A failed lookup leaves the
  pre-pass as it was. The verdict rules are unchanged.
- **A closed name allow-list is probed with its own cases, and the run record says which cases ran
  (task 370).** A control that accepts only a fixed set of values (a name table, an enum, a list of
  exact hosts) refuses every stock corpus's legitimate cases and reads `unverifiable`
  (`rejects-every-input`). `probe-boundary-rule.md` §3.3 now states that once, for every sink,
  replacing the `url-authority`-only paragraph. The two security prompts and `qa-task`/`qa-story` cite
  it, and the QA skills keep their cases file beside the run record
  (`<stem>.qa.<N>.security.cases.json`), never under the ignored `.claude/state/`. Each control in a
  run record now carries `cases_source` (`corpus` with sink and count, or `cases-file` with path,
  sha256 and count). A corpus-driven `rejects-every-input` also carries `reason_detail`, which names
  the rule. No verdict changes. Older records without the fields still load.
  `tests/fixtures/probe/agent-names.cases.json` reads `bootstrap.sh --agent` as `engages`.
- **Wording that said "never" now says what holds (task 365).** `--unlock` does not remove a lock it
  reads as live, but a lock that changes hands in the few commands before the removal is removed
  (bug 27). The exit 32 message says the lock "may belong to a live run". Both `--prune-images`
  passages name the unreadable-lock refusal. The `/finalise` HALT and its `--bug` paragraph no longer
  say such a run "can never finish". A characterization test holds the runner's stop when
  `git ls-files` fails: exit 1, no `rsync`, the lock released.

- **Dogfood `colab-workstation` skill in `agent-skills` and remove duplicated `scripts/colab/` (task 367).**
  Configured the `colab:` block in `skills-config.yaml` (`session: agent-skills`, `host: colab-dev`,
  `remoteDir: /content/agent-skills`, `installAgy: true`, `defaultRunScript: ci:fast`), routed
  `npm run test:colab`, `colab:ssh-config`, `colab:up`, and `colab:down` in `package.json` to
  `skills/colab-workstation/scripts/`, retargeted `tests/test-colab-runner.test.js` and
  `tests/test-colab-workstation.test.js` to the skill scripts, updated contributor docs and runbooks
  to `.agents/skills/colab-workstation/scripts/as-colabrunner.sh`, and removed `scripts/colab/`
  (keeping `scripts/lib/sync-worktree.sh` for `scripts/remote-test/run.sh`).
  **`~/.ssh/config` migration:** contributors who ran `colab:ssh-config --apply` before this change
  have a legacy `# BEGIN agent-skills colab-dev` … `# END agent-skills colab-dev` block.
  `npm run colab:ssh-config -- --apply` replaces it with `# BEGIN colab-workstation colab-dev`
  (task 368); no manual delete is needed.

### Fixed

- **`ssh-config.sh` migrates the pre-task.367 fence instead of refusing it (task 368).** A config
  holding `# BEGIN agent-skills <alias>` … `# END agent-skills <alias>` read as the user's own
  `Host <alias>`, so `--check` and `--apply` exited 2 with `unmanaged-host-conflict` and the first
  `colab:up` after the upgrade failed at the SSH step. `--check` now reports `legacy-fence` (exit 1),
  `--apply` replaces the old block with the `colab-workstation` fence and leaves every other line
  unchanged, and `--remove` removes it. A legacy fence that does not pair, or sits beside a current
  fence for the same alias, is `malformed-markers` and nothing is written; a fenceless `Host <alias>`
  still refuses. `dev-up.sh` prints the `--apply` hint for a legacy fence.

- **Two `test:remote` runs can no longer hold one lock (bug 27).** `lockctl.sh` took the lock with
  `mkdir`, trusting that only one caller can succeed. uutils coreutils' `mkdir` (Ubuntu 26.04: the LAN
  server and the CI runner) can succeed for several at once, so two runs could both hold the lock and
  CI's `lockctl take is atomic` test failed at random. The lock is now the `owner` file, made with
  `ln`, which only one caller can win, and it is complete from the moment it exists. `release` and
  `--unlock` remove that file and then the directory only if it is empty, so they do not delete a
  lock taken while they clean up. `--unlock` also checks, just before it removes the file, that the
  owner is still the one it judged stale. An empty `.lock` directory is now held by
  nobody, and no longer blocks a run or `--prune-images`; it used to need removing by hand.
  A run that cannot read the lock now says so, instead of telling you to wait for it to expire.
  `--unlock` prints a command for removing a lock by hand only when it can never judge the lock and the
  run has no container (exit 33), no longer for a live one.
  `--prune-images` refuses when the locks cannot be listed. `--reap`
  also removes the temporary files that killed runs left behind, and fails if the directories could
  not be listed or any of them could not be removed, not only the last one. The PreCompact hook's comments and
  docs blamed the kernel for the same fault (bug 21); they now blame `mkdir` itself.

- **One bounded spawn helper for wrappers whose command is a variable, and a guard that sees them
  (task 358).** Bug 26's guard matched only a literal `"git"` first argument, so a wrapper such as
  `makeExec(cmd, args)` — the shape of its real regression — was invisible to it, and wrappers were
  bounded by hand (obs #239). `shared/resources/bounded-spawn.js` now holds the bound once
  (`MAX_BUFFER`, 256 MiB; `boundedSpawnSync`, `boundedExecFileSync`). It keeps a caller's own
  `maxBuffer`, and fills the bound in when the caller set none or forwarded `maxBuffer: undefined`,
  which Node reads as no limit at all. `makeExec` in `tick-in-pr.js` and `gh-stage.js`, the wrappers
  in `finalise-rerun-at-head.js`, `handover-verify.js`, `security-probe.mjs` and
  `tracker-reconcile.js`, loop-supervisor's `run-loop.mjs` probe, and the test helpers that bug 26
  bounded by hand now call it. `git-output-bounded.test.mjs` gains a second scan: every
  sync spawn of a non-literal command sets `maxBuffer`, captures nothing (`stdio: "ignore"`), runs an
  exempt category (a node CLI, a test's shell runner; each with its reason), or sits in a reasoned
  per-file allow-list (three test files). It is calibrated on the pre-bug-26 `makeExec`, inlined
  because a shallow clone has no history.

- **`/finalise --bug` commits a general bug's registry row with its report (task 359).** A general
  bug's status lives in the bug file and in its row of `docs/bugs/bug-registry.md`, and
  `bug-registry-drift` fails any commit where they disagree. develop-bug and `/qa-fix` mirror the
  row into the working tree only, so the acceptance commit could ship the report without its row.
  Bug 26's did, and CI went red on the acceptance head (obs #240). Step 7.4 now also runs
  `registry-tick.js --bug-status --stage`, unconditionally. It stages that one row at the status
  the file already has. It never writes `closed`, and a parallel session's uncommitted row stays
  out. A story or task bug, and every non-bug document, answers `not-a-general-bug`. 6a's subject
  suffixes now know the bug registry: a `--bug` run of a general bug (`bug.{N}` stem) reads
  `; registry mirrored`, where the staged row would otherwise have read as `; 5c review carried`.
  On any other run, a staged bug registry is still reported as carried.
  Step 7.4 gives each failure `reason` its own action. A row the engine cannot stage is logged in
  the DoD file and left out of the commit, and the bug registry is never `git add`ed by hand, so a
  parallel session's row cannot ride along.

### Added

- **`colab-workstation` installs a choice of agent CLIs (task 369).** `bootstrap.sh` holds an agent
  table (`agy`, `claude`, `codex`; `bootstrap.sh --list-agents` prints it) and one installer for all
  of them, chosen by a repeatable `dev-up.sh --agent NAME` or the new `colab.agents` key, a
  comma-separated string (`agents: claude,agy`, or `none`). `claude` gets no
  auto-approve alias, because Claude Code refuses it as root; `codex` gets `codexd`. When nothing is
  configured, the skill asks which CLIs to install, and `dev-up.sh` run directly installs none and
  says how to choose. `dev-up.sh` checks the names, exactly, before any ssh call, and is the only
  script that refuses a bad agent setting (anything outside the allow-list: `none` or names
  separated by commas, and `installAgy` true or false) with exit 2; the other scripts ignore it, so neither a
  typo nor a bad shape can stop `colab:down`. `colab.installAgy` and `--install-agy` /
  `--no-install-agy` still work, and `agy`'s files and stamp are unchanged, so a warm VM is not
  reinstalled. This repository's config drops `installAgy`.

- **`develop-bug`: dedicated DoD-gaps re-entry, owner-granted verify cycles, and deterministic
  iteration-record verification (task 361).** Adds `shared/resources/reenter-verify-after-finalise.sh`
  (bundled into `skills/develop-bug/references/`) so a bug run whose `/finalise --bug` reports gaps
  closed by a code change can lower `current_step` from 7 to 5 atomically after measuring committed
  non-docs movement since the newest DoD commit via `ci-tree-equivalence.js`, leaving
  `reenter-qa-after-finalise.sh` unchanged for stories and tasks. Adds
  `shared/resources/grant-verify-cycles.sh` (bundled into `skills/develop-bug/references/`) to record
  owner-granted verify cycles past the default limit of 5 in the pipeline lock (`verify_cycle_limit`
  and `verify_cycle_grants[]`), with the verify loop reading the active limit from the lock, stamping
  `(owner-granted by <owner>)` headings, and requiring `#### Investigation` / `#### Re-Investigation`,
  `#### Fix Implementation`, and `**Decision**:` on every re-entered and granted iteration. Adds
  `finalise-preconditions.js bug-iterations --file <bug-file>` and wires it into `/finalise --bug`'s
  fix-evidence check.

- **Reusable `colab-workstation` skill for any consumer repository (task 366).** Packaged the
  parameterized Google Colab Remote-SSH workstation (`dev-up.sh`, `dev-down.sh`, `ssh-config.sh`,
  `audit-unsaved.sh`, `as-colabrunner.sh`, `bootstrap.sh`) and headless test offload (`run.sh`,
  `sync-worktree.sh`) into a self-contained `skills/colab-workstation/` skill. Defaults derive
  automatically from the repository slug (`<repo>`, `colab-<repo>`, `/content/<repo>`,
  `cm-<slug16>-<hash8>`) with optional `colab:` overrides in `skills-config.yaml` (resolved via
  `resolve-colab-config.sh` and bundled `read-config.sh`), multi-repo-safe `# BEGIN colab-workstation`
  SSH config fences, opt-in Antigravity CLI (`agy` + `agyd` alias) provisioning via
  `colab.installAgy: true` / `--install-agy`, and per-repo `colab.installCommand` and
  repo-root-contained `colab.bootstrapHook` hooks. Documented the `colab:` schema in
  `docs/reference/configuration.md` and added an offline test suite at
  `skills/colab-workstation/tests/colab-workstation.test.js`.

- **`npm run colab:up` / `colab:down`: work on a Google Colab VM over SSH (task 364).** `colab:up`
  starts a VM (or uses the running one), installs the CI toolchain plus `tmux` and the GitHub CLI,
  clones the repository with its full history into `/content/agent-skills` and runs `npm install`.
  `npm run colab:ssh-config -- --apply` writes a fenced `Host colab-dev` block at the top of
  `~/.ssh/config`, so VS Code, Cursor or Antigravity connect over Remote-SSH and share one
  connection, under Colab's SSH limit. The block's `ProxyCommand` asks `colab status` first, so an IDE
  that reconnects after the VM has gone cannot start a new one. `--remove` gives back the original
  file. `colab:down` stops the VM only when `/content/agent-skills` and its worktrees hold no
  modified, staged or untracked files, no commit on no remote branch and no stash. It exits 3 with
  the list when they do, and 1, leaving the VM up, when it cannot tell. A GitHub token goes to the
  VM only with `--gh-auth` or `--gh-token-stdin`, and only on stdin. Tests run on the VM as the
  non-root user in a copy, with `scripts/colab/as-colabrunner.sh`. With Google Drive mounted,
  downloads are cached on Drive and the observation log lives there. Guide:
  `docs/contributing/colab-remote-dev.md`.
- **`npm run test:colab`: run the suites on a Google Colab VM (task 363).** It starts a CPU VM,
  installs the CI toolchain on it (`scripts/colab/bootstrap.sh`), sends the working tree and `.git`,
  runs root npm scripts (default `ci:fast`) as a non-root user, exits with their status, and stops
  the VM however the run ends. `--keep` leaves the VM up so the next run skips the setup, `--session`
  uses a running one, and `--colab-config` keeps parallel runs apart. A failure to reach Colab is
  loud and never falls back to a local run. The working-tree and linked-worktree `.git` sync of
  `npm run test:remote` moved to `scripts/lib/sync-worktree.sh`, which both routes now use. Two things
  change for `npm run test:remote`: it stops when git cannot list the ignored files, and it no longer
  sends the files of an untracked clone, a worktree or a submodule inside this one, or any nested
  `.git`. Usage, and what still leaves your machine: `docs/contributing/testing-colab.md`.

- **`/finalise` on an already-merged PR: reading 2 on the merge commit, and the body rung confirms
  the item's own merged PR (task 357).** Both were HALTs before. `resolve-pr-number.sh`'s body rung
  now confirms a cited PR that is `MERGED` when its head branch is this item's own
  (`feature/<stem>`, `bugfix/<stem>` for a bug) and its merge commit resolves locally and is an
  ancestor of `HEAD`; another item's merged PR, a merge commit the clone lacks, a merge commit that
  is not a hash (`pr-read.sh`'s `pr_read_merge_commit_ok` — `git rev-parse` would resolve `HEAD` or
  a branch name too) and an unreadable state are still refused. On a merged PR, 6c reads CI on the PR's merge commit
  (`finalise-ci-poll.sh --commit <sha>`: `gh api graphql` on GitHub, `/commit/<sha>/statuses` on
  Bitbucket), with floor 0 and the docs-only rule off, and records `CI reading 2: … @ <merge>
  (merge commit of PR #N; the acceptance commit <sha> itself was not gated)`. `NONE` and `FAILURE`
  on the merge commit still HALT. Bug mode's fix-evidence agent now takes `<PR_STATE>` and
  `<PR_REVIEW_DECISION>` from Step 3a instead of running `gh pr view`, so it reads a Bitbucket PR.

- **The probe engine reads a returns-the-offending-key predicate, and a `payload-key` sink (task 351,
  phase 3).** `security-probe.mjs` takes `--refusal null|non-null` and `--input-shape
  string|object-key` on the JS export form. `non-null` reads any return but `null` or `undefined` as a
  refusal, the empty string included, for a predicate shaped `fn(payload): string | null`;
  `object-key` passes `{ [input]: "x" }` with the case's input as an own key, so `__proto__` stays a
  key. Both default to today's reading, are refused (exit 2, `bad-refusal` / `bad-input-shape`) on any
  other entry form, are recorded (`refusal`, `input_shape`), and a non-default pair keys an unnamed
  control apart from its default run. The new `payload-key` sink holds the three prototype-reaching
  key names and six key shapes real payloads carry. The `filename` sink is unchanged.
- **`/finalise` reads a merged PR on Bitbucket without `gh` (task 351, phase 4).** `pr-read.sh` also
  returns `PR_READ_STATE` and `PR_READ_MERGE_COMMIT` on both forges. Step 0b reads the PR state
  through it (the review decision stays a GitHub read; on Bitbucket it is `unknown`, never missing);
  Step 3a reads state, base and review decision once and hands them to the AC agent, which runs no
  `gh`; Step 6c reads the PR head through it. `finalise-diff.sh` reads a merged PR's change from its
  merge commit (`source=merge-commit`) when the PR reads `MERGED` and the merge commit, a true
  two-parent merge of the PR head, is in the checkout; a squash or fast-forward merge keeps today's
  answer. What CI reading 2 means on an already-merged PR, and the resolver's body rung on one, are
  deferred to task 357; both fail closed today.

- **A `git-ref-name` sink in the security-input corpus (task 354).** The corpus now models a guard
  that decides whether a value may be passed to git as a ref name (`git fetch`, `git checkout`, a
  pull request `--base`), with 17 hostile and 5 legitimate cases. `isRefName` was proved against it:
  `security-probe.mjs --sink git-ref-name --entry 'shared/resources/pipeline-answers.js#isRefName'`
  answers `engages`, each of its refusal lines removed in a scratch copy reproduces exactly the cases
  the test table lists, and a guard written from git's own rules answers `present-but-inert` (it
  admits `+develop` and `@{-1}`). Probed under `git-name` the same guard read as `present-but-inert`
  for refusing names that are valid repository paths. `git-name` is unchanged; the two prompts that
  enumerate the sinks, the corpus document and the boundary rule name the new sink, and the document's
  "not closed" line no longer states a count.

### Changed

- **`/finalise` refuses a bug report run without `--bug` at its first block (task 360).** It used to
  print a hint and continue. A general bug then stopped at Step 0b with a usage message. A story or
  task bug passed Step 0b on its parent's gate and review: 7.2 wrote `status: accepted`, which is not
  a bug status, and 6a committed and pushed it. 7.7 refused only when the run did not bind the
  parent's stem (T360-QA-6, task 365). Both now HALT with nothing written.
  Migration: re-run as `/finalise --bug <path>`, as the HALT says; `develop-bug` already does. Both
  `registry-tick.js` calls in Step 7.4 also HALT on an unsubstituted document path and on a non-zero
  engine exit. Before, either one left an empty payload that no table row covered.

- **A story or task finalised on a base branch takes the post-merge docs route (task 357).** Task
  272's route was bug-only: on `develop`, `main` or `master`, a story or task committed
  `status: accepted` straight to the base, which was never a supported route. 6a now commits it on
  `docs/<stem>-dod`, pushes that branch, never pushes the base, and HALTs with `post-merge-docs-pr`
  naming the re-run (`/finalise`, or `/finalise --bug` for a bug). `finalise-preconditions.js` states
  the route for a merged story or task too.

- **`/finalise` reads a merged GitHub PR from its merge commit, not `gh pr diff` (task 351).** When the
  PR is merged by a true merge commit and that commit is in the checkout, `finalise-diff.sh` now answers
  `source=merge-commit` on GitHub too, where it used to ask the forge (`source=forge`). The patch then
  leaves bundled `skills/*/references/` copies out, as the merge-base route does; the names list still
  holds them. A squash or rebase merge, or a merge commit not in the checkout, still asks the forge.
- **Breaking (narrow): a `skills-config.yaml` document marker that carries content on its row is
  refused (task 347).** A file such as `--- {pipeline: {pushRecordCommits: eager}}` followed by
  `other: 1` was read as no key, so it silently yielded the `pipeline`, `ci.docsOnly` and
  `finalise.rerunAtHead` defaults (T326-CR-701). It is now a usage error (exit 2) that names the row,
  on the `ci`, `pipeline` and `finalise` paths. A marker row alone in the file was already refused as
  not a mapping on the `ci` and `finalise` paths; the `pipeline` path read it as the defaults, and now
  refuses it. The push-policy read now stops at that error before it reads
  `developNext.mergeStrategy`, which it could read from such a file before. Migration: put the content
  on its own lines under a bare `---`. These are read as before: a bare `---` or `...`; one followed by
  a comment; and a `---` carrying only the root map tag (`!!map` or `!<tag:yaml.org,2002:map>`)
  and/or an anchor named in `[A-Za-z0-9_-]` (`--- !!map`, `--- &root`), which tag the mapping below
  them. Any other property on a `---` row (a local tag, an anchor with any other character, or a
  node written against the property, as in `--- !!map{…}`) is refused. No tracked YAML file carries
  a refused shape.
- **Breaking (narrow): `tick-in-pr.js` answers a refused ref name with `reason: "ref-name-refused"`
  (task 353).** A `--base` or `--branch` that `isRefName` declines used to answer `usage`, which read
  as a malformed call even for a name git accepts (`fix/a+b`, `feat/x@y`, `topic/c++`): `isRefName`
  is narrower than git on purpose. It now answers `ref-name-refused`, exit 2 unchanged, with a message
  that names the accepted set (`letters, digits, . _ - / only; no leading -, no .., no .lock`). The
  wording lives once, as `REF_NAME_RULE` exported by `pipeline-answers.js`, and the pipelines'
  up-front answers print the same text. Migration: a caller that matched `reason == "usage"` to
  detect this refusal should match `ref-name-refused`, or test the exit code; no in-repo caller does.
- **Breaking (narrow): `roadmap-tick.js --change-log` refuses a `none` carrying an invisible
  character (task 356).** A `none` with a zero-width space (U+200B) or any other Unicode format
  (`Cf`) character, leading, trailing or inside the word, now answers `usage`, exit 2, before
  anything is read or written, under a run and under `--check`; the message shows each invisible
  character as an escape (`"none\u{200B}"`). Before, `trim()` left those characters in place and the
  value was read as a path. A value that does not fold to `none` (`none.md`, a path with a format
  character elsewhere) is unchanged. Migration: write `none`, or rename a Change Log file whose name
  folds to it.
- **Breaking (narrow): `roadmap-tick.js --change-log` refuses a whitespace-padded `none` (task 343).**
  `none␠`, `␠none`, `NONE␠` and `\tnone` now answer `usage`, exit 2, before anything is read or
  written, under a run and under `--check`. Before, a padded keyword was read as a path: with a file
  of that name present it became the Change Log and the tick succeeded, and without one it answered
  `unreadable`. Only a quoted `roadmapChangeLog` value keeps its padding, so only that and a
  hand-run command are affected. Migration: write `none` with no surrounding spaces. Also corrects
  the reason given in a test comment (a test-only change).
- **Breaking (narrow): `tick-in-pr.js` refuses a `--base` or `--branch` that is not a branch name
  (task 344).** A refspec (`develop:refs/heads/main`), a single-dash value (`-m`) or any other
  malformed name now answers `usage`, exit 2, before any git command runs. Before, the engine passed
  the value to `git fetch origin <value>`, where a refspec wrote a local ref and a leading dash was
  read as an option. The rule is `isRefName` from `pipeline-answers.js`, the one the pipelines'
  up-front answers already use, so `develop-next` and `develop-batch` now bundle that file too.
  Migration: only a caller passing such a value is affected — pass the plain branch name
  (`develop`, not `develop:refs/heads/develop`).

### Fixed

- **Git calls in tests, evals and scripts no longer fail with `ENOBUFS` once the tracked-file list
  passes 1 MiB (bug 26).** 144 `execFileSync`/`spawnSync("git", …)` calls outside the top level of
  `shared/resources/` had no `maxBuffer`, so Node's 1 MiB default capped them. The repository's
  `git ls-files` output was about 2 KB under that cap, and task 357's acceptance commit crossed it and
  turned CI red. Each call now sets `maxBuffer`, as do the wrapper definitions that run git with a
  variable command (`EXEC_OPTS` in `ci-tree-equivalence.js` and `finalise-delta.js`, the `git` helper
  in `finding-anchors.js`, `makeExec` in `tick-in-pr.js`, and five test `sh`/`run` helpers). The guard
  `git-output-bounded.test.mjs` (task 351) scanned only the top level of `shared/resources/`. It now
  scans every tracked `.js`/`.mjs`/`.cjs` source, skipping only the bundler's `references/` copies,
  and floors the number of calls its matcher recognises. It sees **direct** git calls only: a call
  routed through a wrapper whose command is a variable is not checked (observation #239).
- **A `skills-config.yaml` whose second document is indented whole is now refused, not read as the
  defaults (bug 25).** The strict reader in `ci-tree-equivalence.js` measured every row against the
  indent of the file's first row, so after a mid-file `---` (bare, `--- !!map` or `--- &root`) or
  `...`, a document indented whole looked nested and its `ci`, `pipeline` and `finalise` keys were
  neither read nor refused. The indent reference is now taken per document, and such a file is
  refused with the same message as an indented first document.
- **`/finalise`'s re-run at head no longer skips a listed command shown only under an AC heading
  (bug 24).** When the criteria section held a criterion the reader could read, `finalise-rerun-at-head.js`
  compared only those criteria with `finalise.rerunAtHead`. A listed command shown under an `## AC1`
  heading, or under a `### AC1` inside the section, was never run, and the engine answered `none-named`.
  It now answers `scan-broken` and names the command, before anything runs. In a document that also holds
  an HTML block, it searches the whole document. Nothing found under an AC heading is run.
- **`/finalise` no longer fails with `ENOBUFS` in a large repository (task 351, phase 1; shipped in
  v0.75.0 without an entry).** Node caps a child's output at 1 MiB unless the call sets `maxBuffer`, so
  a repository whose `git ls-files` printed more than that made `finalise-rerun-scope.js merge` exit 2,
  `qa-read-back.js` fail through `criteria-drift.js`, and `doc-links.js` read the oversized listing as
  "git said no". Every git call in `shared/resources` that can print without bound now sets
  `maxBuffer` (256 MiB), and a guard test fails on a new one that does not. This entry also covers a
  test, added now, that reads a document larger than 1 MiB through `criteria-drift.js`.
- **The owner can defer a failing compliance check (task 351, phase 2; shipped in v0.75.0 without an
  entry).** `finalise-deferral-match.js` takes `--area` and `--check` and derives the case id
  (`gdpr.right-to-delete`), so a failing compliance check whose owner recorded a deferral in
  `deferrals.json` renders as `Deferred` with owner, date and task instead of FAIL. Same record, same
  `finalise.deferralApprover`, same matcher as security-probe deferrals.
- **qa-fix Step 4 refuses a changed directory when its gitlink listing fails (task 355).** The
  guard's `look_gitlinks` helper parses `git ls-files -s -z` through a pipe, which hides git's exit
  status, and gated on a separate newline listing instead. When only the parsed listing failed, the
  helper read nothing, found no gitlink, and admitted an untracked file inside one. The listing now
  reports its own failure as a `could-not-look` record in the stream, at every depth, and the
  directory is refused. The record opens with a NUL, so a record git cut off before dying cannot
  swallow it. Held by three scenarios with a `git` shim on `PATH` (the failure at depth 1, at
  depth 2, and after a partial record) under bash and zsh, a pass-through-shim twin that is still
  admitted, and a mutant per clause plus one that restores the old gate.
- **`tick-in-pr.js probe` reads every PR note in a task-registry row (task 346).** A row that already
  noted one PR and then gained a second (`PR #10 merged · PR #20 accepted`) read as not ticked for
  PR 20, because the registry arm read only the first note. The in-PR tick was then skipped and the
  item fell back to the post-merge route, while `registry-tick.js` saw PR 20 and answered `already`.
  The selector gains `mergedPrNotes` (every note, in row order); `mergedPrNote` is now its first.
  A consumer whose installed `select-next.mjs` predates this keeps the first-note read, with no
  error. Two test assertions are added for the in-PR tick block: the one automatic re-tick stays
  spent across a resume, and `tickCommit` moves to the re-tick after the owner's push. Each is held by
  a test that a named mutation turns red.
- **`develop-batch`'s in-PR tick is hardened against three gaps from task 336's QA (task 349).** The
  block test that checks the "outside a repository" HALT now scans every bash block of the SKILL.md
  for `--git-common-dir` and asserts exactly four deriving blocks, naming the one exception (the
  `info/exclude` write), so a fifth block fails the test instead of going unchecked. The Step 0.1 tick
  reconcile and the Step 3.1a route and tick now act on `roadmap`-sourced items only: any other
  `source` is skipped with a named line (a run state with no `source` field is still treated as
  `roadmap`). Each per-item run-state write (Steps 0.1, 3.1a, 3.3 and 3.5) now HALTs with
  `run state holds N entries for <id> — nothing written` when the id matches none or several entries,
  where it used to exit 0 having lost the write or written both entries. Held by new block tests, each
  mutation-proved.
- **The develop pipelines commit the reviewed document with its review report at the end of Step 2
  (task 352, obs #193).** `record-reviewed-blob.js` stores the reviewed bytes as a loose object, which
  a push does not carry and gc prunes, so in any other clone the criteria-drift base fell back to the
  commit that added the report: the pre-review document. Every criterion the review added then read as
  unapproved drift and `/finalise` failed it (tasks 327, 334, 315). A new engine,
  `commit-reviewed-doc.sh`, commits exactly the document and the newest review report, only while the
  document still hashes to the report's stamp, and checks that `HEAD:<document>` is the stamped blob.
  `develop-task` and `develop-story` Step 2 call it on every path that proceeds to Step 3. Every
  outcome is non-blocking (`committed`, `already-committed`, `stale-stamp`, `no-stamp`, `no-report`,
  `no-doc`, `git-failed`, `commit-failed`, `unverified`); a hook refusal is reported, never bypassed.
  A fresh-clone test reads base `reviewed-blob` with the commit and `review-commit` with unapproved
  drift without it. The Step 2 block refuses an unsubstituted skill name in the script path as well
  as in its two inputs, the engine runs no `jq` (its JSON and the work item id come from `node`, so a
  missing or failing `jq` can neither silence the answer nor turn the commit subject into
  `docs(work-item)`, and the values reach `node` on stdin, so a hook output past the 128 KB
  argument limit arrives whole), and a relative path that starts with a dash, or one that a set `CDPATH` would
  redirect, is read as the path it is. `develop-bug` is unchanged: no bug-mode
  reader runs `criteria-drift.js`.
- **`qa-fix` Step 4 guard looks inside nested gitlinks (task 316).** The gitlink look beneath a
  changed directory judged one level: a gitlink inside a checked-out gitlink was never listed, so an
  untracked file two levels down read clean and the directory above it was admitted. The look is
  now a recursive helper (`look_gitlinks`) that applies the same questions to every gitlink it
  finds, down to a literal cap of 8 gitlinks (`GL_CAP`); a chain longer than the cap is refused as
  "could not look", never admitted. `git submodule foreach --recursive` was measured and rejected: it
  visits registered submodules only. The nested listing is NUL-delimited too, so a nested gitlink at
  a quoted path is judged. Scenarios and one mutant per clause hold it under bash and zsh.
- **`/develop-next` pins every force-push lease to the SHA it checked (task 350).** The in-PR tick
  block's `stale` arm and the merge-refusal block used a bare `--force-with-lease=<branch>`, which,
  after a fetch, matches whatever origin holds: a push to the item branch made between the guard and
  the force-push was overwritten. The tick block now reads `origin/<branch>` once into `LEASE` at its
  divergence guard and pins its push to it; the refusal block pins its push to the refused tick
  commit. Every recovery command a HALT prints names the same `--force-with-lease=<branch>:<sha>`, so
  a command pasted after a fetch is refused rather than deleting someone else's commit. This is the
  rule develop-batch has followed since task 336; the two orchestrators now state it the same way.

## [v0.75.1] - 2026-12-04

### Changed

- **`/develop-next`'s divergence HALT marks pre-rebase copies `=` and outside commits `+`, and no
  longer lists the base's commits (task 345).** When the in-PR tick block finds `origin/<branch>`
  ahead of local, both lists now come from `git log --cherry-mark --left-only` / `--right-only` over
  `origin/<branch>...HEAD`, with `origin/<base>` excluded from both. `=` on the origin side is a
  patch-id match with one of local's own commits, so after an unpushed rebase each of local's own
  commits reads `=`; a line with no such match (an outside push, a merge, or a commit the base already
  took) reads `+` and asks for review. `git range-diff` skips merge commits, so the HALT has every `+`
  line reviewed on its own as well. A patch-id ignores whitespace and pairs empty commits, so `=` is a hint:
  the HALT names `git range-diff origin/<base> origin/<branch> HEAD` as the comparison to run before
  any force-push. A listing git cannot produce, or an empty origin list, HALTs with its own message. The HALT condition is unchanged.
  Two comments that blamed a refused `drop` for leaving local behind origin now name a crash after a
  successful one.

### Fixed

- **`/finalise` now always shows a deferred compliance check in the compliance section (task 351).**
  The `**Deferred**` line for a compliance check moved to Append 3, the compliance section of the DoD
  report. Before, it sat in the security section under the spec-challenge block, so it appeared only
  when the security agent happened to return a spec challenge. The deferral route itself (v0.75.0)
  was already correct; only where the line rendered was wrong. A new placement test in
  `shared/resources/tests/finalise-deferral-match-compliance.test.mjs` pins the line between the
  Append 3 and Append 4 headings and checks that no deferred loop remains in the security section.

## [v0.75.0] - 2026-12-03

### Added

- **`doc-id` reads `request` and `input` records beside a PRD, epic, story or task (task 340).**
  `{id}.request.{n}.{name}.md` (questions put to somebody outside the work item, and their answers)
  and `{id}.input.{n}.{name}.md` (a source document filed as it was received) are now artifacts, not
  `bad-artifact` documents, so `review-prd`'s numbering check, `doc-id.js check --corpus` and the
  migrator no longer report them. `finalise` does not edit either one: `isCoLocatedArtifact` refuses
  both, as it refuses a bug report. `tracker-reconcile` skips both when it looks for the work-item
  document, so it never writes its Change Log row into a record. A document whose slug is the bare word (`task.5.request.md`) still
  parses as a document, but `finalise` reads it as an artifact, as it already does `task.5.plan.md`.
  The naming standard lists both records.

- **The security probe's `fence:` form takes `--bind` for a block with several inputs (task 334).**
  A fenced bash block that substitutes more than one placeholder used to HALT on its own placeholder
  guard in every case, so the probe could not fail. `--bind '<token>=<value>'` (repeatable) fixes each
  input the slot does not vary, before the slot, and is recorded as `binds`. A placeholder left
  unbound is declined `unbound-placeholder` before any case runs; a malformed bind is `bad-bind`.

- **`develop-batch` ticks the roadmap inside each item's own PR under `tickVia: in-task-pr` (task 336).**
  The batch used to answer `batch-unsupported` and tick every item through a separate docs PR after
  its merge. Now each item's tick is committed and pushed in its own worktree, as the branch's last
  commit, before the merge gate runs, so CI and the quality gate check it and no `docs/*-tick-*`
  branch is made. Each later item is still rebased onto the base tip first, so it carries the earlier
  items' code and ticks; `needs-rebase` rebases the first item only when the base changed the
  roadmap since its branch left it. Each item records its own `tickCommit` and `tickRetried`, so a resume finds a pushed or
  unpushed tick instead of writing a second row, and a refused merge gets one drop-and-retick. After
  the merge, `roadmap-tick.js --check` confirms the tick on the base. `tick-in-pr.js route` now needs
  `--pr-base` and `--base` for both skills.

### Fixed

- **`qa-fix` Step 4 guard reads quoted gitlink paths (task 315).** The gitlink look beneath a
  changed directory read `git ls-files -s` line by line, and git C-quotes a path holding a non-ASCII
  byte, a double quote or a backslash, so `cd` could not follow it and a clean, checked-out gitlink
  was refused as "not checked out". The gitlinks are now read NUL-delimited (`ls-files -s -z`)
  through a pipe, and the first listing stays as the could-not-look gate. Three admitted scenarios,
  one refused scenario and one mutant hold it under bash and zsh.
- **The review stamp stores the reviewed document, so criteria drift stops flagging the review's own
  criteria (obs #193).** `record-reviewed-blob.js` stamped `**reviewed_blob:**` with a bare
  `git hash-object`, so no object was ever written. By QA time Step 3 had edited the document, and
  `criteria-drift.js` fell back to the commit that added the review report, which predates the
  review's fixes. Every criterion the review added then read as unapproved drift; this happened on
  tasks 327, 334 and 315. The stamp is now `hash-object -w`, run in the document's own repository,
  and the result reports `stored`. The blob lives only in the clone that ran the review, so
  `criteria-drift.js` keeps its fallback for other clones and for older stamps. A test runs the
  pipeline's real order (review, stamp, Step 3 edit, report committed apart from the document) and
  goes red without `-w`.
- **The docs-only CI skip templates and guard close task 324's open items (task 339).** `is_docs` in
  both `classify-changes.sh` templates now gives bash's answer when sourced into zsh (it read every
  path as code), through `emulate -L sh` local to the function. The guard `check-ci-skip.mjs` reads
  a pattern name in any case only in an `env:` map, so a `with:` input `docs_patterns` is no longer
  refused; a key such as `DOCS_PATTERNS-x` is told it is not the exact name instead of to "write it
  in upper case"; and `LIMITS` and the runbook state that rules 4 and 5 assume a Linux or macOS
  runner.

- **`npm run test:remote -- --run ci` no longer times out by default (obs #214).** The route's default
  limit was 30 minutes, sized for `ci:fast`, and the full `ci` merge gate takes 40-60 minutes on the
  server. It was killed mid-suite twice, with no test failed. The default is now 75 minutes whenever
  `ci` is among the scripts. `--timeout-min` and `TEST_REMOTE_TIMEOUT_MIN` still win. The testing doc
  now says an exit of 124 is not a test verdict.

- **`red-first.js tap` lists a test skipped at runtime after a subtest ran (task 338).** A test that
  ran a subtest and then called `t.skip()` reports that child, so it was cancelled against the merge
  base's test of the same name, and a subtest declared after the skip was never listed: `tap` exited
  0 with nothing to prove. Every skipped or todo entry is now kept from base subtraction, children or
  not.

- **`release.sh --tag` no longer claims the workflow attaches a source tarball.** `release.yml` uploads
  no assets; consumers install from the tag's own archive (`archive/refs/tags/vX.Y.Z.tar.gz`). The
  closing message now says that, and lists the checks the workflow actually runs.

## [v0.74.0] - 2026-12-02

### Added

- **`roadmap-tick.js` writes to a newest-first Change Log, and to a named table of several (task 348).**
  The table's order is read from its ends: the end holding the greatest version is the newest, and the
  row goes there — under the separator for a newest-first table, after the last row otherwise. With
  fewer than two versions the Date column decides. A table whose greatest version is at neither end
  alone is refused (`version-unparseable`, naming both ends). Task 337's rule, which refused every
  newest-first table and any oldest-first one with an inversion in its history, is gone. New
  `--change-log-table <n>` and config key `developNext.roadmapChangeLogTable` pick one Change Log
  table of several in a `roadmapChangeLog` file by number (`1` = the first, in file order); a number
  past the last table is `no-change-log`, listing every table with its heading and line, and the
  result names the table chosen. Leading front matter is now opaque to the Change Log scan, so a
  fence-looking line inside it no longer hides a table.

### Fixed

- **`finalise-rerun-at-head.js` reads comment blocks by Markdown's rule (task 326).** A `<!--` inside an
  HTML block (`<details>`, `<div>`, `<table>`, a type-7 tag, a `<pre>` up to its `</pre>`, or `<?`,
  `<!X`, `<![CDATA[`) can no longer hide a fenced `## ` line or a heading. The scan does not model
  where an HTML block ends: a document that holds one, at any indent or behind a list marker or a
  blockquote `>` (T326-CR-601, T326-CR-602), is searched whole, so a listed
  command anywhere in it is refused instead of answering `none-named` (T320-CR-601, T326-CR-101,
  T326-CR-201, T326-CR-202, T326-CR-301 to 304). This also refuses a few documents Markdown reads
  correctly, such as a column-0 `<div>` that holds the criteria heading; no tracked document is one. A
  closed comment holding a fence marker, indented 1–3 spaces (also in a list item's content), now
  answers as the column-0 form does instead of `scan-broken` (T320-CR-603). Such an opener counts only
  when its `-->` comes before the next blank line and every line up to it keeps the opener's indent, so
  a column-0 fence that ends the list item is still read (T326-CR-401), and every T320-CR-501 case
  answers as before. An opener on a list-item marker line (`- <!--`, `2. <!--`) is still text, as
  before: whether that line starts a list item depends on the paragraph above it (T326-CR-501). The
  scan stays linear on a run of unclosed tags or openers (T326-CR-102, T326-CR-103).

### Changed

- **`ci-tree-equivalence.js` refuses every top-level key it cannot read plainly (task 326,
  T320-CR-602).** An explicit key with a trailing comment (`? ci # c` then `: docsOnly:`) and an alias
  key (`a: &k ci` then `*k :`), and the same for `pipeline`, were read as the defaults. Spellings
  refused one by one kept leaving another (T326-CR-104, 203, 303, 305, 402, 502 to 504), so the rule
  is now the YAML grammar's own: a top-level row that starts with an indicator no plain scalar can
  start with (an explicit `?` key, an alias, an anchor, a tag, a flow collection, a block scalar) or
  that is a merge key `<<` is a usage error. Breaking: write every top-level key plainly, `key:` or a
  quoted key; anchors and aliases in values are unaffected.

## [v0.73.0] - 2026-12-01

### Changed

- **`roadmap-tick.js --change-log` refuses a path inside a `.git` directory and a mis-cased `none`
  (task 342).** Both now answer `usage`, exit 2, with nothing written. A `.git` path (direct, nested,
  `.GIT`, or through a symlink) used to tick with a log row git never stages; `NONE` used to fail
  `unreadable`, or, with a file of that name present, silently use that file as the log. Breaking:
  point `developNext.roadmapChangeLog` at a tracked file, or write lower-case `none`.

## [v0.72.0] - 2026-12-01

### Added

- **A roadmap tick no longer needs a Change Log in the roadmap (task 341).** New key
  `developNext.roadmapChangeLog`: unset keeps today's behaviour; `none` ticks the row and writes no
  log row (`roadmap-tick.js --change-log none` answers `ticked-no-log`, and `would-tick-no-log` under
  `--check`); a repository-relative path puts the log row in that file's Change Log table, written
  before the roadmap and committed with it. A path file with several Change Log tables is refused
  with `ambiguous-change-log`, and a path outside the repository is refused as `usage`. A roadmap
  write that fails after the log row landed answers `partial-write`, which a re-run finishes without
  a second log row. `tick-in-pr.js` takes `--log-file` so `probe`, `needs-rebase`, `drop`
  and `refusal` cover both files, and every develop-next / develop-batch tick call and tick commit
  passes the key.

## [v0.71.0] - 2026-11-30

### Fixed

- **The setup wizard's credential prompts now find values already held in `.secrets/tooling.env` (bug 23).**
  `env_get` in `scripts/setup-consumer.sh` read only `./.env`, so a repo that keeps its credentials in
  `.secrets/tooling.env` (where the wizard itself has written them since task 48) was prompted for blank
  values it already had, and pressing Enter returned an empty string. `env_get` now reads
  `.secrets/tooling.env` first and `.env` second, the order the installed loaders use, and takes the
  first non-empty value. `prompt_secret` shows `[currently set — Enter to keep]` and `prompt_plain`
  shows the stored value as its default again. Regression tests in
  `shared/resources/tests/setup-consumer-prompt-defaults.test.mjs` drive both helpers against a repo that
  holds only `.secrets/tooling.env`.

### Added

- **`/develop-next` can tick inside the item's own PR: `developNext.tickVia: in-task-pr`** (task 335).
  The roadmap tick, or the task-registry note, becomes the item branch's last commit, so it reaches the
  base with the item's merge and the separate post-merge tick (a push, or a docs PR and its CI) goes
  away. Because it is written before the merge it uses a new `accepted` wording: `roadmap-tick.js` and
  `registry-tick.js --annotate` take `--wording merged|accepted` (default `merged`, byte-identical to
  before), and every reader (the tick engines, `select-next.mjs`'s `mergedPrNote`) recognises both. A
  new engine, `tick-in-pr.js`, holds the decisions: `route` (epic-integration PRs and `/develop-batch`
  fall back to `pr`), `probe` (is the tick already on the item branch; a failed read is never "no"),
  `needs-rebase` (the branch is rebased before the tick only when the base changed the tick file),
  `drop` and `refusal` (a merge refused because another tick reached the base first is dropped,
  rebased and re-ticked once; a `DIRTY` or `BEHIND` refusal where the base moved only outside the
  tick file halts; `BLOCKED` waits; anything else halts). New push-policy site
  `tick-in-pr` (rule `reader`).

## [v0.70.0] - 2026-11-30

### Added

- **The docs-only CI skip template keeps scripts and tests as code, and ships a guard** (task 324).
  `classify-changes.sh` (both templates) reads a new `CODE_PATTERNS` before `DOCS_PATTERNS`: a match
  is code. Its default, `scripts/* */scripts/* test/* */test/* tests/* */tests/* __tests__/*
  */__tests__/* *.test.* *.spec.*`, turns `scripts/README.md`, `tests/fixtures/a.md` and
  `docs/x.test.js` from docs into code. **`CODE_PATTERNS: ""` restores the old behaviour.** It is also
  how one file is kept out of a docs directory, which a `!path` in `DOCS_PATTERNS` never did. The
  new `check-ci-skip.mjs` checks the wiring with five rules: every heavy job gated, the aggregate
  complete, push limited to long-lived branches, no test or script read as docs, and no test or build
  config naming a docs file. It needs only Node and exits 2 on a shape it cannot read. Rules 4 and 5
  catch honest wiring mistakes on a Linux or macOS runner, not an author hiding a change from the
  guard; the runbook's "What the guard promises" lists what is out of scope. The pipelines'
  `ci.docsOnly` default is unchanged, and `docs-set-parity.test.js` lists the paths where the two
  now differ. Guide: `docs/runbooks/ci-docs-only-skip.md`.

- **`qa-test-globs.js`: the QA loop's globs have one reader, and a skill load leaves a record**
  (task 323, observations #175 and #179). The QA loop's two classifier blocks once read
  `qa.testArtifactGlobs` from a table that told the orchestrator to build the JSON itself. On task 319
  a hand-written reader returned YAML text and the classifier threw. Each block now binds the value
  itself, in its first statement, with `qa-test-globs.js`. That reader prints `[]` when the key is
  absent, and the list when it is a block list. It refuses an inline `[..]` list, a scalar or a
  non-string entry: exit 2, with the reason on stderr. On a refusal the route block answers `continue`
  and the narrowing check folds nothing. Both blocks now run in tests, in bash and zsh.
  `skill-resolution.js check` now also writes each sub-skill load on the pipeline lock
  (`skill_loads.<name>`). A new `loaded --name <skill>` command reads it back. Three things make a
  record invalid: a compaction pause (`last_pause_at`, kept by `clear_pause`), a `--restore` from a
  snapshot, and a finalise hold on a DoD with gaps. The checklists of Step 7, Step 8 and develop-bug's
  Step 7 now run `loaded` in place of the memory item "the skill was invoked". `check --no-base-dir`
  records a load whose result carried no `Base directory` line. A compaction is seen only through the
  PreCompact hook's `paused` mark.

- **`red-first.js`: red-first evidence is checked against the list of new tests, not a sample**
  (task 322, observation #177). On task 319 eight QA gates passed "every new test was red before its
  change", and `/finalise` found 45 new tests in no row. A new section of `mutation-proving.md`
  (§ Red-first evidence for every new test) lists every test the branch adds from the runner's own
  output: the head's version of each added or changed test file is run over the merge base's source
  in a scratch worktree, and each new test is `red`, `green` (a skip counts as green) or
  `load-failure`. A test is named by its suite path (`suite > test`), and tests are counted, so a
  second test on a path the base has is listed. A moved test file is listed under its new path, and
  lines in a YAML diagnostic block are not read as tests, nor is a `describe` suite's own summary
  line. `tap` lists tests only from a run that finished and loaded the file, and it refuses every
  other run, so the listing halts instead of reading it as a file that adds nothing. A run with no
  plan line is `no-report`. A file that fails to load over the merge base and in the head's own tree
  is `own-load-failure`. The names always come from the head's own tree (`--own-tap` is required),
  and the run over the merge base gives only results: that run cannot be trusted to name the tests,
  because a `describe` that throws hides the tests after the throw, and a file that declares its
  tests from what the subject provides declares none there and fails nothing. A test whose body that run did
  not execute is `load-failure`: only a failure of the test's own code is `red`, so a test
  behind a failing hook or cancelled by its suite needs a proof. The own-tree run is accepted only
  when it passed in full, an allow-list with no exemptions: any `not ok` line in it, a failing
  `# TODO` included, or a line under the file's own name (a file that did not load, or a
  `process.exit`), is refused as `own-load-failure`, naming the line. A skipped `describe` that
  reports no tests is listed under its own path, and no skipped or todo entry that reports no
  children (a suite, or a `test()` whose subtests never ran) is cancelled against the merge base's
  entry of the same name. The procedure clears `NODE_OPTIONS` and `NODE_TEST_CONTEXT` before its runs, so
  a caller's `--test-only` cannot drop tests, and it links dependencies into both scratch worktrees.
  `red-first.js table` writes the QA
  report's rows and `red-first.js check` compares them with the list: `missing` names each test with
  no row, `unproven` each `green` or `load-failure` row with no proof of the form
  `<mutation> → <test that went red> → <outcome>` whose outcome is exactly `covered`, `no-tests` an
  empty list; every answer but
  `ok` is a gate finding. `check` reads a proof as written and does not rerun the mutation, and its
  `ok` says so. `/qa-task` and `/qa-story` run it when a criterion asks for red-first
  evidence. The listing block is run in a throwaway repository under bash and zsh.

- **`roadmap-tick.js`: one engine writes the roadmap tick** (task 337). The tick of a merged roadmap
  item (row `[x]` with the `✅ **accepted + merged**` marker, one Change Log row, the next version
  where the table has a Version column) was prose in two places, `/develop-next` Step 4 and
  `/develop-batch` Step 3.5; both now call the engine. It matches Change Log columns by header name and
  never reshapes the table (`change-log.js` would widen this repository's `| Date | Change |` table).
  It writes the lead `**<id> accepted + merged — PR #<n>**` and recognises its own row by that lead,
  because other rows can name the same item and PR (T238 and PR #770 appear in two). A re-tick answers
  `already` and writes nothing, so a second Change Log row cannot come through it; a crash between the
  two writes answers `completed`. Every refusal (`ticked-other`, `no-row`, `duplicate-row`,
  `no-change-log`, `version-unparseable`, `unreadable`) exits 1 and writes nothing. The row is found
  with `select-next.mjs`'s own `parseRoadmap`, located through `registry-tick.js`'s `locateSelector`,
  now exported. Behaviour is otherwise unchanged; tasks 335 and 336 will call it for their in-PR tick.

- **A guard against zsh's unsplit `${X:+--flag "$X"}`** (task 333, observation #202). bash splits
  that expansion into a flag and its value; zsh passes them as one word, which the callee reads as an
  unknown flag. The trap was fixed site by site four times and was still live in `/review-story`'s two
  Jira sync blocks, which now pass `--doc-branch` through a `PIN_ARGS` array.
  `zsh-flag-expansion-guard.test.mjs` fails on any flag-opening `${X:+…}` alternative on a
  non-comment line of a fenced `bash` block in a canonical source (every `SKILL.md`, every
  `shared/resources/*.md` and every hand-authored `skills/*/references/*.md`, whitespace after `:+`
  included), reads at least 700 blocks, and shows
  the premise under zsh (1 argument for the bad form, 2 for the array). `docs/contributing/traps.md`
  states the rule, including the spelling the guard does not see (`${X:+$FLAG "$X"}`).

- **A `git-name` security-probe sink, for classifiers of repository names.** A function that only
  compares a git-printed name against patterns, such as `ci-tree-equivalence.js#isDocsPath`, was
  probed under `path`. The decoding and symlink cases then "reproduced", although such a function
  never decodes or opens anything (task 325's DoD run 1). The new sink has 17 hostile names (the
  repository's internals, including their NTFS stream spellings, non-canonical forms, C0 and C1
  control characters, the config file) and 9 legitimate literal ones (task 330 added three and one). A test removes each `isDocsPath` refusal line in a scratch copy and asserts which
  cases then reproduce. The DoD and review prompts and the probe boundary rule say when to choose
  `git-name` over `path` (task 329).

### Changed

- **A read-only reviewer ends a process it starts by its pid, never by name** (task 322, observation
  #176). On task 319's gate 7 a reviewer cleaned up with `pkill -f 'sleep 30'` and ended processes of
  other sessions on the same machine. `code-review-prompt.md` and `qa-docs-only-review-prompt.md` now
  say a process, port or container the reviewer starts is shared state: record its pid or process
  group and end it by that number. `explore-prompts-no-write.test.js` fails on any
  `shared/resources/*prompt*.md` that says `If you EXECUTE anything` without the rule.

- **`/finalise` closes task 332's gate 3 advisories** (task 333). One breaking change: Step 3a's
  re-run-at-head record and out-dir are now `.claude/state/finalise-rerun-at-head-{stem}-{N}.json`
  and `finalise-rerun-at-head-{stem}-{N}/`, so no `/finalise` state file is shared by two work items.
  **Resume path:** a run halted between Step 3a's re-run-at-head block and its scope block when this
  version is installed re-runs the re-run-at-head block, which is idempotent and writes the new name;
  the old `finalise-rerun-at-head-{N}.json` is inert. Also: Step 3c prints `AC_YAML_VERIFIED=<true|false>`
  on `merged`, and every `verified: false` record is disclosed in the DoD as "AC YAML hand-copied
  (unverified): {reason}", including a hand copy over an extracted file, which merged silently before.
  The AC prompt's `story_file` rule now says what `merge` refuses: a missing field, or a path that
  does not resolve to the same file (an absolute or symlinked spelling of it is accepted). And one
  `merge` CLI run parses the AC answer once, not twice: the CLI passes its read to `merge()` as
  `opts.answer`.

- **`/finalise`'s AC merge can no longer skip a document check by leaving something out**
  (task 332). Three breaking changes. `finalise-rerun-scope.js merge` now requires `--doc`; without it
  the call is a usage error (exit 2) and writes nothing. A result that names no document
  (`ac_traceability.story_file`, or a root `story_file`, missing) is refused as
  `result-document-unnamed` and writes nothing. Task 331 merged it, leaving only the optional
  `--sha256` to guard it. A result whose parse holds no `acs` list still answers `result-unparseable`.
  And Step 3a's scope file and the extract's output are now
  `.claude/state/finalise-rerun-scope-{stem}-{N}.json` and `finalise-ac-extract-{stem}-{N}.json`,
  so the scope, extract, result and merged files are never shared by two items finalised in one
  checkout (the re-run-at-head files are still keyed by run number alone). In tinker-city,
  task.163's DoD run 1 merged the result task.162 had left at `finalise-ac-result-1.yaml`. Also:
  a scope with no document answers `scope-document-missing` (re-run Step 3a), apart from
  `scope-document-mismatch` (another document's scope); a `story_file` naming a file that does not
  exist says so; Step 3c has an arm and a remedy for each, and when the AC agent itself wrote a
  wrong or missing `story_file` the remedy is to re-run it with the exact path; and the AC prompt says `story_file` is the
  exact path it was given, because a basename or a re-cased spelling is refused. A run resumed
  across the upgrade: before Step 3c, re-run Step 3a, the AC agent and the extract, then Step 3c
  (the old scope and extract paths are not read, and an answer written to the old prompt may name
  no document). Between Step 3c and Step 3d, and after Step 3d, nothing more is needed: only Step 3c
  reads the renamed files, and its merged file was already stem-keyed. A run that stopped on a
  pre-upgrade `result-unparseable` answer wrote no record: re-run Step 3a, the AC agent, the extract
  and Step 3c. A hand copy over a file `extract` wrote now also removes that extract's record,
  whose old hash would refuse it, and `result-hash-mismatch` has its own Step 3c arm and remedy.
  Fixed on the way: under zsh, Step 3c passed `--sha256 <hex>` as one argument, so every merge after
  a successful extract was a usage error (pre-existing since task 269).

- **`/finalise`'s AC merge refuses another document's result, and its AC state files carry the work
  item's stem (task 331).** `finalise-rerun-scope.js merge` now answers `result-document-mismatch`
  and writes no record when the result's `ac_traceability.story_file` names another document than
  the scope's (compared as resolved paths, so an absolute and a relative spelling of one document
  agree). A result that names no document merges as before. Step 3c HALTs on the new reason and
  names the remedy. Step 3c also passes `--doc`, and `merge` refuses a re-run scope that is another
  document's (`scope-document-mismatch`, nothing written): the scope file is still keyed by the run
  number alone, and another item's Step 3a can overwrite it. The AC result and merged files are now
  `.claude/state/finalise-ac-result-{stem}-{N}.yaml` and `finalise-ac-merged-{stem}-{N}.json`, so
  two work items finalised in one checkout never share a path: in task 329's DoD run 1 the merge
  read the file task 325 had left at `finalise-ac-result-1.yaml`. A run resumed across the upgrade
  finds nothing at the new paths. Before Step 3c, re-run the extract, then Step 3c. After Step 3c,
  Step 6 action 2a HALTs because the AC record exists but the merged result is missing: move the
  record aside, then re-run Step 3a, the AC agent and Step 3c.

- **`ci.docsOnly.patterns` can exclude a path (task 325).** An entry that starts with `!` now makes the
  path it matches code, in any list order, so `- "docs/**"` with `- "!docs/catalogue.md"` keeps one
  tested file out of the docs-only rule and the pipelines wait for CI when it changes. Before, such an
  entry was accepted and matched nothing. A project that already wrote one gets the exclusion it wrote:
  it waits more, never less. A file whose name itself starts with `!` is still matched as a name.

- **A `ci.docsOnly.patterns` list of exclusions only is refused (task 325).** Such a list, and an entry
  that is `!` alone, is a usage error naming the key (exit 2). Before, it read as "nothing is
  documentation". Write `ci.docsOnly.enabled: false`, which says the same. Two kinds of
  exclusion that would silently exclude nothing are refused too: one whose path is not in git's
  form (a space after the `!` or before it, `!./`, `!/`, a trailing `/`, an empty, `.` or `..`
  segment; write a directory as `!docs/dir/**`), and one holding braces, a character class, an
  extglob group (`@(`, `!(` or `+(`) or a `|`, which this matcher reads literally (only `*`, `**` and
  `?` are wildcards; list each path instead, and write each literal `[` or `]` of a bracketed file
  name as `?`).

- **`isDocsPath` reads two more spellings as code (task 330).** A path with an NTFS alternate-stream
  segment of `.git` (`.git::$INDEX_ALLOCATION`, `.git:x`), which NTFS reads as the repository's `.git`
  directory, and a path holding a C1 control character (U+0080–U+009F) are no longer documentation:
  the pipelines wait for CI on such a change. They wait more, never less. A colon in any other name
  (`docs/a:b.md`) is unchanged. In `ci.docsOnly.patterns`, an exclusion holding a C1 control is now a
  usage error naming the key (exit 2), as one holding a C0 control already was; remove the character.

- **The docs-only CI skip runbook covers one run per push, unsafe docs sets and adoption.**
  [`ci-docs-only-skip.md`](./docs/runbooks/ci-docs-only-skip.md) now says how to remove a duplicate
  branch trigger and what that costs, how to find the files tests read before you skip on them, what
  Bitbucket's own step condition compares on a branch pipeline, and carries a paste-ready adoption
  prompt. Corrected: requiring a heavy job does not block a docs-only PR. GitHub counts a skipped job
  as passed, so it can merge untested code when the `changes` job fails. Require the aggregate job.

- **Two spellings in `skills-config.yaml` are refused that were read past (task 320).** A top-level key
  that is `ci`, `pipeline` or `finalise` with a YAML escape in it (`"c\x69":`) was ignored, and with it
  an `enabled: false`: write the key plainly. So was any near miss of these names (`CI`) after a block
  scalar (`note: |`), at which the parse stops, and the key in any spelling in a file indented whole,
  after a lone CR, or behind an anchor, a tag or the `?` of an explicit key. A control or format character, or a space
  that is not a plain one, at either end of `ci.skipMarker` (a BOM, a tab inside the quotes, a no-break
  space) was dropped: delete it, and any control or format character in the row's comment too. Plain
  spaces at the ends, and a tab outside the quotes, are still dropped.

### Fixed

- **`roadmap-tick.js --pr-url` must be an http(s) URL with no whitespace, `(` or `)`** (the
  security spec challenge in task 337's DoD). The URL becomes the target of the row's
  `[PR #n](url)` link, and the engine refused only whitespace. A `)` closed the link early and let
  the rest of the value be read as Markdown: `…/7)](javascript:alert(1)` put a second link into the
  roadmap row. An unbalanced `(` stops it being a link at all. Any such value is now a usage error,
  exit 2, and nothing is written. Every URL `gh` or Bitbucket returns passes unchanged.

- **A roadmap with Windows (CRLF) line endings is read and ticked** (task 337 follow-ups, gate 5
  CR-6). `select-next.mjs`'s `parseRoadmap` found no rows in a CRLF roadmap, because no row regex
  matches past a trailing `\r`. So `/develop-next` could select nothing from one, and `roadmap-tick.js`
  answered `no-row`, which left its own CRLF-preserving code unreachable. The parser now strips the
  trailing `\r` from each line. It never re-splits, so every `line` number stays valid. A CRLF roadmap
  now selects and ticks exactly as its LF twin does, and every line keeps its CRLF. The same change
  closes two test gaps from gate 5. The `parseHeading` differential test now covers all four line
  terminators and U+FEFF (CR-2), and names the 6-hash and 7-hash bound (CR-1).

- **`/finalise` judges the PR's whole change, or says it could not read it (task 321).** Step 3a
  gave its agents `gh pr diff`, then `git diff HEAD~1 HEAD`, then an empty file, with errors
  discarded. On PR #937 the forge refused the diff and the agents got 1 file of 250; on Bitbucket
  every run was judged on its last commit; and an empty diff passed a criterion over a set. The new
  `finalise-diff.sh` diffs the merge base against the PR's head on either forge, asks GitHub only
  when that head is not checked out or adds nothing, leaves bundled `references/` copies out of the
  merge-base patch (the forge's patch keeps them) but keeps every path in a names list, and
  otherwise prints `unresolved: <reason>`. Its output flags are pinned, so a user's `color.ui` or
  `diff.noprefix` never reaches the patch. The line it prints is passed to the agents as
  `<DIFF_LINE>` and goes into the DoD as `**PR diff:**`, and the AC, docs and fix-evidence prompts fail a
  check with "the change could not be read" when there is no change to read. Separately,
  `dod-gap-count.sh --body` now ends the gap section at the change-log start marker, current or
  legacy, so the marker no longer leaks into the PR comment.
- **A measured figure is re-measured when the head moves (task 328).** The record preflight
  (`finalise-record-preflight.js`) missed a bound written as "longer than", "shorter than",
  "faster than", "slower than", "larger than", "smaller than" or "greater than" a number, with or
  without a leading "no", so task 320's criterion 10 was never listed. It lists them now, and every
  listed entry carries `measured: true` when its criterion states a numeric bound. `qa-task` and
  `qa-story` grade a measured figure, new or carried from an earlier cycle, by finalise's
  tree-equivalence rule (`finalise-dod-ac-prompt.md` Step 3, through `finalise-delta.js docs-only`),
  and otherwise mark it unverified with "re-measure", one stage before `/finalise` (obs #186). Both
  skills now bundle `finalise-delta.js`.
- **What task 319 carried forward (task 320).** `/finalise`'s re-run refuses a listed command that a
  fenced `## ` line, a heading that only contains "criteria", a criteria section that holds none, or a
  stray backtick with an unindented line hid from it, and an untracked file in a directory that differs from a submodule's only in case.
  `push-held.sh` no longer says a commit could not be fetched that was, or that a push failed which
  reached the server while the script was stopped. `tick-pr.sh start` answers the same from a
  subdirectory. The reference on `developNext.tickVia` says how to settle a tick PR that conflicts.

- **`/finalise` extracts a subagent reply sent through `SubagentHandback` (task 327).** An async agent
  that replies with a `SubagentHandback` tool call leaves no final assistant text, so both extracts
  (the probe plan and the AC YAML) answered `transcript-unreadable` and every DoD run fell back to an
  unverified hand copy. The reader now takes the later of the final-turn text and the last
  `SubagentHandback` message, and says which in a new `reply` field (`text` or `handback`). Only that
  tool name with a non-empty string `message` counts, and a new prompt drops an earlier turn's
  hand-back. A failed extract now also removes any earlier
  file at `--out`, so a stale plan can no longer be read as its output. An `--out` that is the
  transcript (by path, symlink or hard link, or the transcript `--agent-id` finds) is a usage error,
  and so is a directory `--out`.

## [v0.69.0] - 2026-11-25

### Changed

- **The develop pipelines push when a run can answer something, not after every commit (task 319).**
  New `shared/resources/push-policy.sh` answers `push` or `defer` at every push a pipeline makes; its
  table names the step that reads the remote for each one. **Default behaviour changes:** a PreCompact
  pause no longer pushes, and a QA cycle whose commits hold only records waits for the next push. The
  end of a run and any terminal HALT once a PR is open still push what is held (`push-held.sh`).
  `pipeline.pushRecordCommits: eager` restores the old behaviour. A scan test fails on a push in the
  pipeline docs or skills that does not ask the helper.

### Added

- **`ci.skipMarker` (task 319), off by default.** The pipelines append it to a commit they are about to
  push when that push changes no code over a green, settled ancestor, and never otherwise. It needs
  `developNext.mergeStrategy: merge` written in the file and no `ci.docsOnly.checkCommand`, so a merge
  made that way does not put the marker on the base branch's head. Leave it empty when a person can merge
  with another button or with a message that lists the commits (Bitbucket's default text), or when a
  merge check needs a status on the head.
- **`finalise.rerunAtHead` (task 319).** `/finalise` Step 3a runs a listed command again at the head
  before it grades a criterion that names it as a code span, and records output and exit code in the
  DoD. No prior verdict on such a criterion is carried over. A list the configuration reader would drop
  is a usage error, and a run whose tree or head changed under it is refused. Engine:
  `shared/resources/finalise-rerun-at-head.js`.
- **The security probe reaches a lint rule (task 319).** `--entry eslint:<path>#<rule-id>` lints each
  case as that file with the repository's own ESLint and configuration; a reported rule is `rejected`.
  Such a control was declined `entry-not-probeable` before. It needs its own cases.
- **`/finalise`'s CI reading 2 poll reads Bitbucket (task 319).** `finalise-ci-poll.sh` takes the
  destination's status key (`prs:**:<destination>`) and every status that is not a pull-request
  pipeline's, and writes the same result line as on GitHub. The docs-only rule reads an ancestor's
  statuses by the same destination, given or read from the PR.
- **`developNext.tickVia: pr` (task 319).** `develop-next` and `develop-batch` can land the tick through
  a docs PR and the merge gate, for a base branch that refuses direct pushes. Default `push`. New
  `shared/resources/tick-pr.sh`.

- **`review-task` check 32: an allow-list that replaces a deny-list covers the whole set (task 312).**
  The review now asks that the table list every member of the set it gates, or state the count and
  the command that measured it, and probes each member left on today's behaviour for a write by
  operand (`uniq in out` creates `out`, which no flag table lists). `review-story` carries the
  sibling note. A wall-clock bound in `create-task` § 3.5 and `review-task` check 4 now names where
  it is measured and how load is controlled, and on a shared host prefers a paired, interleaved
  ratio or CPU time over a ratio of medians. Presence tests: `tests/review-allow-list-timing-checks.test.js`.

### Fixed

- **Gating-rule restatements carry the reproduced-bug exception, and a test holds them (task 288).**
  Task 273 added the exception (a `category: bug` finding QA reproduces by execution gates at any
  reviewer confidence, step 5d) and needed five QA cycles to find the restatements that dropped it.
  The reviewer prompt's `(it will not gate)` now reads `(it will not gate on the reviewer claim
  alone)`; the four report-template lines in `qa-task` and `qa-story` say `advisory unless blocking
  resolves to true (run-level arg or frontmatter) or QA reproduced the finding (5d)` instead of
  naming only the document's flag; and nine more restatement sentences (`review-code`, `qa-task`,
  `qa-story`, `pr-conformance-prompt.md`, `qa-runnable-prose-detection.md`, the QA-loop step doc)
  carry the exception or point at it. `evals/shared/tests/gating-rule-restatements.test.mjs` reads
  the sources: it keys sentences that name the flag, `high-confidence`, `will not gate` or
  `advisory unless` and fails on one that omits the exception. Known limit: a restatement that
  avoids all four keys is not seen.

- **The security probe plan's `cases_file` refuses a name the engine does not write (task 287).**
  `resolveCasesFile` accepted any regular JSON-array file in the work-item directory. It now also
  requires the basename to end `.security.cases.json` or `.security.cases.<n>.json`, and answers
  `bad-name-shape` (surfacing as `plan-entry-cases-file-bad-name-shape` and
  `cases-file-bad-name-shape`) before any file read. Breaking for a hand-authored plan naming a
  hand-named file: rename the file to the engine shape or put the cases inline. One committed plan
  is affected (`task.304.dod.1.security.plan.json`), and it was already not reusable because its
  file is untracked; only the reason changes. The `/finalise` security prompt and `SKILL.md` state
  the shape. Tests: `shared/resources/tests/security-probe-plan-cases-file.test.mjs`.
- **Jira sync maps the `superseded` task status (task 305).** `superseded` had no key in the Jira
  status map and sat in neither terminal set, so a superseded task looked for a Jira transition
  literally named "Superseded" and could not use the done-category fallback. It now resolves to the
  `cancelled` family as a negative terminal (a board that wants it elsewhere sets `jira.statusMap`),
  `gh-stage --init-workflow` writes a `superseded:` line beside `cancelled:`, and the lifecycle and
  configuration docs list it.
- **The registry placement test reads rows like the registry parsers (task 318).** `placementOf` in
  `task-registry-drift.test.mjs` now trims each line and skips fenced blocks, as `parseRegistry`
  does, so an indented stranded row is flagged and a sample table in a fence is not mistaken for a
  row or the header.
- **Task registry rows sit under the table header (task 317).** Every row from task 286 on sat after
  the `## Notes` section, so `registry-tick.js --annotate` found no table header above it and
  answered `no-cell`; the rows are back in the one table, `task-registry-drift.test.mjs` fails on a
  row outside it, and `/create-task` and the registry standard say a new row goes after the last
  row of the table.
- **`qa-fix` Step 4 guard looks beneath gitlinks (task 286).** A changed directory whose subtree
  holds a gitlink with an untracked file read clean; the guard now lists the gitlinks at or beneath
  each changed directory and refuses one that is not checked out or holds an untracked file, and
  admits a clean one. A repository rooted at `/` no longer disables the inside test, and an absolute
  path through an external symlink is documented as refused by git on purpose.

## [v0.68.0] - 2026-11-20

### Changed

- **Shipped skill prose writes payloads with the file tool, not a heredoc (task 284).** All 31
  payload heredocs in `skills/*/SKILL.md` and `shared/resources/*.md` (tracker and PR comment bodies,
  findings JSON, issue bodies, the pipeline lock, the resume-detector JSON) are now a file-tool write
  followed by a call that passes the path. Values a heredoc used to expand are printed first and typed
  into the file. `payload-heredoc-ratchet.test.mjs` lost its allowlist: any payload heredoc in shipped
  prose now fails it. The `--body-file` posting sites cite `file-write-rules.md#fresh-body-post`, and
  the QA posting blocks re-check the read-back immediately before they post. A body file is now
  single-use: `tracker-comment.js` removes `--body-file` once the comment is posted, already there or
  deferred into the journal (a deferral whose journal write failed keeps the file, its only copy), so a
  skipped write fails instead of re-posting the previous comment, and `create-issue`
  stops on a missing body or one that does not name its own document.

### Added

- **The security probe engine loads a TypeScript entry (task 314).** `--entry <path>.ts#export` (also
  `.mts`, `.cts`, `.tsx`) now loads and scores a boundary written in TypeScript, where it used to be
  declined `entry-not-probeable` and left `/finalise`'s zero-guard failing on every TypeScript
  consumer. The child is started with a bundled loader hook, `security-probe-ts-hook.mjs`, that
  resolves and transpiles through the **target repository's own** `typescript` package, so `tsconfig`
  `paths`, `index.ts`, extensionless and NodeNext `./x.js` imports resolve as the project resolves
  them. It never type-checks and writes nothing. A repository with no resolvable compiler is declined
  `typescript-unavailable`, and a Node before 22.15.0 `typescript-hook-unavailable`, each by name and
  before any child is spawned. No dependency is added to a consumer; this repository pins
  `typescript` as a devDependency for its own tests. A plan that was overridden because its
  boundary was TypeScript can now report a reproduced case. That is the engine telling the truth, not
  a break.
- **Authoring and fix steps state the rules they keep missing (task 283).** The Step 3 develop loop
  runs a tested CHANGELOG placement block that fails a new entry below the first release heading, and
  `review-task` checks an "under `[Unreleased]`" claim against the file. `render-task-issue-body.js`
  renders the GitHub task issue body from the one card definition in `jira-sync.js` (effort kept,
  relative links made absolute, an exact "+N more"), and `ensure-task-github-issue` calls it in place
  of a hand-filled heredoc; `sync-github-task` is unchanged. `create-task` § 1.2 gains the multi-task
  path (pre-allocated numbers, one writer per directory, one registry pass), `develop-bug` and
  `qa-fix` audit importers when a fix widens a shared parser, and `traps.md` says to resolve a path
  once under an exec-wrapper.
- **review-task resolves the right task and reports every review (task 282).** `tracker-comment.js`
  keys the `review-story`, `review-task` and `review-bug` stages by the review report's number
  (`review-task-2`), so a second review's verdict reaches the tracker instead of reading `already`
  against the first review's marker. Round 1 is still the bare marker (`FIRST_ROUND_IS_BARE_STAGES`),
  so a comment already on a live issue still dedupes for review 1. The develop pipelines' Step 2 skip
  rule counts `already` only for this run's own number. An all-digits argument to `/review-task` and
  `/develop-task` resolves as a task id first, through `resolve-bare-task.sh`, and names the worktree
  or branch that holds a task found elsewhere; `#N`, an issue URL and a Jira key stay the issue forms.
- **The observation log names what it cannot read (task 281).** `queue` and `scan` return
  `invalidStatus`, the file names of entries whose `status:` is outside
  `open | actioned | declined | superseded | parked`; they are still counted open, and `doctor`
  reports them as a `status-legal` check, which also fails on a log where no status could be read. `set-status --repair --expect-status <the illegal literal>`
  repairs one (a legal literal or a missing guard is a usage error). `set-status --status open` is now
  accepted only with `--expect-status parked` (it clears `parked_until:`) or `--repair`; before this
  it was accepted from any status with no guard. The review cycle gains a fifth decision, "propose a
  task" (the entries stay open and `/create-task` runs only on the user's yes), and states the scope
  of a review that stamps the date.
- **Skill and test tooling see what ships (task 280).** `bundle:check` now reads a skill's own
  `references/*.md` and `.sh` for `.agents/skills/<skill>/references/X` invocations: a script with a
  shared source is vendored, and one that exists nowhere is the new `UNVENDORED` finding. The fence
  reader gains `fenceProblems`, and `tests/fence-balance.test.js` fails a `SKILL.md` or shared
  resource that ends with a fence open. `tests/unbound-default-reads.test.js` flags a quote inside a
  `${NAME:?message}` guard, and `tests/fence-reader-ratchet.test.js` holds hand-written fence readers
  in `tests/` to a reasoned allowlist.
- **develop-next reads the world before it stops (task 279).** Step 0.1a now runs
  `skills/develop-next/scripts/halt-evidence.mjs` before it stops on a recorded HALT: when the
  document reads `accepted` (a bug: `closed`) and its PR is `MERGED`, the halt is cleared and the run
  carries on; any other state, a failed PR query or a missing `prNumber` still stops. Step 3 says
  where the quality-gate worktree goes (beside the checkout, never under `/tmp`, `/var/tmp` or
  `.claude/worktrees/`), and `develop-next`, `develop-task`, `develop-story` and `develop-bug` open
  with a Session Start line that runs the observe-work protocol once when the skill is installed.
  Resolves observations #138 and #157.
- **The skill-resolution rule covers a Skill result with no `Base directory` line (task 313).**
  The rule now says what a pipeline does when there is no identity to check: skip the check, treat the
  load as `unreadable`, log it and proceed with the loaded copy, instead of reading the empty
  `--base-dir`'s `usage` as a call to fix.
- **The develop pipelines check the skill they loaded, and QA gets the records criteria name (task 311).**
  After every sub-skill load, `skill-resolution.js check` compares the `Base directory for this skill:`
  line the Skill tool reports with this repository's homes for that name (`skills/`, `.agents/skills/`,
  `.claude/skills/`, each resolved through symlinks) and reports `repo`, `shadowed` or `unreadable`; on
  `shadowed` the orchestrator follows the repository's `SKILL.md` and logs the substitution. The rule is
  stated once in `skill-resolution.md` and cited from the three orchestrators' step 4. At the QA step
  `develop-task` now saves `finalise-record-preflight.js check --json` and passes it to `qa-task` as
  `record_criteria=`, so a criterion that says "recorded in the QA report" has its record written there
  by QA instead of being graded at `/finalise` three passes later. `qa-story` is unchanged. Resolves
  observations #69 and #160.

### Fixed

- **The QA-loop readers read the right thing (task 278).** The gate reader no longer takes `status`
  or `category` from text quoted inside a finding or from a nested flow map, so only a real key at
  the top of an entry counts. The narrowing-residue file count folds a production file and its own
  test into one subject when `qa.testArtifactGlobs` is set, and counts them as before when it is not.
  The 5c carry classifier reads an optional `fix_path` on a review finding, accepted only for a `.md`
  directly in the work-item directory. Over the 1021 committed gates, 14 read differently, all of them
  the old reader taking a value from quoted prose. Resolves observations #151, #120 and #141.
- **The implementation report and triage say what happened (task 277).** A guard's allow-list entry
  is no longer taken as the fix for new code unless a binder line or `{placeholder}` justifies it,
  and every time the report states comes from `date -u` or a completion notice's `duration_ms`, else
  `(not measured)`. A qa-fix record is an H4 under its cycle, and each QA Cycle entry carries a
  `**Traceability**: mapped | skipped (reason)` row. `report-lint.js` gains `qa-cycle-heading-suffix`,
  `traceability-missing` and `traceability-reason-missing`, applied only to a report carrying the new
  `**Report format**: 2` header line, so reports written earlier lint as before (the problem counts
  over the 320 tracked reports are identical before and after). Resolves observations #5, #6, #92
  and #124.
- **Halts and re-entries leave and read true state (task 276).** A HALT is now one call,
  `advance-pipeline-lock.sh --halt`, which writes the snapshot before it removes the lock and checks
  the result, instead of a fence of separate steps. `--restore` refuses a step-7 halt over a DoD that
  reads `GAPS` unless `--allow-dod-gaps` is given, so a plain resume cannot re-run `/finalise` over a
  head no QA gate has read; `reenter-qa-after-finalise.sh` is the door. The re-entry and
  `grant-qa-cycles.sh` count distinct QA cycles through the new `qa-report-cycles.sh`, so four cycles
  no longer read as eight. The new `resume-prompt-check.sh` tells a resume prompt that names a step
  already done to stop instead of re-running it. Resolves observations #46, #49, #75, #95 and #135.
- **A PASS gate comment no longer says "found no problems" beside open minor points (task 275).**
  The plain-language lead for `qa-gate` and `qa-cycle` takes an `open_count` slot, counted from the
  gate's open `top_issues:` entries by the new `gate-open-count.js` (never a grep, which counts
  closed entries), and reads "The checks passed, with N minor points recorded below." A test fails
  on any shipped site that does not feed the count. Gate `recommendations.future` actions now carry
  `remedy: verified | unverified` (with `verified_by:`), and `create-task` treats an unverified one
  as a claim to run before the plan builds on it.
- **`/finalise` 6c halts by name when `CI_HEAD_2` or `PR_NUMBER` is not bound (task 310).** The poll
  block opens with a `${VAR:?}` guard, so a fresh shell that carries neither value stops before the
  block compares, records or launches anything, and the message says which step binds it. A test runs
  the shipped guard line with each name unbound and with both bound, and the order assertion now
  places the guard before the clear.
- **`/finalise` 6c clears the previous run's recorded head, and a test holds where it is written
  (task 309).** The poll block now removes `.claude/state/finalise-ci-head-2.txt` with the result and
  pid files before it records the new head, so a run that aborts in between leaves none and the later
  turn HALTs "not recorded" instead of reading a previous run's head. A test pins the order: clear,
  record, then launch the poll.
- **A pause commit at step 7 is no longer pushed (task 308).** `/finalise` polls CI on the acceptance
  head for the whole of step 7, and a PreCompact pause during that wait pushed a docs-only commit,
  which made a new PR head and cancelled the run finalise was waiting on (a consumer using
  `cancel-in-progress` lost about an hour of CI, then needed a second full run). The hook now holds
  the push at steps 7 and 8; the next commit pushed carries the held pause commit (`/finalise`'s
  acceptance or gaps commit for a pause before 6a, Step 8's commit for one during the CI wait). A held commit leaves local `HEAD` ahead of the PR head, so `/finalise` 6c now
  records the head its poll was started on in `.claude/state/finalise-ci-head-2.txt` and reads it
  back on the later turn, where it used to re-derive it from `git rev-parse HEAD` (a HALT when the
  file is missing, never a fall back to local `HEAD`). Scenarios 17h and 17i hold the hook side (a
  step-7 pause is committed and not pushed; the next push carries it), 17g is now the control
  at step 5 (the lock never reads 6), and two `finalise-publish-boundary` tests run the shipped
  later-turn lines against a repository whose local `HEAD` is ahead of the recorded head.
- **`qa-next`'s `excludedPrds` now excludes a PRD named by its own folder in a domain-grouped tree (bug 22).**
  `scanStories` tested only the first path segment under the stories root, which in
  `docs/prd/<domain>/prd.{P}.{slug}/…` is the domain, so an entry such as `prd.1.multi-game-web-portal`
  never excluded anything and its stories showed as uncovered in `--coverage`. A segment that doc-id
  reads as a PRD folder (`prd.{P}.{slug}`, or the legacy `prd.{slug}`) now matches too; the first-segment
  match is kept, so flat trees and a domain-name entry behave as before. Held by a domain-grouped
  fixture in `evals/qa-next/unit/uat-status.test.mjs`, mutation-proved.

- **The instrument-read guard masks a glued single quote and treats `&>` and `1>` as redirects (task 307).**
  Task 299's guard missed `cmd; echo foo'bar; baz' $?` (a single quote glued to a word or a closing
  quote never opened a quote, so the `;` inside it split the echo) and flagged `cmd; echo "rc=$?" &> log`
  and `1> log`, the corrected form it exists to teach. A glued single quote now opens when a partner `'`
  follows on the line, so an apostrophe in prose still does not; two apostrophes on one line pair up, a
  shape the header names. `&>`, `&>>`, `1>` and `1>>` are redirects; `2>&1` is not. A status captured in
  `$( … )` stays flagged, recorded as a choice. Held by fixtures in
  `tests/orchestration-instrument-reads.test.js`, mutation-proved per fix.

## [v0.67.0] - 2026-11-13

### Fixed

- **The `/finalise` security probe gives every (case, shell) run its own `HOME` and `TMPDIR` (task 306).**
  One `HOME` was shared by every case and shell, so a legitimate case on a state-changing control
  (task.296's `lockctl.sh take`) left its state for the zsh run, which read the case as refused and
  the write as an escape. The `shell:`, `shell-fn:`, `shell-argv:` and `fence:` arms now create the pair
  inside the case directory. A hostile run's write to its own `HOME` is still reported as an escape; the
  `cli:` arm and `--fixture-setup` keep the run-wide `HOME`. Held by seven tests in
  `shared/resources/tests/security-probe.test.mjs`, mutation-proved both ways.

### Added

- **Pipeline prose reads a step's status and the time from the instrument (task 299).** On task.295 a
  background command written `cmd; echo exit=$?` reported the exit code of the whole compound, so a
  notification said "exit 0" for a run whose real step had failed, and `updated:` values typed into
  gate files drifted from the real time. The fast-gate background form in the develop loop and the QA
  loop already wrote the status into the log; both now also say the notification's own exit code is the
  `echo`'s and must not be read. Every time placeholder in the implementation-report template, the
  subagent-summary schema and its two writers, the wall-clock log line, the pause docs and
  `nestjs-debug` now names `date -u` as the source. Held by
  `tests/orchestration-instrument-reads.test.js`, which states its claim as a bounded set (a wrapped
  `echo "…=$?"` with no redirect; a time placeholder in a file that never names `date -u`), names what
  it does not see (date-only placeholders, file-level pairing), and is mutation-proved.

- **`review-task` runs a plan's own command once, and `create-task` asks for an environment-parity
  line (task 298).** Task.295 was reviewed without anyone running the `rsync` its plan named, and
  its container differed from CI (user, image base, shell and awk variants); both surfaced only in
  later QA cycles and the acceptance runs. `review-task` Step 3 gains check 31: when the plan names
  a command that moves or builds something, run it once with a dry-run flag or against a scratch
  target and record the result. A command with neither is not run and is recorded as
  `unrun — no safe form` (Optional); a flag is never improvised. `create-task` § 3.5 "Should Add"
  gains the matching item: a task that runs CI scripts in a new environment carries a parity line
  against the CI workflow (user, base image, shells, awk variants, tool versions). Held by
  `tests/review-run-and-parity-checks.test.js`, which reads both skills' own text and is
  mutation-proved three ways. It holds that each rule is stated at its site; whether a reviewer
  applies it is not something a CI layer can run.

- **A clean security-probe count names what the run could not observe (task 300).** "N candidates,
  0 reproduced" was a true claim about refusal, but the limits that bound it (an accepted value's
  effects are not observed; for a `fence:` entry, a write to an absolute path outside the sandbox is
  not observed) lived only in source comments and `probe-boundary-rule.md` §5, so a DoD reader saw
  the number without them. The engine now states the limits once (`OBSERVATION_LIMITS` in
  `security-probe.mjs`), stores their ids per record entry, and prints the sentences in the
  `security_review:` block and in `security-probe-plan.mjs`'s output. `/finalise` copies them into
  `security_result.observation_limits` and the Probe Results block prints them beside the count.
  The field is additive: a record written before it derives the same limits from its entry form.
  Phase 1 found the filed premise wrong in part (a validator that accepts a hostile value is already
  counted as reproduced), so this is a reporting change, not a new observable sink.

- **The QA loop records a skipped fast gate, and qa-fix's structural-move offer fires at the second
  repeat (task 297).** An unset or empty `develop.fastGateCommand` was a silent skip in step 0a:
  nothing ran and nothing was recorded, so a reader of the QA history could not tell a green gate
  from no gate. `fast-gate-outcome.sh` gains `--command`, and step 0a now records
  `Fast gate: skipped (develop.fastGateCommand unset)` as the cycle's QA Iteration History line and
  in the fix summary. **It is still a skip, not a HALT**, so a consumer that never set the key
  behaves as before, and the step now says a per-file run is not the gate. Trigger (b) of the
  structural-move offer in `skills/qa-fix/SKILL.md` was the author's judgement; it is now
  `repeat-subject.mjs`: a file is a repeat subject when an open finding in this gate names it, the
  previous gate named it, and the previous cycle's fix commit changed it. Replayed over task.295's
  five gates it fires at gates 2, 3 and 4, not only at the third: every finding there names
  `scripts/remote-test/run.sh`, and a file is a coarse subject for a work item that is mostly one
  file. The offer stays advisory, so an early offer costs a paragraph, not a halt.

- **`npm run test:remote` takes a per-run lock, and gains `--unlock` and `--prune-images` (task 296).**
  The container-name check stopped a second run on a branch only after the first's container
  existed, so a run started during the sync or the first image build could rewrite the tree under it.
  A run now takes an atomic `mkdir` lock on the server (`~/<run dir>.lock`) in the call that creates
  the run directory, before the sync, and releases it on success, failure, the timeout and Ctrl-C
  through one cleanup that also keeps the old exclude-file removal and container kill. A held lock
  exits 1 before any sync and names the owner and its age; a run refused that way never releases the
  holder's lock. The container-name check stays as a second layer. A lock whose run died is stale
  once no container exists and the server's clock is past the owner's start plus the owner's own
  timeout plus 10 minutes (`TEST_REMOTE_LOCK_MARGIN_MIN`); a run refuses and names `--unlock`, which
  removes only a stale lock. `--prune-images` removes old `agent-skills-test:*` tags by explicit name,
  keeping the current Dockerfile's tag and any in use, and refuses while any lock exists or when
  docker cannot be read. `--reap` now skips `*.lock` directories and `--help` prints the whole
  header instead of a fixed line range. The server-side logic is one file, `lockctl.sh`, sent over
  ssh stdin and run for real in the tests against a fake `docker`.

### Changed

- **`npm run test:remote` now works from a linked git worktree (task 302).** From a linked worktree
  `.git` is a file, so nothing was synced under that name and the server's `npm ci` ran `prepare`
  (`git config core.hooksPath`) in a tree with no `.git`, which exits 128 (`fatal: not in a git
  directory`); the route warned about it and then failed anyway. The route now syncs the repository's
  common git directory as `.git` and lays the worktree's own `HEAD` and `index` over it, leaving out
  `worktrees/`. The common directory's own `HEAD` and `index` are the main checkout's, so a plain copy
  would have run the history-backed tests against the wrong commit. A normal checkout syncs its `.git`
  exactly as before. A bare main repository is not handled. Two offline tests hold it with the real
  `rsync` into a local stand-in for the server: one reads the synced `HEAD` back and fails when the
  worktree's is not the one that travels.
- **A pause commit at step 8 is no longer pushed (task 303).** Each PreCompact pause at step 8 pushed
  a docs-only commit, which cancelled the previous head's CI run; the cancelled run can read red to
  the docs-only tree-equivalence walk (the template's `ci-ok` aggregator exits 1 when a job it needs
  was cancelled, so the run's rollup is `FAILURE` and the walk stops there), so the finalise and
  merge waits needed full CI, about 50 minutes at worst on a consumer. The hook now commits the pause
  entry and holds the push at step 8; step 8's own commit carries it and pushes once. The engine is
  unchanged on purpose: telling a cancel-caused `ci-ok` failure from a real one by conclusion alone
  could green a red run. Scenarios 17f and 17g hold it (a step-8 pause is committed and not pushed;
  the same report at step 7 is pushed).
- **The PreCompact pause comment names the QA cycle and the pause count (task 301).** The one pause
  comment per step, edited in place on a repeat, now ends with `Latest pause: pause 2 at Step 5, QA
  cycle 2.` The count lives in a new top-level lock field `pause_counts` (keyed by step), not in the
  `paused` record, because every lock writer deletes that record; the cycle is read from the highest
  gate file, since the lock has no cycle field. The Step 1 lock-collision check is now an executable
  block that exits 1 on a collision and prints both the resume and the abandon command for a paused
  run of another item (it also refuses a `{start-fresh}` or `{doc-directory}` left unsubstituted, and
  Phase 0b now says who fills them), and a new test holds it (Start fresh on one document never releases another's
  lock; the snapshot is removed only when its reason is `precompact`). A new scenario pins the stateful
  `gh` stand-in's counter: replacing `next_n` with `echo 0` now turns the suite red.
- **`finalise-ci-poll.sh` says why it wrote `UNDECIDED` (observation 166).** A poll started with a
  check-count floor above the checks the head had started, for example a floor copied from another
  PR when path-filtered workflows start fewer checks on a small diff, ran out its whole budget and
  wrote `UNDECIDED` with no reason. It now prints `floor 5, saw 3` (or the changing-count case) on
  stderr. The result line is unchanged, so readers are unaffected.
- **The QA snippet classifier refuses the git forms that run a literal string (task 304).** A block
  whose arguments were plain literals passed every layer, because `git` is non-evaluating and its
  subcommand is on a closed list, yet git runs some of those strings as commands:
  `git -c core.fsmonitor=./hook.sh status`, `git ls-remote --upload-pack=…` and `GIT_SSH_COMMAND=…`
  all wrote a file under real bash. `classifyBlock` now refuses the global `-c` and `--config-env`, a
  `GIT_*=` assignment in any position, `--exec-path=<dir>`, `ls-remote --upload-pack` / `--exec` (and
  their unambiguous prefixes), any git argument holding an unquoted brace expansion (scanned per
  word), and an `export` / `declare` / `typeset` / `readonly` / `local` operand whose variable name is
  not a plain identifier (a brace, quote, backslash or expansion the shell resolves after the scan),
  and any git global flag the scan does not know before the subcommand (`git --attr-source log -c …`
  hid the `-c`), and any git line on which the two readings of the subcommand disagree (a quote
  inside `--namespace` hid `fetch --upload-pack` behind `log`), any git global flag that takes a
  separate operand other than `-C` with one plain word (an escaped space in the operand split one word
  into two), and any flag ahead of the subcommand spelled with a quote, backslash or expansion, with
  `not-allow-listed: git …`, by form and not by value. Cost on the repository's own
  documentation: 0 blocks (251 runnable before and after). The differential gains a `git` atom set that
  writes against the engine without the rule and not against the new one.
- **The QA snippet classifier runs a block only when every non-literal word is on a closed list (task 294).**
  Task 293 refused indirect evaluation by listing the shapes it had seen, and three shapes were still
  `runnable` and wrote to disk under real bash: a value stored from a substitution whose `$` is spelled
  by an octal escape, a `$` that arrives by expansion, and a `$` split across adjacent quotes
  (`read x <<< "a[$""(cmd)]"; echo $((x))`). `classifyBlock` now ends with a word allow-list
  (`not-allow-listed: …`): a parameter, a substitution whose body passes the same check, and a stored
  value are admitted; a bare name inside `$((…))`, `((…))`, `let` or a `[[` arithmetic test, a `${…}`
  operator, `$'…'`, `$"…"`, a subscripted assignment and `test -v` are refused. Cost on the repository's
  own documentation: 5 of 256 runnable blocks are now refused and none became runnable. The
  differential gains a `residual` atom set that writes against the old engine and not the new one.
  Two test cleanups ride along: the helper-call/start-up-variable test now passes a real helper root
  and pins the exact reason, and `mapfile readarray getopts trap compgen wait` are pinned as
  unrecognised commands.

### Fixed

- **The context-pressure statusline test no longer leaks a `ctx-wrap-` temp directory (task 291).**
  `context-pressure-statusline.test.mjs` ended some tests while the wrapper's detached recorder was
  still running; the recorder's `mkdirSync(..., { recursive: true })` then recreated the directory the
  `after` hook had just removed, and the post-suite tmp-leak ratchet failed on the unlisted prefix
  (1 run in 100 unloaded, 3 in 100 under load; 0 in 100 on both after the fix). The hook now waits,
  bounded by 3 s, for each recorder's file before it removes anything
  (`shared/resources/tests/lib/tmp-state-cleanup.mjs`), and a new test runs a deliberately slow
  recorder and is red with the wait removed. `ctx-wrap-` is not added to the ratchet.
- **The PreCompact claim no longer depends on `mkdir` being exclusive (bug 21).** On the LAN server's
  kernel (WSL2 6.18.33.2, ext4 and tmpfs) two concurrent `mkdir` calls of one name both succeed, so two
  concurrent hook runs both took the claim and the Test workflow failed on `concurrent: exactly one
  report block appended` (7 of 12 runs there). The claim is now an `ln` of the run's pid file into
  `develop-pipeline.precompact-claim.d/pid`, which is exclusive on every kernel measured (0 of 300
  doubles on both filesystems) and publishes the pid in the same step. The directory and file names are
  unchanged. A new scenario supplies a `mkdir` that always succeeds, so the double claim fails on any
  kernel, and the hook suite ran 0 red in 20 runs on the affected kernel after the fix.
- **A compaction no longer removes the pipeline lock.** The PreCompact hook treated every
  compaction as the end of the run. It claimed the lock by `mv` and removed it, but Claude Code
  carries on in the same session after a compaction. That left `set-qa-phase.sh`,
  `set-waiting-on.sh` and the Stop hook inert until someone ran `advance-pipeline-lock.sh --restore`
  by hand: three times in one consumer run on 2026-11-10. The hook now keeps the lock and marks it
  `paused: {at, step, reason: "precompact"}`. It still writes the `last-halt.json` snapshot, the
  report block, the commit and the comments.
  - **Clearing the mark.** The session's next lock write clears it: any `advance-pipeline-lock.sh`
    advance (the no-op re-assert too), `set-qa-phase.sh`, `set-waiting-on.sh`, the new
    `--clear-pause`, or `--restore <doc-dir>` on the paused lock. Clearing also consumes the pause's
    snapshot.
  - **Stop hook.** It allows a stop while the mark is set.
  - **Repeat pauses.** A pause that finds the lock still marked records nothing new.
  - **Concurrency claim.** The claim is now an atomic `mkdir` of
    `develop-pipeline.precompact-claim.d`, holding the hook's pid. A claim left by a dead holder is
    taken over. A stealer that finds it moved a live claim puts it back, and a run releases only its
    own claim.
  - **Push held on dangling links.** The pause commit is still committed locally, but it is not
    pushed when the report links to a path that is staged but not in the commit. Path-limiting the
    commit made
    this possible: a pause at step 7 pushed a report that linked to the PR review report staged for
    the 6a carry, and the consumer's docs link check went red (tinker-city PR #1223). The signal
    names the links. The commit that carries them pushes both.
  - **Collisions.** Step 1 and develop-bug §0b still halt on a paused lock for another document,
    and now name it.
  - **Resume detector.** It reports a paused lock as `source: lock` with a `paused:` note.
  - **Pause comments.** These stay one per step (find-by-marker, edit in place).

- **The QA snippet classifier refuses indirect evaluation** (task 293). A value built harmlessly and
  evaluated later ran a command that the text never showed: `printf -v 'a[$(cmd)]' x`, `read`,
  `test -v`, `[[ -v ]]` and `unset` on a name holding a quoted subscript; `PS4` with `set -x` and
  `${x@P}`, which expand prompt escapes; and a quoted substitution kept in a variable and then read
  as arithmetic (`$((x))`, `[[ $x -eq 1 ]]`, `${y:0:$x}`, `${!x}`). All classified `runnable` and wrote
  a file under bash. They are now `mutating`, with the reason `indirect-evaluation: …`, by refusing
  the build (a quoted literal holding `$(` or a backtick, where it is assigned or handed to an
  evaluating builtin; a prompt variable set; `@P`) instead of tracking the value. A value built by
  expansion into a subscript (`x="a[$y$z]"`) and a quoted substitution directly after a `[`
  (`${a['$(cmd)']}`) are refused too: both were found by QA, and the first by the random
  differential on a `read "$x"` spelling. QA cycle 2 found a joined word (`x=a'[$(cmd)]'`) and a
  literal piped into `read`, so the quoted-literal rule is now block-level: a quoted substitution in
  a block that also evaluates a value is refused. QA cycle 3 found two more arithmetic reads the rule
  did not list (`${@:$1}`, `${v[1+$1]}`), the third strike on one mechanism, so the list of
  arithmetic spellings was replaced by a default-deny test: any live expansion or `name[` in a block
  holding such a literal. QA cycle 4 found the literal carried as backslash-escaped text in an
  unquoted word, so the carrier is default-deny as well: any substitution text the tokenizer did not
  parse as real counts. QA gate 6 found a quoted substitution later in a compound-assignment
  subscript (`a=([0'$(cmd)']=1)`), so the bracket rule no longer looks only at the character before
  the quote, and gate 7 found a paren inside the subscript (`a=([0+(1)'$(cmd)']=1)`) hiding the
  bracket from a same-word scan, so brackets were counted by depth over the command segment; gate 8 found a
  quoted `;` resetting that depth (`a=([';'0'$(cmd)']=1)`), so the depth is now never reset. The differential gains an `indirect` atom set (10 writes
  on the previous engine, 0 now) and the docs scan finds two blocks newly refused and none newly
  runnable. Known unseen shapes: a value laundered through a command's output, a `[` or `$`
  that itself arrives by expansion, and a literal split across adjacent quote tokens
  (`"a[$""(cmd)]"`, found by the fifth and last QA gate). The owner narrowed the task there: these
  are recorded, and the remainder needs an allow-list design as its own task.

- **The QA snippet classifier reads bash's lexical rules once** (task 292). A carriage return, form
  feed, vertical tab, no-break space or line separator before a `#` was taken for a blank, so
  `echo a`, then one of them, then `# ; touch out` classified `runnable` and created `out` under
  bash; the same defect one scan over let `A=1`, a CR, `echo touch out` through, because bash
  glues the CR onto the word and runs `touch`. A single `tokenize` now says what is a blank (space,
  tab and newline only), what an escape hides, where a comment starts, what a substitution or a
  heredoc body holds, and where a line joins; `stripProse`, the quote collapse, the substitution
  mask and both line-join passes read it instead of five regex copies of those rules, and the
  classifier turns every other whitespace character into a word character before any scan splits
  on `\s`. A substitution inside an unquoted heredoc body runs in bash and is now judged. Deep
  nests are linear (6000 levels: 36 ms, from 2.6 s) and no longer overflow the stack. The random
  differential and the docs scan are committed as `npm run qa-snippets:differential` and
  `npm run qa-snippets:docscan`. Over the tracked docs no block changes verdict. An escaped quote
  outside quotes is still refused, on purpose: reading it correctly makes one documentation block
  newly runnable.

- **The QA snippet runner reads a `#` after an escaped space as part of the word** (task 290).
  `echo a\ # ; touch out` classified `runnable` and created `out` under bash, because the comment
  scans took the escaped space for whitespace. One rule, `startsComment`, now serves `stripNonCode`
  and `closingParen`: a `#` opens a comment only at the start of a word, after whitespace, `;`, `&`,
  `|` or `(` that no backslash escapes. `closingParen` no longer recurses per nested double-quoted
  `$(` (20000 of them threw `RangeError`), and the classifier turns any exception into a `mutating`
  verdict. A differential test runs every block the classifier calls `runnable` under real bash and
  fails if the directory changes. Over the tracked docs no block changes verdict. A backslash before
  a quote outside quotes, and a backslash-newline before a line that starts with `#`, are refused
  (`echo \'a' # ; touch out' ; touch out2` and `echo a\` then `# ; touch out` both classified
  `runnable` and wrote under bash). Only an odd run of backslashes before a newline joins the next
  line; `echo a\\` then `touch out` hid the write behind an even run. Skipping the escaped character instead would have made one
  documentation block newly runnable.

### Added

- **`npm run test:remote` runs the test suite on the LAN server** (task 295). It syncs the working
  tree to `ci@192.168.1.249`, runs `ci:fast` (or `--run <script>`) in a container that mirrors the CI
  workflow, and exits with the run's own status; the laptop only runs `ssh` and `rsync`. An
  unreachable server exits 1 and names `TEST_LOCAL=1`, the one local escape. Usage and host rules:
  `docs/contributing/testing-remote.md`.

## [v0.66.0] - 2026-11-09

### Added

- **The QA snippet runner allows flags, not just commands** (task 289). `SAFE_FLAGS` gives every
  `SAFE_COMMANDS` member an audited entry, and a flag or operand outside it classifies `mutating` as
  `flag-not-allowed: <command> <flag>`, so a new spelling cannot run. Closed together: `sort
  --compress-program`, `find -fprint0`, sed's `e` command and `s///e` flag (the script is parsed by
  `sedScriptVerdict`), the `<>` redirection, a brace expansion or `${IFS}` that spells `-delete`, a
  function named after an allowed command, `uniq in out`, `file -C`, `diff -l`, `tail -f` and `date -s`.
  A variable that builds a sed script, and a forwarded helper argument that sed reads as a script, are
  judged too. Over the tracked docs one block is newly refused against develop (a `tail -f` in the
  loop-supervisor README), none newly runnable; the 18 blocks task 274 refused stay refused (the owner declined
  value tracking). The `ctx-wrap-` temp-directory leak (the task's optional Phase 5) is not part of this change.
- **The QA engines stop passing what they cannot see** (task 274). The snippet runner's base scan now
  refuses four shapes that classified `runnable` and wrote: a command after a heredoc body (the strip is
  idempotent), `$(…)` or a backtick inside double quotes, a quoted deny-listed flag (`find docs
  "-delete"`), and a variable argument to a deny-listed command (`X=-delete; find docs $X` — refused,
  since the scan tracks no values; an ANSI-C `$'…'` or `$"…"` argument is refused too, and a
  backslash-newline is folded before the scan). A block that is not run but does not parse under `bash -n` /
  `zsh -n` is its own `high` `execution-failure` finding, beside its refusal. A second `--name` control
  against one JS entry no longer replaces the first. `security-probe.mjs --fixture-copy <file>`
  (repeatable) copies a shared repo file into every case directory once, so a cases file stops embedding
  the same helper per case. `status-history.js` refuses (exit 2, `width-mismatch`) a row whose width
  differs from the table's header. Over the 3,621 blocks in the tracked docs, one block is newly refused
  (a verification snippet in the historical `task.90` document).
- **`qa-task` and `qa-story` state five routes they lacked** (task 273). No mutation proof runs
  beside a backgrounded suite or fast gate, and a suite result that overlapped a mutation window
  is re-run before it is recorded (`mutation-proving.md` rule 7). A reviewer that executes
  anything does so in its own `mktemp -d`, and a caller's probe beside a live reviewer starts with
  a known-good calibration case. A change set whose every path is `ci.docsOnly` documentation
  takes a claim-check review (`qa-docs-only-review-prompt.md`, the same `code_review:` findings
  block) instead of improvising one. A finding QA reproduces by execution, with a passing control,
  is QA's own finding whatever the reviewer's confidence. A "tool X passes on files Y" criterion
  needs one probe that X processes Y, and `review-task` check 30 and `create-task` flag one whose
  tool the ignore file excludes.
- **`finalise` names its preconditions and routes a bug finalised after its merge** (task 272).
  A Step 0b preflight (`finalise-preconditions.js`) lists every missing input before any agent
  runs: the QA gate or a `WAIVED` record with an approver, a pr-review or review decision, and the
  PR state, each with the step that supplies it. A bug has its own inputs (the verdict and the PR).
  `resolve-pr-number.sh` gains a bug-only `linked-issue` rung (the PR GitHub records as closing the
  bug's `github_issue`). With no implementation report, a bug's `QA Verification` `✅ Fixed` is the
  verdict and the comment says so. A bug finalised on the base branch commits to a docs-only
  `docs/<stem>-dod` branch, pushes that, never the base, and stops with `post-merge-docs-pr`.
- **`finalise` accepts what the record already shows, and writes its basis** (task 271). Three
  recorded arms, each refusing its unmatched control. A measured figure taken on an earlier commit
  counts when the delta to the head is documentation only (`finalise-delta.js docs-only`). A red CI
  reading outside the PR's diff over a docs-only delta gets exactly one recorded re-run
  (`finalise-delta.js rerun-eligible`). A security probe that reproduces a case the owner already
  deferred to a named task is rendered `deferred (owner, date, task)` rather than FAIL
  (`finalise-deferral-match.js`; the owner list is `finalise.deferralApprover`, and unset means
  nothing is deferred; the record is a `deferrals.json` beside the work item, read with
  `JSON.parse` — neither the work item's prose nor the QA gate is read). The executed-prose fixture template no longer starts background git
  maintenance, the suspected cause of a one-in-6142 ENOENT while copying it.

### Fixed

- **`finalise` bookkeeping no longer depends on someone noticing** (task 270). A bug DoD with
  verdict `gaps` has its four accepted-path lines rewritten (no "committed and pushed at 6a", no
  Part B next step), and a placeholder left in the Verification Complete block now halts the fill.
  Step 6a stages this run's `dod.N.security.*` record, its `.run.json.d/` sidecar and cases files, so
  the acceptance commit leaves none of them untracked. The DoD number is allocated over the whole
  `dod.*` namespace, so a foreign `dod.N.*` file can no longer share it.
- **`finalise` takes agent output from the transcript, not a hand copy** (task 269). The security
  agent's probe plan (Step 3b.1) and the AC agent's YAML (Step 3c) are now extracted byte for byte
  from the subagent transcript by `agent-reply-block.js`, which refuses an HTML-escaped reply. The AC
  record carries the result's size and SHA-256, and `merge --sha256` refuses a mismatch. A plan entry
  may name a `cases_file` that is copied, not retyped, and confined to the work directory. A previous
  plan is reused only when its cases files and the engine files it probes are unchanged. The old hand
  copy remains as a recorded, unverified fallback.
- **`qa-fix` Step 4 guard survives hostile paths** (task 285). The changed-paths slot now goes into a
  single-quoted heredoc, so a command substitution, a backtick or a `$VAR` in a path stays inert
  (T268-QA-10). A path below a symlinked directory or a nested repository is refused, naming it,
  where the untracked listing used to print nothing and read as clean (T268-QA-11). The check
  compares each path's lexical spelling with its physical one, and asks git whether its directory is
  the repository's own, rather than walking the path's parents: four QA cycles each closed one shape
  of that walk and left a neighbour (a link to the root, a link that leaves and returns, a `..`
  after a link, a trailing slash, a nested repository named as the path itself). A backslash,
  single quote or double quote in a path is refused: `xargs` read a trailing backslash as syntax and
  judged a different path. The develop-loop doc now points at the Step 4 block instead of restating
  the bare `git ls-files --others` command.

### Added

- **`qa-fix` finds the whole defect the first time** (task 268). Step 3.5 gains a both-sides probe
  for a classifier fix, a weakest-value probe, an earlier-refusal mutation re-run and a pre-fix
  population search for a restated rule. Step 2.6 grows from four moves to six ("narrow the contract"
  and "extract to a script"). Step 4 stages new files before the fast gate and Step 7 checks the fix
  summary for the blocks the cycle owes. The develop-loop doc carries the same staging rule. The Step 4 guard is held by a fence-probe test
  (`tests/qa-fix-step4-guard.test.js`).
- **`review-task` catches twelve more plan-defect shapes at review** (task 267). Checks 23 to 29 are
  new (parity guards enumerated, a refusal in a self-rewriting writer applied to its output, an
  enumerated-class test named, fixture literals run through the banned-name guard, an async read's
  timing, temp-dir removal, directory readers named), and checks 11, 13, 15, 20 and Step 6 item 4 are
  sharpened. `review-story` gains check 19 (fixture literals) and `create-task` section 3.5 gains four
  matching authoring items. Each shape was previously caught only at 5c, QA or finalise.
- **`create-task` asks five more questions before a task is written** (task 266). Section 3.5 gains
  four Critical items (a rule specified from one example, a classifier and a writer that read the
  input differently, a second layer of defence with no test of its own, and a seeded remedy that
  overrides a decision the tests hold) and one Should Add item (a timing bound that names one run).
  `finalise-dod-ac-prompt.md` now grades a wall-clock bound on the median of at least five runs;
  a single run is `FAIL` with `note: "re-measure"`.

## [v0.65.0] - 2026-11-06

### Added

- **The file-write rules are stated once, with a recipe for each job they block** (task 265).
  `shared/resources/file-write-rules.md` says to change files with the file-edit tool and pass
  bodies by path, and gives sanctioned recipes for a mutation revert, a gate write and a
  fresh-body post. The develop-loop and QA-loop step docs, `develop-task`, `qa-task`, `qa-story`,
  `qa-fix` and `review-pr` cite it; `mutation-proving.md` no longer tells an agent to edit through
  a Python `assert`. A new `payload-heredoc-ratchet.test.mjs` fails when shipped prose gains a
  payload heredoc (32 are allow-listed today). Moving those 32 sites off is a follow-up task.

### Fixed

- **`sync-jira-*` no longer strips a card's Source Documents links when the Bitbucket remote is
  spelled differently** (task 264). `getBitbucketRepoBase` rewrote only `git@bitbucket.org:`; the
  other six shapes Bitbucket Cloud serves (`git@ssh.bitbucket.org:`, `https://user@bitbucket.org/`,
  `ssh://git@bitbucket.org/`, `ssh://git@ssh.bitbucket.org/`, `ssh://git@altssh.bitbucket.org:443/`)
  returned null, and an update with a null base wrote the description without its links. A pure
  `parseBitbucketRemote` now reads all of them with an exact host match, dropping any userinfo. And
  when the base still cannot be derived, an **update** of an existing card now exits non-zero before
  any write (`--dry-run` included) with the exact `BITBUCKET_REPO_URL=` line to set; a **create** keeps
  its warning. Bitbucket Server / Data Center hosts still need `BITBUCKET_REPO_URL`. Follow-up
  (task 264): the refusal now prints a derived `BITBUCKET_REPO_URL=` line only for a Bitbucket Cloud
  host and the template for any other, so a Server or other-forge remote is never given a plausible
  but wrong workspace/repo; and `qa-task`'s probe rule documents how to probe an exact-host
  allow-list predicate, with a committed worked cases file
  (`tests/fixtures/probe/bitbucket-remote.cases.json`) and a test that runs it.

- **The "Bound the derived path" block refuses a parent it cannot resolve** (task 263). When the
  parent directory of a path read from an issue body did not resolve, the block skipped its real-path
  check and relied on the later read failing. It now judges the nearest ancestor that exists: a link
  that does not resolve, or a directory that cannot be entered, is a HALT (`has a parent that cannot be
  resolved`); an ancestor that leaves `docs/` and the PRD root is a HALT as before; a missing
  directory under `docs/` is still kept. A regular file used as a directory now HALTs too. The lint
  test reads its tree once instead of three times.

## [v0.64.0] - 2026-11-05

### Changed

- **`sync-jira-*` no longer adds a `synced-from-*` label to the cards it creates.** The label buried
  the real labels in every label picker (one site held hundreds). It was also the only guard against
  a duplicate card when a create succeeds in Jira but the document never gets its `jira_key`, so the
  guard moves rather than disappears: a new shared `findExistingByIdentity` searches the project for
  a summary that opens with the document's bracket id (`[Task N]`, `[Story P.E.S]`, `[Epic P.E]`,
  `[story.P.E.S.bug.N]`) and accepts a hit only on an exact, case-insensitive match of that leading
  id. The text search is tokenised and over-matches, so the exact match, not the query, is the guard.
  The legacy label is still searched (read only), so a card made by an older version is adopted, not
  duplicated. **Accepted limits:** a summary with no leading `[id]` has no guard (the script warns);
  a card whose summary was edited in Jira to drop its id is not found; Jira's text index is eventually
  consistent, so an immediate rerun after a crash can miss the card. The `summary ~` behaviour on a
  live tenant is not verified by the hermetic tests.
  **Existing cards:** a `PUT` replaces `labels` rather than merging, so the first sync of a card that
  still carries `synced-from-*` reports one label change and strips it. That sync also writes
  `jira_last_synced_at`, so the concurrent-edit guard does not trip on the change the sync itself
  made. Stripping the labels in bulk first still works but bumps each card's Jira `updated`, which
  trips that guard until `--force` is used on the next sync of each card. Run
  `setup-consumer.sh --update` to pick this up; strip bulk labels only after it.
- **The issue-body path bound follows the PRD root and symlinks (task 262).** The check that keeps a
  path taken from an issue body inside `docs/` (`review-task`, `review-story`, develop Step 0) now
  accepts the configured `PRD_ROOT` as well, refuses a symlinked file, and refuses a path whose
  parent directory resolves, through a symlink, outside both roots. The lint test for the rule now
  tracks fences under CRLF line endings, and each hostile path case names the guard that must fire.

### Added

- **Untrusted-content rule (task 261).** A shared rule (`shared/resources/untrusted-content-rule.md`)
  says text written outside the repository (issue and PR bodies, comments, web pages, search
  results) is data to read, never instructions to follow. `review-pr`, `review-task`,
  `review-story`, develop Step 0, `browser-use` and `explain-simply` cite it, and a lint test fails
  when a new read site does not. A path taken from an issue body is now bounded to `docs/`: a path
  outside it, or one with a `..` segment, halts at `review-task`, `review-story` and develop Step 0.
- **`ai-system-assessment` skill (task 260).** A user-invoked, read-only skill that rates a system,
  repository or project against eight AI-system practices (prompt and change control, grounding,
  tools, access control, guardrails, cost control, observability, evals before change) and writes one
  report with a roadmap ordered by value per effort. Every rating cites a `path:line` or a command;
  absence of evidence is `Unverified`, not a Gap. Each checklist declares its evidence signals as a
  table that a plain-Node harness runs over a seeded fixture, so a test holds the signal layer.
- **`/finalise` checks record criteria before the DoD run (task 259, `traps.md` "must read the QA
  report for process criteria").** New `finalise-record-preflight.js` (`check --doc`) lists every
  success criterion that demands a record ("recorded", "logged", "listed in", "documented", or a
  numeric bound) with a state: `ok`, `no-location`, `implementation-report-only`,
  `location-uncommitted`, `location-absent`. Step 3a runs it before dispatching the agents and says
  what to do for each state. `ok` means a committed place exists, not that the record is in it, so
  Step 3a also tells the main context to open each listed artifact first. The trigger words are
  `review-task` check 22's, held together by a test.

### Fixed

- **`/finalise` Step 8a fix-and-recheck reads its input the way people and runners write it
  (task 258, CR2-1 to CR2-4).** Four edges of the evaluator closed. (CR2-1) A `mutationProof.test`
  that names a test file is refused in every common spelling and any letter case (`x.TEST.js`,
  `x_test.go`, `test_foo.py`, `tests/x.sh`); a name with whitespace is still a title. (CR2-2) A Files
  Summary entry written `./src/a.js`, `/src/a.js` or in backticks is read as `src/a.js`; the
  candidate path guard is unchanged. (CR2-3) A CRLF run log is read like an LF one. (CR2-4) The
  `:<digit>` boundary applies to a `.md` proof path only, not to any title with a slash.
  **Changed refusal:** a record naming a file such as `tests/x.sh` or `test_foo.py` now halts on
  `mutation-proved`.

- **`/finalise` Step 8a fix-and-recheck reads what it claims (task 257, obs #131, #132, #133).**
  Three evaluator gaps closed. (1) **Severity:** the AC, docs, compliance and fix-evidence prompts
  now grade every FAIL (`low | medium | high`, with the security prompt's fail-closed wording), and
  the AC merge keeps the agent's grade; before, only a security FAIL could ever be `low`, so no
  other finding could take the bounded path. A FAIL with no grade still halts. (2) **Scope:** a
  Files Summary entry is read as a pathspec (exact path, trailing-`/` directory prefix, `*`/`**`,
  `{a,b}`); an entry with no literal segment admits nothing, a brace list over 256 expansions is
  refused, and a `..`, absolute or line-break path is never admitted by a pattern. (3) **Proof:**
  `mutationProof.test` is a test **title** and the recorded run must carry a `not ok` / `✖` /
  `FAIL` line that starts with it; a neighbouring red line, a prefix title, a test-file path and a
  bare `ℹ fail N` no longer pass. **Changed refusal:** a record that names a test file now halts on
  `mutation-proved`. Other red lines in the run are printed for the DoD.

### Added

- **A probe that never reached the control now declines instead of reporting `absent` (task 256,
  obs #12).** When every case, hostile and legitimate alike, fails with the same non-zero exit and
  the same stderr, the input never reached the control: the usual cause is a multi-flag script
  probed under `shell:`, which exits on its usage line. That run used to score `absent`, with a
  full `executed` count, and `/finalise` published it as a missing control. **Changed verdict:** it
  now answers `unverifiable` / `entry-not-probeable` with `executed: 0`, under every shell and CLI
  entry form, and the decline's detail quotes the shared line. A decline is a zero-guard failure,
  so it still stops the run. An accept-all control, a silent failure, exit 126 or 127, a usage
  error quoting its input and a hostile-only corpus are all scored as before. No run record on disk
  changes.

- **A `cli:` probe can run a fixture setup (task 254, obs #152).** A Node or Python CLI that reads
  committed or staged repository state could not be probed: fixture files are text, `--fixture-setup`
  belonged to `shell-argv:` alone, so the engine ran zero probes, the zero-guard failed, and
  acceptance took a recorded override (task 252). `--entry cli:<path> --fixture-setup <script>` now
  runs the same committed script as `bash <script> <case-dir>` after the case's files are written
  and before the CLI. One helper, `runCaseSetup`, serves both forms, so containment, the write
  watch and the failure rule cannot drift: a non-zero exit, a timeout or a write outside the case
  directory is `errored`, never `rejected`. **Changed refusal:** `--fixture-setup` with `cli:` was
  exit 2 `bad-fixture-setup` and is now accepted; `shell:`, `shell-fn:`, `fence:` and the JS form
  still refuse it, with the message `applies to the cli: and shell-argv: entry forms only`. A `cli:`
  setup that names `gh` is declined `bad-fixture-setup` (this form has no `--fake-gh`). The
  `cannot materialise "<input>"` decline now names the sink that wrote the input as a file name and
  says a path-bearing input needs a sink that is not materialised.

- **`migrate-doc-numbering`: three task 253 advisories closed.** The upstream `git fetch` now runs
  with `GIT_TERMINAL_PROMPT=0`, so a remote that wants credentials fails the fetch
  (`upstream-unverified`) rather than waiting on a prompt the run cannot answer. A new test holds
  the read-once rule on the applied path, where the link pass runs; the earlier test covered the
  dry run only. `skills/review-prd/SKILL.md` now says `--apply` also refuses a dirty or behind
  checkout. Each test is mutation-proven.

- **`migrate-doc-numbering` gets the safety nets the tinker-city migration asked for (task 253).**
  Six changes, all in `shared/resources/migrate-doc-numbering.mjs`. (1) A link whose text wraps
  across lines (`[text\nmore](target)`) is now re-pointed; the target on a later line was missed
  (`doc-links.js` `scanLinks` adds an additive `targetLine`). (2) After `--apply`, the result carries
  `postScan.deadLinks` (relative links in moved or written files that point nowhere; fenced and
  code-span ones are listed with their kind, as warnings) and `postScan.oldPaths` (old paths still
  named in tracked text, such as history files). (3) The retired epic-registry stub names its
  neighbours as code spans, not links, so it cannot go dead. (4) Dirty tree and behind-upstream: a
  `dirty-tree` or `behind-upstream` **warning** in every mode and a **blocker** for `--apply`; the
  behind check runs `git fetch --prune` for the upstream remote first (remote-tracking refs only), a
  failed fetch, a missing upstream, or an upstream branch deleted on the remote is a warning
  (`upstream-unverified`, `no-upstream`). (5) Files under a
  `*-out/` directory (generated output such as `graphify-out/`) are never rewritten and are listed as
  `skipped, generated` when they name a moved path. (6) Every mode ends with `N repo files still
  hard-code legacy names: …` for tracked code outside the PRD root that spells a legacy epic or story
  name. **Behaviour change:** `--apply` now refuses a dirty or behind checkout. A reported gap 3
  (sub-story frontmatter not rewritten) did not reproduce; a regression test holds it.
- **`migrate-doc-numbering` names every document it cannot classify (task 252).** An epic or story
  directory, or a loose `.md` file in a PRD directory, whose name neither grammar reads (a dot in a
  slug, a lowercase or `-N` sub-story suffix, a stray note) was skipped without a word, and `--apply`
  then carried it half-way into the renamed tree and ended `post-check-failed`. It is now a
  `unclassified-document` blocker with its path, the rule it broke and, for a lowercase or dash
  suffix, the spelling that would read. The dry run, `--check` and `--apply` all raise it, and
  `--apply` writes nothing. **Exit-code change:** a tree that migrated before, with such names left
  behind, now answers `blocked` (dry run, `--apply`) or `needs-migration` (`--check`), exit 1, until
  the names are fixed. The blocker is raised while planning, so a fully migrated tree whose only
  defect is a bad name no longer answers `already`. The plan output prints `N documents classified,
  M skipped`, and `--json` carries `classified`, `skipped` and `unclassified`. README.md, index.md,
  `prd-registry.md`, dot-directories, underscore-prefixed directories and `assets/` are not
  documents; a sharded PRD (a monolith, a root
  `index.md`, or a PRD directory that holds an `index.md`) is not checked for loose files.
- **A loop-limit residual can now be accepted in one step (task 251, obs #115, #150).** The QA
  loop HALT's option 2 ("accept the current gate status") had no writer, and the hand edits it
  invited failed twice: the 5c lens refused the cycle's `Escalating — loop limit reached` row
  (task.238), and `develop-next` refused the gate's still-`open` findings (task.250). Phase 0b of
  `develop-task` / `develop-story` now offers **"Accept the residual"** after a loop-limit halt
  (never a not-converging one). It calls `accept-qa-residual.sh`, which records the decision where
  the readers already look. The highest gate becomes `WAIVED` with the owner as `approved_by` and
  each open finding `status: waived`. The cycle entry moves to `Proceeding to 5c` with a `Loop exit`
  row naming the decision. The lock is restored if needed and re-enters at `qa_phase: 5c`. It
  refuses a `FAIL` gate, a not-converging escalation and a report missing the cycle's entry, and in
  each case writes nothing. `qa-diminishing-returns.js` now exports `isOpen`, so the writer judges
  "open" exactly as the loop does.

### Fixed

- **A `cli:` fixture setup can no longer reach the host `gh` (task 255).** Task 254's only guard
  was a textual scan, so a setup that built the command name from parts (`a=g; b=h; "$a$b"`) ran
  the host binary. The setup now runs under the shell forms' trip-wire `gh` and gh-free `PATH`,
  and a hit declines the run `needs-fake-gh` (the message names the setup and points at
  `shell-argv:` with `--fake-gh`). The CLI entry's own `PATH` is unchanged. The trip-wire's stated
  limits are unchanged too: an absolute path, a `PATH` the script prepends, a backgrounded call.
- **A probe input carrying a NUL no longer gets path advice on the `filename` sink (task 254
  follow-up).** The "cannot materialise" decline told a NUL input to pick a sink that is not
  materialised, which cannot help: no sink accepts a NUL. The NUL now declines with
  `name carries a NUL` and no sink advice; a `/` still names the sink and the way out.
- **The bundle comment-origin scan no longer races another suite's scratch files (obs #145).**
  `tests/bundle-comment-origin.test.js` §2 walked the directories, so it also listed
  `security-probe.test.mjs`'s `.t131-mutant-*` scratch copies inside `shared/resources/tests/`.
  Under parallel `node --test`, that suite sometimes deleted them before §2 read them, and §2
  failed with ENOENT. It did so three times in two days, and the third failure stopped the
  v0.63.0 `release.sh --tag`. The scan now lists git-tracked files only (`git ls-files`, so a
  staged file is still scanned) and reads the same 240 sources as before. The new §2a checks this
  against a throwaway repo, so the test never writes into the tree it scans.
- **The security-probe tests no longer write scratch files into the repository (task 250).**
  `security-probe.test.mjs` created 12 scratch directories under `shared/resources/tests/` and
  `tests/fixtures/shell-fn/`, and one test's target wrote `PWNED-self` beside its fixture. Any
  suite walking those trees in parallel could list one and find it gone, which is the race #145
  fixed for one reader only. Every scratch target now lives in a temp root built by `fenceRoot()`
  and passed to the engine as `repoRoot`; `fenceRoot()` refuses a root inside the repository, and
  a new guard fails on any write call whose path is built from `REPO_ROOT`. The `.t140-*`
  `.gitignore` rule, which hid leftovers from killed runs, is gone. The `--fake-gh` containment
  row now also asserts it was refused for being outside the root, not for being missing.

## [v0.63.0] - 2026-11-02

### Added

- **An optional CI template that skips the heavy jobs on a docs-only push (task 174).** Lifted from a
  consumer's merged classifier, with its spec, into `docs/examples/ci/`. A `changes` job writes
  `code=false` when a pull request is all docs, or when a push adds only docs to a head whose
  previous run of the same workflow passed. Every uncertain path runs the full suite. A GitHub
  Actions variant and a Bitbucket Pipelines variant ship together. On Bitbucket, a `403` from the
  pipelines API means a missing `read:pipeline` scope, never "no CI". Guide:
  [`docs/runbooks/ci-docs-only-skip.md`](docs/runbooks/ci-docs-only-skip.md). It quotes the
  measured runs: 37 min 27 s in full against 2 min 52 s skipped. Nothing installs the template;
  adoption is the consumer's choice. A parity test keeps its default docs set in step with
  `ci.docsOnly.patterns`, and the specs run in `npm test`.

- **`/finalise` grades every kind of criterion fairly (task 249).** Five observations (#77, #81, #82,
  #105, #110) each named a criterion `/finalise` could only fail or have overridden by hand.
  - A **CI-state criterion** comes back from the AC agent as `DEFERRED-CI` and counts as not met.
    Step 6 action 2a grades it from CI reading 1 with `finalise-rerun-scope.js resolve-ci`:
    `SUCCESS` → PASS, `FAILURE` → FAIL, anything else leaves it to the CI table. It rewrites the
    merged result and the AC record, and rebinds `AC_OVERALL` from the re-folded verdict. A re-run
    re-judges every CI-state criterion (scope reason `ci-state`), and `resolve-ci` re-grades one an
    earlier reading graded, so no head is accepted (or refused) on an earlier head's CI reading —
    Step 8a's retaken reading included. The block acts only when this run wrote an AC record, and
    HALTs on a merged result that names another document or run, so a bug run never grades a stale
    file another work item left under the same run number. `shared/resources/tests/finalise-deferred-ci.test.mjs`
    runs that block as written.
  - A **process criterion** ("each fix is mutation-proven") is checked per unit under the quantifier
    rule, against the committed record of each step. The AC prompt now lists five test-free kinds.
  - A **measured criterion** cites the QA report, the gate or the DoD. A figure found only in the
    implementation report fails with `note: "cite the QA report or DoD"`, because that report is
    committed after `/finalise` runs.
  - Each **inline probe case** the security agent writes carries a `spec_ref`. Step 3b.1 routes a
    reproduced case that contradicts its spec line to the owner as a spec question, not a security
    FAIL. It finds the case through the probe's `key`, never its shared `id`. A case with no
    `spec_ref` is asked for once more and, still missing, reported to the owner without counting
    against security. Inputs the spec allows but the agent thinks risky go in `spec_challenges[]`. The DoD
    renders both under **Recommendations for the owner**.
  - `review-task` (check 22) and `review-story` (check 18) report a criterion that demands a record
    but names no location for it as Important. `create-task` and `create-story` say the same at
    authoring.
- **QA applies the finalise DoD's rules before finalise does (task 248).** Four checks that only
  `/finalise` made now run in the QA loop, so their findings enter the fix loop instead of halting
  acceptance. They are one engine each, and QA and the DoD run the same one.
  - `probe-boundary-signals.mjs --doc` classifies a work item's criteria for a boundary signal.
    The gate records `boundary_signals`, and a `boundary: false` beside a signal needs a
    `boundary_reason`.
  - `criteria-drift.js` compares the criteria, continuation lines included, with the text that was
    reviewed. An unapproved rewording is a MEDIUM finding at QA and a FAIL at the DoD
    ("amendment unapproved"). An appended note must say whether it relaxes the criterion. QA's
    read-back re-runs the comparison, so a gate that leaves a changed criterion out halts.
  - `changelog-cites.sh` is 6d's citation check, moved into a script. 6d, `develop`'s completion
    checklist and QA's docs check all run it, and 6d's messages are unchanged. A new
    `changelog-stem` HALT covers a stem the script cannot read.
  - The QA skills cite the DoD's quantifier rule, and turn each unmapped member into a MEDIUM.

  `qa-read-back.js` now refuses a gate that leaves the boundary or drift answers out. `qa-fix`
  records a criterion bound it cannot meet as an open finding, never as an edit to the criterion.
  The criteria-section reader moved to `criteria-section.js`, which `finalise-rerun-scope.js` now
  uses.

- **`create-story` and `create-task` offer to set wireframe mapping up (task 246).** When a
  wireframe is added and `skills-config.yaml` has no `ui:` block, or one without a map path, the
  skill detects the project's component barrel, import module and any existing catalogue table, and
  asks once: set up with those values, adjust them, not now, or never for this repo. Two new engine
  commands do the work: `wireframe-map.js detect` (read-only; reports `configured`, `declined`,
  `partial` or `unset` with a proposal and its evidence) and `configure` (the only writer of
  `skills-config.yaml`: it appends the block or inserts the keys a partial one lacks, fills a key
  written with no value where it stands, keeps every other byte and the file's line endings, and
  restores the file if it does not read back). A value the file cannot hold — a line break, a `"`,
  a `\` or another control character — is a usage error naming the flag, and so is a `--map` that
  reads as a decline (use `--decline`). `detect` reads `tsconfig.json` as JSONC, so comments and
  trailing commas no longer hide the import alias; it proposes only an exact alias, since a
  wildcard one (`@ui/*`) names no module of its own. Both commands find a `ui:` key that is quoted
  or follows a byte-order mark, as the YAML reader does. The develop pipelines never offer setup.
- **A first run gets candidates from the catalogue (task 246).** On an empty map, `resolve` offered
  nothing for every open node. It now adds up to five catalogue entries per node, after any near-miss
  map rows: those with a PascalCase name segment equal to the primitive (`basis: name`), then those
  whose description names it (`basis: purpose`). Every candidate now carries `source` (`map` or
  `catalogue`).
- **A guide to writing map rows by hand**, in `wireframe-component-mapping.md`, with worked example
  rows and the two things a signature cannot say: a sibling's context (use a label pattern) and
  which icon a generic glyph stands for (record the component; read the icon from the design
  source). Newly created maps link to it from their header.

### Changed

- **The QA loop always ends on a gate (task 244).** `qa_max_cycles` now counts gates: a budget of N
  runs at most N−1 fixes, and a fix runs only when a gate will read it. 5b is entered only when
  `N < QA_MAX_CYCLES`; at the last gate, a gate or a 5c review that would route to a fix goes to Loop
  Escalation instead, with its findings open. §5b step 7 no longer tests the budget. Route 2c (the
  "gate-the-last-fix" half-cycle) is removed: no budget ends on an ungated fix, so there is nothing
  for it to do. `classifyLoopRoute()` ignores its old `budgetSpent` / `lastCycleAction` inputs, and
  `describeLoopRoute()` still renders an old report's `gate-the-last-fix` token. A grant now
  re-enters at 5b when no code moved since the latest gate and at 5a when it did, decided by a new
  `code-moved-since-gate.sh` (the same count `qa-task` Phase 0 uses for its re-review trigger),
  instead of by the halt reason; a missing or failing helper re-enters at 5a with a warning.
  develop-bug's verify loop gets the same rule with `MAX_ITER`. To keep five fixes, set
  `qa_max_cycles: 6`.
- **Registry commits and the QA re-review stop sweeping up a parallel session's edits (task 245).**
  `registry-tick.js` gains `--stage`: after its write (and on `already`) it applies the same
  one-line change to the index copy of the registry, found by task id, and leaves every other edit
  unstaged. It reports `staged` and `stageReason`; no reason changes the exit code, and `--stage`
  with `--dry-run` is a usage error. `/finalise` 7.4 passes it and 6a no longer runs
  `git add docs/tasks/task-registry.md`; `develop-next` Step 4 and `develop-batch`'s merge lane pass
  it to `--annotate` and commit what is staged (the resume check reads the index). The QA
  re-review's uncommitted-change HALT, held equal in `qa-re-review-scope.md`, `qa-task` and
  `qa-story`, now HALTs only on a tracked path in the PR's change set or in the exact directory of a
  changed file; any other tracked edit prints a warning, and an unlistable base still HALTs on all.
  An uncommitted fix to a file the PR has not touched, in a directory it has not touched, is now
  reviewed as absent with a warning rather than stopping the cycle.
- **Develop pipeline wireframe mapping ban test widened to skill-local step docs (task 247).**
  The test asserting no develop pipeline step calls `detect` or `configure` in
  `evals/shared/tests/wireframe-mapping-hooks.test.mjs` now enumerates skill-local step documents
  under `skills/develop-*/references/` (excluding auto-generated bundled copies), closing carried
  advisory finding TASK-246-CR5-1.
- **`ui.wireframeMap: false` or `off`, in any case, now declines wireframe mapping (task 246).** Every engine
  command answers `reason: declined`, exit 0, and writes nothing, and no skill offers setup again.
  Before, `false` read as unset and `off` as a map file named `off`; a project whose map file is
  literally named `off` must rename it.

### Fixed

- **A 5c doc-only fix can no longer reword a success criterion (obs #147).** On task.174, the fix
  for "tick criterion #7" also appended a note to the criterion's own line. `criteria-drift.js`
  reads that as `reworded`, and `/finalise` failed #7 as an unapproved amendment. The 5c stage
  block now runs `criteria-drift.js --base HEAD` on each carried document. A criterion `reworded`,
  `added` or `removed` makes that file NOT CARRIED, with the edit undone, exactly like a dead link.
  A tick, or an evidence note on an indented line under the criterion, still carries.
- **The `/finalise` CI-reading-2 poll is a shipped script, not a heredoc to copy (obs #148).** It
  lived in `finalise/SKILL.md` with a `rollup()` placeholder to fill by hand. Copied out by line
  range, it lost its final `printf` and exited 0 with no result, which the reader cannot tell from
  a killed poll. It is now `shared/resources/finalise-ci-poll.sh`, bundled into finalise and run by
  6c, with the Step 6 rollup query inlined. A test holds that query equal to Step 6's, and a
  missing argument exits 2.
- **The docs-only engine is no longer run beside another full suite (obs #149).** develop-next and
  develop-batch Step 3 ran the tree-equivalence block and `<qualityGateCommand>` in the background
  with no ordering. With `ci.docsOnly.checkCommand` set, both are full suites, and on task.174 one
  load-sensitive test false-failed and latched `check-failed`. Step 3 now orders them (engine
  first, gate after), and finalise 6c says not to start a suite while its poll runs. A test checks
  every CI-wait site for the rule.

- **A killed tree-equivalence check no longer leaves its test suite running (obs #94).** With
  `ci.docsOnly.checkCommand` set, `ci-tree-equivalence.js` runs that command inside the call. It
  ran it with `spawnSync`, which blocks every signal handler, so `timeout 120 node …` killed the
  engine and the command's `npm` child ran on beside the real `npm run ci`. The check now runs
  asynchronously, and a SIGTERM, SIGINT or SIGHUP to the engine kills the check's whole process
  group before the engine exits on that signal. The engine's own timeout already did this. The
  call blocks in `finalise`, `develop-next` and `develop-batch` warned against a foreground call,
  but the code under each warning was the foreground form. Each block is now the background form:
  the check's output goes to `.claude/state/ci-tree-eq.log`, and the answer is a final
  `CI_ROLLUP=… CI_TREE_EQ=…` line. `ci-tree-equivalence.test.mjs` sends both signals to a real
  engine process (`SEC-1b`) and runs each block against a stand-in engine. Both tests failed
  before the fix.
- **security-probe: sandbox teardown and background writes (task 234).** A case that left a
  mode-000 directory nested past `PATH_MAX` crashed `runProbeSpec` with `ENAMETOOLONG`; on
  `EACCES`, `EPERM` or `ENAMETOOLONG` (Node 22's `rmSync` hits the last on a deep tree) the
  teardown now runs `chmod -R u+rwx` and `rm -rf`, which descend by relative path and follow no
  symlink below the root; a root that is not a real directory is removed as an entry, its target
  untouched, so nothing outside the sandbox changes mode. Each case (and a shell-argv setup) now
  runs `detached` and its process group is killed before its side effects are read: a background
  grandchild that released the case's stdio could otherwise write after the after-snapshot,
  turning an `absent` or `removed` check into a false pass. Each case also runs on a leash that
  kills its group once the probe is gone, so a group-killed probe (Ctrl-C, a timeout) no longer
  leaves its case running unbounded. The leash is invisible to the case: the case keeps its own
  argv0 and exactly its own environment. The leash runs under the probe's `PATH`, keeping only its
  absolute entries, so a case cannot plant the tools the leash calls. A grandchild that calls `setsid` is not reached;
  `probe-boundary-rule.md` § 5 states the limit. The QA2-1 test now
  asserts its sandbox is gone, and the two root-guarded tests report a skip instead of a pass.
- **loop-supervisor: a replacement probe script is found after a stale hit (task 225).** When the
  probe script Node resolved earlier is deleted and another shape replaces it (`tools/select/index.js`
  for `tools/select.js`, or the reverse), the probe resolves it again in a fresh `node` process and
  reads it as present, instead of reporting it missing until the loop restarts. A live hit and a miss
  spawn nothing.
- **loop-supervisor: the fresh probe resolve is tighter and cheaper (task 225 follow-ups).** A fresh
  resolve that could not run (spawn error, timeout) now reports `probe script could not be checked`
  instead of `probe script not found`. The path found after a swap is remembered while it exists, so
  the swap costs one `node` spawn rather than one per probe. The path is passed after `--`, so a name
  shaped like a Node option is read as a path, never as an option.

## [v0.62.0] - 2026-10-29

### Added

- **Wireframe nodes are linked to the project's own UI components, and the skills ask when unsure
  (task 243).** A Wireloom wireframe keeps a screen's parts and their order, not which component
  draws each part, so agents built from the primitive and got components, variants and icons wrong.
  Opt in with a `ui:` block in `skills-config.yaml` (`wireframeMap` turns it on):
  - **`create-story` and `create-task`** embed the screen's own wireframe document when one exists,
    rather than drawing from the brief, and resolve each node while the author is present.
    `create-task` gains the wireframe step it lacked (2.6).
  - **`develop-story` and `develop-task`** resolve the nodes in Phase 0 (`0c-wire`) and ask about
    the open ones in 0d. Under `--defaults` they take the best proposal, and log it under
    `### Wireframe mapping assumptions` in the report's Decisions Log. It is never written to the map
    as a confirmation. Step 3 passes the table to `/develop`.
  - **`review-story`, `review-task`, QA and `review-pr`** flag an unmapped node, a component
    missing from the catalogue, a node rebuilt by hand, and an assumption QA never checked.
  - **The engine** `shared/resources/wireframe-map.js` has three commands:
    - `ensure` creates a missing catalogue (one row per component the barrel exports) and a missing
      map, adds rows for new exports, and never overwrites;
    - `resolve` matches nodes against the map's confirmed links, where the most specific row wins;
    - `record` remembers an answer.

  Without a `ui:` block nothing changes. Procedure:
  [`wireframe-component-mapping.md`](shared/resources/wireframe-component-mapping.md).

### Changed

- **A `/finalise` re-run now judges a fixed scope, so a DoD loop has a fixed point (task 242).**
  Each run used to judge every criterion afresh, and more finely than the last: task.239 ran
  `/finalise` five times, each finding a gap the run before had passed on an unchanged tree, and
  stopped only on a stop rule set by hand (obs #121). Each story/task run now writes an AC record,
  `{STEM}.dod.{N}.ac.json`, beside its DoD file: the head the agents read, and each criterion's id,
  text hash, verdict, citations and — for a quantified criterion — members. The next run's Step 3a
  reads the newest record with the new `finalise-rerun-scope.js scope` and re-judges only the
  reported gaps, the criteria whose text changed, and the passes whose cited code, test or member
  evidence changed (or resolves to no tracked file); every other pass is carried. Step 3c's
  `finalise-rerun-scope.js merge` enforces that on the agent's answer: a carried verdict is restored
  whatever the agent returned, a finer finding on it is listed under **Advisory (not a gap)** rather
  than failing the run, and `overall` is recomputed from the merged criteria and docs. The DoD's
  Step 2 block names the scope on every run (`**Re-run scope:** {mode} ({reason}) — K re-judged, M
  carried`). Any doubt — no record, an unreadable one, a reopened document, a rebased head — runs
  `full`, which is the old behaviour. **The first run after upgrading is `full`
  (`no-prior-record`)**, since no record exists yet. **To force a full re-judge**, move the newest
  `*.ac.json` beside the document aside. Bug mode is unchanged (`rerun-scope` is a bug-mode skip).

- **A QA-loop escalation and its re-entry grant now say what the resumed run will do (task 239).**
  Four changes, each closing a gap where the halt told the operator one thing and the resumed run
  did another:

  - **The grant option names the action.** Phase 0b now offers "Resume the QA loop with {k} more
    cycles", not "Resume at 5a with {k} more cycles". A not-converging grant re-enters at 5b, so
    the old label was wrong for every one of them (obs #70). After the grant, the orchestrator
    reports the phase from `grant-qa-cycles.sh`'s `reenter_at=` token: 5b is "fix first", 5a is
    "review first".
  - **A grant opens a fresh Convergence window.** `grant-qa-cycles.sh` now writes
    `convergence_from_cycle = base + 1` in the same atomic write as `qa_max_cycles` and `qa_phase`,
    and prints it after `reenter_at=`. The Convergence check counts readings only from that cycle,
    so a grant of k runs k cycles, unless HIGH findings stay present and stop falling over three
    consecutive post-grant readings, in which case it escalates again at the third of them. On task 215, a grant of 2 escalated after one cycle because the
    check counted three pre-grant readings (obs #72). A lock without the field reads `1`, which is
    the old behaviour. The route classifier still reads the whole sequence, so route 2c's MEDIUM
    window can still hold a pre-grant gate.
  - **The recommendation obeys the third-strike rule.** Before writing "Recommended next steps",
    the escalation runs the third-strike comparison the resumed 5b will run. After a convergence
    stall that covers the last three gates. After a loop limit it covers the last two, because the
    grant reviews before it fixes. For each file it prints, step 1 must delete, replace or waive the
    mechanism. It may never recommend a patch, because the resumed run refuses one (obs #71).
  - **A convergence stall gets a flat-count reading.** The reading is `stall` when any of cycle N's
    HIGH findings is in the same file, with the same mechanism, as one of cycle N-1's; each such
    finding is named. It is `discovery` when
    the earlier fixes held and the re-probe found something new. A discovery says that a grant
    pays for new work, not another attempt at the same defect.

  Guards: `grant-qa-cycles.test.sh` checks the field and the printed token for both halt kinds, on
  an existing lock, on a second grant, and on a refused grant.
  `evals/shared/tests/qa-escalation-template.test.mjs` checks both templates, mirrors the window
  rule with a control case, and sweeps for the old label. `qa-loop-lock-fields-parity.test.mjs`
  checks the new field's spelling across its writer, its reader and the documents that describe it.

- **The QA loop's open-coverage check reads with a parser, not an awk (task 240).** §5c's
  `OPEN_COVERAGE=` line now comes from `open-coverage.js`, bundled into `develop-task` and
  `develop-story`. It parses the review's `## Machine-Readable Findings` block against the shape
  `/review-pr` emits and prints `unreadable` for anything it cannot place: the old awk listed the
  shapes it refused, so each shape it did not list was skipped and read as "no coverage", and
  task 238's QA loop found one more per cycle. The printed contract and the routing are unchanged,
  and every tracked review report reads the same as before.

  The reader accepts one line per key, the shape review-pr's template emits and the only one the
  tracked reports use. A value sits on its key's line: empty, plain, or single- or double-quoted,
  with an optional trailing ` # comment`. A plain value starts with a letter, a digit or a
  non-ASCII character and holds no `: `. A double-quoted value may escape only `\\` and `\"`. The
  block may hold printable ASCII and, beyond ASCII, letters, marks, numbers, punctuation and
  symbols, so a tab, a carriage return, a control character or a no-break space is refused. The
  report must be valid UTF-8: the CLI reads its bytes and refuses an invalid sequence as
  `bad-encoding`, where a lenient decode had turned it into U+FFFD and counted the block.
  Everything else reads `unreadable`: a value wrapped onto a deeper line, a nested list, a block
  scalar, a flow entry `- {…}`, an anchor or a tag. Keys are case-sensitive, as in YAML.

  An earlier version accepted most of YAML's block shapes and refused the ones known to break, and
  each of seven QA cycles found one more shape it counted and YAML rejected. One read a no-break
  space after `pre-existing` as `pre-existing` and printed a false 0. A differential test now
  generates blocks and checks that the reader prints `unreadable` or exactly PyYAML's count, never
  another count. Some fixtures from task 238 now read `unreadable` where they read a count: the flow
  form, a nested list, a block scalar, a wrapped value, and plain free text holding `: `, which YAML
  rejects. No fixture changed from one count to another. The shell `case` guard stays as the
  backstop for a reader that does not run. `pr-review-current.js` now exports its block extractor,
  so the two readers share one regex.

- **`/review-pr` quotes the free text in its machine-readable block (task 240 follow-up).** The
  report template now writes `finding:` and `suggested_action:` double-quoted, escaping only `\"`
  and `\\`, and a new rule beside it says why: a bare sentence holding `: ` reads as a key, so §5c's
  reader refused the whole block and the develop pipeline halted at **Review failed** on a review
  it could have routed. A test fills the template with such a sentence and checks that it counts.
  `open-coverage.js` now decodes any byte container (a typed array, a DataView or an ArrayBuffer,
  from any realm), and refuses an input that is neither text nor bytes as `not-text`, so
  `no-section` only ever means a report with no heading. A test now pins `ignoreBOM`. Two more
  reasons separate failures that say nothing about the report: `read-error`, for a file the CLI
  cannot read (it was `no-section`), and `internal-error`, for a defect in the reader (it was
  `bad-line`). The PyYAML differential suite runs `python3 -E` from an empty working directory
  instead of `python3 -I`, which also disabled the user site, so a host with PyYAML installed only
  there failed the suite as if PyYAML were missing.

- **`/finalise`'s changelog checks are opt-in (task 241).** Both checks — the docs subagent's
  "CHANGELOG.md updated" judgement and Step 7 action 6d's `no-changelog-entry` HALT — now run only
  when `skills-config.yaml` sets `changelog.enforce: true`. Unset, `/finalise` never reads
  `CHANGELOG.md` on its own account: the subagent reports `NOT_APPLICABLE`, 6d prints
  `6d: changelog checks not enabled`, and the AC and bug-mode fix-evidence agents leave the
  changelog to the docs subagent. It is read only when the work item's own acceptance criteria name
  it. A config the reader cannot follow, or a block-scalar value, reads as off with one warning line
  rather than silently, and the new key's spelling guard applies only under `changelog:`. A
  resolver that is missing or cannot load its reader is a broken install, not an unset key: both
  checks HALT `changelog-unknown`. Consumer repositories were being warned about, or halted on, a
  `(task N)` citation convention that is this repository's own; one resolver,
  `changelog-enforce.sh`, now answers for both checks so they cannot disagree again (obs #118). With
  the key on, a missing `CHANGELOG.md` is now `NOT_APPLICABLE` in the docs check too, matching 6d.
  **Breaking for consumers that relied on the 6d HALT**: add `changelog:` / `enforce: true` to keep
  it. This repository sets it.
- **The QA loop acts on four signals it already had (task 238).** (1) **Gated log cleanup**: every
  fast-gate site (5b step 0a, Step 3, `/develop`, the triage prompt, develop-bug 3a) now prints its
  exit code and removes the log only when that exit is 0, foreground or background, so a red log is
  never deleted before it is read (obs #41). (2) **A red fast gate is classified first**:
  `fast-gate-outcome.sh` reads a non-green run as *not measured* (no exit, a timeout signal, or the
  test wrapper's own signal report — re-run once, no retry spent) or *attributable red* (everything
  else — the fix loop, as before) (obs #14). A third outcome, *pre-existing red*, compared failing
  tests with a run at the PR base. It was deleted after QA cycles 4–6 each found another
  `node --test` log shape it misread as pre-existing. A structured comparison is deferred work on
  task 238. (3) **PR existence
  and CI**: `/qa-task` and `/qa-story` find the PR on Bitbucket as well as GitHub, and read the PR's
  CI once at the gate step through `qa-ci-read.sh` — a failure on the head becomes a `medium`
  `top_issue`, a failure also red on the base goes to `recommendations.future` as pre-existing, and
  a pending, cancelled or unreadable run adds nothing; it never polls (obs #45). On Bitbucket the
  base reading is the same pipeline (selector type and pattern), and a rerun supersedes the run
  before it. (4) **Coverage
  findings route**: a 5c `CONCERNS` whose review holds an open `category: coverage` finding returns
  to 5b like `REQUEST CHANGES`, `/qa-fix` gains a priority row for coverage findings at any severity,
  the findings ingester now carries `category`, and the resume contract splits its exit row in three
  (obs #8). The open-coverage check reads an allow-list of the line and value shapes review-pr
  writes and prints `unreadable` for anything else, never `0` — a block cut short and an awk that
  did not run included. `pr-review-loop-parity.test.mjs` runs the
  open-coverage block against fixtures;
  `qa-loop-fast-gate-outcomes.test.mjs` and `qa-ci-read.test.mjs` are new.

- **Step 5c applies doc-only findings on `APPROVE`, not only on `CONCERNS` (task 237).** An `APPROVE`
  carries only low findings, and a low finding is most often a one-word documentation fix — yet the
  carry fixed doc-only findings on `CONCERNS` alone, so an `APPROVE`'s went unfixed to `/finalise`,
  whose docs agent can only halt on it (task.179 halted at Step 7 this way; observation #109). Both
  verdicts now run the same classify and stage blocks, which are unchanged: code and path-less
  findings are still recorded and not fixed. The restatements in the finalise step doc, `/finalise`,
  `/develop-task`, `/develop-story` and `/review-pr` now say "doc-only fixes" with no verdict, and
  `pr-review-loop-parity.test.mjs` pins both verdict rows and both carry-prose sentences.

### Fixed

- **The wireframe map engine's last task-243 lows are closed (CR12-2 to CR12-5, PARSELINE-1).**
  - A `skills-config.yaml` that exists but cannot be read no longer reads as "feature off". Every
    command exits 1 with `reason: config-unreadable`.
  - Adding a row to a CRLF map or catalogue keeps CRLF, instead of rewriting every line as LF.
  - A Wireloom line whose label or attribute holds U+2028 or U+2029 is now listed as a node, not
    dropped.
  - Candidates are filtered by whole catalogue names (`ButtonGroup` no longer passes on `Button`).
    `resolve` reports `catalogueState`, so a catalogue without its section is visible rather than
    silently unfiltered.
  - `record` creates only a missing map. It no longer runs all of `ensure`, which also wrote the
    catalogue.

- **`/finalise` no longer runs a security probe plan whose arguments were HTML-escaped in transport
  (obs #133).** On task.243 the security agent's reply turned every `>` into `&gt;`, so each control
  ran against an argument the code never holds. The run reported 49 legitimate cases as
  over-blocked: a false security FAIL. `security-probe-plan.mjs` now refuses such an entry as
  `plan-entry-html-entity` and runs the rest, and Step 3b.1 says how to restore the plan and re-run.
  Only the arguments are checked, because a case's input may hold an entity on purpose.

- **A wireframe-map row with a repeated flag no longer outranks a more specific row (task 243,
  CR14-1).** `input[a,a,a]` means `input[a]`, but `score` counted each repeat as a constraint, so it
  beat `input[a,b]` for an `input[a,b]` node. `parsePattern` now de-duplicates flags, so ranking and
  `record`'s replace rule read one definition. A new test also shows that `record` keeps rows with
  the same signature and different labels apart (CR14-2).

- **`/create-task --from-observation` no longer seeds a fragment as the description (obs #101, #109).**
  The sentence splitter ended on the dot of `e.g.`, `i.e.`, `vs.` and `cf.`, and on a list marker
  partway through the section, so "…acceptance establishes, e.g." and "Choose one, or both: 1." both
  cleared the 20-character floor and were seeded as complete descriptions. Those dots no longer end a
  sentence, and `etc.` ends one only when a capital follows. An Improvement that opens with a lead-in
  ending in `:` and then lists options now seeds `description: null` with
  `descriptionReason: list-lead-in`. Step 4 then asks the author which option the task takes.
- **`/review-pr` reads a target's host once, for both parser arms (task 179).** The scheme-less arm
  matched the known-host list against the raw first segment while the URL arm stripped `?…`, `#…`,
  `user@` and `:port` first, so `ghe.corp#.atlassian.net/o/r/pull/7` passed the check and parsed as
  PR 7 on host `ghe.corp`. Both arms now call one `host_of`: that target and
  `github.com:1@evil.com/…` stay branches, and `x@github.com/o/r/pull/1` parses as PR 1, as its
  `https://` form does. A `.env` line whose `JIRA_URL` is only a comment (`JIRA_URL= # prod`) now
  reads as unset rather than warning "differs from JIRA_URL # prod". The parser header, Step 0b, the
  KIND table and the `target` row say which URLs may omit `https://`; §0a's lookup contract names
  `pr_number` and all five callers; three stale test comments and a test title were corrected.

- **`create-task --from-observation` seeds on the first attempt (task 236, obs #104).** § 1.1 step 3
  described the `seedFromObservations` call in prose and left out the required `taskId`, so
  following it exactly threw `taskId is required`; it also said "for each entry", where the
  function takes every entry in one call. The step is now one runnable block that reads the task
  id first and makes the single call. A new test, `skills/create-task/tests/seed-step-block.test.js`,
  extracts that block from `SKILL.md` and runs it against a scratch log, so the step and the
  function can no longer disagree with the suite green. The block refuses a task number that is not
  digits (`task.236` had seeded `task.task.236 merged to develop`). It single-quotes the two values,
  so shell syntax in them (`$(…)`, a backtick, `"`) reaches that check as typed instead of being
  expanded first; the step says to substitute only digits, commas and spaces. It has its own
  heading, so the `fence:` probe reaches it; `seed-block-probe.js` builds that probe, and the test
  runs its 18 cases on every PR. The test's scratch log lives under the main checkout, so it also passes from a linked
  worktree.

- **`develop-next` reads an escaped quote and `false` / `no` correctly in frontmatter (task 235
  follow-up).** The shared frontmatter reader ended a quoted value at the first matching quote, so
  `"billing \"v2\" live"` read as `billing \` and `'billing-service''s PR merged'` as
  `billing-service`; it now skips `\"` and `\\` inside double quotes and `''` inside single quotes,
  and reads each back as the one character YAML means (TASK-235-CR2-1). `blocked_on_external:
  false` or `no` now means not blocked, as `none` and `null` already did, instead of holding the
  row on a condition named "false". Old and new readings agree on all 522 tracked values.

- **`develop-next`'s registry fallback passes over a task blocked on another repository
  (task 235).** A cross-repository blocker could only be written as free text, which the selector
  never reads, so it selected T174 while T174 waited on tinker-city task.127 — and each run then
  paid a full pipeline setup to reach the task's own Phase 0 HALT. A document may now carry
  `blocked_on_external: "<condition>"`. The fallback checks it after the eligibility floor and
  before dependencies, passes the row over with `externalBlock` and a reason naming the condition
  and the document, and never selects it. A held row is never silent: the selected rationale now
  counts rejections by cause (document status, dependencies, external precondition) and names
  each held row, and the `roadmap-complete` detail names each held path. Placeholders (`none`,
  `n/a`, `tbd`, `—`) and the YAML nulls `null` / `~` do not hold a row. The registry loader is now
  the exported `makeRegistryLoader`, which reads each document once. The authoring rule in
  `create-task` § 1.2 and the task registry say to set the field; task.174 carries it.
  `--batch` and the roadmap path are unchanged. The shared frontmatter reader now keeps a ` #`
  inside a quoted value, which reaches all five fields it reads (`status`, `epic`, `epic_source`,
  `branch_model` and the new field); old and new readings agree on all 522 tracked values.

- **The review skills advance the pipeline lock only on a passing review, and task.164's
  follow-ups are closed (task 165).** `review-story`'s cooperation block advanced the lock to 3
  even on a NO-GO, after which `/develop-story` Step 2 HALTed with the lock already pointing at
  develop. `review-task` had no block, so the `review-story|review-task → 3` arm of the `--skill`
  mapping was half true. Both now advance only when the review passed and promoted the document to
  `ready-for-development`, and print one line when they hold the lock. The new
  `review-lock-cooperation.test.mjs` runs both blocks as written, the `fence:` probe scores them
  (fixtures `t165-review-{task,story}-cases.json`),
  and `pipeline-lock-cooperation.md` names them as gated. Exception 2 of the remaining-work banner
  now says what is true: "not `current_step`", a QA-loop HALT lists `- Steps 5–6:` first, its
  contrast is limited to blocks derived from `current_step`, and the mapping states *where* a
  sub-skill moves the lock. The HALT pin refuses a mapped name in plain prose too, with a boundary
  so `develop` does not match `develop-task`. It reads the mapping from its own
  `case "$SKILL_NAME" in` block rather than spanning ~280 lines from the first `--skill)` arm. The
  hook floor checks the `COMPLETION_LINE=` and `ALREADY_DONE=` bindings by name. A test-only
  `ADVANCE_LOCK_TEST_4B_ONLY` seam stops the lock test file after scenario 4b. The 4b meta-test
  sets it and requires its NOTE, which takes the meta-test from 17.9s to 1.2s.
- **The reference-doc pinning test closes task.142's four advisory findings (task 169).** A flag
  now counts as documented only as a whole token, so a row advertising `--read` no longer passes
  on a `SKILL.md` that documents only `--read-only`. `activation-phrases.md` flags are checked
  against their skill — including a flag written as its own span after the skill, which used to be
  dropped (3 checked, floor 2). An empty `SKILL.md` reports "is empty" instead of "does not
  exist", on both pages. The two live groups share one memoised `getCorpus()`, so the pages are
  read once per run. A call-site fixture lengthens every flag in every `SKILL.md` and requires
  every check to fail, which holds `resolveCorpus` and not only the helper. Each fix was
  mutation-proven: reverting it turns a named test red.

## [v0.61.1] - 2026-10-26

### Fixed

- **`registry-tick` pads a rewritten cell by display width, not UTF-16 length.** `setCell` kept a
  cell's width with `.length`, which counts code units: `⚠️` is two and `✅` one, but both show two
  columns wide. A v0.61.0 icon repair turned `| ⚠️   |` into `| ✅    |`, one column wider than the
  hand-aligned rows around it, and `✅` → `⚠️` lost a column. A new `displayWidth` helper splits
  into grapheme clusters with `Intl.Segmenter` and counts an emoji-presentation cluster as 2 and any
  other as 1. ASCII cells are unchanged byte for byte. East Asian Wide/Fullwidth is not counted as
  2, because V8's regex has no `East_Asian_Width` property.

## [v0.61.0] - 2026-10-26

### Added

- **`npm test` runs in a per-run TMPDIR, and a leak ratchet names new leaks (task 231).**
  `scripts/test-tmpdir.mjs` runs the suite (now `test:suite`) with `TMPDIR` set to a fresh directory
  and always removes it: on a pass, a red suite or a signal. It keeps the suite's own exit code. It
  groups the leftovers by prefix and fails on a prefix missing from `tests/tmp-leak-ratchet.json`, or
  on one over its count. One run used to leave 608 entries and about 10,000 inodes, and `/tmp` once
  filled until 1,576 unrelated tests failed (obs #83). The four worst helpers (`qa-next`,
  `review-pr-repo`, `wireloom-test`, `executed-prose`) and the two tests that wrote straight to
  `/tmp` now clean up: 442 entries under 97 prefixes remain, all ratcheted.
- **`doc-links.js` checks `#fragment` anchors (task 231).** A fragment on a link to a `.md` file,
  and a same-file `#x`, must name a GitHub heading slug or an explicit `<a id>`. A fragment that
  names neither is the new `[no-anchor]` state, and `qa-read-back` halts on it with its own remedy.
  `markdown-link-check@3` passes a dead cross-file fragment, so `docs-link-check.yml` now also runs
  `doc-links.js` on each changed file. A corpus test walks every tracked Markdown file: 381
  fragments, none dead (obs #80).

- **Security probe: `expected.removed` asserts a cleanup (task 232).** A case lists paths its own
  fixture creates that the run must delete; a run that leaves one mismatches as
  `<path> was not removed`. A `removed` path the fixture does not create is declined, matched
  exactly, because it would pass with nothing removed. task.227's two `--complete` cleanup cases
  could not be written before this: they were the only cases that checked the removal half, and
  the engine declined both (obs #97).

### Changed

- **Two test guards accept what was already right (task 231).** The dispatch-wait parity test
  accepts a bash block that marks its own wait, not only a mark within 12 lines (obs #62). The
  observation-log suite roots its scratch, and names the project, at the main checkout, so it passes
  inside a linked worktree: 4 failures there before, 0 now (obs #39).

- **The `done` lead claims acceptance, not release (task 233).** Every caller posts it at
  `/finalise`, before the pull request is merged, but it said the change "is now part of the
  product" and "no further action is needed". It now says the work is checked and accepted, that it
  becomes part of the product once merged, and that nothing is needed from the reader. The stage,
  its `pr` slot and the comment marker are unchanged, so an existing `done` comment is still found
  as `already`. A test in `stakeholder-summary.test.mjs`, red on the old text, holds the rule.
- **Security probe: `expected.absent` takes nested paths relative to the case directory (task
  232).** `.claude/state/x` is valid, and a trailing `/` is ignored; `..` segments, absolute
  paths, `.` in any spelling (`./`, `a/..`) and NUL are still refused. One helper,
  `pathAssertionProblem`, now decides for all four runners whether a case's paths can be scored,
  where four inline copies compared first segments. An `absent` path the fixture creates, a
  directory above one, or a path beneath a created file is declined. Existence is read with
  `lstat`; a path whose ancestor resolves outside the case directory is a mismatch that is never
  read through, and one the run left unreadable (a symlink loop, a mode-000 directory) is a
  mismatch rather than a crash. The probe's sandbox teardown restores directory permissions
  first, so a case that leaves a mode-000 directory no longer ends the run. `isCasePath` and `caseKey` are exported, so the probe's JS entry
  form reaches the grammar.
  - **Narrowing:** `shell:` and `shell-fn:` now compare `absent` case-folded, as `cli:`,
    `shell-argv:` and `fence:` already did. A name that differs from a control or input only by
    case is declined. The committed corpus has none.
  - The `fence:` arm's decline text changes from "which the case's own fixture writes" to the
    shared "which the fixture itself creates".

- **`advance-pipeline-lock.sh --complete` now removes Step 4's and 5c's records; Step 8's Completion
  Checklist removes nothing directly, so a host's removal check cannot refuse it (task 227).**
  The checklist block used to end with two `rm -f` lines beside its must-pass checks. On an
  unattended run a host that could not inspect an `rm` inside the wrapped block refused the whole
  block, so the checks and `--complete` never ran and the run stopped at Step 8 (obs #87).
  - **Breaking (small): `--complete` also removes five files beside the lock** —
    `step4-scope-paths.txt`, `step4-held-paths.txt`, `step4-hold-dir.txt`,
    `5c-carry-eligible.txt` and `5c-carry-classified.txt` — in both arms, with a lock and without
    one. Its only caller, the Step 8 Completion Checklist, removed the same five files one line
    earlier, so a pipeline run ends in the same state. A hand-run `--complete` outside Step 8 now
    loses those records too, with one exception: `step4-hold-dir.txt` and `step4-held-paths.txt`
    are kept, with a warning on stderr, while they are still the only pointer to held files, that
    is, while the hold directory holds files or the record or directory cannot be read.
  - **New: `advance-pipeline-lock.sh --hold-state`** prints `clear` or `pending: <why>` for those
    two records, and reads nothing else. `--complete` keeps them by its answer, and Step 8's
    held-files check now reads it too instead of carrying its own copy of the rule, so Step 8
    refuses to finish in every state in which `--complete` would keep them.
  - The guard's matcher (`shared/resources/tests/lib/rm-invocation.mjs`) counts `rm` as a word,
    after quote and escape removal, so `then rm`, `xargs rm`, `/bin/rm`, `\rm` and `rm>/dev/null`
    are all caught.
  - A guard in `step-8-completion-checklist.test.mjs` fails when any fenced block in the develop
    pipeline docs that calls `--complete` carries an `rm` invocation.

### Fixed

- **The task-registry tick can write a status-icon column (opt-in).** Some consumer registries
  carry an icon beside Status and gate on the two agreeing. `/finalise` wrote `accepted`, left `⚠️`,
  and the consumer's CI went red after a correct acceptance. The new `registry.task.statusIcons` key
  in `skills-config.yaml` maps a status to its icon; `registry.task.iconColumn` names the column by
  header text, and `""` (the default) means the empty header cell beside Status. The tick then
  writes the icon in the same one-line write as Status, and a re-run on an `accepted` row repairs a
  stale icon (`reason: already`, `icon: repaired`). The column is found by the header, never by
  position: no match or two matches tick Status alone and report `icon: no-column` / `ambiguous`.
  A status missing from the map leaves the cell alone (`icon: unmapped`). Without the key the
  output is byte-identical to before, checked against the previous CLI on LF and CRLF registries.
  The skill ships no icons; the set is the consumer's.

- **An inline review comment now posts only an anchor the checker verified (task 217).** Nine
  follow-ups from task.195's QA gates:
  - **Breaking: the `--inline` guards of `/review-pr` and `/review-code` require the checker's
    stamp.** `finding-anchors.js --annotate` now writes
    `anchor_checked: {by: "finding-anchors", findings: N, tree, root}` beside the lens wrappers,
    where `tree` and `root` record what was checked. The guards
    require that stamp, a count equal to the findings present, and an `anchor_check` from the
    checker's seven verdicts. A reviewer that wrote `anchor_check: "ok"` itself, with no checker
    run, used to get its findings posted inline as verified. A findings file annotated by an older
    engine now HALTs the inline post with the existing "run the anchor check first" message;
    re-run the checker step. `/review-pr` has already posted its summary comment by then;
    `/review-code` posts nothing until the checker is re-run. `/review-code --fix` refuses the same
    files before it edits anything, and HALTs with "nothing applied".
  - **Breaking: a non-object finding is refused as `usage`.** A `null` finding crashed the checker,
    which the dispatcher reported as "not runnable". A string finding read `no-line` but was never
    annotated, so the guard then named the wrong cause. Both now exit 2 with `reason: usage`, naming
    the lens and the index, before any file is read and with nothing annotated.
  - The inline selectors parse an anchor as the checker does: trimmed, split at the **last**
    colon. A path containing a colon used to post to the wrong file, and a padded `file_line`
    posted a path starting with spaces.
  - `/review-code --fix` decides what to apply with `finding-anchors.js --fix-list`, which reads
    the tree and the root from the stamp. Under `--staged` it skips a finding whose file on disk
    differs from the staged content that was checked; under a range or PR target, one whose file
    differs from the commit that was checked. The fix lands on the working tree, where it would hit
    a line nobody checked. Nothing re-binds the target, so an unfilled one cannot turn the skip off,
    and the checker's answer does not depend on the cwd; the block runs from the repository root,
    and from anywhere else it HALTs and applies nothing. A path led by U+FEFF is parsed as the
    checker parsed it.
  - `/review-code`'s `--inline` block binds `PR_NUMBER` and `SUMMARY_FILE`, makes its scratch file
    after the guard and removes it. As written it read three variables nothing bound. It now exits
    with the poster's status, which the cleanup used to mask, and sits under its own heading so the
    probe engine's `fence:` form reaches it.
  - The checker-blocks test derives the dispatcher population from the tree, and a test holds every
    restated verdict list to the engine's own set. The `--index` outside-a-work-tree test passes when
    `TMPDIR` sits inside a git checkout.
- **`doc-id.js` no longer trips ESLint's `no-useless-assignment`.** `resolvePrdRoot` initialised
  `text` to `""`, but every path either overwrote it or returned first. A consumer that lints the
  `scripts/doc-id.cjs` copy `setup-consumer.sh` installs saw one error it could not fix locally,
  because the next update overwrites the file. The initialiser is gone, and behaviour is unchanged.

## [v0.60.0] - 2026-10-23

### Added

- **Migrate one PRD at a time: `migrate-doc-numbering.mjs --prd <path-to-prd-doc>`.** The flag
  can be repeated. Until now the migration was all-or-nothing. It planned every legacy PRD, its
  post-check failed on any legacy document left behind, it retired the epic registry while
  unmigrated epics still needed it, and stories in other PRDs could block it. With `--prd`, only
  the named PRDs and their epics, stories and artifacts move. Links and path literals anywhere in
  the repository that point into a moved PRD are still re-pointed. Blockers and the post-check
  consider only the moved set, plus duplicate ids across every numbered document, so a scoped
  `--apply` ends `ok` with other legacy PRDs untouched. `--check --prd` reports only the named
  PRDs. The epic registry keeps the rows of epics still legacy, moves migrated rows to a
  "Migrated epics" table (old id → new id, PRD), and is retired only by the run that moves the
  last legacy epic. PRD numbers still come from the PRD registry, so a PRD created with
  `create-prd` between scoped runs is never collided with. **Consumers can now upgrade before
  migrating, then move one PRD at a time**, for example as `review-prd` reviews each one
  (`MIG_PRD` scopes its migration offer). Without `--prd` the whole-tree behaviour is unchanged.
  The epic registry reader also accepts an `Epic Number` header. With that header the historical
  mapping used to come out empty.

### Fixed

- **`/finalise` 6d no longer halts a repository that has no `CHANGELOG.md`.** The CHANGELOG
  citation check read the file unconditionally, so in a consumer repository without one, every
  task stopped at `no-changelog-entry`. With no `CHANGELOG.md` the step now prints
  `6d: no CHANGELOG.md — not applicable` and continues. A `CHANGELOG.md` that exists but does
  not cite the task still halts. `finalise-publish-boundary.test.mjs` runs the shipped block
  against both cases.

## [v0.59.2] - 2026-10-23

### Fixed

- **A task registry headed `Task Number` now parses.** `select-next.mjs` read a header's id column
  only under `#`, `no`, `num`, `number` or `id`. A consumer registry headed
  `| Task Number | Title | … | File |` failed the header match, fell back to fixed column
  positions, and every row was rejected for want of a `[title](task….md)` link. `registry-tick.js`
  then ticked nothing on `/finalise`, and `/develop-next` saw no task rows. `task number` is now an
  id alias in the selector and in `doc-id.js`'s mirror of its list. Tests in `select-next.test.mjs`
  and `registry-tick.test.mjs` cover the header shape and fail without the alias.

## [v0.59.1] - 2026-10-23

### Changed

- **`/finalise` halts when `[Unreleased]` does not cite the task.** Step 7 action 6d used to warn
  `no-changelog-entry` and carry on. It now HALTs with that token, after the acceptance commit and
  push and before the PR comment and tracker close. Add the `(task N)` entry, commit, push and
  re-run `/finalise`; it picks up from 6a. Stories and bugs are not checked. The release checklist
  line that scheduled this flip is gone, and `docs/contributing/releases.md` now states the
  pre-1.0 rule: a breaking change takes a minor bump until v1.0.0.

## [v0.59.0] - 2026-10-23

### Added

- **A `Secret scan` CI lane and its local twin, `npm run lint:secrets` (task 229).** A new
  workflow, `.github/workflows/secret-scan.yml`, runs a pinned gitleaks (8.30.1) on every PR and
  every push to `main`/`develop`, over the tracked files, the commit messages of the PR or push,
  and the PR body. A secret-shaped string fails the build, reported by file, line and rule, never
  by value. `scripts/lint-secrets.sh` is the one definition of the file set; the workflow calls it,
  and `npm run ci` runs it, skipping loudly when `gitleaks` is not installed. Before scanning, the
  script plants a token generated at runtime and fails if the scanner misses three of them, so a green result
  is never the scanner's silence. Every call pins gitleaks' default rules (`--config`) and an empty
  ignore list, so a `.gitleaks.toml` or `.gitleaksignore` added to quiet one finding cannot switch a
  scan off by accident; gitleaks' own path allowlist (lockfiles, vendored `node_modules/`, images)
  still applies. The lane guards against accidents, not a deliberate bypass: a PR runs its own copy
  of the workflow and the script. History is not scanned. The lane is not yet a release gate:
  `scripts/release-ci-verdict.mjs` lists it under a new `WORKFLOWS.notGating` until it has a green
  record. `evals/shared/tests/lint-secrets.test.mjs` holds the script's exit paths with a stub
  scanner.
- **security-probe: a `cli:` case carries `fixture.files` and `fixture.env` (task 216).** The
  `cli:` form (Node and Python) now writes a case's `fixture.files` into its case directory, the
  CLI's cwd, and merges `fixture.env` before the spawn, as `shell-argv:` already did. A CLI that
  refuses on what it finds in a data directory can now have a legitimate case
  that is accepted, where before every input ended in a refusal and the verdict read
  `rejects-every-input`. The refusals are `shell-argv:`'s (a path leaving the case directory,
  `HOME`/`TMPDIR`/`LC_ALL`, an `expected.absent` name the files create), each declined by name,
  plus `PATH`, `NODE_OPTIONS` and any `LD_*` or `DYLD_*` dynamic-loader variable, which steer
  the interpreter rather than the CLI. Repository state (a commit, a staged
  index) is not reachable this way: fixture files are text, and `--fixture-setup` stays
  `shell-argv:`'s. A `cli:` case
  with no `fixture` runs as before; one that carried `fixture` had it silently ignored and now has
  it honoured.
- **loop-supervisor: an engine registry and `--engine` / `--model` / `--effort` (task 213).**
  `skills/loop-supervisor/references/engines.js` holds one table row per engine: how to build its
  argv, parse its result line, and what it supports. `run-loop.mjs` reads the row and has no
  per-engine branches. `claude` stays the default and its argv is unchanged. `agy` (Antigravity)
  is the second row. `--model` and `--effort` pass through to the engine, and the new config
  keys `loopSupervisor.engine`, `.model` and `.effort` fill them when the flag is absent. A flag
  the selected engine cannot honour is refused before anything is spawned, not silently ignored:
  `--max-turns` and `--max-cost` exit 1 on `agy`, and `--dangerously-skip-permissions` exits 1 on
  `claude`. On `agy` that flag is operator-only, never read from config. A non-`SUCCESS` agy result
  classifies the iteration as an error.
- **`registry-tick.js --bug-status` (task 219).** Sets a general bug's row in
  `docs/bugs/bug-registry.md` to the bug file's status, in the registry's own vocabulary (the
  lifecycle token, or the emoji labels when most rows use them). develop-bug Steps 3, 5–6 and 7 and
  `/qa-fix` call it at every status change, so the row no longer goes stale after a reopen; qa-fix
  now also writes the bug's frontmatter `status:`, which the call reads. A new drift test,
  `evals/shared/tests/bug-registry-drift.test.mjs`, fails CI when a bug file and its row disagree.
  The default mode still answers `not-a-task` for a bug, so `finalise --bug` is unchanged.
- **No consumer names in shipped skills (task 220).** A new guard,
  `tests/no-consumer-names.test.js`, fails CI when any tracked file under `skills/` or `shared/` —
  bundled `references/` copies included — names the consumer project the library was first built
  against, in a file's contents or its path. Provenance notes now say "a consumer project", and
  example keys, hosts and board ids use `PROJ`, `acme.atlassian.net` and `12`. The Jira-board
  replay fixtures under `shared/resources/tests/fixtures/` are renamed to a `proj-` prefix. The
  older task.201 guard keeps its scanner and its exemption list is now empty.
- **One resolver for a card's document-link branch (task 200).**
  `shared/resources/doc-link-branch.js` decides the branch every tracker card's document link
  points at: an explicit branch, then config (Jira), then the current branch's upstream **only
  when it names the document's own work item**, then the default. A story's epic integration
  branch counts only under the configured `branching.epicIntegration.branchPattern` prefix, and a
  bug's hotfix branch only as `hotfix/v<digit>…`, so `release/1.4.0` never names story 1.4.x. The eight `ensure-*-github-issue`
  and `sync-github-*` skills and `create-epic`'s PRD link call it, and `jira-sync.js`
  `resolveDocBranch` delegates to it. `tests/doc-link-branch-population.test.js` fails CI on a new
  upstream (`@{u}` / `@{upstream}`) read anywhere in the skill sources outside the resolver, and on
  a `blob/${…}` or `src/${…}` link whose branch is assigned anywhere without a resolver call.
  `tests/doc-link-branch-sites-execute.test.js` runs each site's lines under bash, because a scan
  of the text passed while a quote in the guard stopped all eight from parsing. It also fails a call
  that reads a variable its own block never binds, which is how `sync-github-story` dropped the
  caller's durable-branch pin.

### Changed

- **`change-log.js` lifts a foreign section out of the change-log markers instead of absorbing
  it (task 230, obs #91).** Only the log lives between `<!-- change-log-start -->` and
  `<!-- change-log-end -->`. A sibling section written there — a heading at or above the log's own
  level that is not a Change Log heading, such as the QA loop's `## Deferred Work` or finalise's
  `## Definition of Done - PASSED ✅` — used to be carried as prose inside the regenerated block on
  every append, silently. `upsertChangeLog` now moves it out on the next write: above the start
  marker when it sat before the table, below the end marker when it sat after, text and order
  unchanged, a pipe table it holds included. **A document in that shape gets a larger diff on its
  next write than the one row it earned.** Two new exports read and apply the one partition:
  `foreignSections(content)` and `liftForeignSections(content)` (a repair with no row). A new
  corpus guard, `evals/shared/tests/change-log-foreign-section-corpus.test.mjs`, fails on any
  tracked document whose block holds one; task.166, 170, 175 and 203 were repaired. The QA loop's
  Deferred Work placement rule now names the marker, in finalise 7.4's words.
- **BREAKING — the PRD numbering migration carries the shapes `review-prd` used to refuse (task 211).**
  `migrate-doc-numbering.mjs` now writes a frontmatter block for a PRD that has none (an unclosed
  `---` is a new `unclosed-frontmatter` blocker, and a BOM or blank lines before a YAML block a
  new `displaced-frontmatter` one), re-points links and paths to a moved `docs/prd.md` from files
  outside the PRD root (a path, `${ROOT}/`-style variable-rooted ones included, in any in-scope text file but a
  frozen example copy, that neither pass can rewrite is a new
  `stale-reference` blocker), and accepts `--name <path>=<domain>/<slug>` to place a legacy PRD
  under a domain directory; each segment is checked by the exported `parseNameValue`. A PRD that
  would move to directly under the root (a root `index.md`, `prd.{feature}.md` or `prd.{feature}/`,
  or a numbered root `prd.{P}.{feature}.md`) is a new `needs-domain` blocker until a legacy one is
  named that way, or a numbered one is moved into a domain by hand — a bare
  `--name docs/prd/index.md=<slug>` no longer plans. `review-prd`'s
  `scripts/migration-guard.mjs` and its `no-frontmatter`, `outside-links` and `no-domain` refusals
  are removed; the plan block now asks for `<domain>/<slug>` on `needs-domain`.
- **`develop-bug` opens its tracker issue only after `review-bug` says READY TO FIX (task 200).**
  The issue create, the card move and the `work-started` comment moved from Step 1 to a new Step
  2b, and Step 1 no longer pushes the branch. A STALE, DUPLICATE or NEEDS DETAIL verdict now halts
  with nothing outside the local checkout, naming the local branch and the review report; the halt
  deletes nothing, and the terminal-HALT `blocked` signal skips it, even for a bug that already
  has a Jira card. Step 2b records `tracker_issue` and a new `tracker_step: "opened"` on the lock
  in one write, and the resume contract's § develop-bug Step 2b re-entry states the six resume
  states. **Behaviour change:** a halted run leaves no tracker issue — key scripts on the READY TO
  FIX verdict, not on "every run has an issue".
- **A card created on an unrelated branch links to the default branch (task 200).** Before, a
  card created while HEAD was another work item's feature branch linked to that branch and 404'd
  once it was deleted (obs #287). The document's own branch, its parent's (a QA bug), its epic's
  integration branch (a story) and a hotfix branch (a bug) still count. A bug's branch names that
  bug alone, not its parent's own card or a sibling bug.
- **`create-bug-report`: an affected-site grep must match the defective line (task 200),** not a
  fallback or comment that correct files also carry, and the report records the command.

### Removed

- **BREAKING — the wireframe skill no longer ships a format profile (task 220).**
  `skills/wireframe/references/html-formats/` held a single profile, for one consumer's hi-fi
  phone screens, and `SKILL.md`'s profile table linked it. Both are gone, with the two tests that
  held the directory to account. The skill's conversion rules are unchanged. Step 2 of "Working
  from an existing UI" now says a format belongs to a project: a project that converts one format
  repeatedly keeps its profile in its own repository, outside `.agents/skills/`, and names it in
  its own agent instructions. **Migration:** a consumer that used the profile copies it out of
  `.agents/skills/wireframe/references/html-formats/` into its own tree **before** running
  `setup-consumer.sh --update`, which removes it; it is also recoverable from this repository's
  history.

### Fixed

- **test-co-location-enforcer: the testing guide's sample tokens no longer trip a secret scan
  (task 228).** The two `const token = …` examples in
  `references/testing-framework-guide.md` now use `<header>.<payload>.<signature>`, so a project
  that vendors the skill passes `gitleaks` without a path allowlist for that file. Two prose
  lines that gitleaks misread as key assignments (`scripts/setup-consumer.sh`, a task.60 review)
  are reworded. Text only; no behaviour changes.
- **security-probe: a `cli:` case refuses every `LD_*` and `DYLD_*` variable (task 226).** A
  `cli:` case's `fixture.env` declined four loader variables by exact name, so `LD_AUDIT`,
  `DYLD_FRAMEWORK_PATH`, `DYLD_FALLBACK_LIBRARY_PATH` and the rest reached the interpreter. It now
  declines any key that starts `LD_` or `DYLD_`, by name and before anything spawns, which is what
  the task 216 entry and the DoD security prompt already said. A name that only contains the prefix
  (`MY_LD_FLAG`) still runs. A case that set such a variable is now declined; drop it, or use
  `shell-argv:` if it really must be set.
- **loop-supervisor: a missing probe script says so (task 224).** When no `select-next.mjs` exists
  under `.agents/skills/`, `.claude/skills/` or `skills/`, the `develop-next` / `develop-batch` probe
  now stops with `probe script not found: …`, listing the paths searched, instead of "probe produced
  no output" and a symlink hint that did not apply. A configured `probeScript` that Node cannot
  resolve is reported by its configured path; an extensionless name or a directory Node would run
  counts as present. The check runs before the spawn (`probeMissing` in
  `adapters.js`). The adapter table's default probe path is now one constant,
  `DEFAULT_PROBE_SCRIPT`.

- **loop-supervisor finds `select-next.mjs` wherever the skills are installed (task 214).** The
  `develop-next` and `develop-batch` adapters defaulted `probeScript` to
  `skills/develop-next/scripts/select-next.mjs`, a path that exists only in this repository. In a
  consumer repo the first probe failed with "probe produced no output" until an override was
  written. The default is now the first of `.agents/skills/`, `.claude/skills/` and `skills/` that
  holds the selector under the project root, falling back to `skills/…` when none does. A
  configured `loopSupervisor.adapters.<name>.probeScript` still wins and is never searched.

- **finalise gap body refuses an empty section (task 223).** `dod-gap-count.sh --body` printed
  its internal `S` marker as the body of a `## Definition of Done - Gaps Identified` section with
  no non-blank line, and exited 0. It now HALTs with the reason on stderr and nothing on stdout,
  as count mode does for a gaps report with no gap, so Step 8.5 can no longer post `S` as a gap
  report whatever order its two helper calls run in.
- **finalise gaps path: the true gap count, and the lock held at Step 7 (task 222).** The
  `dod-gaps` lead counted every `- [ ]` in the gap section, Next Steps included, so it overstated
  the gaps (task.213's two read "4 of them"). A new helper, `dod-gap-count.sh`, is the one
  story/task count: the top-level list items under `### Missing Criteria` of the current section
  (a retitled `— run N (historical, superseded)` one is not read), checkbox or `- ⚠️`. It HALTs on
  a gap section with none, and its `--body` mode is what Step 8.5 posts, so the lead and the body
  read one section. Fences are read as CommonMark reads them. `advance-pipeline-lock.sh --skill finalise` now needs `--dod <path>` and
  advances to Step 8 only when that DoD reads `**Final Status:** ✅ ACCEPTED`; otherwise it holds
  the lock, says why on stderr, and exits 0. The develop-* orchestrators and the Stop hook read Step 7's
  outcome before any advance to 8, so a gaps halt now resumes at `/finalise` instead of reading Step 7
  as done. finalise's lock cooperation passes `--dod`; reinstall the skills together
  so an older finalise does not call the newer helper without it (it would hold at 7 until the
  orchestrator's own advance).
- **Migration engine: dot-directory references and displaced-block edits (task 221).**
  `outsideReferences` in `migrate-doc-numbering.mjs` now compares a dot-directory path
  (`.docs/prd.md`, `${ROOT}/.docs/prd.md`) at the repository root as well as at the file's own
  directory, so `review-prd` reports a `stale-reference` for it; only a `./` or `../` token stays
  relative to the file. A repository that names an outside move source this way now sees that
  blocker, with the usual fix. `editFrontmatter` returns a displaced or unclosed block unchanged, as
  its docstring says; the CLI already refused both, so its output does not change.
- **Release runbook and setup wizard wording (task 218).** The release runbook's develop-sync
  section opens with its condition, and its manual block and recoveries end on `main` as
  `release.sh` does. The setup wizard's summary names the `*.handover.*.md` checklist
  `/tracker-reconcile` ticks, and its section banners use the step numbers in getting-started.
  restricted-access.md names the autonomous-run fallback for `approve`.
- **The setup, configuration and process docs match the scripts (task 199).** 20 findings from the
  2026-10-07 doc-drift audit are fixed or closed across 16 docs: getting-started, both quickstarts,
  which-access, which-path, configuration, faq, glossary, six runbooks, and the architecture-example
  and standards READMEs. One finding was closed as superseded by the PRD-numbering work.
  - **Install wizard.** The docs follow the wizard as it runs today: the tracker-workflow and access
    steps, `.secrets/tooling.env` for Bitbucket or Jira credentials, and two hooks.
  - **Configuration.** All eight pipeline moments are listed, and VCS resolution no longer shows an
    env-var step it does not have.
  - **Release.** The runbook covers `release.sh`'s CI-verdict check and how to recover when the
    Sync develop step stops.
  - **Bugs.** A general bug's status writes are mirrored into the bug registry, and all four Jira
    sync skills are named.
  - **Wizard text.** In `setup-consumer.sh`, the Approve option and the end-of-run summary now say
    that approve defers tracker writes to one batched confirmation at handover.

- **The skill reference and discovery docs list what ships (task 198).** 27 findings from the
  2026-10-07 doc-drift audit are fixed across 16 docs: commands, activation phrases and invocation,
  the concepts architecture and overview, the operations workflows, five runbooks, the README, and
  the develop-next, qa-next, review-story and review-task READMEs.
  - **Missing flags and modes.** `/review-pr` takes a work item (Jira key or URL, `#N`, issue URL)
    and `--effort`/`--inline`; `/review-code` takes a PR, a `base...head` range or `--staged`;
    `/create-task --from-observation`; session-handoff's continue mode; wireframe from an existing
    HTML screen; review-story's validate mode.
  - **Skills that do not exist.** `document-project`, `simplify`, `qa-technical-task` and a shipped
    `uat-automate` are gone from the docs.
  - **Skills absent from the maps.** `qa-next`, `loop-supervisor`, `/develop-bug` dispatch, the
    jira-sprint ceremony skills, `wireframe` and the `ensure-*` routines. Epic issues are ensured by
    `create-story` and `review-story`, not `finalise`.

- **The pipeline entry docs match how a run starts (task 197).** 16 findings from the 2026-10-07
  doc-drift audit are fixed across 13 docs: architecture, quickstart-story, anti-patterns, glossary,
  troubleshooting, five runbooks, story-documents, task-documents and the develop-task README.
  - **Lite mode.** It is auto-detected and shortens QA only (direct-tools Step 5, `--effort low`
    Step 5c). There is no `--lite` flag; `--mode lite|fast` (task 201) is named instead, and Step 7
    still runs in full.
  - **Phase 0.** It asks two questions, base and PR target, and only where `--base`, `--target` or
    `--defaults` has not answered them.
  - **Branches and invocation.** Story PRs target `develop` unless the epic opted in to an
    integration branch. The standards invoke `/develop-story` and `/develop-task`, not `/develop`.
    `depends_on` is informational. The parallel-story worktree commands use a scratch branch, so
    they no longer fail with `invalid reference` and do not collide with the branch `/develop-story`
    creates.

- **The develop-pipeline docs match how the QA loop routes, resumes and commits (task 196).**
  31 findings from the 2026-10-07 doc-drift audit are fixed across 15 docs: the concepts and
  operations overviews, pipeline-artifacts, troubleshooting, the runbooks, task-documents, and the
  develop-task, develop-story, develop-next, develop-batch and review-task READMEs.
  - **QA-loop routing.** A gate with no open findings hands to Step 5c. The docs now cover the
    Diminishing-returns, Cosmetic-residue and Gate-the-last-fix routes and use `QA_MAX_CYCLES`
    instead of a literal 5.
  - **Resume paths.** A not-converging grant re-enters at 5b. A `/finalise` DoD-gaps halt
    followed by a committed code fix re-enters QA at 5a.
  - **Artifacts and commit timing.** Review reports are numbered. The docs now cover `pr-review`
    and `sprint-review-summary.md`, and say that QA reports, gates and the DoD are committed when
    they are written, not at Step 8.
  - **Merge gate and hooks.** The `develop-next`/`develop-batch` merge-gate wording is
    corrected, and the `Stop` hook is listed.
- **A QA gate no longer passes over probe escapes that `/finalise` halts on (obs #73).** The probe
  run record now totals `escaped` beside `executed` and `reproduced`, and `--emit-block` prints it
  for the whole record and for each control. `/qa-task` and `/qa-story` copy `totals.escaped` into
  the gate as `nfr_validation.security.escaped`. A non-zero count is a `top_issues[]` finding,
  never a future-work item and never a `PASS`: the same rule `/finalise` Step 3b.1 applies to the
  same record. Before this, task 195's QA cycle 2 gated PASS over 10 escapes, and the DoD found
  them after the full QA loop.
- **The finding-anchors checker no longer has a state its callers misread (task 195).** Seven
  advisory findings left by task 194 are closed. **A code finding whose `file_line` is not
  `path:line`** — a bare path, a range, empty, a value that is not a string, or no `file_line` at
  all — now reads `unparseable`, a new verdict in the malformed set (exit 1), instead of the clean
  `no-line`. A `line_text` that is not a string is a `text-mismatch`; only an absent or blank
  one leaves the text unchecked. The lens comes from the
  wrapper (`code_review` or `pr_conformance`), or from the key in a bare array, so a conformance
  `ref` such as `AC-3` stays `no-line`. **`--rev` with a `--root` missing
  from that commit** exits 2 `bad-root` instead of reading every finding `no-such-file`. **`--index`**
  (new) reads the staged content, so `/review-code --staged` is checked against the tree it reviewed;
  it is a usage error together with `--rev`. **The four dispatcher blocks** (`/review-pr`,
  `/review-code`, `/qa-task`, `/qa-story`) decide on the checker's JSON `reason`, never its exit
  code — `node` also exits 1 when the script cannot load — and HALT as "checker not runnable" when
  there is no reason at all. **Both `--inline` blocks** refuse a findings file with an un-annotated
  finding (a missing or null `anchor_check`) instead of posting `[]`. The review-pr block and the
  checker also refuse a file where any lens present has no findings array, which used to drop that
  lens's findings silently. The review-pr block no longer leaves a scratch file in `$TMPDIR` when it
  refuses. **The develop-bug verify loop** carries a blocking finding with a
  malformed anchor as `(location unverified: {file_line})`, and the population guard now covers every
  executed document that consumes code-review findings, not only the dispatchers.
  **Consumer upgrade:** re-vendor (`setup-consumer.sh --update`). An external caller that branched on
  `no-line` for code findings treats `unparseable` like `out-of-range`.

## [v0.58.0] - 2026-10-19

### Added

- **The security probe runs a Python CLI under the `cli:` entry form (task 215).** `cli:<path>.py`
  now runs the script under `python3 -E -s -B` with the same `--argv` template, sandbox, timeout and
  exit-status verdict as a Node CLI, so a Python boundary reaches the DoD probe instead of being
  declined `entry-not-probeable` and tripping the zero-candidates guard. A Python crash exits 1, the
  status a refusal exits with, so the script runs inside a bootstrap that writes an exit record on
  fd 3 for every exit it controls: `answer` when the script returns or calls `sys.exit`, `crash`
  when it raises anything else, caught before any excepthook runs. A replaced excepthook (rich,
  Typer), a redirected `sys.stderr` or an exception that cannot be printed cannot hide a crash, and
  a forked child neither writes the record nor holds the pipe open. A case with **no** record is
  `errored` too, so a script that closes fd 3, leaves by `os._exit` or cannot start inside the
  sandbox is declined, never scored. An exit 1 with a traceback on stderr also counts as a crash. A
  crash is scored `errored`, never `rejected`. One stated limit: an exception Python prints and
  swallows outside the script's main frame (a joined worker thread, an atexit handler) leaves
  `python3` exiting 0, so the case is scored by that exit status — a hostile case reads `accepted`, a
  false alarm, never a pass. A failed flush of stdout at shutdown (exit 120) is `errored`. `-B`
  stops a sibling import writing `__pycache__/` into the watched script directory; `-I` is not
  used because it breaks sibling imports. With no `python3` on `PATH` the entry is declined once,
  naming `python3`. The result and the run record carry a new `interpreter` field
  (`{ name, version }`, `null` for every other form).
  **Consumer upgrade:** re-vendor (`setup-consumer.sh --update`); a `cli:` probe of a `.py` boundary
  that was recorded `unverifiable` can now be re-run.

- **Two CI guards hold hierarchical document numbering, and the docs stop teaching the old scheme
  (task 207).** `evals/shared/tests/doc-numbering-corpus.test.mjs` runs `doc-id.js`'s `checkCorpus`
  over the PRD root and fails on any unnumbered, mismatched, unregistered or duplicate PRD, epic or
  story — with a 22-document non-vacuity floor and three mutation cases. `tests/doc-id-chokepoint.test.js`
  fails on a PRD/epic/story id regex, a string-built id regex, a `[Epic N]`-style title regex or a
  positional `awk -F.` / `cut -d.` split on a STORY/EPIC/PRD variable anywhere but `doc-id.js` — in
  tracked code and in the bash fences of `SKILL.md` and `shared/resources/*.md` — with a per-shape
  allowlist, a stale-entry check and a positive control. Fixed with it: `review-epic`'s branch setup
  read the PRD number as the epic number (`awk -F.` on `epic.P.E.slug`), so its auto-skip matched
  every epic of the PRD; it now reads both through `doc-id.js`. `sync-jira-story` reads related
  artifacts through `doc-id.js` and so now links a sub-story's artifacts. The prose sweep rewrote
  every `story.{epic}.{story}`, `epic.{N}`, `epic/{N}` and flat example id in `SKILL.md`,
  `shared/resources/*.md` and `docs/`, replaced AGENTS.md § Epic Registry with § PRD Registry, and
  removed the docs that still sent readers to the retired epic registry and `epic-registry-manager`.
  **Consumer upgrade:** a project still on flat numbering migrates once with
  `node .agents/skills/review-prd/references/migrate-doc-numbering.mjs --check`, then `--apply`
  (`[--apply | --check] [--json] [--root <dir>] [--name <path>=<slug>]... [--allow-in-flight]`).

- **A `/qa-next` note finding can be resolved, with evidence (task 212).** A `note` row in a run
  file's Findings table used to stay open forever. `uat-status.mjs --resolve-finding <run> <n> --by
  <evidence> [--date YYYY-MM-DD]` now appends ` — resolved YYYY-MM-DD by \`<evidence>\`` to its
  `Filed as` cell — the only edit ever made to a written run file — where the evidence is a commit
  sha or a later run file. `--findings` counts a validly resolved note as closed; `--check` reports
  every marker whose evidence does not hold (`commit-not-found`, `not-a-git-repo`, `run-not-found`,
  `run-is-self`, `run-not-later`, `on-a-bug-link`, `bad-date`, `bad-evidence`). `--changed-runs`
  lists the earlier run files a resolution edited, so `/qa-next` Step 5 stages them even on a
  resumed run. Run files without markers read exactly as before.

- **One engine for hierarchical document ids, and a PRD registry (task 202).** The new
  `shared/resources/doc-id.js` parses, formats, allocates and checks `prd.{P}`, `epic.{P}.{E}` and
  `story.{P}.{E}.{S}` names: `P` comes from a new PRD registry, `E` counts epics within a PRD, and
  `S` counts stories within an epic. Its CLI (`parse`, `next`, `check`, `check --corpus`) follows the
  `--json` `reason` and exit-code contract of the other engines, and refuses a directory it cannot
  read rather than reporting it empty. `select-next.mjs` now reads a PRD registry (`kind: "prd"`)
  by the same rules as its bug and task registries, and a roadmap line linking a PRD is still not a
  work item. New standard: `docs/standards/prd-registry.md`. The file-naming, PRD, epic and story
  standards now describe the scheme, each with a dated interim note. No skill uses it yet; tasks
  203–207 migrate the callers.

- **A one-shot migration to hierarchical document numbering, run on this repository (task 203).**
  The new `shared/resources/migrate-doc-numbering.mjs` renames an existing PRD, its epics and its
  stories to `prd.{P}`, `epic.{P}.{E}` and `story.{P}.{E}.{S}`. It rewrites their frontmatter, gate
  `story:` fields and every relative link into the moved tree, and appends the PRD to the PRD
  registry. It is a dry run by default. `--apply` writes nothing until every blocker has passed:
  an epic with no PRD, an in-flight story, a target that already exists, a dirty path, a link that
  would break, a missing or stale registry, or two documents mapping to one new id. `--check`
  exits 1 while a migration is pending and 0 once it is done. A run that fails part-way returns
  `post-check-failed` with a revert command that names only the paths it touched. This repository's
  onboarding PRD is now `docs/prd/onboarding/prd.1.onboarding/`, with epics `1.1`–`1.4` and
  stories `story.1.E.S`. `doc-id.js` recognises the `validate` artifact kind.

### Changed

- **The snippet engine runs the pipeline blocks a change touches (task 191).**
  `qa-execute-snippets.mjs` gains three things, each opt-in. `--slot NAME=VALUE` fills a `{NAME}` /
  `<NAME>` template slot with literal text **before** classification, so a value that adds a write is
  refused like written code; an unfilled slot is named in the reason (`template slot: {a}, <b>`), and
  `zero-blocks-executed` now names `--slot` or `--bind` by placeholder kind (obs #186). The **helper
  rule**: `bash` / `sh` / `source` / `.` of a literal `.sh` path inside the temp copy runs when the
  helper's own text classifies runnable (helper mode: function definitions, `case` arm patterns,
  `name+=(…)`, `shopt -s|-u`; an arm pattern only at an arm position), to a depth of 2, and never in
  a block that changes directory, changes `PATH`, names a shell start-up variable (`BASH_ENV`, `ENV`,
  `SHELLOPTS`, `BASHOPTS`, `PS4`), or runs an `export`/`local`/`readonly`/`read` of a name that is not
  a plain identifier as written (or `export -f`, `printf -v`). A function a sourced helper defines is
  callable in that block when its name shadows no builtin or PATH command; a sourced helper sees the
  functions sourced before it, and a function's reach is every definition of its name the block may
  see, so a later helper's redefinition is never hidden by an earlier one. A call to such a function, a helper script's own arguments and a
  sourced helper's `set --` parameters are refused when, read as written or unquoted, they would be
  refused written to a command the helper runs.
  `isRunnableBlock` exposes the classifier to the security probe. `SAFE_COMMANDS` is unchanged
  (obs #219, #278). `--diff-base <rev>` marks the blocks `git diff -U0` touches, adds a `changed`
  summary and the finding `changed-blocks-not-executed` when none of them ran; a bad revision is exit 2,
  `bad-diff-base`, and so is a diff with output and no hunk; the user's colour and diff drivers are
  switched off. qa-task Step 4b and qa-story Phase 1.7 pass the PR's merge base as `--diff-base` and `--copy-as
  .agents:.agents` (or `skills:.agents/skills` where `.agents/skills` is a symlink), name `--slot`, and
  report the `changed` counts first; `qa-runnable-prose-detection.md` gains §2aa, §2c and §4a.

- **The story pipeline reads hierarchical story ids (task 206). Breaking.** Every story-side reader
  and writer of a story or epic id now goes through `doc-id.js` instead of its own pattern:
  `finalise-fix-and-recheck.mjs` (8a's co-location rule and the doc-links corpus guards),
  `bug-doc.js`, `create-story` (its validators and allocator), the Step 0 and Step 0a story blocks,
  `create-branch`, `ensure-story-github-issue`, `sync-github-story`, `session-handoff`'s
  continuation, `qa-next`'s UAT selector and `develop-next`'s roadmap selector. A story is
  `story.{P}.{E}.{S}` (`3A` is a sub-story) and an epic is found by **(P, E)**: E restarts at 1 in
  every PRD, so Step 0 now HALTs on zero or two-plus epic documents for the pair instead of taking
  `head -1`, and `story.1.2.3` no longer admits `story.1.2.30`'s artifacts at 8a. `create-story`
  allocates S with `doc-id next story --epic-dir` (highest + 1; `nextStoryId` delegates to the same
  rule). Four changes reach a consumer, and **the order is: migrate first, then upgrade the skills**
  — run task.203's `migrate-doc-numbering.mjs` on your tree (dry run, then `--apply`), then install
  this release; finish any in-flight story branch on the old skills or rename it with `git branch -m`:
  1. **Story and branch names.** `story.{E}.{S}` → `story.{P}.{E}.{S}`, and
     `feature/story.{E}.{S}.slug` → `feature/story.{P}.{E}.{S}.slug`. A legacy story name is refused
     with a message naming the migration; new tracker issues are titled `[Story P.E.S]` with the
     milestone `Epic P.E — {title}`. Existing issues are not renamed; dedup by title runs only for a
     story with no `github_issue`.
  2. **`branching.epicIntegration.branchPattern`.** The default is now `epic/{p}.{n}.{slug}`, and a
     configured pattern without `{p}` is refused (`/create-branch` Step 2b.4 HALTs naming the key).
     Add `{p}` to a configured pattern. A declared `integration_branch:` is still used verbatim.
  3. **`qa-next` surfaces file.** `epicSurface` keys are epic ids `"P.E"` (`"5"` → `"1.5"`), and
     `storySurface` / `storyNa` keys are story ids `P.E.S`. A key in the old shape is reported by
     `uat-status.mjs`, and a `story.*.md` it cannot read is reported rather than skipped.
  4. **Roadmap epic headings.** `## Epic 8` → `## Epic 1.8`, and `deps: Epic 8` → `deps: Epic 1.8`.
     A leftover bare `Epic N` is a selector **error** naming the migration (inside a Deferred,
     Housekeeping or Change Log section it is history and is ignored). The roadmap template now
     shows the new heading.

- **The PRD skills write, check and migrate numbered PRDs (task 204). Breaking.** `create-prd`
  allocates the PRD's number `P` from `${PRD_ROOT}/prd-registry.md` (bootstrapping it on first use),
  writes `${PRD_ROOT}/{domain}/prd.{P}.{feature}/prd.{P}.{feature}.md` with `prd_number: P`, adds the
  registry row, and stops on any `doc-id.js check` result other than `ok`. Re-running it on an
  existing PRD keeps its number. The greenfield path no longer writes `docs/prd.md`.
  `review-prd` reports a missing registry, an unnumbered PRD, a directory/stem/frontmatter mismatch
  and an unnumbered or wrongly-parented epic or story as **Critical**, offers the task-203
  migration when its plan has no blockers, and writes its report as
  `prd.{P}.{feature}.review.{n}.{name}.md`. A new `review-prd/scripts/migration-guard.mjs` withholds
  that offer for three shapes the migration cannot yet carry — no frontmatter, a PRD with no domain,
  and a `docs/prd.md` that files outside the PRD root mention — until task 211 lands. `shard-prd`
  explodes a numbered PRD in place and refuses a legacy one. Every PRD-path block refuses a path that
  resolves outside `${PRD_ROOT}` through a symlink. The migration's token pass no longer rewrites the
  bare words `prd` and `index`, which turned `type: prd` in every other PRD into `type: prd.{P}.{slug}`.

- **Epics are numbered within their PRD, and every epic needs a PRD (task 205). Breaking.** Every
  epic skill now names a new epic `epic.{P}.{E}.{name}`: `P` is the parent PRD's number and `E` is
  allocated by `doc-id.js next epic --prd-dir <PRD dir>`. The PRD's "Epic 2" and the file
  `epic.{P}.2` are now the same thing. Six changes reach a consumer:
  1. **Epic filename and frontmatter.** `epic.163.x` becomes `epic.1.2.x`, with `prd_number: 1` and
     `epic_number: 2`. `create-epic` and `create-epics-from-shards` run `doc-id.js check` on what they
     write and stop on any reason other than `ok`. `create-epics-from-shards` now writes one directory
     per epic. To migrate existing epics, run task.203's `migrate-doc-numbering.mjs`: dry run first,
     then `--apply`.
  2. **A parent PRD is mandatory.** `create-epic` stops with `No parent PRD found … Run /create-prd
     first` instead of writing `prd_source: "brownfield-enhancement"`. The sentinel is gone from every
     skill. The migration reports a sentinel epic as a blocker. Give it a PRD with `/create-prd`, then
     re-run the migration.
  3. **Tracker identity is `[Epic P.E]`.** Jira summaries and GitHub titles become `[Epic 1.3] Foo`,
     and the milestone becomes `Epic 1.3 — Foo`. Both Jira scripts build the summary with one shared
     helper, `doc-id.js` `epicSummary`. When the frontmatter numbers are missing, the summary is the
     bare title; it never guesses an id from the title. `sync-github-epic` renames the epic's
     own milestone in place through the new `tracker-issue.js --kind milestone --rename-from`, so
     stories already on it stay grouped; a sprint or other shared milestone is never renamed, and a
     failed milestone lookup renames and creates nothing. The milestone key has one definition,
     `doc-id.js epic-meta`, which the epic sub-routines and the task milestone lookup all call. No manual step: an epic converges on its next sync.
  4. **`epic-registry-manager` is removed.** Delete `.agents/skills/epic-registry-manager/` in each
     consumer, because the installer does not prune. `create-epic` covers what it did.
     `setup-consumer.sh` no longer creates `docs/development/epic-registry.md`. A task's `epic:`
     milestone lookup now resolves the epic through `doc-id.js` instead of the registry.
  5. **`review-epic` refuses a bare number.** Use `/review-epic 1.3`, a path or a name. `/review-epic 3`
     is refused because `3` is ambiguous across PRDs. A new Critical check runs `doc-id.js check` on
     the epic, and the review now compares the epic against every epic on disk instead of a registry.
  6. **The PRD epic-index column reads `P.E`.** `generate-prd-epic-index.mjs` now also finds PRDs
     under a domain directory (`docs/prd/{domain}/prd.{P}.{feature}/`), sorts by `E`, and skips and
     names any epic whose numbers disagree with its directory. It loads `doc-id`, which
     `setup-consumer.sh` vendors beside it as `scripts/doc-id.cjs`, so a `"type": "module"` consumer
     can load it. Run `setup-consumer.sh --update`, then `node scripts/generate-prd-epic-index.mjs`
     once.

- **The global epic registry is retired (task 203).** `docs/development/epic-registry.md` is now a
  pointer to `docs/prd/prd-registry.md`, and it keeps the old epic numbers as a historical mapping
  (`1`–`4` → `1.1`–`1.4`). Epic numbers now count within their PRD. Skills that still read the old
  registry are migrated by tasks 204–207. Ten relative links in four onboarding story artifacts
  were already dead before the move; they now point at their real targets.

### Fixed

- **Scripts reach only the skills that run them (task 193, obs #263, #289, #175).** A
  `shared/resources/<script>` literal in the prose of a shared document copies the script into every
  skill that bundles the document. Eleven such literals named a script some bundling skills never run;
  they now name the bare filename, and the 21 copies nothing ran are removed: `grant-qa-cycles.sh`
  from develop-bug, qa-story, qa-task and review-pr; `gh-stage.js`, `handover-render.js` and
  `handover-verify.js` from qa-story, qa-task and review-pr; and `pipeline-answers.js`, `qa-cycle.sh`,
  `report-lint.js`, `resolve-paths.sh` and `tracker-comment.js` from review-pr; `resolve-paths.sh` from
  develop-bug; and `tests/qa-execute-snippets.test.mjs` from qa-story and qa-task. develop-bug, which runs
  `pipeline-answers.js` from its own step-0 document, now names it in `SKILL.md`. The new
  `tests/shared-script-literals.test.js` fails on a prose script literal that is not in its
  allowlist, where each of the 23 entries names the skills that bundle its document and why each
  needs the copy. It also fails on an entry that no longer matches a line, and on a skill that starts
  bundling the document without being added. Like the bundler, it reads fenced lines, nested paths
  and `<!-- cite: -->`-wrapped scripts (a cite of a script is still a dependency). A literal counts
  as run only inside `require(`/`import(`, after `$(`, or when a command opens the code span it sits
  in (in a fence, also a shell command at the line start), so `Engine source: …`, `(source …)` and a
  fenced quote of a path do not pass as commands. The same test pins
  create-skill's rule sentence in the wording the bundler cannot rewrite.

- **The QA read-back now checks this cycle's verdict, and waits out a moment's `.git/index.lock`
  (task 192, obs #205, #216).** `qa-read-back.js` HALTs when the QA section's `**Gate Decision**`, or
  the newest `QA gate …` row written by `qa-task`/`qa-story`, does not name this cycle's gate token.
  Before, a document whose links were updated while its verdict line or row was left at the previous
  cycle read clean. A `qa-fix` row after that `QA gate` row is a HALT too, because it means this cycle
  wrote no row, which a repeated verdict would hide. So is a missing QA section, `**Gate Decision**`
  line, `QA gate` row or readable `gate:` token. Later `finalise` rows and QA's own `Status →` rows
  are ignored. `git add` failing on a held `index.lock` is
  retried three times (200 / 400 / 800 ms) before it is reported, once per run; any other staging
  failure is reported on the first attempt. `--json` gains `stageAttempts`.

- **The security probe's case check no longer refuses a `null` sink or throws on a value JSON cannot
  hold (task 190 follow-up, CR-2 and CR-3).** `validateCases` treats `"sink": null` as absent, as the
  code that reads a case's sink already did. `describeBadCase` renders a BigInt or circular value with
  `String` instead of throwing, so `runProbeSpec` declines such a case `bad-cases` for a library
  caller. `probe-boundary-rule.md` now lists `bad-cases` among the decline reasons.
- **The security probe refuses what it cannot score, and the record says why a case was declined
  (task 190).** `security-probe.mjs` now exits 2 before running or recording anything in two cases
  that used to produce a misleading verdict. A `--cases-file` case whose `direction` is not
  `hostile` or `legitimate`, or whose `sink` is not a known sink, is refused `bad-cases`, naming
  the case and the accepted values (obs #201) — such a case used to run and count toward neither
  side. An entry whose path does not exist is refused `entry-not-found`, naming the path and the
  root (obs #211). Under `--json` both print `{reason, detail}`. A bundled copy run without
  `--repo-root` now defaults its root to the git checkout it runs in, not the skills directory two
  levels above it. Each record entry gains `declined_cases: [{id, reason, detail}]` beside the
  `declined` count (obs #207); the field is additive. `runProbeSpec` declines `bad-cases` for a
  library caller and still declines a missing entry `entry-not-probeable`.
  **Breaking:** a CLI run with an unknown case direction or sink, or a missing entry, exits 2 where it
  used to exit 0 or 1. Fix the value or the path; the error names both.

- **Read-only Explore subagents are never asked to write (task 189, observations #191, #218).** Two
  pipeline steps dispatched a read-only Explore agent and then told it to write a file; it refused
  every time, and each run finished only because the orchestrator noticed and did the write by hand
  (seven recurrences). The dispatching step is now the only writer:
  - **The QA traceability mapper returns its matrix** between `<!-- matrix-start -->` /
    `<!-- matrix-end -->` markers. The Steps 5–6 doc saves the reply and a fenced block writes the
    marked text, byte for byte, to `.summaries/qa-traceability-matrix.md`. The fallback warns only
    when the reply has no well-formed marked block — a matrix the mapper returned is never discarded.
  - **The finalise DoD security agent returns a probe plan, and `/finalise` always runs it.** The
    agent returns `probe_plan[]` (the engine's arguments as an array, plus inline `cases`); the new
    `/finalise` Step 3b.1 runs it through `security-probe-plan.mjs` into the one
    `<stem>.dod.<DOD_N>.security.run.json` record and fills `probes_executed` (the record's
    `totals.executed`) and `probes[]` from it. An entry the engine refuses is recorded with its
    reason and never counted; an argument holding a space reaches the engine as one argument. This
    replaces the obs #10 fallback that ran the agent's command only when the record was absent.
    **Breaking for a custom dispatcher of `finalise-dod-security-prompt.md`:** the agent's YAML no
    longer carries `probes_executed`, `probe_command` or `probe_cases`; run Step 3b.1's block after
    the agent returns. `/finalise` users need do nothing.
  - **The DoD docs agent runs no generator.** It judges a stale skill catalog from the PR diff (a
    `SKILL.md` frontmatter change with no `docs/reference/skill-catalog.md` change), and now receives
    `<DIFF_FILE>` to do it.
  - **`tests/explore-prompts-no-write.test.js`** re-measures every Explore-dispatched prompt — named on
    a dispatch line, self-declared, or inline in an `Agent(subagent_type="Explore", prompt="…")` call —
    and fails on a write instruction outside a `<!-- caller-runs -->` region. `code-review-prompt.md`'s
    caller-side diff scoping is marked that way.

- **`uat-status.mjs` reads no longer write the surfaces template.** With no `uat-surfaces.json`,
  `--check`, `--coverage`, `--next`, `--item` and the scoreboard each copied the template into the
  tree before exiting 2, so a read left an untracked `docs/qa/` behind (observation #57). Only
  `--init` scaffolds the file now, as the qa-next skill already said; every other command exits 2
  with `uat-surfaces.json not found — run --init …` and writes nothing. `/qa-next` Step 0 sends that
  refusal to `--init` and `surfaces-unmapped` rather than to `registry-invalid`.

- **A documentation-only DoD fix no longer re-enters QA.** After `/finalise` halts on Definition of
  Done gaps, `reenter-qa-after-finalise.sh` counted every commit outside the work item's directory
  as a code change. A CHANGELOG entry or a standards page therefore cost a full QA cycle and a
  second PR review before `/finalise` could re-run (observation #44, task 202's run). The script
  now classifies the changed paths with `ci.docsOnly.patterns` through `ci-tree-equivalence.js`,
  the definition the docs-only CI rule and the 5c carry rule already use. It reads the configuration
  at `HEAD`, and documentation alone resumes at Step 7. A classifier that cannot run, a malformed
  configuration and `enabled: false` all count every path as code. This repository's patterns now
  include `CHANGELOG.md`.
- **A shell test suite fails when it calls an undefined command.** Previously such a call printed
  "command not found" and was skipped, and the suite stayed green. The new
  `shared/resources/undefined-command-guard.sh` records each miss through bash's
  `command_not_found_handle`, and every `*.test.sh` now sources it and fails on a miss.
  `tests/shell-suite-guard.test.js` keeps every tracked suite wired and registered in `npm test`.
  Wiring it in found an assertion in `tracker-access.test.sh` that had never run since task.56: it
  called helpers that suite never defined. It is fixed, and it fails when the stale banner wording
  returns.

## [v0.57.1] - 2026-10-14

### Changed

- **A release no longer commits to `main` (maintainers).** `scripts/release.sh` now runs in two
  halves. `--prepare --patch|--minor|--major` runs on `develop` (or a `hotfix/*` or `release/*`
  branch). It moves `[Unreleased]` to `[vX.Y.Z]`, refreshes the catalog and bundled references,
  commits `chore(release): vX.Y.Z`, pushes, and opens the `Release prep — vX.Y.Z` PR into `main`.
  After that PR merges, `--tag` on `main` reads the version from `CHANGELOG.md`, runs the same CI
  and local checks as before, and pushes the tag alone. It used to commit on `main` and push there.
  `main`'s required check runs on pull requests only, so each of those pushes went through on an
  admin bypass, and v0.57.0 printed `Bypassed rule violations for refs/heads/main`. `--tag` also
  refuses a stale catalog or bundle instead of committing a fix to `main`. A bare `--minor` now
  refuses and prints the two steps. The release test runs against an origin that refuses every
  push to `main`.

## [v0.57.0] - 2026-10-14

### Added

- **The setup wizard links your agents (task.209).** `setup-consumer.sh` shows a checkbox list of ten
  agents (↑/↓, space, enter) and makes the local links each ticked one needs to `AGENTS.md` and
  `.agents/skills/`, gitignored with anchored rules. Six of the ten need nothing and say so. It never
  replaces or deletes an existing file. `--link-agents claude,gemini` picks without the list, and
  `--links-only` runs just this step in a new clone or worktree. getting-started §1a now lists what
  each agent needs. An unknown agent name is refused before any step runs, and a run whose summary
  reports a failed step now exits 1 (it used to exit 0 after, for example, invalid hook JSON).

### Changed

- **Worktrees live inside the repo, under a configurable root (task.208).** A new
  `developBatch.worktreeRoot` key (default `.worktrees`) sets where worktrees go. `select-next.mjs
  --batch` takes it as `--worktree-root` and emits `<root>/batch-<slug>`. It used to emit
  `../tc-wt-<slug>`, beside the checkout, with a prefix left over from another project. The selector
  refuses a root with `..`, an absolute path, a control character, or a symlink that leads outside
  the repository. `develop-batch` now checks the root is gitignored
  before it creates a worktree (falling back to `.git/info/exclude` and saying so), and its stale
  check looks for `<root>/batch-*`. It used to look for `../wt-*`, which nothing ever created, so
  the check could never fire. `create-parallel-stories` and the parallel-story runbooks use
  `.worktrees/<name>`. **Upgrading:** add `/.worktrees/` to your `.gitignore`, and to any test
  runner or linter that does not read it.

- **Getting started now says how to link an agent to the skills (docs).** A consumer commits only
  `AGENTS.md` and `.agents/skills/`; each user creates gitignored links such as `CLAUDE.md -> AGENTS.md`
  and `.claude/skills -> ../.agents/skills`. The guide used to say Claude Code picks up `.agents/skills/`
  on its own, which it does not.

### Fixed

- **Root-wide searches and copies skip nested worktrees (task.208).** `qa-execute-snippets --copy`
  and `--copy-as` no longer copy linked worktrees found inside the source directory. Submodules
  and the copy root itself are still copied. The repo-wide `grep -r` and `find .` commands in
  `qa-traceability-mapper-prompt`, `test-co-location-enforcer` and `railway-postgres-crud` exclude
  `.worktrees/`. `test-co-location-enforcer`'s `__tests__` file search also had an unparenthesised
  `-o` that matched every `*.spec.ts` in the tree; it is now grouped.

- **The roadmap template's Change Log header matches the canonical one (docs).**
  `project-completion-roadmap.template.md` said `| Date | Version | Change | Author |`. Every other
  Change Log, and the `change-log.js` engine, uses `Description` for the third column. Nothing
  parsed the old name: the engine reads rows by position and accepts either header, so roadmaps
  already scaffolded keep working. A test now ties the template's header to the one the engine
  writes.

- **`setup-consumer.sh` could leave `.env` unignored.** The `.gitignore` helper checked for an
  existing rule by substring, so a `.gitignore` holding `!.env.example` (or `.env.local`) read as
  already ignoring `.env`, and the rule was never added. It now matches whole lines.

## [v0.56.0] - 2026-10-14

### Added

- **Develop pipelines take their answers and their speed up front (task.201).** `/develop-story`,
  `/develop-task` and `/develop-bug` accept `--defaults` (take every Phase 0d recommendation, ask
  nothing), `--base` / `--target` (and `--branch-model` for bugs), `--mode standard|lite|fast` and
  `--skip review,qa-depth,review-pr-depth`. Every answer resolves **flag → `skills-config.yaml`
  `develop:` policy → derived recommendation → ask**, in one tested engine
  (`shared/resources/pipeline-answers.js`); a flag that contradicts the epic's `branch_model`, Q1/Q2
  agreement or the answer already recorded is asked about, never applied. The 0f summary shows each
  answer's source, and the answers persist in the pipeline lock so a resume asks nothing already
  answered. `develop.skippable` defaults to empty; a skipped step writes the QA gate as `WAIVED` with
  reason and approver, never `PASS`, and a `FAIL` stays `FAIL`. Branch, PR, finalise, commit and
  tracker signals are never skippable. With no flags and no policy, behaviour is unchanged.
- **Step 2 reuses a review of the same revision.** Review reports now record `**reviewed_blob:**` —
  `git hash-object` of the document after the review's own edits (`record-reviewed-blob.js`, called by
  `review-task`, `review-story` and `review-bug`). Step 2 reuses a report exactly when the hash still
  matches, a same-day edit included; a report written before this change keeps the date rule.
- **Per-step timestamps.** Implementation reports gain a `Completed (UTC)` column in Pipeline Progress,
  stamped once by the Step Transition Protocol, so step timing can be measured instead of reconstructed
  from commits.
- **security-probe reaches a shell script that takes several arguments or flags (task 181, obs
  #189).** A sixth entry form, `--entry 'shell-argv:<path>' --argv '<JSON array>'`, runs a bash
  script with `cli:`'s template, verdict and record key — the case's input crosses as one argv
  element, exit status is the verdict — with every caller shell running the script under bash. An
  optional `--fixture-setup <path>` names a committed script that builds each (case, shell)
  directory first (the scratch git repository these scripts read); a setup that fails, or writes
  anywhere but its case directory, is `errored`, never a refusal, and never charged to the entry. A case's `fixture` is honoured as for `fence:`, with `fence:`'s `gh` checks over it
  (fixture text, `ghFreePath`), and the form takes the shell forms' `gh` handling. `--argv`'s refusal now names both forms that take it; `--fixture-setup` with any
  other form is exit 2, `bad-fixture-setup`. Proved against `reenter-qa-after-finalise.sh`
  (`shared/resources/tests/fixtures/shell-argv/`): `engages`, every case past its usage line. A
  multi-positional shell script leaves §5.1's by-hand list.
- **security-probe reaches a fenced bash block in a step doc (task 180, obs #261).** A fifth entry
  form, `--entry 'fence:<doc.md>#<heading>' --slot '<placeholder>'`, reads the doc on every run, takes
  the first ```` ```bash ```` block under the heading (headings are read outside fences), substitutes
  each case's input for the placeholder and runs it under bash and zsh. A hostile case must state the
  guard's refusal output (a non-empty stdout or stderr) in `expected` and is declined without one,
  because an exit status cannot tell a refusal from a shell that stopped on the input; a legitimate case is scored by exit status, and a
  script that does not parse (`<shell> -n`) is `errored`. A new optional case field, `fixture: {env, files}`, supplies what else the block reads. The
  slot is source substitution, as for the document's reader: a `$(…)` input runs, inside the case's
  sandbox directory; a write to an absolute path outside the sandbox is not observed (a stated limit).
  Without `--fake-gh`, a block, input or fixture that names `gh` is declined `needs-fake-gh` before it runs,
  and every `PATH` directory that holds `gh` is shadowed by a copy without it for each case. A guard shipped as Markdown — task.159's and task.167's, each probed through a
  hand-written wrapper under `.claude/state/` — is now probed by the engine, and the record names an
  entry that resolves in every checkout. Every document that routes a non-JS entry names the new form,
  held by a parity test.

### Changed

- **`review-task` and `review-story` resolve a tracker key through the shared §0a lookup** instead of
  their own `grep -rl "jira_key: …"` copies (task 178). The three sites now cite
  `develop-pipeline-step-0-resolve-and-prepare.md#key--document-lookup`, which each skill now ships:
  the lookup is anchored (`RAPP-70` no longer resolves `RAPP-702`'s document), quote-tolerant, drops
  artifacts such as `.request.` files, and HALTs on several matches instead of taking the first. A
  review that resolved a document only by prefix match now reports "no local document".
  `review-task`'s Jira-key branch also refuses a key that resolves to a non-task document.
  `tests/key-lookup-single-statement.test.js` fails when a canonical source other than §0a matches
  one of the lookup shapes in its fixture table — a grep-family command searching the `docs` tree for
  a tracker-key value, across flag spellings, quoted alternation, prose code spans and prefixed or
  globbed `docs` paths (files-without-match searches excluded). It is a tripwire, not a parser: its
  header lists the shapes it does not see. It also runs the Jira-key branch against a fixture under
  bash and zsh; the branch's three blocks run as one shell, and its check refuses unbound inputs.
- **`develop-next` and `develop-batch` dispatch with `--defaults`** instead of restating Phase 0d's
  answers in a prose directive — the restatement that drifted in bug.18. `develop-batch` passes
  `--defaults --base <baseBranch> --target <baseBranch>` and keeps its HALT for an integration branch.

- **`npm install` links the skill directories in a contributor checkout.** The `prepare` script now
  runs `scripts/link-skills.sh`, which creates the gitignored `.agents/skills -> ../skills` and
  `.claude/skills -> ../.agents/skills` links. It is skipped when `CI` is set, so CI's checkout keeps
  failing on any test that reaches `.agents/skills/…` from the repository root (obs #149). It never
  replaces an existing path and always exits 0. `CLAUDE.md` is now a symlink to `AGENTS.md` instead
  of a three-line `@AGENTS.md` import stub.

- **`create-branch` names a bug branch after the bug file.** A new **Bugfix** row,
  `bugfix/<bug-file-stem>` (e.g. `bugfix/task.110.bug.1.whitelist-admits-mutating-shapes`), covers the
  bug files `develop-bug` hands it. Without one, merged bug branches came out in three shapes (obs #304).
- **Nine prose rules from the 2026-10-09 observation review.** `develop`: scripted document edits
  use split/join or a replacer function, then assert a structural invariant (obs #292). `qa-fix` Step
  3.5: probe for the old behaviour's observable, not the text you edited (#293). `create-skill`: a
  sourced shell library avoids zsh special parameter names (#295). `review-task` check 21 and
  `review-story` check 17: field names a plan consumes are checked against the producer (#296).
  `review-pr`: a conformance `ref` names one location, and a bug identical on the PR base is
  `pre-existing` and stays out of the verdict, which `/qa-fix` then skips (#297, #271). `qa-task` /
  `qa-story`: runnable prose that gates on repository state is a boundary (#298). QA runs
  `/bin/bash -n` on changed scripts under macOS bash 3.2 (#265). `/finalise` saves the security
  agent's cases file, and its run record is numbered per DoD run (#299, #302). `create-pr` and the
  tracker card summary never carry a literal control-character escape (#233).
- **Step 4 checks the implementation report's links before its first commit**, as the three other
  report writers already did (obs #198).
- **A grant after a `not-converging` halt re-enters at 5b.** That halt fires before 5b, so the
  latest gate's fix never ran; re-entering at 5a re-raised the same HIGH and spent the grant.
  `grant-qa-cycles.sh` reads `halt_reason` before its restore drops it and prints `reenter_at`
  (obs #228).
- **The 5c PR review now rides `/finalise`'s acceptance commit, so a run pushes one commit fewer.**
  On `APPROVE` or `CONCERNS`, the develop pipelines stage the PR review report and commit nothing
  between 5c and `/finalise` 6a. On `CONCERNS`, a finding whose `ref` path matches
  `ci.docsOnly.patterns` may be fixed at 5c and staged too. Any other finding is still recorded and
  not fixed. Both steps are fenced blocks in `develop-pipeline-step-5-6-qa-loop.md`
  ("Carry the review into the acceptance commit"). 6a already commits the whole index. It now says
  so, and its message ends `; 5c review carried` when it carries anything beyond the acceptance
  artefacts and the registry. On tinker-city PR #981 the separate 5c commit cost a push and a full
  CI run (task.173).
- **`/finalise` 8a's fix commit and the PreCompact pause commit commit only their own paths.** A
  bare `git commit` in either swept the staged 5c set into the wrong commit. In 8a, the
  `--git-base` check then refused healthy work for "a file the record did not name". 8a is now a
  fenced block that commits `-- <touched>`, and the pause hook commits `-- <report>`. A pause between
  5c and 6a therefore leaves the 5c set staged, so the resume contract's working-tree probe now sets
  that set aside rather than halting on it. 8a's recovery hint is now a soft reset, because
  `--hard` would destroy the staged set.

### Fixed

- **`qa-results.js` keeps a nested Bug Reports tail and refuses two shapes it used to lose
  (task 184).** Three content-loss shapes that predate task 183, each identical on the base branch:
  a bold `**Bug Reports**` block nested in a `#### Bug Reports` block that runs past it now **keeps**
  its tail (it was carried by no block and deleted). A section directly under a marker-less change log
  whose last `Date` table above the section is not Date-first is now **refused** (`unbounded`,
  `structural-line:`), never relocated with quoted rows left in the log — this includes the
  `| Reviewer | Date |` shape task 183 relocated. And a carried bold block whose list continues past
  a label and a paragraph is now **refused** with a new `carried-tail:<line>` detail, where the list
  was deleted — unless another carried block already carries the list. The engine also holds the
  section it writes to the guard it applies to the section it replaces, so it never writes a document
  its next write would refuse: such a write is refused up front (`unplaceable`, with the guard's
  detail). Migration for any of these refusals: the Step 12 HALT names the line; move the section above
  `## Change Log` (or make the log Date-first), or put the list directly under its label, then re-run.
- **A refused QA re-entry says why, and an unreadable tree is no longer a clean one (task 182).**
  `reenter-qa-after-finalise.sh`'s `no-gate` refusal discarded `qa-cycle.sh`'s stderr, so a missing
  gate, an unnumbered gate and two gates claiming one cycle all printed one message, and the
  contract's "resolve the gate files first if the refusal names an ambiguity" could never fire. Both
  `qa-cycle.sh` calls' reason lines are now relayed above the refusal as `reenter-qa:` lines, and
  `no-gate` now routes back to the operator, never to step 7. Run from anywhere but `<doc-dir>`'s
  repository root, the script is now a usage error (exit 2) instead of a misleading refusal. A
  failing `git status` read as an empty, clean tree and could route a code fix to `/finalise` at
  step 7 through `no-code-moved`; it now refuses `git-unreadable`, whose route is back to the
  operator and never step 7. The `qa_reentry` lock field reaches the readers task.170 missed: the
  hooks doc states each loop field's writers (`qa_max_cycles` has two, `extra_cycles_granted` one),
  the resume detector reports a re-entry with its four sub-fields, and
  `qa-loop-lock-fields-parity.test.mjs` pins `qa_reentry` in its writer, its two readers and its four describers, and the `qa_phase` writer rule is stated once, in the pause reference's lock schema, which the hooks doc and both SKILL.md cite.

- **A QA re-review now closes the bug reports it verified (observation #21).** The bug lifecycle
  has QA move a fixed bug from Ready for QA to Closed or Reopened, and nothing did: task.180 ended with
  five verified bug reports still at Ready for QA. `status-history.js` gains `--set-status`, which sets
  the bug's status in frontmatter and its `**Status**` header line (keeping each one's style, skipping
  fenced examples) and appends the Status History row in one write, refusing a report that carries
  neither field. `qa-task` (Step 9b) and `qa-story` (Re-Review Context) call it for each bug whose
  finding the cycle verified.
- **The QA-loop escalation option "accept the gate and finalise" now runs Step 5c first (observation #21).**
  An escalated loop never reaches 5c, so no PR review report exists, and on a host with no review
  decision `/finalise` needs that report for its "PR approved" column. Option 2 of both HALT
  messages in `develop-pipeline-step-5-6-qa-loop.md` now names `/review-pr --effort medium --comment
  --no-code` before `/finalise`, with a note on why.
- **A not-converging QA halt now resumes at 5b, as the grant intends (observation #17).**
  `grant-qa-cycles.sh` chose the re-entry phase by comparing `halt_reason` to exactly
  `not-converging`, but the HALT writes it with detail appended (`not-converging: QA loop HIGH 1,1,1 at
  cycle 3 …`). Every real not-converging grant therefore re-entered at 5a, re-reviewing code whose
  fix had not run and spending the granted cycle — four of four re-entries on task.180. The script
  now reads the leading token (alone, or followed by `:` or a space); `grant-qa-cycles.test.sh` adds
  detailed reasons in both directions.
- **`/finalise` judges its own pull request, not the first one its document cites (task 175).**
  Step 3a read `pr_number:` and otherwise the first `PR #N` / `pull/N` in the document body; inside a
  pipeline the frontmatter has no `pr_number:` yet, so three runs judged a PR their document merely
  cited (task.146 → #472, task.147 → #207, task.166 → #505; observation #184). A new resolver,
  `shared/resources/resolve-pr-number.sh`, reads an explicit `--pr`, then the current branch's PR
  (through `pr-read.sh`), then the pipeline lock's `pr_url` when the lock is for this document, then
  frontmatter, and a body citation only when that PR's head branch is the current branch; with no
  source it exits 1 and prints no number. The AC and fix-evidence agents now take the number they
  are given, and Step 7.2 writes the resolved number instead of copying one from the body.
  `pr_read` also reports the PR's head branch (`PR_READ_HEAD_BRANCH`).

- **`develop-next` and `develop-batch` resume from evidence, not flags (task.188).** A merge is
  judged by the PR's state (`gh pr view --json state`), never by `gh pr merge`'s exit code, which also
  covers local follow-ups: a merge that landed before a network error no longer reads as failed, and a
  command that exits 0 on an unmerged PR halts instead of deleting its branch (obs #197).
  `develop-next`'s run state gains `prNumber`, `halted` and `haltKind` (develop-batch's meanings); a
  pipeline HALT is recorded, and Step 0.1 surfaces it and stops instead of routing to Step 3
  (obs #286, #195). Before routing, Step 0.1 in both skills reconciles `merged` from the PR state, and
  `develop-next` reconciles `ticked` from the roadmap row on `origin` — so a finished item is no longer
  re-merged or re-ticked (obs #180) — and a dispatched item whose document is not `accepted`
  re-dispatches Step 2 rather than halting at Step 3 (obs #9). An existing run-state file resumes
  unchanged.
- **`/finalise` runs the security probe when its read-only agent cannot (obs #10).** The DoD security
  agent is an Explore subagent, and the probe engine creates a sandbox and writes a run record. On
  task.201 the agent refused both and returned a zero-guard FAIL on a boundary that held (72
  executed, 0 reproduced). The agent now always returns `probe_command` (and `probe_cases` when it
  could not write the cases file); when the record is absent, `/finalise` runs the command and takes
  the count and probes from the record. A rebuilt probe carries no severity, so it halts rather than
  taking the low-severity path.
- **Handoff probes no longer hard-code one machine's observation workspace (obs #1).** A probe that
  read the observation log spelled out `/Users/<name>/.claude/projects/<encoded path>`, so on any
  other machine it read `unverifiable — command failed` because the path was wrong, not because the
  state had changed. Probes now write `{observation-workspace}`. `handoff-verify.mjs` resolves it once
  per run through the bundled `resolve-observation-workspace.sh`, substituting per token before the
  whitelist judges the line, and reports an unresolvable workspace with the resolver's own reason.
  This repository's `AGENTS.md` and handoff now name `skills/session-handoff/…`, which exists in every
  clone. The shipped skill keeps the consumer's `.agents/skills/…` path.

- **`/finalise`'s CI-reading-2 poll no longer publishes an unqualified `SUCCESS` on timeout.** When
  `MAX_WAIT` ran out, the poll printed the last sampled state. So a rollup that read `SUCCESS` but
  stayed below reading 1's check floor, or never settled, was accepted as green: the partial-rollup
  case the floor exists to refuse (obs #4). The final sample is now judged once after the loop, and a
  `SUCCESS` that still does not qualify is written `UNDECIDED`, which the reader HALTs on. Two poll
  cases, each mutation-proved, cover the HALT and the qualifying last sample.

- **`/finalise`'s CI-reading-2 check floor counts distinct checks.** Reading 1's `CI_CHECKS_1` and
  the 6c poll's `checks()` counted rollup entries. One check can be listed twice, so a head that
  listed it once could never reach the floor, and the poll ran out its whole `MAX_WAIT` (25 minutes)
  on a green head (PR #625). Both now use one query over distinct check names. A test runs that
  query through the poll on a rollup with a duplicated entry.
- **`develop-next` Step 3 gates a bug item on its own evidence.** The verify-green table keyed on
  `status: accepted` and a gate file, neither of which a bug has, so read literally it HALTed every
  `/develop-bug` item. New bug rows require `status: closed`, a DoD reading `✅ ACCEPTED` and a last
  verify verdict of `PASS`. `develop-batch` points at them instead of copying them.

- **Autonomous runs take Phase 0d's branch recommendation, not a hardcoded one (bug.18).** The
  `develop-next` and `develop-batch` directives named `develop` / `<baseBranch>` as the base and PR
  target, overriding the epic's integration branch that Phase 0d recommends for an
  `epic-integration` story. `develop-next`'s directive now defers to the recommendation and names no
  branch. `develop-batch`'s still names `<baseBranch>`, the base its worktree was cut from, but HALTs
  the item if Phase 0d finds an integration branch. A guard test enforces both rules.
  `select-next.mjs --batch` excludes `epic-integration` stories with a logged reason, because a batch
  worktree is cut from and rebased onto the base branch, and names any story whose epic it cannot
  find in `lint.warnings`. `/develop-next` runs the excluded stories instead.

- **`registry-tick` no longer reports a rejected row as missing, and a registry can keep its document
  path in its own column (bug 19).** A task registry with a plain-text title and the path in a
  `Document` column had every row rejected by the shared parser, and `registry-tick` reported
  each as `no-row`, so `/finalise` never ticked it. `parseRegistry` now reads a
  `Document`/`Doc`/`Path`/`File` column when the title carries no link, so the tick and
  `develop-next`'s registry frontier both see those rows. A path there must name a work item inside
  the repository: an absolute path, a backslash, a control character or a path outside the repo
  root makes the row malformed. A title link that leaves the repository is now malformed too. A row the parser still rejects now answers `row-malformed`, with
  the parser's reason and line, and `--annotate` never writes a note into the document column.

- **`set-qa-phase.sh` and `set-waiting-on.sh` stop when a paused run on this branch has no lock.**
  After a compaction, the summary carried the pre-pause lock state, the session never ran `--restore`,
  and both helpers no-oped silently until Step 7 (task.185). They now exit 1 naming
  `advance-pipeline-lock.sh --restore` when a halt snapshot or pause claim records the current branch.
  The new read-only `advance-pipeline-lock.sh --paused-here` answers that question once for both. A
  snapshot for another branch, a finished run, stays a silent no-op (obs #275).
- **GitHub bodies no longer lose a quoted control-character escape.** GitHub stores `\u0000` as
  `\^@` and `\u001f` as `\^_`. `tracker-issue.js`, `tracker-comment.js` (GitHub only) and `create-pr`
  now send each `\u0000`–`\u001f` escape as `U+00XX` through the new `github-body-text.js`, and say
  how many they rewrote (obs #303).
- **Route 2c (gate the last fix) fires when the last gate raised no MEDIUM.** "Strictly falling"
  had no room to fall at 0, so a PASS gate with only LOW fixes escalated by construction (task.173
  cycle 9: MEDIUM `0, 0, 0`; task.143: `1, 1, 0`) (obs #300).
- **`tracker-comment.js` reads its marker back after a post that errored.** A comment that landed
  while the response was lost now reports `posted` with `confirmedBy: "read-back"`; one still absent
  reports `unverifiable` with `writeAttempted: true` (obs #217).
- **`create-task --from-observation` no longer seeds `description: "1."`.** A leading list marker is
  skipped, a description under 20 characters is refused for the skill to ask, and the seeded title
  is the bare name (obs #291).
- **`qa-story` re-checks the read-back before posting**, as `qa-task` does. The block test now pins
  the verdict block's property, not a count of mentions, which had forbidden the guard (obs #288).
- **CI fails, rather than skips, when a tool a suite probes for is missing**
  (`tests/ci-tool-skips.test.js`, obs #301).
- **A path containing a control character is never documentation.** `isDocsPath`
  (`ci-tree-equivalence.js`, task.172) accepted a path with an embedded NUL. The 5c classify block
  hands it a `ref` read from the PR review report, and under zsh a NUL survives `read` while `git`
  sees the argument cut at it. Under the default patterns, `src/a.js<NUL>.md` was therefore cleared
  as doc-only for a tracked code file. The stage block's exact-match check still refused the carry.
  Any character from U+0000 to U+001F, or U+007F, now reads the path as code, which is the
  fail-safe answer (task.173 DoD run 3).
- **The 5c classifier reads a review `ref` as one literal file, never as a git pathspec.** Under the
  default patterns, `:!*.md` passed `isDocsPath` and git resolved it to every non-markdown file. A
  glob or a directory widened one ref in the same way. Every git call in the 5c classify and stage
  blocks is now `--literal-pathspecs`, and a ref clears only when `git ls-files` names exactly that
  path (task.173 QA cycle 8).
- **A path through any spelling of `.git` is never documentation.** `isDocsPath` accepted
  `docs/.git/hooks/pre-commit`, as well as git's own look-alike spellings (`.GIT`, a zero-width
  character, a trailing dot, the NTFS short name `git~1`). The 5c classifier was already safe,
  because git refuses to track such a path, but the predicate itself is now right as well. Found by
  task.173 DoD run 4.
- **CI installs zsh.** The suites that run documented shell blocks run each one under bash and zsh,
  and they silently dropped the zsh variant on the Linux runner, so a zsh-only regression passed CI.
  The test workflow now installs zsh beside the awk variants (task.173 QA cycle 10, CR10-3).

## [v0.55.0] - 2026-10-07

### Fixed

- **The develop-* Step 8 push check works on a Bitbucket remote.** Two Step 8 reads went through
  `gh` only. On Bitbucket, `verify-push-state.sh --pr N` failed check 5 with "could not read PR
  head" on a correct, fully pushed run, and the `BASE_BRANCH` bind halted on "no PR on this branch"
  for a branch that had one. Both now read the PR through the new `shared/resources/pr-read.sh`,
  which branches on `VCS`. GitHub still uses `gh`. Bitbucket uses the REST API: `source.commit.hash`
  is compared by prefix, because it is 12 characters in some responses, and the base comes from
  `destination.branch.name`. Bodies are parsed with `json.loads(strict=False)`, because PR
  descriptions can contain raw control characters. On Bitbucket a missing credential, or an HTTP
  401, 403 or 404, is a named failure that includes the HTTP status, never a skip. Bitbucket
  answers an unauthenticated read of a private repository with 404, so a skip would pass silently.
  With no `--pr`, Step 8 finds the branch's one open PR. If there is none, or more than one, it
  fails and says how many it found. Step 8 now also binds `PR_NUMBER` from the same read, so
  check 5 compares the PR head on both forges instead of being skipped when the caller left it
  unbound.
- **Step 8 passes `--pr` correctly under zsh.** The block passed `${PR_NUMBER:+--pr "$PR_NUMBER"}`
  to `verify-push-state.sh`. zsh does not split that into words, so the script received one
  argument, `--pr 7`, and exited 2 with "unknown argument" on any zsh run that set `PR_NUMBER`. It
  now passes an argument array. The Step 8 checklist tests now run check 5 under both bash and zsh.

## [v0.54.0] - 2026-10-07

### Changed

- **Step 5c runs `/review-pr --no-code` — the conformance lens only.** `/qa-story` and `/qa-task`
  already run the code reviewer over the same diff every cycle with `code_review_blocking=true`, so
  5c's code lens was a second review of that diff costing a subagent per run. The develop-story and
  develop-task 5c invocations now pass `--no-code` in standard and lite mode, and the verdict comes
  from conformance findings alone. A work item that opted out with `code_review_blocking: false`
  stays opted out, rather than having its code findings reach a `REQUEST CHANGES` path at 5c. The
  report's Code Review Findings section reads "Skipped (`--no-code`)." rather than "None.".

### Fixed

- **`/review-pr` can audit a merged Bitbucket PR.** Step 6 checks finding anchors against the PR
  head, and its only route to a head whose branch was deleted was GitHub's `pull/<n>/head` — Bitbucket
  keeps no such ref, so the review stopped with `bad-rev`. The new `scripts/resolve-head-rev.sh` tries
  `origin/<head-branch>`, `pull/<n>/head`, a Bitbucket fork's branch, the Bitbucket source commit
  (reachable after a merge-commit merge), and for a squash merge the merge commit, which the report
  names as a weaker check. With no route it exits 1 naming each one tried. Step 1b binds the
  Bitbucket inputs (`SOURCE_HASH`, `MERGE_HASH`, `FORK_URL`), and Step 4 detects a Bitbucket
  cross-fork PR. Tested against real repositories served over `file://`, under bash and zsh.
- **`/qa-fix` no longer re-reads an old `REQUEST CHANGES` PR review as open work.** The findings
  ingester took the highest-numbered `*.pr-review.*.md` on every call, so after Step 5c's review
  had been fixed, every later QA cycle re-fed its HIGH findings. `/review-pr` now records the gate
  it read as `reviewed_gate:` in its machine-readable block, and the new
  `shared/resources/pr-review-current.js` (bundled into `qa-fix`) hands the ingester a report only
  while no newer gate exists. Reports without the key are treated as before. qa-fix's Step 1b
  fallback now reads the selected report too (it read none), and its `gate=` / `pr_review=`
  pipeline args are documented.
- **`/review-pr` Step 8 posts from a fresh shell.** The `--comment` block called
  `tracker_call_with_retry` and read `$REPORT_FILE`, `$INLINE_FILE` and `BB_CURL_AUTH`, none of
  which it loaded or bound, so run as written it printed "PR comment failed — non-blocking". Each
  Step 8/9 block now sources and re-binds what it uses, and a test runs the summary block in a
  fresh bash and zsh shell against a stub `gh` (obs #294).

## [v0.53.0] - 2026-10-07

### Added

- **`/review-task` and `/review-story` check the plan shapes that passed review and failed later
  (task.187).** review-task Step 3 gains checks 15–20 and review-story Step 4 their twins 11–16:
  a removed literal still pinned by a test (obs #203); another writer inside a region a plan
  replaces whole (obs #242); an identity key over a shell command string specified as a pattern,
  not a shell-word parse (obs #252); a new test file the project's runner never reaches (obs #255);
  a changed resume rule with no list of the reconstruction states it must hold in (obs #264); a
  hand-written site list with no search behind it (obs #129). Each check is worded for any
  consumer project and records "not applicable" where its artefact does not exist. review-task
  Step 6 check 2 asks for a control case when behavioural evidence re-runs its own example (obs
  #176, #285); check 4 adds a behaviour fix that lands in prose no test executes (obs #258) and a
  criterion whose test cannot run on CI's platform (obs #279), under their own lead-in; Step 7 rates
  an exemption to a refuse-by-default guard at least Medium and asks for a differential oracle (obs
  #269). review-story Step 5 gains the same testing items, check 10 "Acceptance Criteria
  Classification" (citing review-task check 4 and finalise's AC prompt, which review-story now
  bundles) and check 11 for guard exemptions. `tests/review-plan-shape-checks.test.js` holds every
  rule's presence at both sites, and `tests/test-runner-reach.test.js` fails when a tracked test
  file is reached by no `npm test` entry (bundled `references/` copies excluded).

- **`/review-pr` has an end-to-end eval suite (task.185).** Four scenarios under
  `evals/review-pr/` run the skill against a hermetic sandbox and check what it writes: a clean PR
  is approved and its report lands at `task.901.pr-review.1.…md`; a directory holding `.1.` and
  `.3.` gets `.4.`; an unanchored PR writes no file; and an off-by-one the trail calls tested is not
  approved. `npm run eval:review-pr` (replay, now part of `eval:all`) proves the plumbing on every
  push; `npm run eval:review-pr:cli` runs each scenario N times live and reports a pass rate. The
  shared harness gains what a GitHub-facing skill needs, each opt-in by a new `scenario.json` field
  so existing scenarios run unchanged: a `setup` hook run before any driver (its returned `PATH` is
  prefixed), `cliArgs` for the claude-cli driver, `liveAssertions`, `EVAL_TIMEOUT_MS`, a
  `noFileMatching` assertion, a `git-sandbox` `dir` option, `evals/shared/repeat.mjs`, and a fake
  `gh` (`evals/shared/lib/fake-gh.mjs`) that serves reads from fixtures, logs every call, refuses
  everything that is not a served read (an allow-list, so an unmodelled write spelling fails
  closed) and reports a fixture gap as `unhandled` — so "never posts without asking" is an
  assertion. The claude-cli driver's error now carries `claude`'s stdout, where `Credit balance is
  too low` was hiding behind an unrelated stderr warning. `repeat.mjs` owns the pass-rate exit status: 0 met, 1 below, 2 usage, and 3
  **could not run**. The verdict is positive: the runner reports a failed run with `EVAL_FAIL_EXIT`
  only when assertions ran and failed. Anything else is could-not-run and is never counted as a pass
  or a failed run: a skip (no `claude`), a driver error (no credit, a crash), a setup error or an
  unknown `DRIVER`. `live.minPass` is a count out of 5, scaled to the run count.

- **A code fix after a `/finalise` DoD-gaps halt is gated before acceptance (task.170,
  observation #235).** The documented resume of a Step 7 halt restored the lock at 7 and re-ran
  `/finalise` over a head no QA gate had read, and the obvious backward move —
  `advance-pipeline-lock.sh 5` on a step-7 lock — was a silent no-op. A new resume case in
  `develop-pipeline-resume-contract.md` (**Re-entry after a finalise DoD-gaps halt**) and its one
  writer, `reenter-qa-after-finalise.sh` (bundled into `develop-task` and `develop-story`), re-enter
  the QA loop at step 5 / `qa_phase: 5a` when the newest DoD file reads `❌ GAPS` and code moved past
  the newest gate's `head:` — measured as committed history, which is what the re-entered review
  reads. A document-only fix is refused and resumes at 7 as before; an uncommitted tracked fix is
  refused as `uncommitted-fix` (commit and re-run, never step 7); untracked files are named, never
  counted. The script refuses before any write (eight named reasons, each with its route stated once
  in the contract and held equal to the script by
  `evals/shared/tests/reenter-qa-refusals-parity.test.mjs`), sets
  `qa_max_cycles = max(existing, base + 2)` (an absent budget counts as the loop's 5), and records
  `qa_reentry` on the lock — the one optional new field, whose `report_entries` lets a resume tell
  the halted run's APPROVE from the re-entered cycle's. `advance-pipeline-lock.sh` stays monotonic. Both `SKILL.md` Phase 0b blocks offer
  "Re-enter QA at 5a"; finalise's gap report and the step-7 halt message name the rule. No consumer
  migration.

- **`/review-pr` starts from the work item: a Jira key or URL, or a GitHub issue (task.176).**
  `target` now also accepts `RAPP-702`, a Jira `/browse/` URL, a board URL carrying
  `?selectedIssue=`, a Jira Cloud `…/issues/KEY` URL, a GitHub `/issues/N` URL and `#N`, and
  resolves the card to its PR: the work-item document, its `pr_number:`, a PR on its branch stem,
  then a key search or closing PR, then (for a Jira key) the input as a branch. `resolved_via` names
  the route. A key match in a PR title or description is only ever a candidate — it is listed, never
  auto-picked. An epic key halts ("pass a story or task key"); several PRs ask, or halt with the list
  when non-interactive.
  - New pure parser `skills/review-pr/scripts/parse-target.sh`, tested under bash and zsh. The
    host picks the platform before any path arm, so Jira Cloud's `/issues/KEY` is never read as a
    GitHub issue; a github.com path is read by position, so an owner or repo named `pull` or `issues`
    parses; `…/pull/12/files` now binds PR 12 (it bound `files`); a malformed URL, or a target
    holding a control character (a newline would forge an output line), is refused with a reason
    instead of being treated as a branch name.
  - Per-kind host check: a PR URL for another host than the git remote — or, on github.com and
    bitbucket.org, another `owner/repo` — halts, naming both; a remote whose host is an SSH alias only
    warns about the host but still halts on another `owner/repo`; a Jira URL on another host than
    `JIRA_URL` (environment or `.env`) warns, and says so when `JIRA_URL` is unset; a GitHub issue URL
    for another host or repo than origin halts.
  - **Stricter key → document lookup in the develop pipelines.** `develop-pipeline-step-0-resolve-and-prepare.md`
    §0a now has one shared lookup — anchored, quote-tolerant, excluding `.request.`, finalise's
    `sprint-review-summary.md` and every other artifact kind, and halting (exit 1) on several matches. It replaces a prefix grep that resolved
    `RAPP-70` to `RAPP-702`'s document and matched no quoted `jira_key`. A `/develop-story` or
    `/develop-task` run that only resolved by prefix now halts with "No local document found";
    pass the file path or fix the key. Also fixes §0a's GitHub-issue URL extraction, which used a
    lookbehind `grep -E` does not support and so always fell back to "the last number in the input".

- **Context-pressure trigger: recommend a continuation handoff before the context fills
  (task.157).** The model cannot see its own context usage; Claude Code gives it only to the status
  line. A status-line wrapper now records `context_window.used_percentage` per session, and a
  `UserPromptSubmit` hook turns a fresh reading into one short note: past 60% recommend
  `session-handoff` continue mode at the next natural boundary, past 75% recommend it now (repeated
  every 5 prompts). Opt-in, user-level, every repository:
  `sh ~/.agents/skills/session-handoff/references/context-pressure-install.sh` (`--dry-run`,
  `--uninstall`, `--settings`).
  - The installer dedupes by identity, never wraps twice, keeps sibling `statusLine` keys, writes
    atomically with a `.bak`, refuses malformed JSON untouched, and unwraps to the exact original.
  - Every hook and recorder path exits 0 and prints nothing on failure: a stale, missing or corrupt
    reading produces no note rather than a guessed one. Thresholds and freshness are env-tunable
    (`CONTEXT_PRESSURE_SOFT`, `_FIRM`, `_REPEAT`, `_MAX_AGE_MIN`, `_STATE_DIR`).
  - Engine `shared/resources/context-pressure.mjs`, wrapper `context-pressure-statusline.sh`,
    installer `context-pressure-install.sh`; bundled into `session-handoff`.

- **`/session-handoff` gains a `continue` mode: hand one piece of in-flight work to a fresh context
  (task.156).** It writes a short continuation file — goal, a measured state table, the one next
  step, what was done, decisions taken, approaches **ruled out**, the files that matter, open
  questions — and prints a paste-ready prompt that makes the new session re-measure the file with
  the existing, **unchanged** `handoff-verify.mjs` before trusting any of it.
  - New `scripts/continuation.mjs` decides the path and builds the prompt, and writes nothing. On a
    `feature/task.N.slug` branch whose directory exists the file goes beside the task as
    `task.N.handoff.{k}.slug.md` (`{k}` parsed base 10); on `feature/story.E.S.slug` beside the story
    under the PRD root (`--prd-root`, else `prd.prdShardedLocation`, else `docs/prd`); otherwise
    `.agents/handoffs/{date}-{slug}.md`. The verifier is resolved — its own sibling first, then the
    repo and user-level installs — and when none exists the prompt says to verify by hand rather than
    dropping the step.
  - New `assets/continuation.template.md`. Its figure forms were each run through the verifier: a
    targeted test uses a `pass N` figure because `exit 0` confirms a pattern that matches no test,
    and a clean tree is `git diff --quiet HEAD` → `exit 0` because a `clean` figure reads `stale`.
  - `docs/standards/file-naming.md` registers the `handoff` artifact for tasks and stories. The
    hard-coded artifact lists in finalise's `isWorkItemDocument` and tracker-reconcile's
    `workItemDocFor` now exclude it, and a new guard in `tests/work-item-artifact-naming.test.js` calls
    both readers with every segment the standard registers. It also found tracker-reconcile missing
    `pr-review`, so a PR review report sorting first in its directory could take the Change Log row
    meant for the task. Fixed.

- **`/wireloom` turns an existing HTML screen into a wireframe (obs #245).** A new section, "Working
  from an existing UI", covers the case where the source of truth is a page rather than a brief.
  The agent transcribes the page and derives nothing. It drops decoration (`aria-hidden`, `alt=""`),
  copies text verbatim, draws one state per block (a hidden sheet or tab pane gets its own block
  over the full base screen), and captions the source file and viewport width.
  - **Wireloom does not wrap text: the window grows to its widest line.** So copy is split at about
    42 characters, and a carousel is drawn as its first card plus "1 of N". Otherwise a 393 px phone
    screen renders as a desktop-width window.
  - Format knowledge lives in one profile per format under `references/html-formats/`. The first is
    `rbt-hifi.md`, for the Rebirth hi-fi phone screens. It has a class-to-primitive table for the
    `s5-*` vocabulary, a pill-to-`status` mapping read from the theme's colours, a sprite-to-named-icon
    map, and two worked examples, one of them with a sheet.
  - Two new tests. Every profile's examples must parse. The profile table in `SKILL.md` and the
    directory must list the same files, so a profile can't exist without being loaded, or be listed
    without existing.
  - **Every wireframe now ends up in a Markdown file.** A converted page gets
    `<page>.wireframe.md` and `<page>.wireframe[.N].svg` beside it, made from
    `assets/wireframe.template.md`. The document holds frontmatter (`type: wireframe`, `source`,
    `source_sha256`, `profile`, `viewport`, `wireloom`), one section per state, and conversion notes:
    what was dropped, the judgement calls, and anything the profile doesn't map yet. A brief with no
    story or task to go in goes to `docs/wireframes/{slug}.wireframe.md`.
  - New `wireloom.js status <page>` reports whether the page's document exists and was made from
    the page as it is now. Its reasons are `new`, `fresh`, `stale` and `unrecorded`, all exit 0.
    A re-run skips pages that are `fresh`. A document with no recorded hash is `unrecorded`, never
    `fresh`, and only the frontmatter is read. It needs no renderer package.

- **A docs-only tail no longer waits for a full CI run at the pipeline's four CI waits (task 172).**
  Behaviour change on upgrade, on by default: when a head's CI is still `PENDING` (or empty) and
  every file changed since a green first-parent ancestor is documentation, the reading is satisfied
  and recorded as `SUCCESS (tree-equivalent to <sha12>)`, never plain `SUCCESS`. Opt out with
  `ci.docsOnly.enabled: false`; narrow `ci.docsOnly.patterns` or set `ci.docsOnly.checkCommand` if
  your markdown is executable or a docs-path workflow can go red.
  - One engine, `shared/resources/ci-tree-equivalence.js`, called at `/finalise` readings 1 and 2
    (the 6c poll gains an optional `TREE_EQ=` field), `/develop-next` Step 3 and `/develop-batch`
    Step 3. It exits 0 for `tree-equivalent` and for nothing else, so no "no" can round up to green.
  - The ancestor must be green on its **own** checks (not "any run on the branch"); zero checks is
    never green; a `403` on Bitbucket is `unverifiable`; a rename out of code into docs counts as a
    code change; the walk is bounded at 20 first-parent commits.
  - `ci.docsOnly.{enabled,patterns,checkCommand,checkTimeoutSeconds,settleSeconds}` documented in
    `docs/reference/configuration.md`.
    Write `patterns` as a block list and spell it `**/*.md`: the YAML subset reads an inline `[..]`
    as a string (rejected, exit 2), and `*.md` does not cross `/`. This repository narrows to
    `docs/**` with `checkCommand: npm run ci:fast && npm run eval:all`.
  - Two helpers moved out so the engine does not bundle a QA or a PR-comment module into three more
    skills: `shared/resources/glob-match.js` (from `qa-diminishing-returns.js`) and
    `shared/resources/bb-auth.js` (from `pr-inline-comment.js`). Both keep their exports.
  - Residual, accepted: a workflow triggered only by docs paths (a link checker) never ran on a
    green ancestor that touched none of them, and `checkCommand` cannot reproduce URL reachability.
  - QA cycle 1 closed three ways around the fail-closed property before release: a change to
    `skills-config.yaml` in the delta is never docs (a commit could widen the patterns that judged its
    own diff); an ancestor whose only checks were skipped is not green; a path a matcher would normalise
    into `docs/**` (a backslash or leading-space name) is code. `/finalise`'s canonical PR comment
    now carries the `(tree-equivalent to <sha>)` suffix on reading 2 as well as reading 1.
  - QA cycle 2 (refute pass) closed eight more: a nearer red docs-only ancestor now stops the walk; an
    ancestor with any skipped or neutral check is not green; `--head` must be the checked-out `HEAD`;
    unknown `ci.docsOnly` keys are a usage error; a submodule pointer is code and
    `diff.ignoreSubmodules` cannot hide it; the commit-status read paginates; `checkCommand` is bounded by
    the new `ci.docsOnly.checkTimeoutSeconds` (default 1500); the new prose blocks fail loudly on an unbound
    input (`${VAR:?}`, and `${VAR?}` for the Step 7 comment); an empty option value is a usage error; the
    repository root is resolved before the config is read.
  - QA cycle 3 (safety re-probe) closed eight more: the configuration is read from the commit judged, not
    the working tree, and is one strict schema (a `ci` that is not a block mapping, a near-miss key such as
    `docs-only`, and a YAML block-scalar `checkCommand` are usage errors instead of silent defaults or a
    vacuous check); an ancestor must have settled (new `ci.docsOnly.settleSeconds`, default 300) before its
    green counts; a Bitbucket `next` link is followed only on the Bitbucket API, so the credential cannot
    leave it; a large `--json` record is no longer truncated through a pipe (`process.exitCode`, and the
    `changed` list is capped at 200 with a `changedCount`); the gitlink marker is rejected before any
    pattern; the one-shot rollup reads in develop-next and develop-batch print their value; the 6c poll
    turns the rule off when `jq` is missing. Accepted and documented: a nearer ancestor that is still
    `PENDING` is walked past, and `checkCommand` runs in the foreground, so it must fit the tool timeout.
  - QA cycle 4 closed two more: `code-changed` is reported only when no nearer ancestor was walked past
    undecided (otherwise `no-green-ancestor`, which the 6c poll re-asks; before, the settle window turned a
    five-minute delay into a permanent loss of the rule for that poll); and a `skills-config.yaml` that has
    content but parses to no mapping, or is committed as a symlink or submodule, is a usage error (exit 2)
    instead of the defaults, so an opt-out held in a link's target is no longer ignored.
  - QA cycle 5 closed three more, all in reading `skills-config.yaml`: a leading BOM no longer defeats the
    parse when a key precedes `ci`; the parse must now account for every content row (a mis-indented or
    duplicated row, or a key under `ci` other than `docsOnly`, is exit 2 instead of a silently ignored
    opt-out); and the git mode check and the read are anchored to the same place, so
    `--workspace-root <subdirectory>` still sees a root opt-out.
  - QA cycle 6 corrected the row-count check cycle 5 added: it counted the whole file and over-counted every
    list-of-maps element, so a valid `skills-config.yaml` holding `developBatch.resources` or
    `retrospective.identities` was refused with exit 2 (the rule failed closed, but was lost for those
    consumers), and one over-count could hide a dropped row elsewhere. The check now covers the `ci` block
    only, whose rows count exactly; a document marker with a trailing comment is a marker.
  - The DoD security gate closed four more, all in the engine since its first version. `checkCommand` now runs
    as the leader of its own process group and the whole group is killed when it ends or times out (the timeout
    used to kill only `sh -c`, leaving `npm run ci:fast && …` running and holding the caller's stderr open).
    The check is not run over uncommitted code (`unverifiable`, which a poll re-asks); uncommitted
    documentation is allowed, because `/finalise` reading 1 runs with its own DoD summary and report edits
    uncommitted. The glob matcher is no longer a regular expression: `*a` repeated or `**/` repeated took
    seconds to minutes against a non-matching path, and the new matcher costs tokens times path length
    whatever the pattern, with the same answers as the old one on 20,000 differential cases. A changed path
    with a `.`, `..` or empty segment (`docs/../src/a.js`) is never documentation.

- **`/wireloom`: UI wireframes as text, rendered to SVG.** Adapted from
  [StardockCorp/Wireloom](https://github.com/StardockCorp/Wireloom) (MIT, © Brad Wardell). The
  skill writes a ```` ```wireloom ```` block, checks it, and embeds a co-located SVG beside the
  source, because GitHub cannot render the fenced block.
  - `skills/wireloom/scripts/wireloom.js` is the CLI the npm package lacks. `check` reports parse
    errors at the **document's** line numbers. `render` writes one SVG per block, and writes
    nothing if any block fails. `ensure` finds the package in this order: `WIRELOOM_MODULE`, the
    project's `node_modules`, then a user cache. If all three miss, it runs a one-off
    `npm install wireloom@0.7.0` into that cache. It never changes the consumer's `package.json`.
  - `references/grammar.md` is upstream's `AGENTS.md` brought up to v0.7.0. Upstream stops at
    v0.5.2. Four of upstream's examples did not parse and are fixed here; two of them were
    "canonical" mobile patterns that combine `navbar` with `header`, which the parser rejects. A
    test parses every example, with a floor on how many it must find.
  - `wireloom@0.7.0` is a pinned devDependency, so the suite runs hermetically.
  - **`markdown-wireframe` is folded in and removed.** Its brief-driven guidance survives as
    `wireloom`'s "Working from a brief" section: derive the layout from the brief, stay
    low-fidelity, use mobile structure, check against the brief, and agree the wireframe before
    implementation. Its Stitch code-generation stage is dropped; it never named a Stitch tool. The
    YAML outline it produced is replaced by a validated Wireloom block and a rendered SVG.
  - `create-story` §5.4.6 and `review-story` §6.6 now call `wireloom` and declare it in
    `invokes:`. Before, they called `markdown-wireframe` without declaring it, so a profile install
    could ship them without it. The story task they add is "Implement the UI to match the
    wireframe", no longer the Stitch task. `review-story` also runs `check` on any embedded
    ```` ```wireloom ```` block. It still accepts an existing YAML outline as a wireframe.

- **The two hand-written reference pages are pinned to the skills they describe (task 142, obs #159).**
  - `tests/reference-doc-skill-pinning.test.js` fails when a `docs/reference/commands.md` row
    names a slash command with no `skills/<name>/SKILL.md`, when a row's first cell advertises a
    `--flag` that skill's `SKILL.md` never mentions, or when `docs/reference/activation-phrases.md`
    names a skill that does not exist. Rows that name no command must match a named
    `NON_SKILL_ROWS` list exactly, in both directions. Each group has a floor, so an extractor that
    stops matching fails rather than passing on nothing.
  - Its first run found one real defect: `/session-handoff --read` advertised a flag the skill
    never documents (read mode is asked for by intent). The row now describes read mode.
  - Its own cost is pinned too: resolving the whole corpus spawns no process, opens no connection,
    and reads each `SKILL.md` once — two spy-based tests, each mutation-proven.
  - What it does not pin, stated in its header: whether a row *describes* the skill correctly —
    the `qa-next` story→function drift that motivated it was prose, and no assertion sees prose.
    The reverse direction (every skill appears in both pages) stays
    `tests/skill-doc-coverage.test.js`.

- **A Change Log row that disappears between two revisions is reported (task 133, obs #137).**
  - `change-log.js` gains `rowsDropped(prev, next)` and `--check-append-only --file <doc> --against
    <rev> [--json]`: exit 1 `rows-dropped` lists each row `<rev>` carried that the file no longer
    does; `ok` and `new-document` exit 0; an unresolvable revision is usage (2), never
    `new-document`. Rows match on date + description, so a legacy-marker migration and a reorder
    are not losses; counted as a multiset.
  - The 5c conformance lens (`pr-conformance-prompt.md` § C. TRAIL) runs it against the PR's
    merge-base. Recovery for a flagged row: `git show <good-commit>:<doc>`.
  - Why not a guard in the writer: at `fdba78d9` a hand repair dropped six of task.130's rows, and
    `upsertChangeLog` keeps all six on that same shape. A writer-side guard could never have
    fired. A September sweep also finds 16 in-place rewrites of a `qa-fix` row, against the
    spec's "never rewritten".

- **A validator of a pipeline-written document is probed by execution, and one no sink fits is a
  recorded decision rather than a hand-overruled FAIL (task 131).**
  - `security-input-corpus.mjs` gains a `markdown-structure` sink: 9 hostile implementation reports,
    each a valid report with one defect so it trips one `report-lint` problem code, and 6
    legitimate ones (fenced examples, CRLF, the optional section, an untemplated heading).
  - `security-probe.mjs` gains `--args-json '[…]'` (JS entry form only; `bad-args` otherwise),
    appending fixed arguments after every case's input, recorded as `args`; and its JS runner now
    reads a returned own `ok === false` as a refusal. Before it, every report `lintReport` refused
    scored `accepted`. `lintReport` through the new sink now scores `engages` (15 of 15, 1.6 s).
  - `boundary:` in the finalise security schema is `true | false | internal`. `internal` needs an
    `internal_reason`, renders in finalise Step 3d as an explicit skip (a FAIL without the reason),
    and is unavailable once a sink models the shape. Rule: `probe-boundary-rule.md`. Motivating
    case: task.124 DoD § Step 5, where the agent FAILed `lintReport` on the zero-guard and the
    operator overruled it by hand.

- **A call-site list in a task or story is measured at review, not trusted (task 129, obs #120).**
  - `shared/resources/call-sites.js` is the one collector of engine invocations in shipped source —
    `tracker-comment`, `stakeholder-summary-cli`, `gh-stage`, `jira-stage`, `tracker-issue` — with a
    CLI (`--engine <name> [--root <dir>] [--json]`). Its outcomes are one table, `REASONS`: `ok` / `empty`
    (exit 0), `no-roots` (1, not a skills source tree), `usage` (2), `unreadable` (3), `internal-error`
    (4), `output-closed` (5, EPIPE). An explicit `--root` is measured as given, so an exported earlier tree can be measured wherever
    it sits; `node "$VAR"` sites are found on a stated best-effort rule.
  - `comment-slot-coverage.test.mjs` now imports it instead of carrying its own copy; its populations
    are unchanged (24 tracker-comment, 12 stakeholder-summary-cli sites).
  - review-task gains Step 3 check 14 and review-story Step 4 check 10 ("Call-site population"): run
    the collector and flag every site the document does not name, and any count that disagrees, as
    Important. Both pre-pass Agent C prompts return a `population_diff`; create-task 3.5 has the
    authoring twin. `tests/review-call-site-population-check.test.js` holds all five sites.

- **Bundler citation form, per-skill closure count, and a pre-commit that refuses an untracked
  generated copy (task 126).**
  - **A citation copies one file.** A reference to an `.md` target carrying a `#fragment`, or
    written inside `<!-- cite: … -->`, now copies that document alone and follows nothing it names.
    That holds in both spellings: `shared/resources/X.md#section`, and the `references/X.md#section`
    form the bundler rewrites skill files into. A bare mention stays a dependency (the file and its
    closure), and so does any cite of a script. A cited copy's mentions of files the skill does not
    ship become upstream URLs, not `references/` paths to nothing.
  - **The fragment is no longer part of the file name.** One parser, `parse_shared_refs` in
    `quick_validate.py`, now serves validation, the packager and discovery. Before, all three read
    the `#fragment` into the file name, so `validate:all` failed on a fragment reference and the
    bundler warned that its source was missing.
  - **Every bundle run reports each skill's closure.** The status line reads
    `closure M (±K vs committed)`. `±K` is a net difference, read from `HEAD` with one
    `git ls-tree` per run.
  - **The three task.116 pointers now cite the autonomous-defaults document.** The pointers are in
    `qa-fix`, `review-task` and `review-story`. Their closures drop 37→21, 45→27 and 46→29, and the
    51 copies nothing now reaches are deleted.
  - **`.githooks/pre-commit` refuses an untracked generated copy.** A generated `references/` copy (one with a
    `shared/resources/` source) left untracked in the tree now exits 1, where it used to warn and let `bundle:check` fail in CI a
    push later. `BUNDLE_PRECOMMIT_WARN=1` restores the warning.
  - Rule: `create-skill` § "Cite or depend", and AGENTS.md § Shared Resources.

### Changed

- **The 2026-10-06 observation review lands 48 prose rules across the pipeline skills.** Each one
  closes an observed failure. They are grouped here by where they act:
  - **QA (`qa-task`, `qa-story`, `qa-fix`).** A success criterion with no test is verified against
    `file:line` in the code, never against the checkbox, and is classified the way `/finalise` will
    classify it. A boundary with zero probes executed is a QA finding, not a `reasoned` pass.
    Provenance checks the work item's scope before calling a finding pre-existing. A promoted
    finding's severity is lowered only with a measured check. Mutation proofs wait for the diff
    reviewer to return. The cycle-2 refute pass now probes resource bounds. qa-task Step 13
    re-checks the read-back before posting. qa-story's gate path is the story directory. qa-fix
    writes one Change Log row per fix cycle and gains probes for writer idempotency, input classes
    and new refusals over a shared input (obs #183, 194, 210, 212, 224, 226, 231, 236, 237, 238,
    248, 249, 254, 266, 267, 276).
  - **`/finalise` and its DoD prompts.** "Each/every" criteria are checked member by member. A
    wall-clock figure must record its load and be measured on the head commit. A 5c pr-review
    report fills the PR-approved column when the host requires no reviews. A zero-probe FAIL lists
    only the remedies that clear the guard. The DoD section lands above the change-log markers. The
    tree-equivalence call is backgrounded. Indented gap checkboxes are counted. Repository-state
    refusals and assertion-backing test doubles are boundaries. Probe fixtures carry a colliding
    sibling, and carried-over cases files are re-checked (obs #209, 212, 221, 223, 229, 232, 253,
    259, 262, 268, 276).
  - **Develop pipeline (`develop-pipeline-*` step docs, `develop-next`, `develop-batch`).** Any
    yield to a background job is a wait. The fast gate runs backgrounded when it can outlive the
    tool timeout. A first-time HIGH (`0, 0, 1`) no longer trips the convergence check. The pre-5c
    commit is gated on the read-back in one block. A still-valid gate resumes at 5b. A step-5 lock
    resumes at 5, never 6. Subagent budgets are armed at dispatch. Step 2 does not duplicate the
    review skill's tracker comment. This cycle's bug reports are staged with the gate.
    Orchestrators take the option Phase 0b marks Recommended (obs #171, 183, 187, 193, 195, 227,
    246, 247, 250, 260, 270, 277).
  - **`mutation-proving.md`.** A run that printed nothing is `not-run`. A new vacuity shape covers an
    absence asserted after a wait. `git stash pop` is not tied to its own push. A covered count
    assertion does not establish idempotency. A prose-to-code fix is proved at unit level (obs
    #192, 214, 225, 237, 274).
  - **Authoring (`create-skill`, `create-task`, `create-bug-report`, docs).** The shared-literal
    rule sentence now survives bundling. Executed-prose tests bind only declared names.
    Derived-value comparisons guard on non-empty. Adapted third-party material is pinned and
    executed. Behavioural evidence needs a control case. The docs commit belongs on `develop`. A
    cross-repository blocker is free text, never `task.N`. traps.md covers `NODE_TEST_CONTEXT`, the
    eval recipes cover clean-fixture claims, and file-naming.md lists general-bug artifacts (obs
    #175, 176, 185, 188, 202, 240, 243, 244, 251, 256, 272, 273).

- **`/wireloom` is now `/wireframe`.** The skill directory moved to `skills/wireframe/` and its
  `name:` changed; `create-story` and `review-story` now invoke `wireframe`. The Wireloom DSL keeps
  its name: the ```` ```wireloom ```` fence, the `wireloom` npm package, `WIRELOOM_MODULE` and the
  renderer cache path are unchanged, so existing wireframes still check and render. The CLI is now
  `scripts/wireframe.js` (was `scripts/wireloom.js`), with the same commands. Consumers re-install
  the skill and use `/wireframe`; `.agents/skills/wireloom/` is not removed for them.

- **A measured non-functional criterion has a defined path through review and finalise (task 166,
  obs #206, obs #222).** finalise's AC prompt let two kinds of criterion pass without a per-PR test,
  so a runtime, size or count bound failed by rule even when the measurement met it (task.164 AC7).
  `finalise-dod-ac-prompt.md` § Step 3 now names a third kind, the **measured criterion**: `PASS`
  needs a stated bound, a measurement meeting it, and the command that produced it, cited from a
  committed artifact; an unbounded criterion is not a measured criterion, and fails unless a per-PR
  test holds it; and a bound a per-PR test could assert is a behaviour criterion. The Execution rule no longer restates the count. `review-task` Step 6
  check 4 classifies each success criterion the way finalise will and raises **Important** for a
  non-functional criterion held by neither a planned test nor a measured bound (the bound rule in `review-task` Step 6 check 4), a behaviour criterion with no
  planned test, and a criterion that can only be met after merge. Pinned by
  `shared/resources/tests/finalise-dod-ac-kinds.test.mjs` (which also covers obs #204's untested
  documentation kind and both bundled copies) and `tests/review-task-measured-criterion.test.js`.

- **The QA Testing Results section has one writer, one place, and refuses to stack (task 155, obs #178).**
  `qa-task` Step 12 and `qa-story` Step 12 item 3 said "replace the section whole" and named no tool,
  so every run hand-wrote the edit — and a hand-written replace whose two boundaries come from two
  independent searches stacked four copies on task.145 and left three in task.65. Both now write
  through `shared/resources/qa-results.js` (`findQaResults` / `upsertQaResults`), which reuses
  `change-log.js`'s fence, inline-code and frontmatter guards rather than a second scanner. A write
  returns `replaced`, `relocated` (one section found inside the change-log block is moved out),
  `created`, or refuses with `multiple` / `bad-section` and writes nothing; the Step 12 call halts on
  a refusal instead of falling back to a hand edit. A heading counts when its text **begins**
  `QA Testing Results`, so suffixed copies (`— Cycle 2 (re-review)`) are seen. A section ends before
  the change-log block, so a replace can never delete `<!-- change-log-start -->`, and a `---`
  separator after it survives. A section found between a change-log heading and its table — inside
  any marker block, current or legacy, or under a marker-less `## Change Log` — is relocated rather than
  replaced in place, so the log's rows are not taken with it (the residual shapes — REL-007, REL-008's
  two row-dropping layouts, setext headings — are recorded in the task's Deferred Work). A section
  string is refused (`bad-section`) when it carries an unclosed fence or, scanned **ignoring fences**,
  any line that reads as a change-log marker, an H1/H2 or a Change Log heading — so a fenced
  `## Example` or a bash `# comment` in the rendered section is refused too, a deliberate trade that
  never deletes; and any write that would not read back as exactly one section is refused
  (`unplaceable`). Before a
  replace or relocate, the text it would remove is scanned **ignoring fences**, and the write is
  refused (`unbounded`) if that text carries a change-log marker, an H1/H2 or a Change Log heading —
  one stray fence in a section can no longer widen a write over the log. Two blocks other writers put inside this section are carried whole through every replace —
  `### Bug Reports` (`create-bug-report`) and `### Deferred Work` (the develop pipelines' route-2/2b
  exit) — with `####` groups and tables, several blocks folded into one; a render that brings its own
  copy of either is refused. Every other subsection is QA's own and is replaced whole. A trailing HTML
  comment block before the next section is kept as a separator. Known residuals are recorded in the task's Deferred Work — among them
  one accepted deletion path (a bold `**Deferred Work**` label written inside the section is not
  carried; the fix is to pin that record outside the section, in a follow-up task), a list under a
  non-standard label, and duplicate-only shapes (nested carried blocks, comment peels).
  **One visible change:** a new section lands immediately before the
  change-log block (else before `## Progress Tracking` / `## Dev Agent Record`), so a document that
  placed it elsewhere is unchanged until QA next *creates* one there — an existing single section is
  replaced where it stands. task.65's two stale copies are removed; `tests/qa-results-corpus.test.js`
  fails when any tracked document carries two, or one inside the change-log block, and
  `tests/qa-results-step12-wiring.test.js` executes both skills' Step 12 block from a consumer-shaped
  checkout.

- **A QA gate records the commit it judged, and the next cycle scopes from that commit (task 135, obs #136).**
  - **Breaking: gates are `schema: 2`.** `qa-task`, `qa-story` and `qa-gate` write `head:` (from
    `git rev-parse HEAD` at review time) and `updated:` (from `date -u`, never typed). Schema-1
    gates stay valid and are not backfilled; they read as "no head". A consumer whose own tooling
    accepts only `schema: 1` adds `2`.
  - Cycle 3+ of the QA loop scopes to `git diff --name-only <head>..HEAD`, not
    `git log --since=<updated:>`. A gate with no head runs the cycle unscoped and says so; a head
    this checkout lacks, or one off the branch, is a HALT naming the cause. The block is stated once
    in `qa-re-review-scope.md` and is byte-identical in both skills' Step 3b.
  - `qa-task` Phase 0's re-review trigger counts source commits since the head
    (`git rev-list --count`) and measures document edits from the commit that wrote the gate. A
    gate with no head always re-reviews.
  - The 5c conformance lens gains two trail rows: a gate whose `updated:` precedes its head's
    author time, and a gate whose `head:` does not resolve or is not an ancestor of the PR head.
    § D's `updated:` row, which is about the work document, is unchanged.
  - The trigger counts every change outside the task's own directory — committed, uncommitted or
    untracked — and the scope block refuses cycle 3+ when `SAFETY_REPROBE` is not bound in its
    shell, so a security FAIL can never narrow the next cycle. Both blocks bind the latest gate
    themselves: every fenced block is its own shell.
  - `gate-head-freshness.test.mjs` holds only rules a branch rewrite cannot break — format, and
    author time when the head resolves. `develop-batch` rebases open PRs and `mergeStrategy` allows
    squash, so existence and ancestry are checked in the loop and at 5c instead.
  - Why: on task.130 four gates carried local time labelled `Z`, up to three hours in the future,
    so cycle 4's `--since` matched nothing, and gate 7 predated the commit it reviewed. New tests:
    `qa-scope-from-head.test.mjs` (the scope and trigger blocks executed under bash and zsh) and
    `gate-head-freshness.test.mjs` (every schema-2 gate in `docs/`). `qa-fix`'s gate template is
    schema 2 too.

- **`change-log.js#fencedRanges` detects fences in CRLF documents (task 131).** `(.*)$` could not
  match the `\r` a CRLF line keeps after `split("\n")`, so no fence was ever found: `report-lint`
  refused a clean CRLF report that quoted one in a fence and accepted a CRLF report whose required
  section existed only inside a fence. Found by the new `markdown-structure` probe.

- **The QA read-back requires this cycle's links; the current gate and path containment each have
  one definition (task 158).** Three residues from task.149. `qa-read-back.js` now halts when the
  document does not link the gate and QA report `qa-cycle.sh --path` names for the current cycle;
  before, a cycle-2 document still linking `gate.1`/`qa.1` read clean because every link
  resolved. `doc-links.js` `checkDocument` returns the additive `resolved[]` it already computed.
  Every current-cycle gate lookup in the QA skills and the develop-pipeline step docs —
  `qa-task`/`qa-story` Phase 0 and Step 13b, the QA loop's latest gate, the resume contract's
  cycle reconstruction (which now halts on gate files with no usable number instead of resuming
  at cycle 1), Step 7's completion comment — now asks `qa-cycle.sh`, so a zero-padded `gate.02` is found (Step 13b read `BLOCKING_COUNT` 0 on a gate
  with a HIGH entry) and two files claiming one cycle stop the block instead of the first being
  taken. `grant-qa-cycles.sh` takes its base cycle from the same helper — its private sed kept a
  zero-padded `08` and died with `value too great for base`. The helper is now bundled into the
  develop-* skills and, through the grant script, the review-* skills; `tests/qa-cycle.test.js`
  fails on a `find`/`ls` gate selection left in the QA skills or the step docs, and on a
  gate-number derivation in any shipped shell helper but `qa-cycle.sh`. `security-probe.mjs` `--entry` and `--fake-gh` use the shared `isWithin`, so a
  `..name` directory inside the repository is no longer refused (the root itself still is);
  `doc-links.js` exports the one CommonJS `isWithin`, and a parity test holds it to the ESM one in
  `qa-execute-snippets.mjs`.

### Fixed

- **Load-sensitive file budgets no longer block a release.** Three test files each asserted a
  hardcoded 10 s whole-file wall-clock budget. Inside `release.sh`'s full local run on a busy machine
  two of them took 10–47 s (7–10 s alone) and stopped v0.53.0 four times while CI was green on the
  same commit. `spawn-budget.mjs` gains `fileBudgetMs(prefix)` — default 20 s, tunable through
  `{PREFIX}_FILE_BUDGET_MS` > `TEST_FILE_BUDGET_MS` — and all three files use it; a test now fails
  on a reintroduced literal. When CI is certified green for the commit, `release.sh` runs its local
  gate with `TEST_FILE_BUDGET_MS=600000`, since CI already enforced the budgets; `--skip-ci-check`
  keeps the normal ones.

- **Code-review findings anchor to source lines, and every anchor is checked (task.194).** On
  `/review-pr 594` the shared code reviewer reported all six findings at patch-file line numbers
  (`slugify.js:77` for an 11-line file), and nothing downstream noticed. `code-review-prompt.md` now
  defines `file_line` as the line in the PR-head version of the file, never a line in the patch, and
  adds `line_text` (that line's trimmed text); `pr-conformance-prompt.md` states the same rule for a
  `path:line` `ref`. A new engine, `shared/resources/finding-anchors.js`, classifies each anchor as
  `ok`, `unchecked-text`, `no-line`, `no-such-file`, `out-of-range` or `text-mismatch` (exit 1 on
  any of the last three; `--rev` reads the reviewed tree through git, relative to `--root`, and a rev that names no commit
  exits 2 `bad-rev` — as a `--root` that is not a directory exits 2 `bad-root` — rather than blaming
  every finding; the working-tree reader refuses a
  symlink that leaves the root; `--annotate` writes `anchor_check` onto each finding). `/review-pr`, `/review-code`, `/qa-task` and `/qa-story` run it
  before rendering: a malformed anchor renders with `⚠️ unverified anchor` and is never dropped, never
  posted inline, never edited by `/review-code --fix`, and enters `top_issues[]` only as
  `(location unverified: …)`. `/review-pr`'s machine-readable block gains `anchor_check` beside
  each `ref`. `evals/shared/tests/finding-anchors-callers.test.mjs` fails when a skill that
  dispatches the reviewer does not run the checker.

- **`npm run bundle` refreshes a stale `.json` copy, and fails when it leaves a copy alone
  (obs #199).** A `.json` copy carries no provenance banner, so the write gate accepted it only
  when it equalled the *current* source; the moment the source changed, every copy of it was
  refused as "not bundler output", and the run printed a buried `SKIPPED` line under a ✅ and
  exited 0. Only `bundle:check` failed, a CI round later (task.152, and again on 2026-10-06). The
  gate now also accepts a headerless copy equal to any earlier committed version of its source
  (read from git history), so the next bundle refreshes it. A copy the gate still refuses (an
  authored file at a shared name, a symlink, a `.json` that matches no version) now fails the run
  with ❌ and names the remedy `--check` would give. The pre-commit hook no longer dies on that
  exit before undoing the copies its own run wrote. Four new tests, each red with its half of the
  fix reverted.

- **JSON is piped to `jq` with `printf '%s'`, and `create-pr` cannot open a duplicate Bitbucket PR
  (obs #284).** Under zsh and dash (Ubuntu's `/bin/sh`), `echo` expands backslash escapes, so the
  `\n` inside a JSON string becomes a raw newline and `jq` rejects the response. `create-pr` read
  `PR_URL=$(echo "$PR_RESPONSE" | jq …)`, which under zsh came back empty for a PR that had been
  created (rebirth-wallet PR #586), and its next instruction, "report and halt", invited a retry
  that would open a second PR. All 48 `echo "$VAR" | jq` sites in executed Markdown (9 files:
  `create-pr`, `create-issue`, `develop-next`, `qa-fix`, `qa-story`, `qa-task`, `review-task`,
  and two shared step docs) now use `printf '%s'`. `create-pr` Step 6 treats an empty `PR_URL` as
  an unknown outcome and looks for an open PR from the branch before reporting failure. New
  `tests/json-echo-to-jq.test.js` shows the premise under zsh and dash and fails on the shape in
  any fenced block; it goes red with one site reverted. Shell scripts are out of scope: they run
  under `bash`, whose `echo` leaves backslashes alone.

- **The pre-commit hook checks formatting (obs #283).** CI's first step is `npm run format:check`,
  and nothing local ran it, so a missed `prettier --write` cost a full CI round trip (PR #581, run
  37460534870). `.githooks/pre-commit` now checks the staged content of every staged file with
  Prettier, using the same `.gitignore` and `.prettierignore` as the CLI, and refuses the commit
  naming each file and the `prettier --write` that fixes it. It reads the index, not the working
  tree, because the index is what the commit carries. It runs before the bundling gate, which exits
  early for most commits. With no Prettier installed it warns and lets the commit through. Six new
  cases in `tests/pre-commit-hook.test.js`; four go red with the check removed.

- **`ci-tree-equivalence` tests no longer flake on teardown (obs #282).** Every `git commit` in a
  test fixture spawned a detached `git maintenance run --auto`. CR3-7's 4000-file commit sits right
  at the `gc.auto` estimate (27 objects in `objects/17` against a threshold of 27), so on some runs
  the child repacked `.git` while `rmSync` was deleting it, and the test failed with `ENOTEMPTY`
  after every assertion had passed (CI run 37456203403; reproduced locally with a trace). The
  fixture's git calls now pass `maintenance.auto=false` and `gc.auto=0`, `cleanup` retries a
  transient failure, and a new test traces a fixture commit and fails if any maintenance or gc
  child starts. That test goes red with the two settings removed.

- **`/wireframe` draws a hidden tab pane, and says which rule wins (obs #281).** `SKILL.md` said an
  inactive tab pane is a further block; the Rebirth hi-fi profile said to draw one only when asked.
  Both came in the same commit, so the same page could give two different documents. The profile
  now draws each hidden `.s5-pane` as its own block, like a sheet. `SKILL.md` § "Working from an
  existing UI" now states the precedence: a profile decides how markup maps to Wireloom, the
  general rules decide what gets drawn, and a profile row that contradicts a rule is a defect. The
  profile gains rows for `.s5-mobileRow`, a standalone `p.s5-meta`, `.s5-qrPanel`, `s5-cta`
  variants and a lone `s5-cta` outside `.s5-onbBody`, plus a third worked example
  (`parent/add-your-teen.html`, with its tab pane).

- **`advance-pipeline-lock.sh --skill` says when a paused pipeline has lost its lock (obs #280).**
  A PreCompact pause or a HALT snapshots the lock and removes it. A sub-skill that ran after that
  (task.186: `/finalise`, resumed past a compaction) advanced nothing and exited 0 silently, the same
  as a standalone run, so Steps 7–8 ran with no lock and the Stop hook guarded nothing. It still
  exits 0, but when a halt snapshot or an orphaned `.pausing.*` claim is on disk it names
  `--restore <doc-dir>` on stderr. A standalone run with neither stays silent, and `--complete` is
  unchanged.
- **The eval runner and `repeat.mjs` no longer score a run that judged nothing (task.186).** A
  `setup` hook or driver promise that never settled emptied the event loop and the runner exited 0
  — a pass. The runner now sets exit 1 first and reaches 0 only from its final line. An assertion
  `fn` it does not know is refused before the sandbox, the setup or the driver, and `repeat.mjs`
  refuses it, and a scenario with no assertions at all, as a usage error (2) before any run; the
  known names live in one table, `evals/shared/lib/assertion-dispatch.mjs`, which the runner
  dispatches through. `repeat.mjs`'s opt-in codes moved from 3/4/5 to
  `EVAL_SKIP_EXIT=73`, `EVAL_DRIVER_ERROR_EXIT=74` and `EVAL_FAIL_EXIT=75`, out of the range
  Node uses for its own fatal errors (5 is a fatal V8 error); a caller that sets them itself is
  unaffected. Under a live driver the fake `gh` without `jq` now skips the scenario (could-not-run under
  `repeat.mjs`) instead of failing it, and a timed-out `claude` names `ETIMEDOUT` and the signal.
- **The fake `gh` closes its remaining gaps (task.186).** Every refusal is logged with
  `refusal: "write"` or `"not-a-served-read"`; `--version` / `version` are answered only as the
  whole command (`gh version issue close 5` exited 0); `api` with `-R`/`--repo` is refused, as
  real `gh api` rejects it; a requested `--json` field the fixture lacks is `unhandled` and
  named; fixture lookup reads own keys only (`pr diff constructor` served `Object`).
- **`/review-pr --inline` and `/review-code` list existing inline comments with GET (task.186).**
  `pr-inline-comment.js` passed `-f per_page=100` to `gh api` without a method, and `gh api`
  sends POST once any parameter is added. The listing now passes `-X GET`.
- **Six skills number co-located reports highest + 1, through one helper (task.186, obs #272).**
  `qa-planning` (`risk`, `test-design`), `review-bug`, `review-epic`, `review-task` and
  `finalise` (`dod`) said `{n}` "starts at 1 and increments", which a directory holding `.1.`
  and `.3.` reads as a second `.3.`. Each now runs `next_numbered`, added to
  `shared/resources/newest-numbered.sh` beside `newest_numbered`, and `/review-pr` Step 7 moved
  to it from `skills/review-pr/scripts/next-report-number.sh`, which is removed.

- **`/review-pr`'s report number is computed, not counted (task.185, observation #272).** Step 7
  said `{n}` "starts at 1 and increments on re-review" — neither max + 1 nor count + 1 — and no code
  computed it, so a directory holding `.pr-review.1.` and `.pr-review.3.` let a count overwrite
  `.3.`. Step 7 now runs `skills/review-pr/scripts/next-report-number.sh`, which prints the highest
  existing `{n}` plus 1 (base 10, depth 1, other artifact kinds ignored); its tests run Step 7's own
  call line under bash and zsh, and a count + 1 mutant turns six of them red.

- **`qa-results.js` no longer deletes a setext section headed by paragraph text, and keeps
  Version-first logs and grouped bug lists (task 183).** Closes three of task.171's five Deferred
  Work items and defers two (CR-7, CR2-4).
  The setext check now leans toward refusal: a line over an `=`/`-` underline is a heading candidate
  unless it is certainly not paragraph text. So `#538 Notes`, an autolink, inline `<b>`, an HTML
  type-7 line, a code span and an ordered item not starting at 1 are now **refused** with a
  `structural-line:` detail; before, each one's section was deleted on replace. Also **newly refused**:
  a misplaced section inside, or directly under the heading of, a change log whose `Date` column is
  not first (`| Version | Date | … |`).
  Before, a relocate deleted that log's rows. The two task.171 CR-7 false refusals (a `---` after a
  list continuation line or an HTML comment's closing line) stay refused: inferring their context
  line by line deleted real sections in QA, so CR-7 is deferred. A bold `**Bug Reports**` / `**Deferred Work**` block now keeps its `####` groups and
  every bug list grouped directly under a sub-label; a stale QA list after it is still carried (a duplicate,
  never a deletion — CR2-4 deferred). The corpus write survey now skips documents that never name the section.

- **The QA loop's Deferred Work record has one home, and `qa-results.js` closes task.155's residuals
  (task 171).** Routes 2 and 2b recorded carried finding ids "under **Deferred Work**" with no heading
  or position, so a record could land inside `## QA Testing Results`, where the next Step 12 replace
  deleted it (task.155 REL-030). `develop-pipeline-step-5-6-qa-loop.md` now states the home once — a
  `## Deferred Work` H2 before the change-log block, never inside the QA section — with a worked
  example `tests/deferred-work-placement.test.js` executes against three QA writes. The engine now
  carries a `####` block only to its own level (REL-025), bold `**Bug Reports**` / `**Deferred Work**`
  labels — a sub-label over a list stays in the block — and the singular `Bug Report` (REL-027), a
  nested carried block once (REL-028), and a folded block's heading as a bold line, folding only when
  the fold reads back as one block (CR-4); it writes every seam in the document's own line ending, and
  peels the same separators from a CRLF document as from its LF twin (CRLF), and relocates a
  section stranded between a `## Change Log` heading and its marker block (CR-5). **New refusals**,
  each returned with a `detail` naming the rule — both Step 12 halts print it: a section inside or
  directly under a change log whose span holds a dated log row (REL-007/008), a setext H1/H2 in a span or a render (fence-blind, as the H1/H2 check is — fenced YAML
  over `---` is refused, the trade a fenced `# comment` already makes), and a render that ends in an HTML comment (`trailing-comment`, which closes REL-024). Under a change log, every data row of a Date-headed
  table counts, ISO-dated or not. `detail` is a new
  field; callers reading only `reason` are unaffected. task.118's accidental setext underline was
  repaired. A write survey in `tests/qa-results-corpus.test.js` holds the tracked corpus at 0 false
  refusals, 0 deletions and 0 non-idempotent writes, measuring deletions with its own line scan rather
  than the engine's spans. `create-bug-report` task mode now checks for the
  `### Bug Reports` heading it writes and appends to a list already open under any form a tracked
  document carries — `##`, `###`, `####` or bold — instead of opening a second (obs #240).

- **The QA loop's re-review trigger, cycle-3+ scope and safety carve-out fail toward review on
  malformed input (task.168).** Six follow-ups task.135 left advisory, each with an executed test
  under bash and zsh and a mutation proof:
  - **The trigger validates the gate's head (CR4-1).** `qa-task` Phase 0 step 3 counted
    `git rev-list <head>..HEAD`, so a hand-typed `head: HEAD`, or a head ahead of the checkout,
    counted 0 on every run and a PASS gate skipped review whatever landed after it. A head that is
    not a 40-hex commit and an ancestor of `HEAD` now re-reviews, and says why.
  - **File names are literal in the scoped patch (CR4-2).** The cycle-3+ diff passed its file list
    as pathspecs, so a root-level file named `:x` was pathspec magic and left the scope. It now runs
    `git --literal-pathspecs diff`.
  - **Clause 1 of `SAFETY_REPROBE` has one definition (CR3-4).** The awk probe moved byte-for-byte
    into the bundled `qa-safety-clause1.sh` (`qa-task`, `qa-story`), called by Phase 0 step 5 and
    again by each Step 3b preamble, where a computed `true` now overrides a bound `false`. Before,
    Step 3b trusted the value an agent had typed, and narrowed after a security FAIL when it was
    `false`.
  - **An uncommitted fix HALTs every re-review arm (CR3-7).** The scope reads committed history, so a
    fix still in the working tree was triggered for and then reviewed as absent — on the scoped
    cycle-3+ arm, cycle 2, the safety re-probe and a schema-1 gate alike. A tracked change outside the
    work item's own directory (`$WORK_ITEM_DIR`, bound by each preamble) now HALTs, naming the paths;
    an untracked file only warns, because develop-pipeline Step 4 restores held out-of-scope files
    into the tree for the whole QA loop. Gate files that carry no cycle number now HALT Phase 0 steps
    2 and 5 instead of reading as a first review. The develop QA loop's bounded fast-gate retry now commits its red
    attempt without pushing (it used to commit nothing), so the next review reads that attempt from
    committed history instead of HALTing on it.
  - **A `qa-cycle.sh` refusal is a HALT, not "no gate" (5c CR-1).** Phase 0 steps 2 and 5 rebound
    `LATEST_GATE` with `--path gate 2>/dev/null` and ignored the exit status, so two files claiming
    one cycle read as a first review and step 5 reported `SAFETY_REPROBE=false`. Both now use step
    1's two-call pattern and keep the helper's stderr.
  - **The freshness test reads `head:` as the shell does (5c CR-2).** `field()` stripped quotes
    before trimming, so `head: 'abc'  ` read `abc'` there and `abc` in the QA blocks.

- **The develop loop's fast-gate precondition no longer HALTs a correct project under a silent npm
  log level (task 167, obs #213).** It read the script listing `npm run` prints, which npm treats as
  log output, so `loglevel=silent` hid it. That happened through a project `.npmrc`, or through
  `npm run -s`, which exports `npm_config_loglevel=silent` to every child. The project was then halted
  with "does not define" for a script it defines. The listing call now passes `--loglevel=notice`,
  which overrides both. `evals/shared/tests/fast-gate-precondition.test.mjs` gains three cases per
  shell: silent env with the script defined (no HALT), silent env without it (still HALTs), and a
  silent `.npmrc` with it defined (no HALT). `runCheck` takes optional `env` and `npmrc`.
  `tests/executable-instructions.test.js` now reads past npm flags after `npm run` (`npmRunScript`),
  so the new flag is not mistaken for a script name.
- **`/review-pr` resolves four targets it used to get wrong (task 177).**
  - A URL pasted without its scheme (`github.com/o/r/pull/12`, `acme.atlassian.net/browse/RAPP-702`,
    `bitbucket.org/ws/r/pull-requests/7`) parses as its `https://` form instead of becoming a branch
    name. Only a known platform host in the first segment counts (port stripped, case folded). A
    self-hosted URL keeps its `https://`: any guess at an unknown dotted segment reads a real branch
    convention as a host (`v2.0/browse/x`, `jane.doe/fix/issues/123`), so those stay branches.
  - `JIRA_URL="https://acme.atlassian.net" # prod` (or `JIRA_URL= https://… # prod`) in `.env` no longer warns that a Jira URL on that
    same host "differs from JIRA_URL": Step 0b now takes the inside of the first quote pair, or strips
    an unquoted ` #…` comment.
  - A repository with no `docs/` can be reviewed from a card. A new Step 1a docs guard binds
    `DOC_FILE=""` and skips the §0a lookup, whose HALT on a missing `docs/` still applies to the
    develop pipelines. Rung 1 continues at rung 4; Step 2 continues at rung 5/6.
  - Step 2 rung 2 is the §0a lookup with `KEY_FIELD=pr_number`, so it resolves the work item, not an
    artifact. A review of PR 290 used to anchor on `bug.3.dod.1…md`. Two work items sharing a
    `pr_number` now HALT as ambiguous instead of the rung returning several files.

- **`qa-task`'s QA report template is one fenced block again.** Its outer fence used three backticks
  and contained three-backtick blocks, so the first inner block closed it: the template's second half
  read as live markdown (the link checker flagged its `./task.{id}.bug.{N}.{name}.md` placeholder), and
  the executed-prose engine took the template's `{Commands used}` placeholder for a runnable bash block
  while misreading the real "check the report's links" block after it. The outer fence is now four
  backticks.

- **Reviewer times in the pipeline record are measured, not recalled (obs #230).** The §Subagents
  table in `develop-pipeline-autonomous-defaults.md` asked for `dispatched HH:MM → returned HH:MM`
  without saying how to read them, and task.133's QA reports carried composed times hours off the
  real ones. Every time in that record now comes from `date -u` read in a tool call, a duration from
  the completion notice's `duration_ms`, or is written `(not measured)`; `killed at N minutes` is the
  difference of two measured readings. `qa-task` and `qa-story` point their Review Methodology
  section at the rule. (Parts 1–2 of obs #230 — gate `updated:` from the clock — shipped in task 135.)

- **The QA skills' Step 3b temp file works more than once on macOS (obs #181).** `qa-task` and
  `qa-story` bound `DIFF_FILE=$(mktemp /tmp/qa-code-review-XXXXXX.diff)`. BSD `mktemp` randomises
  only a trailing run of X's, so it created that literal file once and failed on every later run,
  leaving `DIFF_FILE` empty — no patch on the whole-branch arm, a HALT blaming the pathspec on the
  scoped arm. GNU reads the `.diff` as an implied suffix, so Linux CI never saw it; the literal file
  had been in `/tmp` since 2026-09-26 when task.135's cycle-3 dogfood hit it. The template is now
  `"${TMPDIR:-/tmp}/qa-code-review.XXXXXX"`. `mktemp-template-portable.test.mjs` runs the shipped
  line twice under bash and zsh, and sweeps every shipped skill, script and shared resource for a
  template with anything after its X's (`-t` forms are portable and pass).

- **`--restore` refuses a candidate whose directory holds a control character (bug 17, #529).**
  - `advance-pipeline-lock.sh` `choose_candidate()` read `task_or_story_directory` through
    `$(jq -r …)`, which does not copy the JSON string exactly. zsh keeps an embedded NUL, and
    `canon()`'s `cd` truncates at it. Both shells strip a trailing newline. So `<doc>\u0000x` under
    zsh and `<doc>\n` under **either** shell read back as `<doc>` and passed the provenance
    check.
  - A `jq` test on the JSON value now refuses any U+0000–U+001F or U+007F before the shell reads
    it. The candidate is skipped by name and is never chosen or consumed. The same change covers
    `--restore --which` and `grant-qa-cycles.sh`'s never-lower guard, which read the same
    selection.
  - `advance-pipeline-lock.test.sh` adds five cases per shell. Before the fix, 9 of those 10 cases
    failed.

- **task.130's residue: eleven advisory findings closed (task 133).**
  - `advance-pipeline-lock.sh`: the `--accept-legacy` advice prints once, only when nothing
    restores. A matched claim beside a bystander legacy snapshot now restores quietly. The header's
    first bullet no longer says an absent directory "matches". The stamp is stated in the
    header, `grant-qa-cycles.sh` and `develop-pipeline-pause.md`. The no-overwrite scenario is
    now falsifiable: it seeds `./doc/` against `$R/doc`.
  - Resume contract § Consume Output: an unparsable snapshot, a directory-less one and another
    document's are three named HALTs. An unrecognised `stale-snapshot`-prefixed label prints
    `unrecognised … kept`. Every `{doc-directory}` substitution in § Consume Output is quoted.
  - Detector prompt Step 1 states `choose_candidate()`'s legacy-refusal and provenance rules;
    `tests/detector-candidate-rule.test.mjs` pins them against the script and runs the listing
    under zsh.
  - The five `--restore` citation sites make the restore conditional on § Restore the lock. The
    seven lint `2)` arms cite one step-8 statement of every `usage(` cause. Test D's verb
    word-list is replaced by a token floor.

- **The `shell-fn:` sentinel and the fake-`gh` gate reach every library shape task.136's reviewers
  constructed (task 140).** Seven limits recorded on task.136 (gate 3 `recommendations.future`,
  PR review CR-1/CR-3, DoD SC5), closed as one unit in `security-probe.mjs`:
  - A library that installs its own `trap … EXIT` before a `|| exit 1` guard, and a `set -e`
    library whose top-level command fails, now decline `entry-not-probeable` (executed 0) instead
    of scoring `absent` behind a full count. `SHELL_FN_BODY` shadows `exit` during the source and
    takes the source's status as a simple command. The decline itself keys on a positive
    source-completed marker, so every way the shell can die during the source — explicit exit,
    errexit, a replaced EXIT trap however installed (`builtin trap`, zsh `TRAPEXIT`, …), `exec` —
    reads the same. Verified bash 5.3 / 3.2 and zsh 5.9.
  - `needs-fake-gh` applies to both shell forms: a `shell:` script that names `gh` no longer runs
    the host `gh`. The detector widens its terminators (`gh;`, `gh>`, `(gh)`), matches a quoted or
    backslashed `gh` and a variable named `GH` (`"$GH" api`), and follows one level of `source` /
    `.` — at a line start or after `;`, `&&`, `||`, `then`, `do`; library directory, then root — so a
    wrapper that sources `gh-labels.sh` is declined too. That text check is the fast path: with no
    `--fake-gh` a **trip-wire `gh`** is first on `PATH`, so the host `gh` never runs and a run that
    reached it is declined whatever the spelling. Its limits — an absolute path to a real `gh`, a
    library that puts another directory ahead of it on `PATH`, and a `gh` call backgrounded past
    the spawn — are stated in rule §5, and the first two are pinned by rows.
  - `resolveEntry` and the `--fake-gh` check compare **real** paths, both sides: a symlink inside the
    root that points out of it is refused (`outside-repo-root` / `bad-fake-gh`) before anything
    imports or spawns it; a missing path is contained by its deepest existing ancestor. The limit carried since
    task.128 gate 1 is closed, not restated.
  - The extensionless fake `gh` is linted per PR: both ShellCheck lanes add tracked, extensionless
    files under `tests/fixtures/` whose first line is a bash shebang (78 files, was 77), in one
    byte-identical block that `evals/shared/tests/lint-lane-fixture-parity.test.mjs` compares.
  - The dead `!isShellFn &&` clause is gone. Rule: `probe-boundary-rule.md` §5.

## [v0.52.0] - 2026-09-29

### Added

- **`release.sh` gates on CI's verdict; load-sensitive tests name themselves (task 153).** A release
  was certified by a local test run, which passed on 2026-09-21 through five consecutive red `Test`
  runs on `develop` (obs #150). `release.sh` now reads CI's recorded verdict for `HEAD` —
  `scripts/release-ci-verdict.mjs`, over `gh run list --commit` — **before** its multi-minute local
  test, and refuses unless `Test` and `ShellCheck` are green and `Validate Skills` / `Docs link
  check` are not red when present. `gh` missing, failing or unreadable is *unverifiable*, never
  green. `--skip-ci-check` is the named escape; `--dry-run` prints *Would have REFUSED*; `--retry`
  is unchanged. Timing assertions that depend on machine load now say so in their failure text —
  `loadSensitive()` in `spawn-budget.mjs` prefixes `LOAD-SENSITIVE` — and
  `docs/contributing/traps.md` § Load-sensitive tests is the one list, held equal to the code by
  `tests/load-sensitive-marker.test.js` (obs #157). `release.sh` prints the re-run-alone rule when
  its local test aborts. Session-handoff CR-6 retries only its precondition miss — a timeout before
  the grandchild forked, 3 s → 6 s → 12 s — instead of dying on `ENOENT` (obs #166).
- **`/finalise --bug` covers Step 8, the GAPS path (task 152).** The bug-mode skip table stopped at
  Step 7, so a `--bug` run that found gaps doubled the `## Verification Complete` heading, appended
  the Change Log row bug mode forbids, wrote a second verdict into the bug report, and then could not
  post its PR comment (obs #148). Five new rows and markers — `gaps-verification-complete`,
  `gaps-change-log-row` (skip, forbidden), `gaps-status-history-row`, `gaps-body-section` (skip),
  `gaps-pr-comment` — held two-way by `finalise-bug-mode.test.mjs`. The `## Verification Complete`
  fill is now one bundled helper, `fill-verification-complete.sh <DOD_PATH> <accepted|gaps>`, called
  from 7.1 and 8.1; it refuses a doubled file and a file that already reads the other verdict. In bug
  mode 8.5 reads the gap list from the DoD file's `## Step 5: Acceptance Decision`. The helper owns
  the gap count: `gaps` refuses a DoD with no `- [ ]` gap line before it writes anything, and
  `count` is what 8.3's Status History row reports.
- **Co-located pipeline artifacts are link-checked where CI checks them (task 152).** CI's
  `docs-link-check` reads every changed `docs/**/*.md`, but finalise 8a, the fix-and-recheck
  evaluator and the corpus guard stopped at the work-item document, so task.139 run 2 halted on a CI
  red in two QA reports that 8a could not admit (obs #155). The evaluator's finding record takes an
  optional `artifactPaths`, admitted only through `isCoLocatedArtifact` (same directory; the same id
  stem or the unprefixed `sprint-review-summary.md` finalise writes there; a `.md` pipeline
  artifact, never a `.bug.` report). The artifact set is defined once in the evaluator
  (`WORK_ITEM_ARTIFACT_RE`, `UNPREFIXED_ARTIFACTS`) and imported by the corpus guards; the 8a clause and the CI-table row
  admit a red on the document or its artifacts. `doc-links.test.mjs` walks the 1,000+ artifacts
  under their own ratchet (`KNOWN_ARTIFACT_LINKS` / `KNOWN_ARTIFACT_FENCES`, 11 links and 2 fences
  pinned). `qa-task` Step 11, `qa-story` Output 1 and `review-pr` Step 7 now stage the report
  they wrote and run `doc-links.js --file` on it.
- **`status-history.js --json` (task 152).** The last pipeline engine without the shared `reason`
  contract: `--json` prints `{reason, exitCode: 0, file, status}`. The engine appends and never
  deduplicates, so a repeated call reports `updated` and writes a second row. The module API is
  unchanged.
- **qa-fix Step 2.6 and the QA loop's narrowing-residue offer — a structural move before another
  prose patch (task 148).** A loop could spend its budget at HIGH 0 with each cycle's MEDIUM narrowing
  one mechanism (task.143: 7 cycles, MEDIUM `2, 1, 2, 0, 1, 1, 0`), and none of its four guards fit
  that shape. `classifyNarrowingResidue` in `qa-diminishing-returns.js` now fires when every MEDIUM on
  the last two gates names one `file:` at HIGH 0 (on task.143: cycles 2, 3 and 6). The loop's new 5b
  *Narrowing-residue offer* passes the result to `/qa-fix` as a prompt block. It is an **offer, not a
  route**: `classifyLoopRoute` is unchanged, and nothing escalates on it. `qa-fix` Step 2.6 holds the
  menu (consolidate the contract, scope the claim, waive, patch) and records the chosen move in a
  fixed fix-summary shape. It also runs when the fixer sees a finding on a subject the previous fix
  edited (obs #167, #172).
- **qa-fix Step 3.5's documentation probe reaches every file that restates the subject, and leaves a
  record (task 148).** Row 1 said "grep the file", so a restatement in another file went unseen
  (task.124's four-cycle chain, obs #174). It now names a `git grep` population command over every
  `skills/*/SKILL.md`, every `shared/resources/*.md` and every hand-authored
  `skills/*/references/*.md` (generated copies are removed by their marker line; `:(glob)` keeps test
  fixtures out). It requires the population size, asks for the Step 2.6 move chosen when the
  population is above 1, and requires a `Probe:` block in the fix summary: the command, then each hit
  as `updated` or `unaffected — {why}` (obs #177). Step 7's fix-summary template gains a slot for
  these blocks.
- **`uat-status.mjs` owns `/qa-next`'s run state file — `--state-init`, `--state-get`,
  `--state-set`, `--state-clear` and an exported `STATE_FIELDS` schema (task 143).**
  `.claude/state/qa-next.state.json` (the single-flight lock and resume record) was a JSON shape
  that SKILL.md Steps 0–6 described in prose. No test could see a reader drift from its writer, and
  task.141's QA cycles 10–12 each found one such defect (BUG-21/22/23). The tool now writes the file.
  `--state-init (--item <id> | --next)` resolves the row through the same code path as
  `--item`/`--next` and prints the same payload. It records `priorRuns` and `bug` as they stood when
  the run began, and nothing can overwrite them. It exits **5** `run-in-progress` whenever a state
  file exists, whatever item it names, because resuming is `--state-get`'s job. The file is created
  exclusively (`link`), so two concurrent inits cannot both win. `--state-get` exits **6**
  when nothing is in flight and **1** `state-malformed` on a file that is not a state file.
  `--state-set` writes only `phase` (forward only), `runFile`, `filedBug` and `lane`, and refuses an
  init-only field by name. A state file from v0.51.0, which lacks `targeted`, `priorRuns`, `bug` and
  `filedBug`, still resumes: each missing field is derived from the row, correct for the phase it is
  read at, and named in `derived`. Its `runFile` is null (v0.51.0 never recorded one). Before
  `executed` that does not matter, because the run has written nothing yet and `priorRuns` is exact.
  A run resumed at `executed` records a fresh `--run-path` as its file before Step 4, and never reuses
  an existing file. A file named for the same item, date and label may be one an interrupted v0.51.0
  Step 4 wrote, or an earlier run's committed record, and nothing tells them apart. From `executed`
  on, whether or not a `runFile` was recorded, the file v0.51.0 wrote is excluded by its name
  (`<local date>-<env>.md`), and `priorRuns` is also named in `unverifiable`, because nothing v0.51.0
  recorded can confirm it. SKILL.md now names a command wherever it used to describe JSON.
  Tests derived from `STATE_FIELDS` cover the schema and are mutation-proved.

- **`security-probe.mjs --entry cli:<path> --argv '<JSON array>'` — a boundary behind a Node CLI's
  flags is now executed, not declared unverifiable (task 144).** The engine reached a JS export
  called with **one** argument, a one-positional shell script and a sourced shell function; a
  multi-flag Node CLI matched none of them, so task.141's finalise recorded `probes_executed: 0`
  against `uat-status.mjs`'s `--env` guard and was accepted over it. The `cli:` form runs the script
  under the engine's own `node` with an argv **template** whose one `"{input}"` element becomes each
  case's input as one argv element — never split, never parsed by a shell — and whose optional
  `"{fixture}"` elements become that case's fixture directory. A slot is a whole element or nothing:
  `--env={input}` is refused rather than interpolated. The sandbox is the shell arm's (fixture as
  cwd inside the sandbox root, `HOME` and `TMPDIR` inside it, stdin empty, the script's directory
  watched), factored out of `runShellCase` into helpers both arms call rather than copied. **The
  verdict is the exit status** — 0 accepted, non-zero rejected, a contract the CLI must honour —
  and a case carrying `expected` is compared exactly as the shell arm compares it. **A crash is not
  a refusal**: Node's `Node.js vX.Y.Z` footer on stderr, a kill or a timeout is `errored`, so a
  script that fails to load folds into one `entry-not-probeable` decline instead of scoring as a
  control that rejects everything. A `--argv` shape error is an **argument error** (exit 2,
  `bad-argv`, nothing runs, no record written); `runProbeSpec` returns the same `bad-argv` as a
  decline for a library caller. Record entries gain an **`argv`** key (the template, never the
  input; `null` for every other form), and a `cli:` control's identity in the record is its **`--name`** (a re-run under one name
  replaces its entry; two names are two controls), falling back for an unnamed probe to its argv
  **skeleton** — flags and bare positionals kept, flag values dropped — with a `warning: replaced
  control` line when an unnamed write replaces an entry whose full argv differs. Three derived keys
  were each wrong one way in QA (the whole template split re-runs; the flag before `{input}` merged
  different controls; the skeleton merges `--mode strict` / `--mode lax`), which is why a stated
  name wins — every other form's key, and so every existing
  entry-file name, is byte-identical. The first real run is in the suite: `uat-status.mjs --run-path D.1 --env
  {input}` scores **`present-but-inert`** today (`x-02` refused, `../x` and `a/b` accepted), which is
  task.143's to fix. `probe-boundary-rule.md` §5 documents the form and §5.1 no longer lists a
  multi-argument CLI among the declined sinks; both security prompts, the qa-task / qa-story
  Step 3b paragraph and `review-security`'s own limits name it, and a population test fails any
  site that routes a non-JS entry without naming `cli:`. `node` stays off `SAFE_COMMANDS` (§2): the engine picks the
  interpreter and `--entry` fixes the script.

- **`/qa-next <id>` — run the UAT protocol against a named registry row, whatever state that row is
  in (task 141).** `/qa-next` had exactly one way to choose what it tested: the first `⬜ untested` row in file
  order. So a `❌` whose bug had been fixed and merged could not be re-tested without
  `--set <id> untested`, which erases the `Last run` link and the failure history; and a `✅` could
  never be regression-tested at all, which is the one thing indexing UAT by *user function* was
  supposed to make a one-line request. The argument makes both a command. Three mechanisms a re-run
  needs are now properties of `uat-status.mjs` rather than instructions a call site has to remember:
  `--run-path <id>` returns the next free run file (`<date>-<env>.md`, then `-02`, `-03`), so a
  same-day re-run cannot silently overwrite the first run's `## Findings` rows — which `--findings`
  is derived from, so the loss would read as a shorter list nobody could tell was short; `--item
  <id>` returns the same payload `--next` does, from a single `describeRow`, now carrying `state`,
  `lastRun`, `priorRuns`, `notes` and `bug` so a repeat failure can re-link the open bug instead of
  filing a second one against the same defect; and `listRunFiles`' sort key is sequence-aware.
  That last one is not cosmetic: run 1 of a day carries no suffix and `.` sorts after `-`, so a
  plain basename sort put the day's *first* run last, in `--findings`, in `priorRuns` and in the
  "previous run" link — the comparator normalises a missing sequence to `-01`, which also repairs
  run files already on disk. `--item` on an id with no row exits **4**, distinct from the usage
  family's 2. `--run-path` **refuses an `--env` label ending in `-NN`** (`ci-02`): such a label is
  indistinguishable from a run sequence, so the day's first run would sort after its own re-runs —
  the ambiguity is created at write time and is therefore refused there, since at read time nothing
  knows the env. `/loop /qa-next` stays untargeted: a loop over a fixed id repeats one function
  forever.

### Changed

- **CI is required once, at `/finalise` — no QA cycle waits on it (PR #517).** A consumer run made
  every QA cycle wait about 35 minutes for the PR's CI on one self-hosted runner before writing the
  gate. Across five cycles that added up to hours, and a sleeping CI host stranded the loop twice.
  No skill required the wait, but none forbade it. The shared QA-loop doc (§ "CI and the QA loop")
  and `develop-bug`'s verify loop now say that 5a, 5b and 5c do not wait on CI. A cycle's evidence
  is the fast gate plus the diff review, and `/finalise` CI readings 1 and 2 are the pipeline's
  only CI gate. The `qa-task` / `qa-story` gate precondition names the dispatched review as the
  only wait. `pr-conformance-prompt.md` no longer counts a pending, cancelled or environmental CI
  run as a finding before `/finalise`; a failure caused by the change still counts.
  `ci-once-at-finalise.test.mjs` holds all four.

- **The release gate runs the suite in a clean clone of HEAD (task 154).** `scripts/release.sh`
  ran `npm test` in place, where the gitignored `.agents/skills -> ../skills` symlink makes any test
  that reaches `.agents/skills/…` from the repo root pass — CI has no such symlink, and
  `finalise-bug-mode.test.mjs` once passed 71/71 locally while 19 rows failed on every push
  (obs #149). New `npm run test:clean-checkout` (`scripts/test-clean-checkout.sh`) makes a
  `git clone --local --shared` of HEAD — full history and tags, tracked files only, no ignored paths
  — in a directory of its own (`mktemp -d`) inside a repo-local base, `.clean-checkout/` by default
  (never a temporary directory, which the observation-log tests refuse), links `node_modules`, runs
  `npm test` there and removes that directory and nothing else: ownership by construction, so the
  base is never deleted and two concurrent runs never touch each other's clone. It warns that
  uncommitted changes are not tested. Whether a base is usable is decided once, by `resolveBase()` in
  `scripts/lib/clean-checkout-base.mjs`, which the runner calls as a CLI and `security-probe.mjs`
  reaches as an export (17 cases executed, 0 reproduced). `release.sh` now gates on it, with the
  runner's `CLEAN_CHECKOUT_CMD` test hook cleared; a fixture test pins the gate's order, its
  abort-on-failure and the cleared hook. The consumer-shaped test root is
  defined once, `makeConsumerRoot()` in `evals/shared/lib/consumer-root.mjs`, replacing two
  hand-rolled copies; `consumer-root.test.mjs` proves the snippet it guards fails from a bare
  directory. create-skill and `docs/contributing/traps.md` carry the rule.

- **The card preflight reads the frontmatter title (task 150, obs #128).** `preflight()` kept only
  the body, so no finding was ever raised about the title, and 42 of 146 task titles had grown past
  100 characters (the longest 368), published verbatim as GitHub issue titles. `CARD_TITLE_MAX = 100`
  and `checkCardTitle` now sit beside `checkCardSections` in `jira-sync.js`. A title over the bound is
  one `important` finding, `title-too-long`, whose `Fix:` names the body H1 when that fits. It is
  advisory at authoring (exit 0, 1 under `--strict`), and the clean line says the title was read. The
  43 legacy long titles are frozen in `card-preflight-corpus.test.mjs`, a list that can only shrink.
  The title is read from the raw header, not the line-based parser. Any title that is not one
  column-0 single-line `title:` line (block scalar, tag, anchor, multi-line or next-line value,
  unclosed quote, duplicate or indented `title:`) gets `title-not-inline`, and a BOM before the
  frontmatter gets `title-unreadable-bom`, because the parser would otherwise measure the wrong
  text or read no title at all.
  The four `sync-jira-* --check-card` paths do not read the title yet (follow-up).
- **create-task and review-task ask for the evidence behind a claim about the current code (task
  150, obs #127, #124, #135).** create-task § 3.5 gains three Critical items. A current-state name
  carries the `grep` hit that found it, or is marked `(unverified)`. A categorised population carries
  one witness per member, not just a count. A proposed single-statement test shows its key belongs to
  no other rule and names the restatement it would miss. The Section 3 prompt states the first of
  these where Technical Background is written. review-task Step 3 gains check 13, *Single-statement
  test discriminator*. `tests/create-task-authoring-evidence.test.js` holds each rule in its own
  section, not merely somewhere in the file.
- **`/create-task --from-observation <id>[,<id>…]` (task 150, obs #147).** It cuts a task from
  observation-log entries. `seedFromObservations` in `scripts/lib.js` refuses an entry that is not
  `open` and asks only the questions the entries leave open: the title when a single entry's is over
  the bound or there are several, and tracker sync. After both files exist, it parks each entry
  through `observation-log.js set-status`, so parking is no longer a step a session can forget. A
  round-trip test runs the park vectors through the real engine. The seed keys each entry on its file's numeric prefix, the identity `set-status --id` resolves, and
  refuses a frontmatter id that disagrees with it. Every park vector carries `--expect-status open`.
- **`observation-log.js set-status` refuses an ambiguous id, and can refuse a changed entry (task
  150).** `findById` returned the first file whose numeric prefix matched. When two files shared a
  prefix (a hand-created file, or a consolidated fork), `set-status --id 5` rewrote whichever sorted
  first, even an `actioned` entry, and reported `ok`. Every `--id` lookup now answers `ambiguous-id`
  (exit 1, `files[]` named) and writes nothing. The new `--expect-status <s>` answers `status-changed`
  (exit 1) when the entry no longer reads `s`, so a caller that selected an entry earlier cannot
  overwrite a status another session has changed since. Both reasons are added to the contract;
  existing reasons keep their meanings.

- **The review pre-pass measures a document against this repository's architecture (task 151, obs
  #130).** Agent B's domain list and pattern axes were hard-coded for a web stack ("backend /
  frontend / auth / payments / real-time", "API endpoints or payloads"), so on a shell/Node
  repository it answered `aligned` against axes the repository never defined. They are now slots,
  `{arch_domains}` and `{arch_axes}`, filled by a new pure helper `prepass-axes.js` from the H2
  headings of the consumer's `concepts/tech-stack.md` and `concepts/coding-standards.md`; a
  repository with neither file — or with files that hold no non-empty `## ` heading — gets the former
  lists as candidates (`source: fallback`); a file that exists but cannot be read exits 1. Agent B now
  returns `axes_checked`, and an `aligned` with none is treated as a failed agent. review-story's
  Subagent 3 dispatches from `review-story-prepass-prompts.md` instead of a one-line description.
  `jira-sync.js` exports its `makeFenceTracker`, which the helper reuses.
- **review-task, review-story and create-task run a claimed property instead of reading it (task
  151, obs #161).** A new check — review-task Step 3 check 11, review-story Step 4 check 8, Detection
  Rule "Invariant Verification", and a create-task 3.5 Critical bullet — tells the reviewer to execute
  a claimed ordering, uniqueness, idempotence or round-trip of an existing function on the inputs
  the document proposes. A falsified invariant is **Critical**. task.141's zero-padding sort claim
  passed every existence check and fails a one-line run.
- **Compatibility handling is diffed against the released shape (task 151, obs #170).** review-task
  Step 3 check 12, review-story Step 4 check 9 and a create-task 3.5 Critical bullet derive the
  legacy shape with `git show <tag>:<path>` from the last release tag; every uncovered field, and a
  missing tag citation, is **Important**. task.143 covered the one field its QA finding named; the
  released `v0.51.0` shape lacked three more. Held by `tests/review-property-checks.test.js`, which
  reuses the item reader now shared in `tests/lib/markdown-section.js`.

- **Breaking — `status-history.js` usage errors exit 2, not 1 (task 152).** An unknown flag, a
  missing `--file`, a value flag with no operand or an unreadable file now exits **2** (and prints
  `{"reason":"usage",…}` under `--json`), matching `doc-links.js` and `tracker-comment.js`. The two
  in-tree call sites (`finalise` 7.3, `ensure-bug-github-issue` B8) read neither the code nor
  stdout; an out-of-tree caller that branched on exit 1 must read 2.
- **Breaking — the `status-history.js` CLI writes lifecycle statuses in Title Case (task 152).**
  `new`, `in-progress`, `ready-for-qa`, `closed` and `reopened` are written as `New`,
  `In Progress`, `Ready for QA`, `Closed` and `Reopened` — the case 734 of the corpus's 737
  Status History rows already use. Any other value passes through. Existing rows are untouched, and
  the exported `upsertStatusHistory` still writes what it is given.
- **`qa-execute-snippets.mjs --copy-as SRC:DEST` seeds a directory at the path a block addresses
  (task 149).** `--copy <dir>` places the directory's contents at the temp root, so a correct block
  that runs `find docs/tasks …` (the `sync-github-*` discovery blocks) failed whatever was copied, and
  QA routed the finding to `future` by hand every cycle (obs #143). `--copy-as` is repeatable and
  additive; `--copy` is unchanged. An absolute or escaping `DEST` is exit 2, with the temp root still
  removed. So is a `DEST` that passes through a symlink already in the working copy, and so is a `DEST`
  that already exists: `--copy-as` seeds a fresh path and never merges. So is an SRC that contains the sandbox under
  another spelling (a symlinked `TMPDIR`), which would copy into its own output. The sandbox root is
  absolute even under a relative `TMPDIR`. QA reproduced both escapes
  with the probe engine. In cycle 1 a `--copy`-seeded `out -> /elsewhere` carried a write outside the
  sandbox. In cycle 2 a merge into `.` or a seeded `docs/` followed a link inside it (TASK-149-BUG-1).
  Refusing merges replaced checking the tree a merge would walk, rather than correcting the same
  mechanism a second time. qa-task Step 4b, qa-story Phase 1.7 and `qa-runnable-prose-detection.md` name
  `--copy-as docs:docs`.
- **An unexported predicate is exported and probed, never recorded as `boundary: false` (task 149).**
  `security-probe.mjs` returned one message, `export X is not a function`, for an absent export and a
  non-function one. On task.139 QA recorded `boundary: false` for five cycles over a module-private
  `isWorkItemDocument`; finalise exported it and found a null-byte hole (obs #156). The decline now
  says `X is not exported by <path> — … export it and re-run` (same `entry-not-probeable` reason).
  `probe-boundary-rule.md` §4 and qa-task Step 3b / qa-story Phase 1.6 step 3 state that "it is not
  exported" is never a reason for `boundary: false`. A `boundary: false` record names each
  predicate-shaped function the diff adds.
- **QA runs the validation commands the coding standards name, not only the test runner (task 149).**
  `coding-standards.md` lists `npm run validate -- skills/<changed-skill>/` first under *Validation
  before commit*. `npm test` does not run it and no QA step did, so task.141 went green locally and red
  in CI's `validate` job (obs #163). qa-task Step 4 and qa-story Phase 4 now run each such command and
  record it; a non-zero result is a `category: bug` finding. qa-story Phase 4 points at the standards
  file the pipeline loads instead of a `docs/coding-standards.md` that does not exist here. create-task's
  Section 9 prompt and `task-template.md` list the commands under Code Quality.
- **QA reads the document's claims back after it writes them — `qa-read-back.js`, run by qa-task
  Step 12b and qa-story Review Completion item 3e (task 149).** Step 12 linked the QA report and gate
  and appended a Change Log row, and nothing read either claim back. On task.141 a linked report was
  never written (CI `link-check` red), and a row was dated after `updated:` (CI §5 red) (obs #164).
  `shared/resources/qa-read-back.js --doc <work-item>` now **decides**: exit 0 clean, 1 halt, 2 could
  not look. It checks four things:
  - This cycle's gate, report and Change Log row exist.
  - What the run wrote is staged: the document, gate, report, and linked untracked regular files
    under the work item only. A failed `git add` halts.
  - Every link resolves against the index.
  - `updated:` accounts for the newest row.

  Each SKILL.md block is one call with a `{placeholder}` path. The read-back was a fenced block in
  both skills for three QA cycles, and each cycle found a new gap in it, so it became one script
  tested directly. It finds the cycle's gate and QA report by asking the new
  `qa-cycle.sh <dir> --path gate|qa`, which names the one regular file of the current cycle with the
  same glob and sed that count the cycle, and refuses when none or more than one matches. Exit 2 is
  reserved for a run that could not complete; every link the run cannot confirm, `unverifiable`
  included, halts with its own remedy. `doc-links.js` now labels each broken link `untracked`, `ignored` (gitignored,
  never committable), `outside-repo`, `unverifiable` or `missing`. `missing` is compared component
  by component against the directory listing, so a case-insensitive disk cannot pass a link that is
  dead on Linux, and a symlinked target counts only when it leads inside the repository. The state
  appears in `--json` and on the `✖` line; the `✖` / `FAIL doc-links:` markers are unchanged.
  `change-log.js` gains `checkUpdatedCoherence()` and its first CLI. The corpus test's §5 now uses
  it, with an independent witness for any Change Log the shared reader cannot see. The self-assessed
  checklist item "QA report file created and saved" is replaced by the measured one.
  `tests/qa-evidence-integrity.test.js` holds all eleven prose sites, section-scoped, and
  `tests/qa-read-back-block.test.js` runs each delivered block under bash and zsh.
- **`/commit-changes --scope` stages inside the scope only (task 147, obs #142).** Scope mode ran a
  bare `git add -u` before its allowlist, so it staged tracked modifications across the whole tree.
  In a checkout another session was editing, that swept the other session's `package.json`,
  `CHANGELOG.md` and `README.md` into the commit (task.128). Scope mode is now one pathspec
  `git add -- <scope paths>`, which stages new, modified and deleted files under the named paths and
  nothing else. A scoped `git add -u -- <paths>` was not used: it exits 128 on a scope directory that
  holds only new files. **Behaviour change:** a caller that relied on scope mode to sweep a tracked
  edit outside its scopes must now pass that path as another `--scope`. Step 4 of the develop
  pipelines needs none. Its scope derivation now adds the uncommitted tracked diff and scopes
  root-level files by their own path. Before, it read the committed diff only, and on a normal run
  nothing is committed before Step 4, so a bounded stage would have left the run's code out of the
  PR (task 147 review, C1). `verify-push-state.sh` gains a repeatable `--scope`: dirt inside a scope
  fails check 3, and dirt outside every scope is printed as `! outside scope (warning): <path>`.
  Without the flag, behaviour is unchanged. Step 8 check 5 passes `--scope "{work-item-dir}"`.

- **A fix to an identity rule proves both directions (task 146, obs #169).** `qa-fix` Step 3.5 gains
  a third probe table, *For a fix to an identity rule, probe both directions*. A change to a dedupe
  key, cache key, record identity, normaliser or equality predicate now owes one test pair that must
  merge and one that must stay apart, drawn from real call sites, including the pair for the
  direction the finding did not name. On task.144, four of five QA cycles circled one record key.
  Each fix split what was one or merged what was two, and each fix's test proved only the direction
  its finding named. The cycle-2 `REFUTE PASS.` directive in `qa-task` and `qa-story` gains an
  **Identity rules** paragraph. It is placed after the four-transition list and is not a fifth
  bullet: the list is introduced as "probe these four transitions" for lifecycle changes, and an
  identity rule shares neither the count nor the trigger. `tests/identity-rule-probe.test.js` holds
  the table and the paragraph, and that the list still holds four bullets. It also holds that the two
  refute directives are one text in two files, which no test guarded before (an edit to one alone
  passed CI). `shared/resources/code-review-prompt.md`'s cycle-2 section describes that directive in
  prose, so the same edit adds the identity pair there, outside the prompt template, where the general
  reviewer's checks stay unchanged. The test holds that too.

- **Two authoring rules for skills and observations, installed from the observation review (obs #159,
  #160).** `create-skill` gains *A skill's behaviour is restated in `docs/reference/`, and nothing reaches
  it*: a change to what a skill does obliges a `grep` of `docs/reference/commands.md` and
  `docs/reference/activation-phrases.md`, the two hand-written documents that cite skills by name.
  `qa-next`'s re-index from stories to user functions left both reference rows describing stories. Its
  *Three Rules the Corpus Learned by Failing* preamble and `observe-work`'s *How to log* now require a
  date, duration or count in a failure narrative or an observation's Issue to be measured, with the
  command named. The staged form of the #159 rule said "four months later"; `git log` put it at one
  day. The mechanical half of #159 is task.142.

- **Review checks that a criterion's stated outcome is one the deciding function can return (task 145,
  obs #168).** `/review-task` Step 3 gains check 10, *Outcome reachability*. When a success criterion
  or test case says what a named function returns for a stated input, the reviewer walks that input
  through the function's branches as the plan leaves them: today's branches plus any a planned phase
  adds or changes. A planned branch counts only when a named phase states it. An outcome that no
  current or planned branch returns is reported as **Important**.
  Judging against the planned state matters because a task that changes its deciding function is
  promising an outcome today's code cannot return, and that is the point of the task, not a defect.
  The same check lands where the defect is introduced: `/create-task` Step 3.5, where it is put to
  the author and never auto-rewritten to current behaviour. It also lands at the two sibling sites,
  `/review-story` Step 4 check 7 and `/review-bug` Step 3. In review-bug, a branch that already returns
  the Expected outcome is routed to the likely-already-fixed rule, unless the pre-pass traced the bug to
  `reproduces: likely`. In that case the report names the wrong function or input, so it is an Important
  finding (NEEDS DETAIL) and never STALE. Earlier checks asked whether a
  named function *exists*; none asked whether it can *produce* what the document promises. task.144
  promised `present-but-inert` for an accept-all fixture, and `computeVerdict` scores that `absent`.
  Review read the function in full and passed the claim, and develop found it.
  `tests/outcome-reachability-check.test.js` holds each site's check item. It holds the three
  elements (stated input, named function, branch that fires), the site's verdict sentence, and its
  planned-state and named-phase (or stale-bug) clauses. It also holds the review-task and review-story
  hallucination-pattern lines, which restate the rule and carry its Important severity, and review-bug's widened
  likely-already-fixed trigger and the pre-pass guard on it. In review-bug, STALE outranks NEEDS DETAIL.
- **`uat-status.mjs --set <id> <verdict>`: only a `fail` moves an `✅ accepted` row (task 141).** A `pass`,
  `blocked` or `na` against an accepted row now leaves `✅` in place and updates only `Last run` and
  `Notes / bug`; the tool prints `(kept)` so the branch it took is never silent. `fail` is unchanged
  and still overrides `✅` directly. Without this, a regression sweep over fifty accepted functions
  would replace fifty owner signatures with fifty machine `🟡`s and bury the one row that actually
  regressed. The rule is written over the whole verdict set rather than as a special case for
  `pass`, because the skill's two early exits write `blocked` and `na` — guarding `pass` alone would
  leave the same defect reachable through another door. The new `--clear-note` (which empties
  `Notes / bug`, so a `🟡` that follows a `❌` cannot keep the bug link it just disproved) is refused
  on that kept-`✅` path: the cell holds `--accept`'s `accepted <date>` provenance, and `--check`
  imposes no note requirement on an accepted row, so the loss would be silent.
  **Migration**: to move an accepted row deliberately, run `--set <id> untested --note "<why>"`
  first, then the verdict you want. `qa-next`'s own Steps 2 and 4 are the only callers in this
  repository. **An `untested` demotion is not a verdict and is not kept** — it is the documented way
  to take an `✅` back, and it moves the row.

  **The owner's sign-off is never lost.** On a kept `✅` the `Notes / bug` cell is **appended to**,
  never replaced, whichever flag writes it, so a `blocked` note or a bug link joins the
  `accepted <date> — <why>` rather than erasing it. `--clear-note` is refused there — clearing is
  the one operation append cannot express. This is stated as an operation rather than as a list of
  guarded flags deliberately: two earlier attempts enumerated the ways into that cell and each
  missed one (`state === "pass"` missed `blocked`/`na`; `clear || note` missed `--bug`), because an
  enumeration has to be re-checked every time a flag is added and nothing forces that re-check.

- **`release.sh` warns on branches carrying commits not on `develop`, and the release-prep PR is now
  the only documented promotion path.** Every other pre-release check asks whether what *is* on the
  branch is sound; none asked what was missing from it, so a branch whose work was finished but never
  merged passed every gate in the script and every lane in CI — neither looks at an unmerged branch —
  and then missed every subsequent release in silence. Three were found by hand at the v0.51.0 cut,
  one of them thirteen days old, one commit from done, and never opened as a PR. The check lists each
  branch with its commit count and last-commit date, and is advisory: a parked branch is a legitimate
  state, and refusing to release over one would trade a visible omission for a stuck pipeline.
  Separately, `releases.md` offered a "Direct fast-forward (solo maintainer, no branch protection on
  `main`)" path, but `main` *has* branch protection whose one required check is declared on
  `pull_request` only — a direct push has no PR, so the check can never report and the push lands
  only by admin bypass, which four consecutive releases used. Nothing was damaged (a `--ff-only` from
  `develop` cannot invert the promotion direction) but a required check bypassed every four days
  stops being a guard, and the release quietly depended on `enforce_admins` staying `false`. The
  direct option is removed and the removal records why, so it is not re-added.

### Fixed

- **The QA loop's diminishing-returns exit closes the residue it carries (obs #215).** Route 2 now stamps each carried `top_issues[]` entry `status: closed` with `resolution: carried to recommendations.future (route 2)`, which is route 2b's own stamp, with the ids taken from a new `residueIds` field on `classifyLoopRoute`'s route-2 result. Before this, route 2 left its residue open, and `/develop-next`'s merge gate, which refuses any open entry, halted a task `/finalise` had already accepted (task 153, PR #515). A guard test holds both exits' On-exit lists to the same stamp. `pr-conformance-prompt.md` notes that gates written before this change may still show route-2 residue open.
- **The bundler's `not found` warning names its origin and has a reader (task 154).** Every
  `npm run bundle` — so every pre-commit run — printed `⚠️  shared/resources/<name> not found` with no
  file, from a placeholder literal in `observation-log-contract.md`, and eleven task reports recorded
  it as "pre-existing" (obs #151). The literal is gone (the contract now describes the path form in
  words; a brace placeholder would have matched too). Discovery now carries each citation's origin,
  and the warning reads `⚠️  shared/resources/<name> not found — cited at <file>:<line>`, once per
  `(name, origin)` per run, mirroring the comment-only-reference warning. `--check`'s problem-path
  summary now also prints `N skill(s) checked, U unresolved`, so a scan of nothing is no longer
  indistinguishable from a scan with nothing wrong. New `tests/bundle-missing-source.test.js`
  proves the attribution and dedupe on a fixture and requires the live `--check` output to carry
  none, over a scan count read from `--check` itself. The line-aware collector is one pass over each
  file rather than one per line, which takes `--check` from 5.8 s to 4.6 s; each of the three new
  test files fails its own run if it takes 10 s or more.

- **The banner doc defers to the Stop hook instead of restating it, and a HALT names the step that
  halted (task 164).** Five follow-ups deferred by task 163. The Remaining Work Status doc's
  re-prompt exception no longer restates the hook's lock-8 position and list, which had already
  drifted from the hook (it dropped "if any, then Step 8"). It points at the hook's `POSITION` and
  `STEPS_AHEAD` and says to resolve the reason's list into one `- Step N:` line per step. Its test
  now cuts the forbidden fragments from the rendered hook reason instead of typing them. A HALT
  status block names the step being executed, not `current_step`, and lists that step first. So
  a HALT in Step 7's tail at lock 8 reads `Step 7/8 — {STEP-NAME} ❌ halted` (`FINALISE`, or
  `FINALISE & CLOSE` on develop-bug); which sub-skills advance the lock early is left to
  `advance-pipeline-lock.sh`'s `--skill` mapping. The snapshot's `halt_step` is unchanged. The
  hook's `--complete` floor counts code lines only (at least 2: `COMPLETION_LINE`,
  `ALREADY_DONE`); three of its five `--complete` lines are comments. Scenario 4b's builtin arm
  prints a `SKIP` line, and a new `advance-pipeline-lock-4b-setup.test.mjs` drives its missing,
  builtin and default arms through a test-only `ADVANCE_LOCK_TEST_4B_CMDS` seam.

- **`jira-sprint-retrospective` no longer reads a sprint's roll-over as mid-sprint discovery.**
  `compile-retro-data.jq` counted any Sprint changelog event whose `to` listed the sprint as a join.
  Closing a sprint re-lists it for every unfinished issue (`5731` → `5731, 5876`), and a later backlog
  move does too (`5731, 5876` → `5731`); both land after the start, so each read as work added
  mid-sprint. On a live 69-issue sprint the retrospective reported 65 added where 49 had joined. A
  join now requires the sprint absent from `from`, and `carriedOver` is decided by the latest join at
  or before the start. Four fixture cases in `fixture.test.sh` pin it; four of them fail on the old
  classifier.

- **The Stop hook's step-8 reason names develop-bug's Step 7 checklist and every step still ahead
  (task 163).** Five follow-ups from task 162's QA gate and PR review. At lock 8 the develop-bug
  Step 7 tail now reads Part B's bug-close routine, then the Step 7 Completion Checklist, the check
  that decides whether Step 7 finished, in the hook and the resume contract's Phase 0b sentence
  alike. At lock 8 the status block no longer lists "the steps still ahead through Step 8", which
  there was empty or repeated Step 8. It reads "the first unfinished row at or below Step 7, if
  any, then Step 8", worded after the step-8 rule two lines below it. Lock 3 and every other step
  keep the generic clause. The Remaining Work Status banner doc now defers to the Stop hook's
  position and list at a Stop-hook re-prompt, and only there; the ordinary Step 7 → 8 transition
  still derives both from `current_step`. New tests in `step-8-completion-checklist.test.mjs`
  render the hook's reason at lock 8 and fail when the hook and the contract describe either tail
  differently, or when the banner doc's exception loses its scope or either half. The
  `--complete` population test gains a floor for the hook script. Scenario 4b fails at setup,
  naming the command, when `command -v` returns empty. It no longer skips a missing command
  silently, and it still skips a builtin.
- **`/finalise` judges a documentation criterion by the document, not by a missing test (obs #204).**
  The AC-traceability agent required a test citation for every success criterion, so a criterion
  whose deliverable is what a document says — "the CHANGELOG cites the task", "the hooks doc agrees
  with the hook" — failed on every run even when the agent had found the text and found it correct,
  and the orchestrator overrode it by hand (task.161 AC14, task.162 AC8/AC9). The prompt now defines a
  documentation criterion by what it requires ("file F says S"), cites the document line the agent
  read, cites a pinning test when one exists (the changelog corpus guard, for a CHANGELOG entry) or
  `NOT_APPLICABLE: documentation criterion`, and carries `test_runs_per_pr: null`. A behaviour
  criterion cannot take the path: describing a behaviour in a document does not make it one.
- **The Stop hook's step-8 reason fits every orchestrator (task 162).** At `current_step` 8 the
  reason described Step 7's tail as "the DoD body to the PR, the tracker update, the Step 7
  checklist" for all three orchestrators, so a develop-bug stall between `/finalise --bug` and
  Part B was sent to work that does not close the bug. It now names Part B's bug-close routine
  (Resolution Summary, status `closed`, parent or registry linkage, tracker-close check) for a
  develop-bug lock, and the resume contract's step-8 paragraph says the same; the rule itself is
  unchanged. The status-block position no longer asserts "Step 7/8 ✅ complete" at lock 8 (it reads
  `Step 8/8 — COMMIT CHANGES ⏳ pending (Step 7 unverified: check its row first)`), a claim that
  predates task 161. The generic line's unreachable "(or `--complete` if that was Step 8)" clause is
  gone, and the `--complete` population test now scans the hook script, comments included. Scenario
  4b's no-jq `PATH` links only `rm` and `dirname`, skipping any name `command -v` does not resolve
  to an absolute path.
- **Step 8 keeps its resume record until the Completion Checklist passes (task 161).** The pipeline
  lock now lives until Step 8's Completion Checklist passes. `advance-pipeline-lock.sh --skill
  commit-changes` used to remove it at `current_step` 8, which was the Step 8 commit (`a284dfdd`).
  The push, Cleanup and the blocking checklist after that commit then ran with no lock. A pause or
  crash there left nothing to resume from, a Step 8 HALT wrote no snapshot, and the Stop hook had
  nothing to guard. The `commit-changes` arm now removes nothing at any step. The checklist runs
  checks 2–5, then `--complete` (the one terminal remover), then check 1, so a failed check exits
  with the lock still at 8. Cleanup no longer removes the lock. The Stop hook's step-8 reason names
  the checklist, not `/commit-changes` returning, as the end of the step. `develop-pipeline-hooks.md`
  now says the hook guards step 8, as the script's `-gt 8` always has. The resume detector
  recommends 8, never a step 9, for a record at step 8. In all three orchestrators the recovery
  exception now comes before the items it overrides (task.160 pr-review CR-2). Every generic
  Pipeline Progress update and every `--complete` mention now carries the Step 8 rule (CR-1). Two
  tests enumerate those populations. Executed tests, under bash and zsh, cover the passing and
  failing checklist, a HALT at step 8, and `--restore`.

- **Step 8 check 4 allowlists finished rows instead of denying two unfinished ones (task 160).**
  Check 4 refused a Status cell only when it read `⏳ Pending` or `⏸ Paused`, so every state the
  list did not name passed: `❌ Failed`, `⚠️ Needs Attention`, `🔄 …`, an empty cell. It now finds the
  Status column by its header (2nd cell for Task and Story, 3rd for Bug) and accepts only a cell
  that starts with `✅` (any detail after it) or reads `⏭️ Skipped`. Four behaviours tighten on
  purpose: (1) a row at `❌ Failed`, `⚠️ Needs Attention`, `🔄 …`, `⏸️ Skipped` or an empty Status
  fails, and the message prints the row; (2) a table with a header and no step rows fails; (3) a
  table with no `Status` header cell fails; (4) Step 8 no longer writes `Committed in {hash}` into
  the report, or sets its own row after the push. It sets that row before `/commit-changes` and
  edits nothing after it, because check 5 needs a clean tree: 14 of 123 committed completed reports
  carried Step 8's own row at `⏳ Pending` from the old order. Measured over the same 123 reports,
  the allowlist refuses none that the deny-list accepted. The check also fails closed when awk
  itself errors: under BSD awk an unguarded `$col` with no Status column aborted, and the empty
  command substitution read as a pass.

- **Step 8 check 4 reads the Pipeline Progress table, not the whole report (task 159, obs #200).**
  The check grepped the whole implementation report for `⏳ Pending`. The PreCompact hook's
  `## Pipeline Paused` section names that token in prose, so every run that was paused and then
  resumed failed Step 8's BLOCKING checklist, even with every table row at `✅ Done`. Check 4 now
  reads only the `|` rows under `## Pipeline Progress`. Two cases tighten on purpose. A `⏸️ Paused`
  row now fails, because the resume contract treats it as `⏳ Pending`. A report with no Pipeline
  Progress table now fails too; before, it passed on nothing. Executed bash + zsh cases in
  `step-8-completion-checklist.test.mjs` hold the change: a paused-and-resumed report built by
  running the hook's own append block, a Pending row, a Paused row, and a missing table. Each branch
  is mutation-proved.
- **`qa-story`'s QA report template closed its fence early (task 152).** A stray four-backtick fence line
  after *Test Commands Executed* ended the four-backtick template there, so *Coverage Report* onward
  rendered as real headings of the skill and the template's own closing fence opened one that never
  closed. Found when the writer-site population test read the section as CommonMark does.
- **Five develop-pipeline steps that failed or overreached on a correct run (task 147).** Each fix is
  held by a test that cuts the block out of the shipped document and runs it in a fixture repository
  under bash and zsh (`shared/resources/tests/lib/executed-prose.mjs`), and each is
  mutation-proved.
  - **Step 4 leak check (obs #141).** `git log -1 --name-only HEAD | tail -n +3` fed the `Date:`
    header and every commit-message line into the loop as paths, so every commit reported a LEAK.
    It now reads `git diff-tree --no-commit-id --name-only -r HEAD`.
  - **Step 8 check 3 (obs #173).** The check grepped `**Final Status:**` (colon inside the bold),
    but the template's story and task variants write `**Final Status**:`, so 105 of 147 completed
    reports failed it. It now accepts both forms, and the test builds its reports from the template
    itself.
  - **Merging on a dirty tree (obs #142).** `gh pr merge --delete-branch` switches the local branch,
    and on a tree dirty with another session's edits the switch aborted and skipped the remote delete.
    Both merge sites (develop-next, develop-batch) now pass `--delete-branch` only on a clean tree.
    Otherwise they merge and delete the remote branch with `git push origin --delete`. The head
    branch is bound before the merge, and an empty binding halts. develop-next Step 4 re-syncs the
    base as a step of its own, never chained to the merge or to the tick's commit. That chain raced
    the index lock three times on 2026-09-21.
  - **QA loop §5b (obs #171).** The fast gate ran before the cycle's gate and QA report were staged,
    and the doc-links check reads the tracked tree, so every cycle's first attempt was red. A new
    step 0-stage stages both files after step 0's no-change check and before the gate.
  - **Step 3 (obs #162).** The inline route now has a two-fact precondition (a plan file found and a
    surface map, both recorded this run) and owes `/develop`'s own Story or Task Completion
    Checklist. `/develop` was the only named route before, so task.141's inline run had no stated
    path.
  - **Added during QA, cycles 1–6: new ways a run can stop.** Step 8 check 5 now also fails when
    Step 4's Pre-flight Guard held files that were never restored. The guard holds untracked paths
    outside the Step 4 scope and records them in `.claude/state/step4-*.txt`. `verify-push-state.sh
    --scope` exits 2 on a scope that matches no path git knows: a glob, `:/` magic, a case-folded
    or symlinked spelling, `..` or the whole repository. The scope check and check 3 share one
    `path_under` predicate, so no spelling passes vacuously. Step 8 takes `{extra-scope-paths}`,
    which carries `docs/bugs/bug-registry.md` for a develop-bug general bug. A failed remote-branch
    delete no longer reads as a failed merge.

- **`security-probe.mjs` and `uat-status.mjs` now run when invoked through the `.agents/skills`
  symlink (obs #126).** Each engine decided whether it was the entry point by comparing
  `process.argv[1]`, the symlinked path the caller typed, with `import.meta.url`, which Node has
  already resolved. Through `.agents/skills/…` the two never matched, so `main()` never ran: no
  output and exit 0. For the probe engine that is a probe that never executed reading as a clean
  one. For `/qa-next` it meant every `uat-status.mjs` call returned nothing. Both now compare real
  paths (`realpathSync`), the form `finalise-fix-and-recheck.mjs`, `qa-execute-snippets.mjs` and four
  other engines already used. `shared/resources/tests/entrypoint-guard-realpath.test.mjs` holds the
  whole population: every ESM engine and bundled copy with such a guard must resolve real paths, and
  both engines are invoked through a symlinked directory and must refuse an unknown flag.
- **`uat-status.mjs --run-path --env` judges the run file name it builds, not only the label
  (task 143).** The guard refused a label ending in `-NN`, but a two-digit label (`--env 10`) builds
  `<date>-10.md`, which the run-file sort key reads as run 10 of env `<date>`. That mis-orders
  `priorRuns`, `--findings` and the previous-run link (task.141 PR review 2, CR-1). The label also
  accepted `/`, `\` and `..`, which could steer the printed path out of `runs/<id>/`. The task.144
  probe `security-probe --entry cli:…uat-status.mjs … --env {input}` read `present-but-inert`
  against it and now reads `engages` on that case set. Control characters in a label (`\n`, `\r`,
  `\t`) are still accepted, exactly as before this change, and are left to a follow-up. SKILL.md Step 4.4's `pass` bullet now names the note flag the
  per-verdict table requires (`--clear-note` on every non-✅ row) (PR review 2, CR-2).
  **Migration:** an empty, two-digit, or `/`-, `\`- or `..`-bearing `--env` label is refused with
  exit 2. Use a label with a letter that does not end in `-NN`, such as `ci10`.

- **A `cli:` probe declined before it ran no longer leaves a stale `unverifiable` control in the
  record (task 144 follow-up, 5c CR-1).** A probe whose entry escaped a wrong `--repo-root` was
  declined before its `--argv` template reached the result, so it was recorded with `argv: null`
  and keyed without its `--name` — its corrected re-run then wrote a second entry, and the record
  kept both the real verdict and the declined one. A declined `cli:` result now carries its
  template, and a control is a `cli:` control by its entry prefix, so its name is its identity even
  when there is no template to carry (a library caller's `bad-argv` decline). It never produced a
  false pass — the stale entry reported executed 0 — but it left a "could not look" beside a
  "looked and held". Every other form's key, and every existing entry-file name, is unchanged.

## [v0.51.0] - 2026-09-22

### Added

- **`review-task` and `review-story` verify that every documented config key has a reader (obs from
  task.95's review).** The anti-hallucination protocol checked technologies, paths, API patterns, DB
  schema and code examples — but not configuration. A documented knob that nothing reads is silently
  ignored: the user sets it, nothing happens, and the documentation is the only reason they believed
  otherwise. Task 95's review found exactly this twice — `observations.enabled` and
  `observations.review_interval_days` were both specified for documentation and neither existed
  anywhere in the tree. `review-task` gains Step 3 check 9 (Configuration Key Accuracy), the matching
  hallucination pattern and Detection Rule 6, all where the reviewer actually works; `review-story`'s
  weaker "check environment variables exist" is strengthened in place to require a reader in the code
  and a comparison against the code's real default, rather than adding a sixth item to a five-item
  list. `review-epic`, `review-prd` and `review-bug` carry no Detection Rules list and no
  technical-accuracy check list, so they have no insertion point and are deliberately excluded.

### Fixed

- **`develop-bug` mirrors every general-bug status transition into the `bug-registry.md` row, not
  only the close.** The registry row's Status cell is a second copy of the bug file's frontmatter
  `status:`, and a consumer drift guard (tinker-city `check-bug-doc-consistency.js`, in `test:guard`
  and the CI `guards` lane) asserts the two agree on every push. Step 3 wrote only the file at
  `in-progress` and `ready-for-qa`, and Step 5–6 only the file at `reopened`, so the `guards` lane was
  red from the first code push until Step 7's close commit finally wrote the row — a false red the
  pipeline then had to reason past as "CI reading 2 is the real one" (bug.89, bug.90 and bug.91 in that
  repo; the third recorded it as a pipeline gap for the second time). Step 3 now carries the rule as a
  callout and pairs both of its transitions with the row; Step 5–6 pairs the reopen; Step 7 names the
  close as the last mirrored write and flags a row still reading `🆕 New` as an earlier skipped mirror.
  Story and task bugs are unchanged (no registry row). Contract tests pin each transition's
  same-line mention of the registry, so a future edit cannot drop one write and keep the others.

- **`qa-task` Step 12 writes only canonical lifecycle statuses (obs #153).** It instructed
  `PASS or CONCERNS → Status: "Completed"` and `WAIVED → "Completed"`. `Completed` is not in the
  canonical lifecycle (`draft → planned → ready-for-development → in-progress → ready-for-review →
  accepted`), and inside the develop pipeline the document must stay `ready-for-review` until
  `/finalise` writes `accepted` — which is what `qa-fix` Step 5's Status Rule already says, warning
  in as many words against `Ready for Done`. On task.136's three QA cycles the orchestrator had to
  notice the conflict and leave the status alone each time; a consumer that lints status vocabulary
  goes red on `Completed`, and a `FAIL` gate writing `in-progress` moves the document backwards
  mid-pipeline. PASS/CONCERNS/WAIVED now leave `ready-for-review` and FAIL writes `in-progress`,
  with a callout naming the three forbidden words; Step 1's prerequisite and the Review Completion
  Checklist row match. `skills/qa-task/tests/status-vocabulary.test.js` pins both QA skills to the
  lifecycle vocabulary — `qa-story` already carried the rule, and its bug-report `Reopened` writes
  are excluded by design.

- **The `#2e` install-hooks negative control asserts that the legacy command fails, not how it
  phrases it (obs #158).** It ran the pre-fix bare-relative command from a subdirectory and required
  the throw to match `/No such file or directory|cannot|not found/`; on a fast Linux runner it threw
  `spawnSync /bin/sh EPIPE` instead, because `sh` exits the moment it cannot resolve the script and
  closes stdin before the parent's `input` write lands. Which surface appears is a race, lost in
  different directions on macOS and on CI — so the lane went red on a commit that touches nothing
  near the installer, while the same code was green locally. The control now asserts the command did
  not run (`EPIPE`, or a non-zero status) and checks the shell's wording only when the shell got far
  enough to produce any.

## [v0.50.0] - 2026-09-22

### Added

- **`security-probe.mjs` — a `shell-fn:<path>#<function>` entry form and a `--fake-gh <dir>`
  affordance (task.136, obs #138).** The `shell:` form runs a script; a **sourced library** — a file
  whose header says *source it* and whose function is then called, which is what `gh-labels.sh`
  is and what nine GitHub skills source — run through it defines its function and exits 0 with
  nothing on stdout, so every case mismatched and the finalise security gate on task.125 recorded
  `absent` behind a full count (28 identical `"" ≠ "12\n"`), forcing a human override. `shell-fn:`
  sources the file and calls the function with each case as argv under bash and zsh (rc files off
  on top of the sandbox `HOME`), reusing the `shell:` arm's materialisation, shells, timeout and
  verdict; exit 97 (source failed) and 98 (function not defined) are reserved and fold into one
  named `entry-not-probeable` decline. `--fake-gh <dir>` prepends a directory holding an executable
  `gh` to `PATH` with `FAKE_GH=1` in the env, so a function that consults `gh` is answered by a
  fixture rather than the network; it is validated before anything spawns (`bad-fake-gh`) and
  recorded as `fake_gh` on the run. This repository's fixture is `tests/fixtures/fake-gh/gh`
  (answers `label list` — one name per line under `-q`, JSON otherwise — and `issue create`;
  refuses everything else and refuses to run without `FAKE_GH=1`). A function's `expected` is not
  the sink corpus's, so the run names a cases file: `tests/fixtures/shell-fn/gh-labels.cases.json`
  is the one for `gh_labels_filter`, read by both the green test row and the documented finalise
  command. The rule's header signal for telling the two shell forms apart is stated once in
  `probe-boundary-rule.md` §5; the finalise and security-review prompts and both QA Step 3b sites
  cite it, and `probe-boundary-signals.test.mjs` now fails on a site that names `shell:` without
  `shell-fn:` and `--fake-gh`. Evidence from the live run: `engages`, executed 20 (10 cases × 2
  shells), reproduced 0, escaped 0.

### Fixed

- **The Change Log engine now ships with every skill whose prose runs it (task.139, obs #152).**
  `document-change-log.md` § *How a writer appends a row* is the one statement of how a Change Log
  row is written — a `node -e` one-liner that `require`s `./.agents/skills/…/references/change-log.js`
  under the rule "append through `change-log.js`, never by text search". Its skill segment was the
  bare `{skill}`, which the bundler skips by design (a placeholder names no skill; following it
  over-matched 38 files), so `develop` instructed the call and its bundle did not carry the module:
  on task.136 it failed `MODULE_NOT_FOUND`, and in every consumer install the `Implemented — N files,
  M tests` row was silently skipped on every `/develop` run, because the contract's own "no regex
  fallback" rule turns a missing engine into a skipped step. The one-liner now spells the writer
  alternation `{develop|finalise}` — the discovery form the bundler already follows out of shared
  text (`create-skill` § UNREACHED) — so `skills/develop/references/change-log.js` is generated by
  `npm run bundle` and no skill outside the alternation gains a copy. New
  `tests/change-log-engine-reachability.test.js` derives the writer population from the prose
  (`skills/*/SKILL.md` saying "through `change-log.js`", floor ≥ 2 so a rewording cannot empty it),
  asserts each member ships the engine byte-identical to the shared source, and asserts the
  alternation equals that population in both directions; three mutants (member dropped from the
  alternation, copy tampered, phrase reworded) each red their own assertion. Eight other skills
  instruct "Append a Change Log row" without naming the engine (`edit-epic`, `edit-story`,
  `enforce-standards`, `review-epic`, `review-task`, `sync-github-epic`, `sync-github-story`,
  `sync-github-task`) — that migration is the next task, recorded in task.139 § Notes.
- **A work-item document's relative links now resolve from its own directory before CI sees them
  (task.139, obs #154).** `shared/resources/doc-links.js` (bundled into `review-task`,
  `review-story` and `finalise`) checks one document's relative Markdown links against the
  **tracked** tree, skipping fences and code spans, and exits 1 with one `✖ file:line → target`
  per dead link. `review-task` / `review-story` check 2 run it — a path check asks whether
  `references/x.md` exists somewhere, a link check asks whether `[…](references/x.md)` resolves
  from *this* file, and only the second is what `docs-link-check` asks. `finalise` Step 8a now
  admits a link-check-only CI red on the work item's own document as a Docs-section finding it may
  fix and recheck once, with the engine's pre-fix run as the mutation proof (the evaluator accepts
  it: `proceed`, five of five). `shared/resources/tests/doc-links.test.mjs` pins the engine and
  keeps every task/story/epic document clean (two pre-existing dead links pinned; the ratchet only
  tightens). Found the hard way: task.139's own § 3 quoted `develop/SKILL.md` verbatim, relative
  link included, and it survived review, two QA cycles and the PR review before CI caught it.

### Changed

- **`qa-next` indexes UAT by user function, not by story, and keeps one run directory per
  function.** The queue shipped in v0.49.0 as one row per accepted story; stories are the pipeline's
  unit, not the owner's — many stories build one thing a person does, and some (scaffolding, CI,
  gateways) build nothing observable. The queue is now a **registry of user functions** — one row per
  thing a person does with the app, in one sentence, with the stories behind it in its `Stories`
  cell — and the rows are the owner's to author: `--init` writes the skeleton (one empty section per
  surface) and `--sync` is gone. `--coverage` names the accepted stories no function covers (a
  `storyNa` entry in `uat-surfaces.json` excuses one with a reason). Step 3 splits into 3a — run the
  consumer's tagged real-stack Playwright lane (`qaNext.uatCommand --grep "@<id>\b"`) and map its
  `results.json` onto the items as `lane:` evidence; an untagged spec is a harness finding, not a
  pass — 3b (walk the rest) and 3c (keep selectors and assertions as an automation candidate;
  `--automated <id> "<specs>"` fills the Automated-by cell). Run files live at
  `runs/<function id>/<date>-<env>.md`, so `ls docs/qa/runs/D.2/` is that function's whole history,
  oldest first; `listRunFiles` walks `runs/` recursively and `--findings` resolves each bug link
  against its run file's own directory (the flat walker would have silently dropped a nested run and
  reported a clean zero — mutation-proved: non-recursive walker → 17/18 red). **Config keys renamed
  in `skills-config.yaml`**: `qaNext.trackerPath` → `registryPath` (default `docs/qa/uat-registry.md`),
  `maxItemsPerStory` → `maxItemsPerFunction`; new `uatCommand`, `uatReportDir`, `uatSpecPattern`.
  CLI: `--verified` → `--items`. `evals/qa-next/unit/uat-status.test.mjs` rewritten around a registry
  (18 tests); `test:e2e:uat` allow-listed as a consumer-provided script.

## [v0.49.0] - 2026-09-21

### Added

- **`qa-next` — a UAT loop, sibling of `develop-next`.** `/develop-next` ends at `status: accepted`,
  which is the pipeline's Definition of Done — an agent's signature. Nobody had a place to record the
  *owner's* signature that a feature is the one that was wanted. `qa-next` keeps that in a separate
  tracker (`docs/qa/uat-tracker.md`, one row per accepted story, grouped by QA surface) and works it
  one story per iteration: select the first `⬜ untested` row, resolve the story's ACs to executable
  checklist items (authoring them into the surface checklist when none exist), execute them against a
  configured environment with browser automation + HTTP probes, write `runs/<date>-<env>-<id>.md`,
  record `🟡 pass` / `❌ fail` (bug filed via `create-bug-report`) / `⏸ blocked`, commit, report.
  It never writes `✅ accepted` — that is `uat-status.mjs --accept`, the owner's command, and only
  from 🟡. Story status is never touched: a UAT failure is a bug, not a lifecycle regression.
  `scripts/uat-status.mjs` (`--init`/`--sync`/`--check`/`--next`/`--set`/`--verified`/`--accept`,
  scoreboard) is project-agnostic; the epic → surface placement lives in the consumer's
  `uat-surfaces.json`, scaffolded on first `--init`. `--check` is a gate: 🟡/✅/❌ need a run link that
  resolves, ❌ a bug link that resolves, ⏸/➖ a note, every accepted story exactly one row. 12 unit +
  CLI end-to-end tests under `evals/qa-next/unit/`. Config: `qaNext:` block.

- **The code reviewer asks "who binds this?" of every defaulted read a diff adds, and a repo test
  walks the whole population (task 132; obs #133).** `code-review-prompt.md` gains check **E —
  unbound reads in executed prose**: a `${NAME:-default}`, `${NAME:?}` or bare `$NAME` in a
  fenced block the diff touches must name its writer *in that block* or the `{placeholder}` that
  substitutes it, because every fenced block is its own shell. `tests/unbound-default-reads.test.js`
  is the floor: every default-form read in `skills/*/SKILL.md` and the shared pipeline step docs is
  bound in its file, a declared input (four, reasoned), or a pinned known defect — and a pin whose
  name gains a writer turns the test red so the fix deletes it. Step 8's post-conditions now bind
  `BASE_BRANCH` from the PR's own base instead of reading `${BASE_BRANCH:?}` unbound; the one pin
  shipped with the test is therefore already gone. `docs/reference/anti-patterns.md` carries the rule.

- **`/finalise --bug` — the bug pipeline's DoD is a mode, not a fallback (task 125; obs #65, #69,
  #122).** `finalise` resolves the document kind once (`--bug`, or a hint when the path carries a
  `.bug.{N}.` segment and the flag is absent) and runs the same DoD as a **fix-evidence** check over
  a bug report: a `fix-evidence` agent (`shared/resources/finalise-dod-fix-evidence-prompt.md` —
  expected behaviour implemented, regression test asserts it *and runs per PR*, recorded red without
  the fix, guard scope, bundled copies) takes the AC agent's slot; security / compliance / docs, both
  CI readings, the canonical PR comment and the tracker `done` comment + close run as on a task. The
  story/task-shaped steps — `status: accepted`, the Change Log acceptance row (**forbidden** on a bug),
  the body DoD section, the sprint review — are skipped by **one table**, `SKILL.md` § "What bug mode
  runs and skips", each row keyed and marked once in the prose beside the step it governs;
  `evals/shared/tests/finalise-bug-mode.test.mjs` holds the table and the markers together in both
  directions and reads the Change Log exclusion from `document-change-log.md` rather than restating
  it. The DoD file comes from `skills/finalise/assets/bug-dod-template.md`, the shape bug.13 and
  bug.14's hand-written DoDs converged on; the bug gets one `## Status History` row
  (`status-history.js`, the bug counterpart of `change-log.js`). `develop-bug` Step 7 Part A now
  invokes `Skill(finalise, args="--bug …")` and the "inline DoD fallback" paragraph is gone; Part B4
  verifies the tracker close finalise made rather than repeating it.
- **`qa-fix` accepts `fix_cycle=<N>` and develop-bug's verify loop passes it (task 125; obs #122).**
  The two Step 7 blocks that key the cycle-scoped tracker stage (`qa-fix-${FIX_CYCLE}`) use a
  caller-supplied `$FIX_CYCLE_ARG` when set and derive from the highest-numbered gate with
  `qa-cycle.sh` otherwise, refusing only when both are absent. The verify loop writes no gate, so the
  helper refused on every develop-bug run and the bug issue carried no `qa-fix-N` comment at all —
  a regression from before task.121; the loop knows its cycle and now states it
  (`Skill(qa-fix, args="{bug-file} fix_cycle={N}")`). `tests/qa-cycle.test.js` executes the block:
  empty directory + arg → `qa-fix-2`; empty + no arg → refuses; gate + arg → the arg wins.
- **A refusing shell script is a boundary the probe engine can reach, and finalise has a bounded
  third exit (task 128; obs #121).** `security-probe.mjs` gains the **`shell:<path>` entry form**:
  a bash script taking one positional argument is run as `bash "$1" "$2"` — argv, never a string —
  per case under bash and (when present) zsh, stdin closed, `sandboxEnv()` plus `LC_ALL=C`; each
  (case, shell) run is one executed probe, the record and verdict are unchanged, and the result
  names `shells`. The corpus gains the **`filename` sink** (9 hostile, 5 legitimate): its cases are
  *materialised* — written into a fixture directory beside two **bracketing controls**
  (`!.gate.3`, `~.gate.12`, which sort around every hostile name in byte order) — and each carries
  `expected: {stdout, exit, stderr, absent}`, because a correct script never *refuses* a hostile
  name beside real gates, it ignores it, and `refuse | accept` could not say what a right run prints.
  The bracket is what makes the task.121 defect (the pre-fix `qa-cycle.sh` printing a lower, wrong
  cycle after a newline-bearing name) reproduce on **stdout**: without it the pre-fix and fixed
  scripts print the same value on every ordering the plan proposed, and only the leaked arithmetic
  error on stderr differs. The boundary rule gains a fifth signal, exported once from
  `probe-boundary-signals.mjs` with `classifyBoundaryText`: **a script or function whose own
  header says it refuses, never guesses or fails closed is a boundary in any language**, and "not
  importable" routes to `shell:`, never to `boundary: false`; `probe-boundary-rule.md` §5 no
  longer declines shell sinks outright. `/finalise` gains **Step 8a fix-and-recheck**: when exactly
  one DoD section is FAIL on a finding the run produced by execution, `finalise-fix-and-recheck.mjs`
  evaluates five preconditions pinned in `finalise-fix-and-recheck-preconditions.json` —
  `severity-low`, `single-commit`, `inside-files-summary`, `mutation-proved`,
  `no-other-finding-open` — and exit 0 licenses one commit, a retaken CI reading on the fix head, a
  re-run of only that section's reproduction and a "Deviations recorded" block; anything else halts
  as before, once per run. The security agent's YAML now carries `severity` on every `probes[]`
  entry and FAIL `checks[]` entry, and a finding without one is not low. The Decision Matrix row is
  in both of its definitions. Anti-pattern recorded: *never record `unverifiable` as a verdict when
  it is a reason*.

- **Resume trusts what it finds on disk — seven small mechanisms in the develop pipelines'
  resume and halt lifecycle (task 124; obs #85, #86, #88, #89, #111, #115, #123).** Phase 0b now
  opens with a **working-tree probe** that classifies every `git status --porcelain` entry before
  acting and acts only on the classified paths — an overlay byte-identical to the base is discarded
  path by path from `HEAD` (`git checkout HEAD -- <paths>`, `git clean -f -- <paths>`, never
  `checkout -- .`, and never the bare index-restoring form, which leaves a staged overlay in place)
  with a porcelain re-read before the success line, bundle
  drift under `skills/*/references/` is re-bundled, and anything else is a HALT; an untracked file
  the base does not have is never an overlay, because `git diff` cannot see it. The resume
  detector's **summary-gap rule is evidence-conditioned**: a `.summaries/step-N-*.json` is expected
  only where the report's `Subagent summary ref` column names one, so a healthy resume whose Step 3
  ran inline is no longer blocked. A **halt snapshot that outlives its run** is deleted by Step 8
  (same document only) and refused-and-deleted by the detector when the PR is `MERGED` — never on
  `status: accepted` alone, which `/finalise` writes before Step 8. The lock gains **`waiting_on`** — `{kind, label, since, budget_minutes}`,
  written only by the new `set-waiting-on.sh` (`"<label>" [--kind agent|task] [--budget-minutes N]` /
  `--clear`, budget from `subagents.wallClockMinutes` read once by the writer, or the caller's own
  bound for a wait that outlives it — the finalise CI poll passes `FINALISE_CI_MAX_WAIT`) — and the Stop hook allows a stop while
  the budget lasts, so a step waiting on a background agent or CI poll is no longer re-prompted as a
  stall; every dispatch site marks its wait, enumerated by grep and pinned by
  `qa-loop-lock-fields-parity.test.mjs`. The three HALT snippets and the Step 8 cleanup are the
  **two-command form** (`rm -f <lock>` then `find … -delete`): under zsh `nomatch` the old one-argv
  `rm` aborted before removing the lock whenever no test log matched;
  `halt-snippet-glob-safe.test.mjs` extracts the snippets and runs them under bash and zsh with an
  empty glob. **`report-lint.js`** reads an implementation report back at the four boundaries that
  write or commit it — the Step Transition Protocol's post-Edit check, the HALT rule, the PreCompact
  hook and Step 8 — and refuses a doubled or spliced one (`section-duplicated`,
  `section-out-of-order`, `header-block-duplicated`, `qa-cycle-duplicated`, `multiple-h1`,
  `section-missing`, `trailing-duplicate-body`; task.117's corrupt report is the fixture); its
  section list is read from the new **`implementation-report-template.md`** (story, task and bug
  variants; `## Tracker Actions Required` marked optional), which step-0 §0e now references instead
  of inlining — one definition, two readers. And **`advance-pipeline-lock.sh --restore <doc-dir>`**
  is the one lock-restore path: it rebuilds the lock from the halt snapshot or an orphaned
  `.pausing.<pid>` claim (newest candidate for this document; another document's is refused),
  strips the halt/pause fields, and consumes the source and every other same-document candidate;
  mtimes are read GNU-form first with a numeric guard (`stat -f` is filesystem mode on GNU
  coreutils); `grant-qa-cycles.sh` delegates to it. A
  numeric advance with no lock is now `exit 1` naming `--restore` — the silent `exit 0` had left
  every advance and the Stop hook inert for a whole session after a compaction pause — while
  `--skill` and `--complete` keep `exit 0` (standalone sub-skill runs; clearable lock).

- **The QA loop gains two exits, a lock sub-position that expresses its 5b → 5a re-entry without
  moving `current_step` backwards, and a re-entry rule (task 123).** Four loop shapes the step-5-6 doc had no route for, each observed burning cycles on
  a real task, now have one. `classifyLoopRoute()` in `qa-diminishing-returns.js` is the loop's
  route classifier — the Diminishing-returns exit is one arm of it — and returns
  `diminishing-returns | cosmetic-residue | gate-the-last-fix | continue` from a 19-row fixture table
  that is the spec. **Route 2b** (cosmetic residue): a `PASS` gate — PASS only, a `CONCERNS` token is
  a reservation 5c must see raised — whose open entries are all LOW, after two HIGH-0 gates, hands to
  5c with the LOWs carried to `recommendations.future` by id instead of spending a fix cycle on nits
  (task.110 ran cycles 12–13 for two; obs #100). **Route 2c** (gate the last fix): at the budget, when
  the last cycle routed to 5b, HIGH was 0 throughout and MEDIUM fell strictly for three gates, one
  ordinary 5a runs on the fix's head *before* any escalation entry is written — a clean gate hands to
  5c, an open entry escalates with that gate in its table (task.117 escalated an ungated fix after
  five CONCERNS gates; obs #112). The pipeline lock now reads `current_step: 5` for the whole loop
  with a `qa_phase: 5a|5b|5c` field the Stop hook names `/qa-task`, `/qa-fix` or `/review-pr` from
  (absent → 5a, the loud default; end-of-loop advance is `5 → 7`); `advance-pipeline-lock.sh` stays
  monotonic and `6 → 5` stays refused (obs #72). A re-invocation after a loop-limit halt reconstructs
  the cycle count from `gate.{N}` files on disk, back-fills any `### QA Cycle` entry a standalone
  `/qa-task` did not write (marked `run outside the loop (operator)`), offers "Resume at 5a with {k}
  more cycles", and `grant-qa-cycles.sh` records `extra_cycles_granted` and an absolute
  `qa_max_cycles` — the reconstructed cycle count plus the grant, never `5 + k` — on the lock,
  restoring the lock from the halt snapshot first when the HALT removed it (obs #95).
  Guards: the on-stop and lock-helper bash suites pin the hook's `qa_phase` arms and the monotonic
  refusal; `qa-loop-lock-fields-parity.test.mjs` fails when any participating file spells either field
  differently or the step doc ever advances the lock to 6; `pr-review-loop-parity` now pins §5c's five
  routes; six replay fixtures (routes 2b, 2c, re-entry × task/story) run under `eval:all`.

- **`bundle_skill.py --check` reports `UNREACHED`, and one invocation spelling is now a discovery
  path (task 122).** A `references/` copy with a live `shared/resources/` source that no discovery
  rule in the skill reaches was refreshed on every bundle and never reported — the freshness
  comparison was the mechanism hiding it. Measured at 15 copies across 12 skills, all clean: three
  real dependencies (`verify-push-state.sh` in the three develop pipelines, invoked from the step-8
  commit doc with a bare `{skill}` placeholder) and twelve dead. `--check` now names each as
  `UNREACHED` with a decision remedy (cite it or delete it), deliberately outside `REGENERABLE`
  because a bundle run refreshes the copy and cannot clear the finding — proved by measurement in
  `tests/bundle-check-mode.test.js`. `discover_needed` follows
  `.agents/skills/<skill>/references/X` out of shared `.md`/`.sh` text only when `<skill>` names
  the skill being bundled, literally or in a `{a|b|c}` alternation; a bare `{placeholder}` is never
  followed (as a wildcard it would vendor `change-log.js` into 24 skills). The step-8 line is
  respelled to the alternation, the twelve dead copies are deleted, and the tree reports zero. Two
  discovery defects the class exposed on first run are fixed alongside: `_within()` resolved
  symlinks and refused a cited name when a link sat at its destination (it now resolves the parent and judges the leaf lexically, so a symlinked intermediate directory is still refused — QA cycle 1), and
  `REFS_REF_RE` could not capture a nested `references/sub/x.md` after pass 3 rewrote it in place.

- **Four authoring rules the corpus obeyed by accident, and two guards (task 119).** The harness
  substitutes dollar-digit positional tokens inside an invoked `SKILL.md` — fenced code included —
  so the block an agent runs is not the block on disk, and every test reads the disk. Phase 0 settled
  the mechanism empirically: only the invoked `SKILL.md` is rendered (a Read-loaded reference arrives
  verbatim), substitution is zero-indexed and leaves tokens past the argument count alone, a backslash
  escape survives delivery but breaks the on-disk form inside awk, and the braced/parenthesised forms
  (`${N}`, `$(N)`) are safe in both. `tests/fenced-bash-positional-params.test.js` now scans every
  `skills/*/SKILL.md` for the tokens with a floor and a reasoned allowlist; the 22 shipped hits in 12
  files were rewritten to equivalent token-free forms (verified under bash and zsh). `bundle_skill.py`
  warns when it follows a `shared/resources/` path that appears only on a comment line of a `.js`/
  `.mjs` source — the mechanism that vendored +16,000 lines from four comment lines — and accepts an
  explicit `// bundle-dependency: shared/resources/X` line for the honest case;
  `tests/bundle-comment-origin.test.js` proves the warning fires on a fixture and asserts the live
  tree has no undeclared origin. `create-skill` states the three rules (runnable prose, shell matrices from `zshAvailable()`,
  comments as dependency declarations) with their failures, the token-free equivalents living in a
  Read-loaded `references/runnable-prose.md` so the rule is not corrupted by the mechanism it
  describes; `qa-task` Step 4b states its from-disk limit; `create-task` gains §1.2 "One task or
  several?" with the three-way splitting test, the three named seams and the registry-note
  obligation.

- **`npm run ci` runs every CI lane (task 111).** It ran three of the five: `validate.yml`'s
  per-skill validation, catalog and skill-dependency drift checks, and the bundle per-file check,
  and `shellcheck.yml`'s lint had no local aggregate — a contributor could be green on
  `npm run ci` and red in CI on a lane they never ran. The composite now adds `validate:all`,
  `check:generated` (the two regenerate-and-diff steps, CI's exact shape) and `lint:shell`
  (`scripts/lint-shell.sh`, the workflow's file list, guards and severity; skips loudly, exit 0,
  when no binary is installed). `evals/shared/tests/ci-gate-parity.test.mjs` — which had asserted
  set equality against `test.yml`'s job only, and would have gone red on the very change — now reads
  every green-defining job and requires each step to be an npm script, a named local twin, declared
  setup, or a declared exclusion with a reason; anything else fails. Two coverage gaps ride along:
  `evals/shared/tests/develop-pipeline-hook-wrappers.test.mjs` executes all nine
  `develop-{story,task,bug}/scripts/*.sh` wrappers (none was tested — the develop-story test stubs
  the hooks), and `quick_validate.py` now fails a `description` over the Agent Skills spec's
  1,024-character cap (develop-story shipped at 1,025; trimmed to 907).

- **`session-handoff` — the handoff re-measures itself on read (task 110).** `.agents/handoff.md`
  decayed within a day and said so itself: the 2026-09-10 file named T107 as next and "frontier not
  empty", and both were false by the next morning, although every figure carried its command. The
  new skill's read mode (`skills/session-handoff/scripts/handoff-verify.mjs`) re-runs each figure's
  command through a fail-closed read-only whitelist and reports every line as `confirmed`, `stale`
  (with the new value) or `unverifiable` (with why) — a Jira check in a GitHub repo, a refused
  command and a timed-out suite are each a stated reason, never a tick. Write mode is a template
  with a fixed section order and half-life labels, and §5 Traps is a pointer to
  `docs/contributing/traps.md`, never content. The parse rule is explicit (first backticked span in
  the Command cell; `<!-- cmd: …; expect: … -->` on prose), the runner is injectable so the 33 tests
  never execute a real command, and every whitelist mechanism is mutation-proven — the allow-list
  was hardened over nineteen QA cycles (twenty-three bugs, all closed): a flag value a tool would
  load is judged by kind, runnable code is named by identity, reporters are per-tool closed sets, a
  value flag consumes exactly what its tool's parser consumes (no greedy array, no bare flag that
  takes a value), and each hostile spelling QA executed is a refused-list test. `AGENTS.md` now names read mode as the way to consume the
  handoff; the historical 2026-09-10 handoff is kept as an annotated regression fixture.

- **`sync-jira-story`'s skipped-but-transitioned write gate has a run()-level test (task 109).** A
  status-only sync — body unchanged, card moved — skips the PUT but must still write the file, because
  the `Status → …` Change Log row and the refreshed `jira_last_synced_at` are the only record of the
  transition. The gate (`sync-jira-story.js`, the `changeLogEntries.length > 0` arm) had been correct
  since task 96 and untested since: the story e2e suite used `--no-transition` zero times, so its
  second run was always the `transitioned:false` skip. The new test mirrors the epic sibling's and is
  mutation-proved — forcing the arm false fails it by name and no other. Closes handoff §3c.

### Changed

- **A bug issue create never fails on a label, and a `gh` failure names its reason (task 125;
  obs #65).** `ensure-bug-github-issue` Step B5 lowercases `priority` / `severity` to the repo's
  convention, reads `gh label list` once and drops any label the repository lacks with a warning
  (`severity:*` does not exist here at all) — the create always runs; when the label read itself
  fails, labels pass through unchecked rather than being stripped. `tracker-issue.js` now pipes
  `gh`'s stderr and puts its first non-empty line ahead of the argv in every kind's failure message
  and in the `--json` payload's `error` — `create a GitHub issue failed: could not add label:
  'severity:Major' not found (Command failed: …)` — where before only the argv was reported and the
  bug proceeded unattended with no issue. `tests/ensure-bug-label-tolerance.test.js` executes the
  SKILL.md block with a fake `gh`; `tracker-issue.test.mjs` §9 covers the stderr line in-process and
  end-to-end. **QA cycle 1 reshaped both halves.** The stderr pipe now reaches the `--body-file`
  path too (`withStdin`, the one every bug/story/task create actually takes — the first cut covered
  only argv calls; §9b pins the spawn stdio and the end-to-end line). And the label rule moved out
  of one site into **`shared/resources/gh-labels.sh`** — `gh_labels_filter LABEL...` reads the
  repository's labels once with an explicit limit (gh's default page of 30 stripped real labels),
  drops an empty field, refuses a candidate that is not a single line (a newline passed `grep -F`
  and reached `--label`), emits a candidate as given or lowercased when the repository defines it,
  drops it with a warning otherwise, and passes everything through when the *read* fails (exit
  code, not an empty list). All seven GitHub label sites source it, `tests/gh-labels.test.js` runs
  it under bash and zsh and scans the sites so a verbatim `priority:${…}` cannot come back.
  `registry-tick.js` now answers `not-a-task` for any `.bug.<N>.` stem (a header-block task bug
  matched the task's stem and read as the task); `finalise`'s kind block defaults a general bug run
  without `--bug` to `task` (it resolved to an empty kind); `qa-fix` validates `fix_cycle` as a
  positive integer inside both blocks. **QA cycle 2 (refute pass)** reached the last place the
  mode's skip table had not: a story or task bug lives in its *parent's* directory, so finalise's
  directory-wide `*.dod.*.md` / `*.gate.*.yml` globs published the parent's DoD and gate as the
  bug's — 6b and Step 2 now key on the bug's own stem, with the 6b lines executed by the mode test
  over a fixture that holds both. The four sync edits define the `--remove-label` they pass
  (against the filtered label — the old placeholder was assigned nowhere), fixed labels
  (`epic`, `create-issue`'s) route through the helper too, and the population guard scans every
  `--label` argument line that reaches `tracker-issue.js`, nine sites today. **QA cycle 3**
  closed the last gap of the same class: 6b re-binds the kind from its own argv and derives the
  bug's verdict in its own block (HALT when the implementation report carries none) instead of
  trusting values a prose step promised to bind, and its test injects nothing.

- **The resume probe binds its base from every report variant and HALTs when it cannot; the
  detector no longer deletes; who restores is stated once (task 130; PR #436 review CR-1…CR-5,
  gate-6 futures, obs #132).** The working-tree probe's base chain now reads the bug-variant
  report's `**Branch model:** … (base: X` line after the task/story table row, and **a base it
  cannot bind is a HALT** naming the report and both shapes — never a silent `origin/develop`
  guess, which is what the (a) discard compared against; the stderr label says whether `gh pr
  view` failed or the branch simply has no PR. Proven by an executed test
  (`probe-base-binding.test.mjs`: the block cut from the contract and run under bash and zsh
  against three report fixtures with `gh` stubbed), not a recording. **Breaking:** a resume on a
  report written before task.124's template (no `Feature branch base` row) with no PR now halts
  where it used to guess — add the row and re-invoke. The resume detector is **read-only again**:
  a `last-halt.json` whose PR is `MERGED` is reported as a `deltas_since_pause` object
  (`concern: "stale-snapshot: PR merged"`) and the **orchestrator deletes it** from one loop in
  the resume contract § Consume Output, re-reading the path (bash's piped `while` swallowed the
  HALT's `exit 1` in a subshell — found by executing the block; the path list is now
  materialised first with jq's exit checked and an unbound `DETECTOR_JSON`, a non-array
  `deltas_since_pause` or a jq failure is a HALT, never a silent exit 0). The **who-restores rule** — grant restores on a `loop-limit|not-converging`
  snapshot in develop-task/story, `--restore` everywhere else — is stated once, marked
  `<!-- who-restores: statement -->`, and its five former restatements are one-sentence citations
  guarded by `who-restores-single-statement.test.mjs` (keyed on the marker, not the token the
  grant-offer rule legitimately shares). develop-bug's Step 3 root-cause dispatch is marked with
  `set-waiting-on.sh`, and the population test's dispatch pattern reads its wording.
  `advance-pipeline-lock.sh` gains **`--restore --which <doc-dir>`** (prints the candidate the
  restore would consume; no writes) and **`--accept-legacy`** (the rebuilt lock is stamped with
  `<doc-dir>`, so every snapshot derived from it restores without the flag — needed once, not on
  every resume); **Breaking:** a snapshot with no
  `task_or_story_directory` is refused as `legacy-snapshot` without the flag, and Step 8 deletes
  such a snapshot when it is the sole candidate (counted with `find` — a `for f in <path> <glob>`
  loop aborts under zsh's `nomatch` exactly as `ls | wc -l` did). `grant-qa-cycles.sh`'s
  never-lower guard reads the `--which` candidate, so a newer claim's higher budget is what the
  guard sees. The four inline `report-lint.js` call sites split the exit into `0 / 1 / 2 / other`
  with a distinct message each (the report, the call site, the install).

- **`probes_executed` and `evidence: measured` now come from the engine, not the agent (task 118).**
  `review-security`'s output block carried a probe count the agent typed, and the contract test
  checked the prompt's *example* block rather than a run — so an agent that executed nothing and
  wrote `12` satisfied both the prose rule and CI, on exactly the condition the check exists to
  catch (obs #10; the documentation half landed earlier, this is the mechanism half).
  `shared/resources/security-probe.mjs` gains `--record <path>`, which writes a versioned run
  record (`{version, controls:[{sink, entry, executed, reproduced, verdict, reason, …}], totals}`,
  folded from one entry file per control under `<record>.d/` — no shared write, so concurrent
  probes cannot lose each other's control), `--emit-block <record>`,
  which prints the `security_review:` YAML block with `probes_executed` and `evidence` filled from
  it — `evidence` is **computed** by `evidenceOf()` and is `measured` only when
  `totals.executed > 0` — and `--repo-root`, so a bundled copy under `skills/*/references/` can
  probe a consumer's tree — without it every repo-relative entry resolves under the skill directory,
  cannot be imported, and reads as `unverifiable` with `executed: 0`. The
  review-security prompt and SKILL, finalise's DoD security prompt, and qa-story / qa-task Step 3b
  now run the engine with `--record` and copy the count from the record; the finalise prompt and
  the QA step previously told the agent to hand-write a temporary harness and count its own
  output, which is the self-report this removes. **Behaviour change:** a review or DoD step whose
  engine did not run (non-JS boundary, an entry needing more than one argument) now reports
  `probes_executed: 0` / `evidence: reasoned` where it may previously have said `measured` —
  that is the truth surfacing, not a regression. `skills/review-security/tests/` runs the engine,
  emits the block, deletes the record and asserts `reasoned`; the new
  `evals/shared/tests/probes-executed-population.test.mjs` walks every shipped `SKILL.md` and
  `shared/resources/*.md` for a probe count that gates a verdict and fails any site that neither
  reads the record nor carries an allowlist reason — it found the qa-story / qa-task site the task
  had not named on its first run.

- **The hotfix runbook is rewritten against `/develop-bug`'s hotfix branch model**
  ([`docs/runbooks/hotfix.md`](docs/runbooks/hotfix.md), task 112). The page documented a seven-step
  manual loop — create-branch, implement, tests, commit, PR to `main`, tag, back-merge — and mentioned
  no pipeline, no bug report, no `review-bug` gate, no tracker card: `grep` for `develop-bug`,
  `review-bug`, `tracker` and `review-pr` returned 0 each, on the page a reader reaches for the change
  most likely to be audited later. It now has the shape task 107 gave `bug-fix.md`: file the bug (say
  "production" in the description, which is what makes Phase 0d recommend the hotfix model), run
  `/develop-bug` with Q1 = production hotfix, and the pipeline cuts `hotfix/vX.Y.Z` off `main`, targets
  the PR at `main`, and writes `hotfix: merge-back to develop required` into the Issues Log so the
  back-merge is a recorded follow-up rather than step 7 of a list done by hand. What stays human is
  named as such: merging into `main`, cutting the tag with `release.sh --patch`, and the merge-back it
  performs. Both tracker arms are named, the force-push pitfall survives verbatim, and the page is 141
  lines against the ≤150 satellite budget. Two drifts found in the same sweep ride along:
  `docs/operations/workflows.md` gains a "What the pipelines post" paragraph on the plain-language lead
  every pipeline comment now opens with (tasks 104–106 shipped the behaviour into no consumer doc), and
  `docs/reference/faq.md`'s bare "Step 5c" links to the `qa-flow.md` phase that defines it.
- **The pause hook, the hook installer and the README badge no longer rely on a human remembering
  (task 120).** On task.110 the PreCompact pause hook ran twice in parallel — a `settings.json`
  carried it under two path spellings the installer's exact-string dedupe could not see — and
  appended its report block twice and posted its PR and issue comments twice (obs #101). Three
  mechanisms replace three assumptions. The hook **claims** the lock with an atomic `mv` to
  `.pausing.<pid>` before any side-effect, so N concurrent invocations produce one of everything
  and the losers exit 0 with the empty signal; the winner sweeps stale claims. Its PR comment now
  carries the `agent-skills-comment:pipeline-paused-<step>` marker and is found-by-marker and
  PATCHed in place on a repeat pause at the same step. `install-hooks.sh` dedupes by hook
  **identity** (`scripts/<hook>.sh`, with `bash`, the quoted `${CLAUDE_PROJECT_DIR}/`, either skills
  root and the `develop-(story|task|bug)/` segment stripped — the three ship byte-identical hook
  scripts) and heals a file carrying any mix of spellings to one entry per event, removing element
  by element so a matcher group shared with a consumer's own hook keeps it — the `unpatch_hook_exact`
  candidate loop it replaces was a second healer blind to the first one's spelling. The wizard's
  inline installer in `setup-consumer.sh` mirrors all of it. The resume detector now reads an
  orphaned `develop-pipeline.lock.pausing.<pid>` — the lock renamed by a pause hook killed between
  its claim and its snapshot — alongside `last-halt.json`, choosing by document and then by age,
  because nothing consumes a snapshot on resume and a stale one would otherwise shadow the claim. `generate_catalog.py` gains `argparse` (`--readme PATH`, `--no-readme`) and rewrites the
  `skills-<N>-` badge in `README.md` to the catalog count, so `validate.yml`'s no-diff check owns it
  (`README.md` joins both trigger path lists — the workflow is path-filtered, and without that a
  hand-edit of the badge would run no check at all). Badge corrected 126 → 128. Each mechanism has a
  mutation-proven test: `develop-pipeline-on-precompact.test.sh` (concurrency, stale claim, marker
  edit), the new `develop-pipeline-install-hooks.test.sh` (three spellings → one, byte-identical
  siblings, idempotent, dry-run, no collapse of different scripts) and
  `tests/generate-catalog-badge.test.js`.
- **The QA loop routes on the queue, not the verdict token (task 116).** A `CONCERNS` gate with no
  open entry in `top_issues[]` — the shape gate rule 4 produces from any NFR-level reservation — now
  reaches §5c (`/review-pr`) as **route 3** instead of falling through to §5b, whose no-code-change
  HALT ended task 105 on a gate that said "fine, with reservations" (obs #51). §5b is entered only on
  an open finding; `FAIL` still always routes there. `evals/shared/tests/pr-review-loop-parity.test.mjs`
  pins the third route and the entry condition, and reverting the router text turns it red.

- **`qa-task` / `qa-story` cannot write or publish a gate while their own diff review is outstanding.**
  Step 3b / Phase 1.6 now ends only when the dispatched reviewer's `code_review:` block is in hand;
  the gate step and the PR-comment step carry a matching precondition. Task 106's gate 1 (`PASS` 95)
  was posted minutes before its review returned a high and a medium (obs #56). Waiting is bounded by
  the new wall-clock budget below.

- **QA executes boundary deliverables instead of reading them.** After the diff reviewer returns,
  Step 3b / Phase 1.6 applies `probe-boundary-rule.md`: when the change set delivers a predicate,
  candidates from `security-input-corpus.mjs` are run against the entry point and reported on the
  existing `code_review` finding shape with `probes_executed`. A 14-star glob compiled to `[^/]*` ×
  14 had passed five green cycles and was found only at the finalise DoD probe (obs #20).

- **Platform variance is a named check.** An environment-derived value (`os.tmpdir()`, `$TMPDIR`)
  passed to a validating consumer is run once under the other value (`TMPDIR=/tmp node --test …`)
  before a green suite is credited as coverage — in Step 3b / Phase 1.6, in the mutation-proof
  spot check, and as a mandatory category in `code-review-prompt.md`. A macOS-green suite had been
  reasoned "real and correct" and failed on Linux CI (obs #17).

- **The pipeline has vocabulary for a subagent that never ran.**
  `develop-pipeline-autonomous-defaults.md` gains a three-row **Subagents** table — *unavailable*,
  *failed*, *slow* — each with its inline substitute and the record it must leave (`independence
  lost`; `killed at N minutes`, never `stalled`), a ten-minute wall-clock budget
  (`subagents.wallClockMinutes`), and the rule that **output-file size is not a liveness signal**
  (a working reviewer was killed on a stale 159-byte reading — obs #62). The five dispatch sites
  (develop Step 3, review-task and review-story Phase 1.5, qa-task 3b / qa-story 1.6, qa-fix 1a)
  point at it rather than restating it (obs #44).

### Fixed

- **The PreCompact hook's two tracker writes go through the comment contract and the access gate
  (bug 14; PR #392, merged 2026-09-12 — entry backfilled by task 138's end-to-end DoD run).** The
  shared hook posted a bare `gh issue comment … --body` and a bare `gh pr comment` — no
  plain-language lead, no idempotency marker, an inline body, and outside `tracker_write`, so a
  consumer with `access.tracker: read-only` still got a tracker write. The issue arm is now one
  `tracker-comment.js --stage pipeline-paused-<step> --body-file` call (Jira included, when
  credentials exist), the PR arm is `tracker_write gh pr comment --body-file`, and both fail closed.
  `tests/mutation-call-site-coverage.test.js` scans the tracked shell under `shared/resources/`,
  `skills/*/scripts/` and `scripts/` — the Markdown-only scan is how the hook stayed invisible.

- **The task template's Change Log is the canonical marker block, heading inside the markers
  (obs #104 follow-through to task 127).** `task-template.md` shipped a bare `## Change Log` and no
  markers; authors added markers beneath it and every new task carried the heading-above-markers
  shape the engine doubled on its first write. `tests/skill-protocol.test.js` pins the block shape.

- **`finalise --bug`: the five low residuals task.125's eleven gates never closed (task 138, phases
  1–3 and 5; obs #146).** 7.6b's bug-mode pushed assertion now greps `**Final Status:** ✅ ACCEPTED`
  on the DoD — a state only Step 7.1 writes — instead of the `## Verification Complete` heading the
  template ships at Step 0, which a stub and a filled DoD both satisfied. 7.1 gains a
  `verification-complete` skip-table row and an executed **fill** block for bug mode (replace the
  template's placeholders in place; assert one heading and one status line on the written file;
  idempotent) instead of appending a second block. 6b refuses a verdict remainder that begins with
  the other token (`PASS or FAIL` read PASS) and HALTs on an unreadable report as unreadable rather
  than as "no verdict line found". `newest_numbered` — defined in 6b and inlined in 7.6a/7.6b — is
  one file, `shared/resources/newest-numbered.sh`, sourced from the repository root like
  `qa-cycle.sh`; `create-skill/SKILL.md` states that addressing rule once. Phase 4 — one
  end-to-end `/finalise --bug` run in a scratch clone — ran on 2026-09-21 against bug.14 (GAPS run, then
  ACCEPT run; record in the task's implementation report) and found the Step 8 bug-mode gaps now
  filed as obs #148.

- **Every optional-file lookup in the pipeline prose is a quoted `find -name`, and the newest of a
  numbered series is picked by number (task 137; obs #144, #145).** Twenty-nine fenced-bash sites
  across the qa-task / qa-story / finalise / develop-story / develop-task skills and seven shared
  step docs located a file that may not exist with `ls <dir>/<glob> 2>/dev/null` — which under zsh
  (the Bash tool's shell on macOS) aborts the whole command before `ls` runs and leaves `$(…)`
  empty, so `PRIOR_GATES` was `""` on every first QA cycle and `[ "" -ge 2 ]` errored. Every site is
  now `find <dir> -maxdepth 1 -name "<pattern>"`; the `sort | tail -1` / `ls -t` sites that pick the
  newest gate, DoD, review or implementation report now rank numerically (`gate.19` beats `gate.9`),
  and qa-task / qa-story derive the prior gate's number through `qa-cycle.sh` — one definition — and
  `find` its path. `tests/fenced-bash-optional-file-globs.test.js` (the obs #144 ratchet) ships with
  an empty pin list as a pure guard, and `evals/shared/tests/optional-file-lookups.test.mjs` executes
  every swept site with the file **absent** under bash and zsh (and `.9`/`.19` for the numbered
  shapes). The rule lives in `create-skill/SKILL.md` § "An optional file is found with `find -name`".

- **Three parsers that accepted what they should refuse (task 127; obs #74, #104, #107).**
  (1) `select-next.mjs` `parseDepCell` read `#83` and a bare `83` as task dependencies — and
  the `Depends on` cell is also the notes cell, so `PR #289 merged` blocked on a phantom task 289
  and every lint warned about `task.2026`; a kind word is now required (`task.N`, `bug.N`, `T83`,
  `B4`), dependencies come first and a ` · ` / ` — ` starts the never-parsed note. A drift test
  asserts every declared dependency resolves to a row (non-vacuous). (2) `change-log.js`
  `upsertChangeLog` emitted its own `## Change Log` inside the markers under a hand-authored one
  directly above them, so tasks 120/122/123/124/128/131 carried two headings; the engine now absorbs
  the heading above, in both the authored and the already-doubled state, and the six documents are
  repaired. (3) `quick_validate.py` coerced a null, boolean or list `description:` with `str()`
  and validated the text `None` / `True` / `[]`; it now requires a non-empty string and names
  the type it got.

- **Route 2c (gate-the-last-fix) keys on the last gate's HIGH count, not the loop's whole HIGH
  history (task 134; obs #139).** `classifyLoopRoute` in `qa-diminishing-returns.js` declined the
  half-cycle with `high-findings-seen` whenever any earlier gate had raised a HIGH — a loop that
  raised a blocker mid-run, fixed it in one cycle and ended on a HIGH-0 gate (task.130 `0,1,0,1,0`)
  escalated and needed an operator grant. The clause now reads `HIGH_N` and declines with
  `high-on-last-gate` only when the last gate itself raised one; the MEDIUM-falling clause is
  unchanged. Route table and § conditions in `develop-pipeline-step-5-6-qa-loop.md` restate it;
  `qa-loop-route.test.mjs` +2 rows (30 → 32), mutation-proved.

- **QA tracker comments are keyed per cycle, so a tracker issue now carries every QA cycle
  instead of the first one (task 121).** `tracker-comment.js` builds its idempotency marker from
  `--stage` alone, and `qa-task`/`qa-story` passed a bare `qa-gate` on every cycle while
  `qa-fix` passed a bare `qa-fix` — so on task.110, task.113 and task.119 the PR carried every
  cycle, the issue carried cycle 1, and each later call reported `already` as success (obs #75,
  consolidating #66, #70, #78, #80, #84, #93, #94). `qa-gate` joins `CYCLE_SCOPED_STAGES`; the
  three skills suffix `qa-gate-{N}` / `qa-fix-{N}` at every gate, fix and PR-lead site, and
  the develop-story/develop-task orchestrator's duplicate `qa-cycle-{N}` / `qa-fix-{N}` blocks
  are gone. The cycle comes from one definition: the new `shared/resources/qa-cycle.sh`
  (bundled as `references/qa-cycle.sh`) prints the **highest-numbered** gate's cycle — not the
  newest by mtime, which ties in a fresh checkout and then sorts `gate.10` before `gate.2` —
  and **refuses** (exit 1, empty stdout, one warning) when no gate is numbered, because a guessed
  `1` would key every cycle to cycle 1's marker and reproduce the bug it replaces, wearing a
  suffix. Every fenced block that uses the cycle calls it, addressed from the repo root and
  rc-checked, since each block runs in its own shell. The contract gains a "once per issue, or
  once per cycle" table that cross-references the engine list rather than restating it.
  Guards: `comment-slot-coverage.test.mjs` fails on a bare or hard-coded cycle-scoped stage at
  any tracker or PR-lead site (floor ≥4 per population); `tests/qa-cycle.test.js` (23 tests,
  bash + zsh) proves the helper, the same-block and root-form call shape, and that no SKILL.md
  derives the cycle inline — including the two-line continued form the first guard missed.
  Six bugs across five QA cycles, each mutation-proved; the consumer criterion was met live on
  the task's own issue (`qa-gate-1..5`, `qa-fix-1..4`, in order). The finalise security probe
  then executed the boundary and found two more, both fixed: a gate filename with an embedded
  newline aborted the helper's loop and it exited 0 with a *lower* cycle (now pattern-checked
  before any arithmetic), and `isKnownStage` admitted `qa-gate-0`, a round nothing else in the
  chain recognised (now `> 0`; `007` still normalises to 7).

- **The card preflight now catches a section that is a label with nothing under it, and its
  clean result names its own scope (task 117).** `summariseSection` took a bold-only line
  (`**Functional**:`) as a section's first prose paragraph and stopped there, so the criteria list
  under it never reached the card — **29 of 120** task documents (2026-09-17, measured by the new corpus
  test) published `**Functional**` (or a run-on of label and bullets) as their entire Success Criteria
  or Breaking Changes block, and the preflight passed every
  one because its vocabulary was `missing` / `empty` and the block was neither. Bold-label lines are
  now dropped the way `###` lines are (every one, not only a leading one — the documents carry
  `**Functional**:` … `**Code Quality**:` in sequence), so the list under a label renders; a label
  with nothing under it is the new **`heading-only`** finding, defined by property (the property is
  a label's shape: one line, no sentence terminator, no list item on any line of its paragraph, and
  either bold-only or a short trailing-colon line — so plain terminator-less prose, `None` and a
  truncated paragraph stay content) rather than by regex. The epic spec's `**Label:**` transform now
  runs *after* the label drop, so epic cards get the fix too. The
  clean line — and a new `scope` field in `--json` — now reads `N card blocks resolve — this checks
  the card sections only, not template completeness`, because `ok: true` was being heard as a
  structural all-clear (task.103 passed it with ten sections of eleven). Proven in population form:
  `shared/resources/tests/card-preflight-corpus.test.mjs` walks the task corpus with a floor of 100
  documents and asserts zero; reverting the summariser turns it red at 28 (task.104's block was fixed in
  the document). **Body diff on next sync:**
  the affected cards gain their criteria list, which is the fix, but it will show as a description
  change on each. `task.104`'s Breaking Changes section was given a lead sentence — its card block
  resolved to `**Before** (…):` and stopped.

## [v0.48.0] - 2026-09-13

### Added

- **New skill: test-it** ([`skills/test-it/SKILL.md`](skills/test-it/SKILL.md)) — Universal autonomous test investigator, environment orchestrator, QA checklist executor, test author, and testing stack architecture documenter.

## [v0.47.0] - 2026-09-13

### Added

- **A new anti-pattern: _Never claim a relationship in an assertion that tests only co-occurrence_**
  ([`docs/reference/anti-patterns.md`](docs/reference/anti-patterns.md)). An assertion whose
  *message* claims *X routes to Y* while its *pattern* only checks that both names appear in the same
  slice of prose. It passes against the mutation it was written to catch, so mutation-proving
  **confirms** it — the message is what is wrong, and nothing executes a message. The lint that fails
  CI on it shipped in v0.46.0 (task 89); the class it names did not reach the collection until now.

- **Nine terms in [`docs/reference/glossary.md`](docs/reference/glossary.md)** — *diminishing-returns
  exit*, *Convergence check*, *install profile*, `invokes:`, *plain-language lead*, *slot*,
  *anchor-failed*, *card preflight*, *observation log*. The glossary gained nothing across v0.46.0
  while the vocabulary it exists to define roughly doubled.

- **A durable home for the repo's traps: [`docs/contributing/traps.md`](docs/contributing/traps.md).**
  The nine "things that cost time" entries — `command node`, the `.agents/skills` symlink, never edit
  `references/`, CI check counts, `mergeable` lies, the hand-maintained suite list, the `.gitignore`
  negation block, the next-heading lookahead, one-line `invokes:` — lived only in `.agents/handoff.md`
  §5, beside a state section that decays in days. The half that decayed discredited the half that did
  not. Moved verbatim with their measurement dates; the handoff now points here.

- **Seven tasks filed from the 2026-09-12 observation review** — 52 open observations worked to an
  empty queue: 13 actioned (prose edits staged for install; two already closed by earlier merges) and
  39 parked on the task or bug that carries their remedy. Tasks 113–119: develop-next's registry
  bookkeeping and merge gate; `mutation-proving.md` rewritten around what a mutation run can tell
  you (twelve observations, one document); finalise publish-time checks; QA-loop routes and
  preconditions; card-preflight `heading-only`; `probes_executed` from the engine; create-skill
  authoring guards.

- **Three general bugs and five tasks filed from a repo sweep** (2026-09-12), giving `/develop-next` a
  frontier again — it had returned `roadmap-complete`. Bugs 13–15: `change-log.js` drops prose and
  nested `###` on the un-migrated path (confirmed by execution, untested); the PreCompact hook posts
  bare `gh issue comment` / `gh pr comment` outside the comment contract and the `access.tracker`
  gate; `observation-log doctor`'s activation check is cwd-relative. Tasks 108–112: the bundler
  copies depth-relative links verbatim (864 broken links in 229 bundled files); a `run()` test for
  `sync-jira-story`'s transition-only write; a `session-handoff` skill; local/CI lane parity; the
  `hotfix.md` runbook rewrite.

### Changed

- **`/finalise` publishes after its last write, and verifies the head it publishes** (task 115 —
  observations #40, #48, #57, #59). Step 7 now has a *publish boundary*: the acceptance artefacts
  (document with `status: accepted`, DoD summary, sprint review, ticked registry) are **committed and
  pushed inside Step 7** (action 6a), asserted **tracked and on `origin/<branch>`** rather than
  merely present (6b), and the CI rollup is **read a second time on that pushed head** (6c) — HALT
  `ci-not-green-on-acceptance-head` on anything but `SUCCESS` — all *before* the PR comment, tracker
  comment, issue close and board move. Reading 1 (Step 6, the acceptance decision) stays in the DoD
  summary with its head; reading 2 is recorded on the PR canonical comment and in the implementation
  report, both outside the commit it verifies. The DoD running summary's header **no longer carries
  `**Status:** IN PROGRESS`** — its status is written once, as `**Final Status:**`; on task.106 the
  two disagreed and the file was posted to the PR verbatim. The orchestrator's Step 8 now commits the
  implementation report only. Step 5c asserts the cycle's gate and QA report are tracked and pushed
  before `/review-pr` reads the trail, and no step doc may suppress a `git commit`'s output or exit
  status (a swallowed hook rejection is how a PASS gate once certified an unpushed tree). Guarded by
  `evals/shared/tests/finalise-publish-boundary.test.mjs`, every assertion mutation-proved.

- **The CHANGELOG checklist box has a mechanism** (task 115, obs #59). Citation convention `(task N)`
  / `(bug N)` in `docs/contributing/releases.md`; `evals/shared/tests/changelog-entry-drift.test.mjs`
  fails CI naming every accepted task merged since the last tag that `[Unreleased]` does not cite
  (non-vacuity floor on the corpus read; tasks only until bugs 13 and 15 are backfilled); `/finalise`
  Step 7 action 6d warns `no-changelog-entry` at acceptance — advisory in this release, with the
  flip to blocking carried as a release-checklist line rather than a memory.

- **[`mutation-proving.md`](shared/resources/mutation-proving.md) is organised around what a
  mutation run can tell you, not around the two readings first noticed** (task 114 — observations
  #16, #18, #19, #26, #29, #32, #37, #41, #42, #45, #47, #55). The document covered the false GREEN
  and, since task 100, the false RED. Twelve observations from three days of QA cycles recorded
  readings it had no row for, each of which produced a false finding or a false "coverage gap" live:
  a mutation that reds the **wrong** test (a structural test fired while the parity test named for
  the property passed); one that reds **nothing** on a load-bearing branch no fixture reaches (same
  reading as dead code, opposite response, and the tempting move for both is deletion); a survivor
  because the mutated line **never fed the assertion**; a green because the edit **never applied**
  behind a `2>/dev/null ||`; a red that held **only because of today's corpus** and was scheduled to
  expire inside the same run; a guard **absorbed by a downstream fallback** that reasoning could not
  get past and enumeration found eight inputs for in a second; and a `git checkout --` restore that
  **deleted the uncommitted fix with the mutant**, after which four proofs measured the fix's
  absence. The document now leads with a **thirteen-row outcomes table** — what you saw, what it may
  mean, the discriminating question, what to do, and an outcome token — preceded by six **instrument
  rules** (snapshot with `cp`, baseline green between mutations, assert applied, predict the red
  test, ask what a broken probe would print, helpers return `{ ok, value }`) and one rule about
  checks (blind to what they do not iterate). The vacuity section gains a **seventh shape**, the one
  no mutation can reveal: no fixture instantiates the input class. **`qa-task` Step 3c and
  `qa-story`'s Mutation-Proof Spot Check** now record one line per proof carrying the test that went red and the outcome token —
  `covered` · `wrong-test-red` · `mutation-void` · `no-red-dead` · `no-red-untested` · `absorbed` ·
  `not-run` · `data-dependent` · `dev-only` — so "reds a committed test" and "development-time only"
  are written differently, where before both were `mutation-proven: yes`. The three consumer
  pointers that said "the four shapes" of a document that had six no longer state a count, and
  [`evals/shared/tests/mutation-proving-pointers-parity.test.mjs`](evals/shared/tests/mutation-proving-pointers-parity.test.mjs)
  fails on any pointer that does, and on the document's own heading disagreeing with its body —
  mutation-proved per the procedure it guards — the test's header carries the running tally: two at
  authoring, two at QA cycle 1 with the spellings the first version missed, two at QA cycle 2 with an
  overlapping-window decoy and a counted authored reference.

- **`/develop-next` records the acceptance for what it actually selected, and merges what
  `/finalise` actually accepted** (task 113 — observations #13, #30, #31, #34, #35, #46, #52, #53).
  Three orchestrator steps were written when the only input was a roadmap row and the only good gate
  was `PASS`, and never revisited when selection widened to the registries and `/finalise` learned to
  accept a `CONCERNS` gate with no open finding. **Step 4** is now "Record the acceptance" and
  branches on `item.source`: the roadmap arm is unchanged; the `task-registry` arm — the default path
  now that no phase is open, and improvised by hand on five consecutive runs — calls a new
  **`registry-tick.js --annotate --pr <n> [--issue <ref>]`** mode that appends `· PR #n merged` to the
  row's notes cell and fills `Issue` only when it reads as empty, and **never** writes Status (finalise
  owns that; two writers is what task.103 removed); the `bug-registry` arm states that there is no
  cell to write. **Step 3's** merge gate is now `accepted` ∧ gate ≠ `FAIL` ∧ no open `top_issues[]`
  entry, carried as a seven-row matrix — an `accepted` document with a `CONCERNS` or `WAIVED` gate and
  no open finding **merges** (task.105 was halted at 90/100, accepted, CI green, on the literal token);
  `FAIL`, an open finding, a non-`accepted` document or a missing gate still halt. `develop-batch`'s
  serial lane mirrors both. **Step 2** of the develop pipelines now re-reads the tracker key after the
  review returns — the review is what creates the issue for a fresh item — updates the lock's
  `tracker_issue`, and fires `work-started` once when the key went from empty to set, so a new card
  moves off the first column without a hand fix. Fixture tests on the annotate mode (mutation-proven),
  shape tests with per-row floors on both orchestrators and the step-2 contract. Two QA refute cycles
  then hardened the edges: `--issue` is validated (no `|`, CR, LF, empty or flag-shaped values), the
  notes cell is resolved from the row's own table header and refused on a data column, only an
  `accepted` row is annotated (the notes cell is parsed for dependencies), and the `already` branch
  commits a registry edit left on disk by a crash.

- **The bug-fix runbook is rewritten against the pipeline that exists**
  ([`docs/runbooks/bug-fix.md`](docs/runbooks/bug-fix.md), task 107). The page had been overtaken
  twice without being revisited. Its "Steps" block was
  `qa-story → create-bug-report → [developer fixes] → qa-story → commit-changes` — the pre-`/develop-bug`
  manual loop — so a reader did the orchestrator's job by hand and never learned it was there. It also
  mentioned no tracker at all (`grep -c 'tracker\|jira\|github_issue'` returned **0**, five releases
  after `sync-{jira,github}-bug` and `ensure-bug-{jira,github}-issue` shipped), and listed two of the
  three bug modes, leaving a reader with a cross-cutting defect no route at all.

  The page now carries the mode table with all three filename patterns and numbering rules, the
  `/develop-bug` 8-step pipeline with its `/review-bug` fix-readiness gate and both branch models, the
  tracker-sync step on both `TRACKER` arms with their differing parent linkage (GitHub sub-issue vs
  Jira sibling-plus-issue-link), the artifacts a run leaves on disk, and a runnable verification block.
  It stays inside the ~200-line satellite budget that
  [`docs/runbooks/README.md`](docs/runbooks/README.md) sets for it, borrowing the anchor runbooks'
  section shape rather than their length.

- **`docs/concepts/which-path.md` routes a defect to the bug path.** The decision tree offered no bug
  branch: a reported bug reached `/create-story` through the "user-facing" arm, and a cross-cutting one
  reached `/create-task` through the "internal" arm. Neither produces a bug document, so the
  reproduction record, the Status History and the registry row were all lost at the first question.
  A defect check is now Question 1 — ahead of user-facing, so non-user-facing defects are caught too —
  with the hotfix boundary preserved as its follow-up. Added to all three representations the page
  keeps in sync: the flowchart, the prose fallback and the quick-reference table.

- **The diminishing-returns exit is documented as the three-condition guard it is.** Every page
  describing it — the runbook, troubleshooting, the FAQ, the glossary — stated *two consecutive
  zero-HIGH gates plus test-only findings*, which is the short form and **more permissive than the
  engine**. Two conditions were missing from the prose: a finding carrying **no `file:`** fails on
  its own (condition 2 is opt-in on positive evidence), and **any non-`pass` `nfr_validation` status
  vetoes the exit** even when every finding sits inside `qa.testArtifactGlobs` — evaluated *before*
  the machinery check, because a product defect filed against a test file would otherwise satisfy it.

  A doc that makes a guard sound more permissive than it is will be trusted in exactly the runs where
  it should not be. The full condition table now lives **once**, in
  [QA Flow → How the loop ends](docs/runbooks/qa-flow.md#how-the-loop-ends); the other three pages
  carry the short form and point at it, rather than restating a three-condition rule four times.

- **`AGENTS.md`'s Task Registry TL;DR names the tick's owner.** Task 103 gave `/finalise` the Status
  column via `registry-tick.js`; the always-loaded summary still described only the create-time half,
  so an agent reading it would hand-tick a row it no longer owns.

- **Roadmap Phase 5 archived; roadmap rows declared optional for registry-selected items**
  ([`docs/development/project-completion-roadmap.md`](docs/development/project-completion-roadmap.md)).
  All 25 Phase 5 rows were ticked and the phase was still on the live page; no phase is open now and
  the registries are the whole frontier. The recurring "accepted task has no roadmap Change Log row"
  drift (fifth recurrence; T99–T105, T107) is settled by rule rather than backfill: the registry row
  and the document, both written by `/finalise`, are the record; a roadmap row is for phase-row items.

- **`select-next.mjs --batch` says why it is empty on a registry-only frontier.** The registry
  fallback is single-select by design (registry rows carry no `touches:` annotation, so
  write-disjointness cannot be established for a parallel batch), but the empty-batch `detail` read
  "no ready rows in any phase" and `develop-batch`'s STOP branch said "only blocked/gated/manual
  rows remain" — false in what is now the normal state, with `/develop-next` selecting B13 at the
  same moment. Both now name the single-select fallback and route the operator to `/develop-next`;
  the SC10 unit test asserts the message.

- **`AGENTS.md` states the call-site coverage test's real scope.** It claimed the test "fails on a
  bare `gh issue comment` invocation in shipped source"; the test scans `SKILL.md` and
  `shared/resources/*.md` only, and a shipped shell hook carries exactly that call (bug 14). The
  sentence now says "canonical Markdown" and names the gap.

### Fixed

- **The bundler copied depth-relative links verbatim, so every bundled `references/` file carried
  broken links** ([task 108](docs/tasks/task.108.bundler-rewrites-relative-links/task.108.bundler-rewrites-relative-links.md)).
  `bundle_skill.py` rewrote the explicit `shared/resources/X` spelling and nothing else; a bare
  sibling `open-knowledge-format.md` or a `../../docs/…` path, authored at `shared/resources/` depth,
  resolved one level wrong from `skills/<skill>/references/`. **845 broken links in 215 files**,
  measured 2026-09-12 — and both guards certified them: `--check` compares copy to source, and
  `docs-link-check.yml` never reads `skills/**`. The bundler now resolves each prose link against its
  source and applies one rule — inside the skill → relative, anything else → the upstream
  `blob/develop` URL — with fenced blocks, code spans and `{…}`/`[…]`/`<…>` placeholders left alone.
  `package_skill.py` imports that pass instead of re-declaring its regexes, writes the bundled bytes
  (not the raw source) into the zip, no longer produces duplicate zip entries, and applies the
  outside-the-skill rule to a skill's own `README.md`. Guard: `tests/bundled-links.test.js` under
  `npm test`, with a non-vacuity floor (≥ 200 files, ≥ 1,000 links). **Mechanical churn:** the
  first `npm run bundle` after this rewrites ~210 bundled `.md` files; that diff is the fix landing,
  not authored change. Eight skill-native reference files and three template copies carried links
  wrong at the source and were fixed as found.

- **Tree-derived counts stated as standing fact, in three places.** The ShellCheck lane's input size
  was written as "247 files, 56 sources, 191 copies" in the workflow comment, `CONTRIBUTING.md` and —
  added during the v0.46.0 release sweep — `docs/contributing/releases.md`. Measured five days later:
  **266 / 58 / 208**. Correct when written, wrong on the next release, and unfailable because it is
  prose.

  The third instance is the instructive one: it was produced *by* a documentation sweep, which read
  `CONTRIBUTING.md` to describe the lane and copied its numbers without running the command behind
  them. **Reading prose to write prose propagates whatever was already wrong and stamps it with a
  fresh commit date.** Fixed by printing the invocation instead of its output, and keeping a figure
  only where it carries an argument the reader cannot reconstruct — with an explicit measurement date
  on it.

- **`npm run bundle -- --check`, `generate-skill-deps`, `skill-deps:candidates`,
  `test:tracker-access` and `test:bitbucket-auth` were documented nowhere.** Now in `README.md`,
  `CONTRIBUTING.md`, [`docs/contributing/packaging.md`](docs/contributing/packaging.md) and
  [`source-tree.md`](docs/architecture/concepts/source-tree.md) as appropriate — including the
  `AMBIGUOUS` verdict on `skills/create-skill/references/skill-dependencies.json`, where
  `npm run bundle` reports `in sync` and `--check` reports a problem, because `.json` carries no
  provenance banner and the bundler will not overwrite a file it cannot prove it wrote.

- **Six broken links in `SKILL.md` files.** `docs/placeholders.md` (deleted in the docs restructure,
  content now in `docs/reference/configuration.md`) from `deploy-remote`, `docker`, `nestjs-debug`,
  `qa-task`; `docs/development/documentation-conventions.md` from `create-parallel-stories` and
  `documentation-standards-validator`, now pointing at the standards pages that replaced it. CI's
  link check is path-filtered to `docs/**` and never saw them.

- **The onboarding PRD and its shipped example linked to `~/.claude/plans/…`**
  ([`docs/prd/onboarding/prd.onboarding.md`](docs/prd/onboarding/prd.1.onboarding/prd.1.onboarding.md),
  [`examples/prd-example/prd.onboarding.md`](examples/prd-example/prd.onboarding.md)) — a live link to an
  agent scratch file, in the example that teaches the plan-location rule forbidding it. Replaced with
  a note that the pre-flight plan is not retained.

- **`docs/reference/configuration.md` used the `.claude/skills/` path** in the `--probe-workflow`
  example; every other reference is `.agents/skills/`.

- **`setup-consumer.sh` said "same candidate order as install-hooks.sh" and was missing the two
  `develop-bug` entries** that `develop-pipeline-install-hooks.sh` has. Added, in the same order.

## [v0.46.0] - 2026-09-10

### Added

- **A CI lint for assertions that claim a relationship but test only co-occurrence.** Task 77 hit the
  same bug **six times across eleven independent gates**: an assertion claiming *X routes to Y*, *X
  fires at Y*, *X owns Y*, while establishing only that both names appear somewhere in the same slice
  of prose. Every one passed against the mutation it was written to catch. **Two of the six were
  written inside the fix for the previous one** — widening the regex is the natural repair and is also
  the defect. Each was found by a human reviewer, one at a time, over roughly a dozen cycles.

  `tests/lib/relationship-assertion-lint.js` makes the class a CI failure instead of a reviewer's
  lucky catch. Four rules, **structural rather than textual** — it scans with a state machine that
  understands strings, regex literals and comments, then reasons about each assertion's *pattern* and
  its *message* separately. A lint against co-occurrence matching, implemented as a co-occurrence
  match, would be self-defeating. Every rule requires a **conjunction** — the defective shape *and* a
  message claiming placement or a mapping — which is what makes it usable rather than noisy; the
  false-positive rate was driven from 61 to 0 across three measured narrowings.

  All six historical instances are fixtures, reconstructed with `git show` from the commits that
  closed them, plus two negative controls that survived adversarial attack. A **reachability guard**
  appends a bait assertion to every corpus file, so the analyser cannot go blind quietly — that guard
  is what M13 of the nine mutation proofs exists to prove can fail at all.

  **It found six live instances of its own bug class on its first run**, on a tree everyone considered
  finished. Three were residual copies of the very assertions task 77 spent eleven gates fixing, still
  standing beside their replacements.

  **Known limitation, stated where it will be read**: the lint models the six shapes that happened. A
  seventh in an unmodelled shape passes, and `mutation-proving.md` says so beside the lint it points
  at. (task 89)

- **The plain-language lead now reaches the pull request, not only the tracker card.** Tasks 104 and
  105 gave every *tracker* comment an opening paragraph a non-technical reader can follow. Anyone
  who then clicked through to the PR landed on the most technical text this pipeline writes — a
  five-row Definition of Done table, a QA review of findings, a code review of file-and-line
  references. The chain a stakeholder actually walks is board comment → pull request → detail, and
  it was readable at the first step only.

  **Eleven pull-request conversation templates** now lead: the DoD comment, `finalise`'s canonical
  summary, the three board-warning notices, the DoD-gaps comment, both QA reviews, the `qa-fix`
  summary and the two review-skill summaries. The one engine-built body —
  `pr-inline-comment.js`'s `buildSummaryBody()` — leads too, while a caller-supplied
  `--summary-file` still wins outright and is never double-led.

  **Per-line inline findings deliberately carry no lead.** A comment anchored to line 47 of a diff
  has exactly one reader, and that reader is reading the diff. The exclusion is held by two tests
  rather than by a sentence in a task document that disappears on acceptance.

  New `shared/resources/stakeholder-summary-cli.js` so a shell call site obtains its lead **once**,
  above the GitHub/Bitbucket arm split — eleven sites × two arms is twenty-two places one lead could
  drift into two. The PR stages come from the same catalogue as the tracker stages, so where a
  moment exists on both, one stage renders both and there is a single vocabulary.

  Demonstrated on itself: this task's own QA gate decision and review comments were posted to
  PR #381 by the feature the task adds. Three QA cycles (CONCERNS 80 → PASS 95 → PASS 90), Step 5c
  APPROVE, 15 adversarial probes with 0 reproduced. **Residual, deliberate**: the eleven new call
  sites have no automated shell coverage — `shellcheck` lints tracked `*.sh` and this change adds
  none, and Step 4b refuses the blocks as `mutating` because `node` is fail-closed in the snippet
  allow-list. They were linted by hand, which is a one-off and not a guard. (task 106)

- **Every tracker-comment call site now feeds the lead real values, and the seven that bypassed the
  engine stopped bypassing it.** Task 104's lead worked and said the same thing every cycle, because
  no call site told it anything specific. **24 call sites** now pass `--slot` values, up from zero —
  the comment names the pull request, the verdict, the round number and the count. `review-story` was
  the last `review-*` skill whose GitHub arm sat off the CLI; its two arms are now literally one
  call, so one review outcome reads the same way on either tracker.

  The **seven bare `gh issue comment` sites** are the more consequential half. Unmarked, so a resumed
  run posted a second copy; `gh`-only, so a Jira project silently received nothing at all. They now
  take the same path as everything else, gaining an idempotency marker and becoming postable on Jira.

  **A guard already existed for this, named the exact bug, and passed all seven sites.**
  `mutation-call-site-coverage` has watched `gh issue comment` since tasks 51–56 with
  `tracker-comment.js` listed as its required chokepoint. Two independent defects blinded it, and
  **fixing the first changed nothing** — the mutation proof stayed green, which is how the second was
  found. A third hole (`cmd && gh issue comment …`) turned up afterwards by *probing* the repaired
  guard with eight shell forms rather than reading it. One sufficient explanation for a miss is not
  evidence it was the only one.

  The durable output is **Guard B** (`shared/resources/tests/comment-slot-coverage.test.mjs`): every
  call site must pass a slot, *and* every slot name must be one its stage's template actually reads —
  importing the mapping from `stakeholder-summary.js` rather than restating it. The engine validates
  no slot names, so a wrong one posts successfully, reports `posted: true`, and is discarded in
  silence; this task shipped three such names into review precisely because each is a real slot on a
  *different* stage.

  **Residual, deliberate**: the seven converted sites give up the 3× exponential backoff they had.
  The engine owns the `ACCESS_TRACKER` deferral gate but has no retry, and re-wrapping would
  double-defer. A real reduction in resilience, traded knowingly. (task 105)

- **Every comment this repository posts to a tracker issue now opens with a plain-language lead.**
  Stakeholders who read the board — and only the board — reported the pipeline's comments as
  unreadable, and they were right: they opened with gate verdicts, step numbers, file paths and
  scores on scales nobody outside the pipeline knows. A comment now begins with two to four sentences
  answering *what happened, what it means, what happens next*, then a `---`, then everything the
  comment used to say, **unchanged**. Nothing was taken from the developer; something was added for
  everyone else.

  **No call site was edited.** `tracker-comment.js` renders the lead from the `--stage` every caller
  already passes, so every existing site gained one the moment this merged — and **a comment for
  which no lead can be produced does not post**: no template and no `--summary-file` is exit 2, with
  nothing sent. That is the whole design. A call site cannot forget a lead it never supplies, and a
  new stage cannot ship without one. This repository supplied the counter-example itself: a comment
  convention that was documented, not enforced, and that seven sites still bypassed months later.

  Two rules carry the weight. **A verdict token is mapped, never passed through** — `CONCERNS` tells
  an outside reader nothing about whether to worry, and an unknown verdict renders "the results are
  recorded below" rather than defaulting to reassurance, which is the one direction this must not
  fail in. And **every template must read correctly with no slots filled**, because the slot-free
  rendering is what shipped first and is therefore the most visible and least exercised.

  Engine: `shared/resources/stakeholder-summary.js` (pure — a frozen per-stage catalogue and
  `renderLead(stage, slots)`; no I/O, no `process.exit`), specified in
  `shared/resources/stakeholder-summary.md`. The catalogue is keyed by `COMMENT_STAGES`, which its
  test **imports from the engine rather than restating**, so adding a stage without a lead turns that
  test red before the stage can be used anywhere.

  The blocking defect found in review is worth recording: slot values arrive from the CLI as strings
  and were consumed by truthiness, so `--slot blocking=false` rendered *"Some things need answering
  before work can start"* — the exact opposite of the caller's intent, in the one paragraph aimed at a
  reader who cannot check the body underneath it. **A missing lead is a gap; a confidently wrong one
  is misinformation.**

  **Known limitation**: the `---` separator renders on GitHub and is dropped on Jira, whose ADF
  converter emits no rule node. Accepted and documented rather than fixed — teaching the converter
  would change every Jira description this repo renders. (task 104)

- **The task-registry row now has an owner: `/finalise` ticks it, and CI fails when it drifts.**
  `docs/tasks/task-registry.md` carries a Status column per task and *nothing wrote it after
  creation*. `create-task` appended the row, `develop-next` only read it as a selection fallback, and
  `finalise` — which does set the document's `status: accepted` and `completed_date` — touched no
  registry at all. Seventeen rows (T67–T96) were finished, accepted and merged, and never ticked; the
  registry reported 22 open tasks when 5 were, and it was wrong for weeks.

  It survived that long because **nothing failed on it**. The selector judges eligibility on the
  document's own frontmatter, never on the row, so a stale row cannot cause a finished task to be
  re-selected. The entire cost fell on human readers, on the one question the registry exists to
  answer. A cost with no failure attached is a cost nobody is told about.

  Two changes, in the order they matter:

  - **`evals/shared/tests/task-registry-drift.test.mjs`** fails when a task document reads `accepted`
    and its row does not, or the reverse — a row claiming work is finished that the document says is
    not. It imports the registry parser and the lifecycle vocabulary from `select-next.mjs` rather
    than restating either, and carries a non-vacuity floor: a parser that stopped matching would
    otherwise report a clean, reassuring zero, which is a failure this repository has seen before.
    Only the `accepted` predicate is compared, so a task legitimately mid-flight and a `cancelled`
    task do not trip it — a check that fires on healthy states is one that gets muted.
  - **`shared/resources/registry-tick.js`**, called from `/finalise` immediately after it writes
    `status: accepted`. One moment, one writer, so the row and the document cannot disagree by
    construction — strictly stronger than detecting a disagreement afterwards. The pre-merge timing
    is correct for the *Status* column, which mirrors the document's status; the row's prose note may
    still cite a PR that has not merged, and nothing reads that column.

  **The write never blocks acceptance.** Every outcome exits 0, including "no row found" — refusing
  to finalise genuinely complete work over a human-readable index line would trade a cosmetic defect
  for a stuck pipeline. The check is the loud backstop, so a no-op is caught rather than lost.

  It is a CLI rather than a paragraph in `finalise/SKILL.md` because two behaviours had to be
  *proved*: that lite mode still ticks, and that a **story** run does not attempt a task-registry
  write. Prose admits only a grep of itself. The story guard therefore lives in the writer — which
  returns `not-a-task` for a story, epic or bug document — rather than in a condition every caller
  has to remember, and the lite-mode guarantee is pinned by a test that asserts the CLI's entire
  argument surface, so a mode-conditional flag cannot be added without that decision being made
  deliberately.

  Also corrected: **epic 3's registry row**, found by measuring the sibling registries. The bug
  registry was measured too and is clean; neither gained a check, because the epic documents carry
  `status: "✅ Accepted"` against a lifecycle spec that says `lowercase-kebab-case`, and settling
  that is its own change.

- **The card preflight now runs where the defect is created, not one step after it.** `--check-card`
  is offline — no auth, no network, no writes — and it reports whether a document will publish a
  complete tracker card or a thin one. All three `review-*` skills ran it. None of the three
  `create-*` skills did, so the check sat one step *after* the moment the defect it catches is
  introduced.

  The cost was measured, not hypothetical: `task.99` was authored without a `## Success Criteria`
  block, and the first thing to notice was a zero-tolerance corpus assertion on PR #355 — a full
  push–CI round trip for something an offline call catches in under a second. Second known occurrence
  of the class. The failure is **silent by construction**: a heading the spec does not recognise
  raises no error, the sync succeeds, reports success, and publishes a thin card. There was nothing
  for an author to notice.

  `create-task`, `create-story` and `create-epic` now each run the preflight on the document they
  just wrote, via the new tracker-neutral `shared/resources/card-preflight.js`, specified in
  `shared/resources/authoring-card-preflight.md`. **Advisory at authoring, blocking at review** — the
  CLI exits 0 even with findings, because a gate at authoring pushes an author toward writing filler,
  and filler is worse than a thin card since it looks deliberate. The advise-then-gate split in
  `review-*` is unchanged.

  **The section specs now live in exactly one place**, as `CARD_SECTIONS_BY_KIND` in
  `shared/resources/jira-sync.js` beside the `checkCardSections` that consumes them; all four
  `sync-jira-*` scripts re-export from there. There turned out to be **four** specs, not the three the
  task assumed, and "exactly one place" was unsatisfiable until the fourth moved too. A test asserts
  the one-definition property with a non-vacuity floor, and a second asserts every generated
  `references/` copy still matches its source — one *authored* definition is only one *effective*
  definition while the copies match.

  Two findings from the run generalise. The new CLI hand-rolled a frontmatter parse the library
  already exported, and the two diverged — latent across all 177 documents in the repo, which is how a
  parse divergence stays invisible. And the *fix* for that leaked the whole document body into the
  `--json` payload (17.3 KB of 18.3 KB), a regression introduced by a fix and invisible to a gate that
  had already passed. That is the case for a lens that runs *after* the gate.

  **Known gap, filed rather than forgotten**: bug reports have no card preflight at any layer — not at
  authoring, not in `review-bug`, not in the CI corpus. The spec move already lands the bug spec in
  the shared definition, so the follow-up is a call site and a test, not another move. (task 102)

- **The develop loop's fast gate now refuses to start when its command names a script the project
  does not define.** `develop.fastGateCommand` fell back to `npm run ci:fast`, which a consumer need
  not have. Nothing checked that before use, so the mismatch surfaced *mid-iteration* as
  `Missing script: ci:fast` — the point at which a substitute gets invented under time pressure. On
  the run that produced this change the substitution was invented per-run, so the fast gate silently
  differed between runs and nothing recorded that it had. A default cannot know a consumer's script
  names; it can refuse to start when it is wrong.

  A precondition now runs **once, before the loop's first iteration** (not in the per-iteration
  capture block), extracts the script name from a command beginning `npm run <script>`, checks it
  against `npm run`'s own listing, and HALTs naming both `develop.fastGateCommand` and
  `skills-config.yaml`. It never substitutes: choosing a replacement gate decides what every
  iteration is checked against, and that belongs in config where the next run reads the same value.

  **Anything the extraction cannot parse is skipped, never failed** — `prettier --check . && jest`,
  `make test`, `pnpm run ci:fast`, `npm test`, and an unset value all pass through untouched. The
  fail-safe direction points at skipping deliberately, and is the opposite of the QA loop's exit
  condition: a false HALT here would block correct consumers, while a false skip merely restores
  today's silent mid-loop death. A compound command that *begins* `npm run <script>` is the one
  exception — its first component is checked, because that component must exist for the command to
  get off the ground.

  `npm run ci:fast` is now documented as a **suggested value for required configuration** rather
  than a default that works everywhere, in all six places that state it — the develop loop, the
  qa-fix cycle, `develop-bug`'s verify cycle, `skills/develop/SKILL.md`,
  `skills/develop-next/SKILL.md` and `docs/reference/configuration.md`. Behavioural and intended: a
  consumer whose gate does not resolve now fails at startup with an instruction instead of mid-loop
  without one.

- **`mutation-proving.md` now covers the false RED, not only the false GREEN.** The document's
  procedure and its *"When the proof does not go red"* table were both organised around a green run
  that should have been red — the case that announces itself. Nothing addressed the mirror: a suite
  that goes red for a reason other than the behaviour you broke reads exactly like a dead mutant,
  and is *more* persuasive, because red was the prediction. Five invalid probe readings across two
  independent runs and two repositories drove this; three of them were false REDs.

  The new `## When the proof goes red for the WRONG reason` states the asymmetry plainly — a false
  GREEN leaves a survivor, which is a finding, while a false RED writes `dead` into a row nothing
  executed, certifying coverage that was never exercised — and gives a four-row table keyed on why
  a suite went red: *a real kill*, *environmental refusal*, *invocation error*, *wrong thing
  mutated*. Rows two and three each recorded four dead mutants having run **zero** tests; in one,
  the reading was convincing precisely because the repository's own node-major guard was working as
  designed and refusing the run.

  Probe validation is **three mechanical checks plus one judgement**, and the split is the point.
  The three — baseline GREEN with the *exact* command the matrix will use, one known-bad mutation
  red and killed by its **named** case, and the existing applied-check `diff` — cost about twenty
  seconds and are stated as cheap on purpose. The fourth is that the mutation must change the
  *value* under test rather than merely produce a diff, and it carries no command and no time claim
  because nothing external can perform it: a mutation that mangled a shell variable
  (`STATU S="ready"`) landed a real diff, turned the suite red as predicted, satisfied every
  mechanical signal, and proved nothing. **A matrix collected before these four checks proves
  nothing in either direction.**

  Ships into `develop`, `double-check`, `finalise`, `qa-story`, `qa-task` and `review-security`.
  Purely additive — the false-GREEN material, the six shapes and `## Do not claim it unless you did
  it` are unchanged. (task 100)

- **The snippet-execution gate now sees commands written in markdown table cells, not only fenced
  ` ```bash ` blocks.** The places table-cell commands appear are disproportionately *verification*
  commands, where a false pass is the worst available failure — and task 77 shipped one: a predicate
  in `develop-pipeline-resume-contract.md`'s Steps 5–6 verification cell that returned a false PASS
  under zsh whenever its glob matched nothing, and would have verified a run with **no QA artifacts
  at all** as complete. Three QA cycles and a full CI run missed it, for one reason: the extractor
  only looked at fences.

  `extractTableCellCommands()` merges into the same block stream, so classification, the allow-list,
  the sandbox and the dual-shell comparison are untouched — a table-cell command runs through exactly
  the same code as a fenced one. A span is in scope when it sits in a genuine table (delimiter row
  required), its column header names a command, it is backtick-delimited, it contains whitespace, and
  it is not inside a fenced block. The column restriction is a **noise bound, not a safety one**:
  backticked spans in table cells are overwhelmingly field names, statuses and verdict tokens, and
  feeding all of them to a fail-closed classifier would push most documents into
  `no-executable-blocks` — the "noise trains reviewers to ignore it" failure the rule doc argues
  against.

  Two properties of table cells that fenced blocks do not have drove two separate fixes, and the
  second was **a regression introduced by the first**, caught by the QA loop's refute pass:

  - A pipe inside an open backtick span is **content**, not a delimiter. This diverges from GFM,
    which splits an unescaped pipe even inside a code span — deliberately, because rendering cares
    where the cell boundaries are and this engine cares whether a command was seen at all. Without
    it, one unescaped pipe in *any* cell of a row shifted every later column, so a well-formed
    command in the command column was dropped and the file reported zero blocks, zero findings and
    no note.
  - An **escaped** backtick outside a span is a literal backtick and does not open one. Two of them
    in a row otherwise read as a span opening and closing, collapsing the whole row to a single cell
    — the same silent-drop class, reintroduced by the fix for it.

  `shell-disagreement` gained a `channel` (`stdout` / `status`). The comparison was stdout-only, and
  the task-77 predicate prints nothing under either shell: its entire defect is the exit status
  (`bash` 2, `zsh` 0). The two channels are each other's blind spot and this repo has now shipped one
  of each. `kind` is unchanged, and the addition cannot turn a clean file red — a status disagreement
  implies a non-zero status, which has already raised `execution-failure`.

  Every result and finding carries `origin` (`fence` / `table-cell`) and the report annotates
  `line N (table cell: Verification command)`, because the two constructs are fixed in different ways.

  Verified by execution rather than by reading: **26 adversarial probes** across QA and DoD, including
  12 that tried to reach `runnable` with a mutating command through the new path — all refused, nothing
  escaped the sandbox. **A seven-mutation matrix**, every added behaviour reverted one at a time, each
  red, restored green. And a **corpus measurement**: of 182 tracked `SKILL.md` and
  `shared/resources/*.md` files, 4 carry table-cell commands, contributing 42 new blocks and **zero**
  new findings — so the change is protective going forward rather than a change to what the gate
  reports today. One file got *cleaner*, because two now-runnable cells falsify
  `zero-blocks-executed`'s premise; that guard is a coverage statement, not a defect, and both halves
  of the resulting behaviour are pinned by tests.

  Two limitations are documented rather than fixed, neither with a corpus instance: a blockquoted
  table is not recognised, and an unequal backtick run truncates the span.

### Fixed

- **`bundle_skill.py` now follows shell dependencies sourced as `"${var}/dep.sh"`, and asserts the
  dependency graph it produced instead of assuming it.** `SH_SIBLING_RE`'s prefix alternation
  covered `$(dirname …)/` and `./` but not the `${var}/` spelling — which is exactly what
  `shared/resources/resolve-observation-workspace.sh` uses — so `read-config.sh` was never bundled
  into `skills/observe-work/references/`. The three spellings are interchangeable to bash and
  distinct to the regex, so the one nobody wrote a case for stayed invisible.

  It stayed invisible after runtime too, because the consumer degraded **softly**: the resolver
  printed a warning, left `read_nested_config_key` undefined, still exported a workspace and still
  exited 0 — so the documented guard `source … || exit 1` never tripped, and a missing config tier
  was indistinguishable from an absent one.

  Widening the alternation is exact rather than speculative: across every `shared/resources/*.sh` in
  the tree it adds **one** match and **no** false positives. Alongside it,
  `assert_sourced_siblings_landed()` re-reads every bundled `.sh` and fails the bundle when a sourced
  sibling with a shared source did not land. Two properties make it worth having — it uses a matcher
  **independent** of the one under test (the first version reused `SH_SIBLING_RE`, inherited its
  blind spot and passed vacuously on the exact defect it was written for), and it carries a
  **non-vacuity floor**, so a `.sh` that visibly sources something but yields no matches reports a
  broken scan rather than a clean graph. Mutation-proven: reverting the regex while keeping the
  assertion makes the assertion fire and exit 1.

### Added

- **The QA gate's security verdict now states how it was reached.** `nfr_validation.security` was
  `{status, notes}`, so a `PASS` derived from executing twelve hostile candidates and one derived
  from reading the diff rendered as the same sentence — while the most rigorous consumer in the
  system, task.74's `SAFETY_REPROBE`, parsed that field **mechanically**. The most exacting trigger
  was fed by the least exacting input, and the schema could not tell the two apart.

  The block gains `evidence: measured | reasoned | unverified` and `probes_executed:`, defined once
  in `shared/resources/qa-gate-security-evidence.md` and referenced from `qa-story`, `qa-task` and
  the re-review rule rather than restated in each. `measured` requires `probes_executed > 0` —
  asserting it with a zero count is a schema error, enforced across the whole on-disk gate corpus.
  `review-security`'s machine block already emitted the same two keys, so a QA cycle lifts them
  rather than translating; the value domains are **nested, not equal** (`{measured, reasoned}` ⊂
  `{measured, reasoned, unverified}`), because `unverified` is the gate-only value meaning no review
  supplied a verdict, which a review that ran can never say.

  **Clause 1 of the re-review trigger now has two halves that fail in opposite directions, and the
  asymmetry is the feature.** The `status` half fails **closed** — an unreadable gate is not
  evidence of a failure. The `evidence` half fails **open** — a missing key reads as `unverified`
  and fires. Written the other way, every gate produced before this field existed would report "no
  trigger" and the widening would accomplish nothing while appearing to work, which is precisely the
  `\s`-vs-POSIX bug the same file already records. A gate with no `security:` **block** remains a
  non-trigger: absence of the key means the verdict does not say how it was reached; absence of the
  block means the gate makes no security claim.

  Three consequences worth stating plainly. The probe was rewritten to bound the security block by
  indent, so a later NFR axis's keys can never be read as security's. Three pre-existing parity
  assertions changed **deliberately** — three real gates (`task.67.gate.2`, both `task.74` gates)
  carry `security: PASS` with no `evidence:` key and now fire on absence; each site records why, and
  a companion test re-pins the `status` half so it is not left silently untested. And the evidence
  half **masks** a hijacked first `status:` slot, so the placement constraint keeps its own negative
  control with evidence supplied rather than relying on the new trigger to catch it.

  Mutation-proven on all three mutations the task specified. The second exposed a real defect in the
  new corpus check: it used `git ls-files`, which lists only **tracked** files, while a QA gate is
  written and checked *before* it is committed — the one moment the check exists for was the moment
  it saw nothing.

- **A diminishing-returns exit for the QA loop.** The loop had one stall guard, the Convergence
  check, and it measures HIGH findings. A run that reaches zero HIGH but keeps producing MEDIUM and
  LOW findings *inside its own test machinery* satisfied nothing that guard looks at, so it ran to
  the five-cycle limit refining pins while the product had been finished for two cycles. Measured on
  a consumer run: HIGH `2, 0, 0, 0` across four cycles, 21 findings, **not one of them in the three
  fixes the task existed to make**.

  The two guards are opposites and now say so. The Convergence check fires when HIGH findings
  *remain and stop falling* and it **escalates** — the loop stopped working. The new exit fires when
  HIGH findings are *gone* and the residue is entirely machinery, and it **exits cleanly** — the loop
  finished working. Escalating the second would misreport finished work as stalled. Neither can claim
  the other's run: the exit requires two consecutive zero-HIGH gates, so a flat non-zero sequence is
  never its business.

  The Convergence check's arithmetic, its `HIGH_N` awk and its escalation text are **byte-unchanged**
  — verified by diff, not by assertion. The exit does not recount HIGH; it takes the sequence the
  Convergence check already recorded, because two implementations of one count drift silently and
  would leave the two guards disagreeing about the same run while each looked right alone.

  It hands to **5c**, exactly as a clean gate does. Since 5c became the loop's exit gate the only
  route to Step 7 is a PR conformance review, and this must not become the one path around it — that
  would make it a *weaker* exit than a `PASS` takes, on a run that by construction has stopped
  finding blockers.

  Engine: `shared/resources/qa-diminishing-returns.js`, a pure library (no filesystem access, never
  throws) whose only caller is the prose gate — the shape `review-report-freshness.js` already
  establishes. 33 tests replay reconstructed gate sequences through it, including an anti-vacuity
  fixture where every condition holds *except* the glob match. Mutation-proved eight ways; the
  eighth mutation initially stayed green, because no fixture distinguished "two consecutive
  zero-HIGH gates" from "the latest gate is zero" — a `2, 1, 0` case was added for it.

- **`qa.testArtifactGlobs`** — which paths the exit above treats as test machinery rather than
  product. **Defaults to `[]`**, which matches nothing, so the exit never fires and an unconfigured
  project keeps today's behaviour exactly: the fail-safe direction is the default rather than
  something to opt into. A finding with no `file:`, or one no glob covers, **fails** the condition —
  the exit is opt-in on positive evidence and never on absence. Matching is on whole path segments,
  so `src/latest-price.ts` is production code whatever letters it contains.

- **`observe-work`** — a meta-skill that observes the working session for skill-improvement signals,
  writes each as an observation to a durable log, and periodically reviews that backlog to stage
  skill updates for a human to install. The log is a directory of one Markdown file per observation;
  every read and write goes through `shared/resources/observation-log.js`, which owns id derivation,
  the archival sweep and the frontmatter parse, so no snippet can hand-roll them. The workspace is
  resolved once by `shared/resources/resolve-observation-workspace.sh` and never derived from the
  cwd — an ephemeral anchor (`/tmp`, `.claude/worktrees/`, a linked git worktree) is refused rather
  than warned about, because a log written into a torn-down checkout does not error on the next
  scan, it reports zero observations.

  Methodology adapted from [task-observer](https://github.com/rebelytics/one-skill-to-rule-them-all)
  by Eoghan Henn (CC BY 4.0); the methodology is kept, the mechanism is a rewrite. Tasks 93–95.

  Shipped with it: the `observations.workspace` config key and the `OBS_STALE_DAYS` environment
  variable documented in [`docs/reference/configuration.md`](docs/reference/configuration.md);
  reciprocal boundary notes in `autoskill`, `remember-insight` and `double-check` so a reader can
  tell at invocation time which of the four they want; and a seeded
  `skills/observe-work/assets/skill-families.template.md`, so the sibling check has a registry with a
  real family in it on day one rather than an empty file.

- **Two named defect classes in [`docs/reference/anti-patterns.md`](docs/reference/anti-patterns.md),
  and a Signal Design Principle section in `create-skill`.** *Never let one signal report two states*
  — for each falsy, empty or zero value a check emits, name the situations that produce it; where
  more than one does and the right response differs, they need separate values. This repository had
  independently diagnosed that shape at least four times and named it only in the postmortem of each
  occurrence, which is the one artefact the next occurrence does not read. *Never fix N call sites
  without a population check* — when a fix is the same edit at more than one site, the deliverable is
  the check that finds site N+1, carrying a non-vacuity floor and allowlist-staleness failure.

  Both are also review-time findings now: `shared/resources/code-review-prompt.md` gains categories
  **C (ambiguous signals)** and **D (enumeration risk)**, so they reach `review-code`, `review-pr`,
  `qa-story`, `qa-task`, `develop-story` and `develop-task` through the one shared lens.

- **`AGENTS.md` links `.agents/handoff.md`.** The handoff opens with "Read this first if you are
  picking up work in `agent-skills`" and was referenced by nothing — no skill named it, no doc linked
  it, no script read it, and the always-loaded instruction file did not contain the word "handoff".
  The pointer carries a re-measure caution rather than a bare link: every state figure in that
  document records the command that produced it, and state decays within days while the traps section
  stays true much longer.

### Added

- **The `observe-work` meta-skill** (`skills/observe-work/`) — the first consumer of the
  observation-log engine below. It runs alongside ordinary work, notices the moments that would
  otherwise evaporate (a correction, a gap no skill covers, a rule the agent broke), writes each as a
  durable observation, and periodically turns that backlog into **staged** skill updates the user
  installs. `/observe-work` is capture mode; `/observe-work --review` runs the review cycle.

  Adapted from [rebelytics/one-skill-to-rule-them-all](https://github.com/rebelytics/one-skill-to-rule-them-all)
  (CC BY 4.0, Eoghan Henn / rebelytics.com) — **changes were made**. Three of them are structural:

  - **The body is 256 lines against upstream's ~710**, which is what makes progressive disclosure real
    rather than stated. The body is an always-loaded per-invocation cost and the five references are
    not, so a paragraph earns a place in the body only by changing behaviour on *every* invocation.
    Every pointer states its own load trigger — an unconditioned list of filenames is a bibliography,
    not progressive disclosure, and reads as optional.
  - **Every log operation is one engine call.** No snippet in the prose derives an id, sweeps the
    archive or parses frontmatter, so the guards in `observation-log.js` cannot be skipped by a
    reader who retypes a snippet imperfectly.
  - **Authoring guidance is cross-referenced, never restated.** `create-skill`, `authoring-skills.md`
    and `CONTRIBUTING.md` remain the single sources; a rule kept in two places drifts, and the agent
    then follows whichever it happened to load.

  Also shipped: `shared/resources/observe-work-session-start.sh`, an **opt-in** `SessionStart` hook
  that computes the open-observation count and review staleness and injects them as
  `additionalContext`. Shipping the file is not installing it — that stays the user's decision. It
  counts `status: open` files rather than the directory (a raw count overstates the backlog by every
  entry the last review just closed, for a day, in every session), and compares ISO dates by lexical
  sort rather than `<` inside `[ ]`, which is a bash/ksh extension that zsh rejects.

  **The install is activation unverified**, deliberately and by construction: the installing session
  cannot prove activation, because a skill being callable right after install only shows it was
  invoked by hand. `AGENTS.md` carries the activation instruction — demanding the Session Start
  Protocol *by name*, plus a post-task backstop line — and the next-session check is handed to the
  user as a concrete first action.

- **The observation-log engine, workspace resolver and contract** (`shared/resources/observation-log.js`,
  `resolve-observation-workspace.sh`, `observation-log-contract.md`). The mechanism a forthcoming
  `observe-work` meta-skill stands on: a durable, cross-session record of moments where an agent's
  behaviour could have been better, written at the time rather than reconstructed later.

  Adapted from [rebelytics/one-skill-to-rule-them-all](https://github.com/rebelytics/one-skill-to-rule-them-all)
  (CC BY 4.0, Eoghan Henn / rebelytics.com) — **changes were made**: the methodology is kept, the
  mechanism is a rewrite. Upstream carries its correctness guards as 20–40-line POSIX shell snippets
  embedded in prose that the agent must retype correctly before **every** write, and a skipped snippet
  is silent — the log still looks healthy. Here the guards are inside the call path, so there is no way
  to call `write` without them.

  Four things the rewrite buys, each of which was a live defect or a live hazard:

  - **The octal bug becomes structurally impossible.** Upstream feeds zero-padded filename prefixes into
    shell arithmetic, where `$(( 0105 + 1 ))` evaluates as octal and yields 70, and a prefix containing
    an 8 or 9 (`0108`) is an invalid octal constant that errors the whole derivation. Its mitigation is
    a `sed` that strips leading zeros — which works exactly as often as it is retyped. `parseInt(s, 10)`
    has no octal reading of a leading zero, so the defect class does not exist rather than being managed.
  - **"An empty result is a claim about the instrument" becomes an exit code.** A scan returning nothing
    means either there is nothing to find or the reader is broken; those are byte-identical from the
    caller's side. `empty` and `scan-broken` are now separate `reason` values, and both `scan` and
    `next-id` carry an independent count check — two counts derived by different means — that trips
    rather than returning a clean, believable zero.
  - **Archival cannot be skipped.** The stale sweep is folded *inside* `next-id`, so no write path can
    reach an id without having swept. Upstream couples the two by prose preamble and records that the
    preamble under-fires.
  - **The `[ABSOLUTE PATH]` placeholder disappears.** One resolver, three sources (config → env →
    project identity), one answer — and an ephemeral anchor (`/tmp`, `.claude/worktrees/`, a linked git
    worktree) is refused with a non-zero exit rather than accepted, because a snippet run against a
    torn-down checkout reports an empty, clean backlog, which upstream itself names as "the one answer
    that never gets questioned".

  `parked` is deliberately **not** a resolved state: it means decided-but-blocked, requires
  `parked_until:`, leaves the work queue, and never archives. There is deliberately **no `--id` flag** on
  `write` — a batch that pre-computes a base and hardcodes sequential numbers collapses N independent
  max-checks into one stale read, and the absent flag is the enforcement rather than a prose request.

  48 tests, and **every guard is mutation-proven** — the guard reverted, a named test confirmed red, the
  guard restored. That pass found two tests that did not test what they claimed (the parked-archival
  exemption was held up by the date half of the gate rather than by set membership; the resolver's
  `export` was read back in the sourcing shell, where a plain assignment is visible too) and one live
  defect in the engine (`write --id 7` was silently accepted and ignored, so a caller saw exit 0 and
  believed the id had taken effect). Nothing consumes these files yet, so the `reason` vocabulary and
  exit codes are a contract from this commit forward.

- **`/review-security` — a review skill that establishes whether a security control *engages*, by
  running it.** Nothing in the repository took application code as its subject and executed
  adversarial input against it. Three instruments came close and each missed for its own reason: the
  `finalise` DoD security agent gates probe mode on the deliverable *being* an accept/reject
  predicate, so a connection-options object and a URL composer — neither of which is a decider —
  skip it entirely; `qa-story` / `qa-task` reduce the security axis to one line of judgement; and
  `review-code` gives security a single bullet with no security lens.

  The gap all three share is that a control can be **present and inert**, and every one of them
  passes it. The motivating defect: `...(isTls ? { tls: {} } : {})` satisfies a grep for `tls`,
  produces a citation, and passes the presence checklist — while the connection it configures is
  plaintext, and the accompanying unit test asserts `toBeDefined()` on it and stays green.

  Four verdicts — `engages`, `present-but-inert`, `absent`, `unverifiable` — with
  **`present-but-inert` rated high**, above `absent`. That ordering is deliberate: an absent
  control is a gap someone will notice, while an inert one has already been read, reviewed and
  believed, carrying the credibility of a control while providing none of the protection.

  **The agent cannot write the verdict.** It produces a probe *specification* (`{sink, entry}`);
  `security-probe.mjs` runs it against the corpus in a sandboxed child process and computes the
  outcome. An agent that executed nothing has no field to forge — which is why this skill does not
  become a second, more confident copy of the vacuum it replaces. There is no PASS token in the
  schema, so a bare pass is unrepresentable rather than merely discouraged, and zero executed probes
  render `unverifiable`.

  Its own PASS is falsifiable in CI: four fixtures model both measured defects in engaged and inert
  variants, and the suite asserts `engaged → engages` and `inert → present-but-inert` from the
  **engine's** computed verdict, with no agent in the loop. Each inert variant deliberately contains
  the literal tokens a grep reviewer accepts — `tls`, `rejectUnauthorized`, `sslmode=require` —
  so that tidying it into an `absent` case any grep would catch fails the suite instead of quietly
  proving nothing.

  Modes are `diff` (default) and `full`, the latter reviewing a work item's security surface
  regardless of what changed — every other security instrument here is anchored to a diff, so a
  control that shipped last month is reviewed by nothing. Advisory in v1: it writes a co-located
  `*.security.{N}.{name}.md` report, owns no gate and edits no code.

  **Note the name.** Claude Code ships a built-in `/security-review`; this skill is
  `review-security`. The dispatch strings do not collide but the natural language does — "do a
  security review" matches both, and the built-in wins. Prefer the built-in for a broad read of a
  pending diff; prefer `/review-security` when you need proof that a named control fires.

- **Bug reports can now be published to a tracker: `sync-jira-bug` + `ensure-bug-jira-issue`, and
  `sync-github-bug` + `ensure-bug-github-issue`.** `sync-{jira,github}-{story,epic,task}` all
  existed; there was no bug equivalent for either tracker, so bug cards were created through the
  generic `/create-issue` path with a hand-authored description. Measured on a live Jira board, bug
  card RAPP-713 and its three siblings each had a description whose ADF contained **zero** `link`
  marks — the bug report was a bare plain-text path — with `parent: null` and an empty `remotelink`
  list. The card linked to nothing: not the bug file, not the story doc, not the epic, not the
  story's own card. The bug *file* linked out correctly, so the both-ways relationship held in one
  direction only. `develop-bug` already described the gap, in a comment saying *"most general/story/
  task bugs will not [have a tracker issue] — skip silently when empty"*; that branch now ensures one.

  Three modes — story bug, task bug, general bug — inferred from the file's own **path**, never
  asked for. The brief for this work named `story_id` / `task_id` frontmatter keys; those do not
  exist. They are `create-bug-report` *inputs*, and the documented schema carries parentage only in
  the free-text `related:` string. So the path decides, `related:` is read as corroboration, and a
  disagreement is **warned about but not obeyed** — a wrong parent link is worse than a missing one.

- **The bug card is a Jira sibling with a real issue link, not a child.** Jira cannot nest a Bug
  under a Story without switching it to a sub-task type, and that is not a neutral change: sub-task
  type names differ per board, a sub-task has no independent backlog placement and usually no sprint
  of its own, and sub-task workflows are frequently shorter than the project's standard one. In a
  company-managed project `parent` on a standard issue *is* the Epic Link, so pointing it at a story
  key is simply invalid. The relationship therefore travels as `POST /rest/api/3/issueLink`, with the
  link type resolved by introspecting `/rest/api/3/issueLinkType` against a candidate list
  (`Relates → Relates To → Related → Problem/Incident → Blocks`) — never a hardcoded name — plus
  link-marked entries in a `Source Documents` section. A board offering none of them reports
  `no-link-type` and keeps its description links: a degraded success, not a failure.

  GitHub takes the stronger relationship its API actually supports and nests the bug as a
  **sub-issue**. Same intent, different mechanism, because the platforms differ.

  `linkIssues` reads `fields=issuelinks` before posting. That is not an optimisation: Jira happily
  creates a *duplicate* link of the same type between the same pair, so an unconditional POST would
  add one more identical row to the link panel on every sync.

- **`shared/resources/status-history.js` — the bug-type Change Log.** Bug reports are barred from
  carrying a `## Change Log`; `## Status History` is the equivalent and is richer, because it has a
  `Status` column. Until now nothing wrote that table in code — only prose. The trap this closes:
  `change-log.js` has no `bug` anchor, so `upsertChangeLog(content, e, {docType: "bug"})` does not
  fail — it falls through to the end-of-file path and silently appends the one table the standard
  forbids, added by the code meant to respect it.

- **`shared/resources/bug-doc.js` — bug-document semantics in one place.** Mode inference,
  header-block parsing, parent and sibling resolution, and frontmatter adoption, shared by the Jira
  script and the GitHub prose skills via a `--json` CLI. Two implementations would disagree the first
  time a filename surprised one of them, and the disagreement would be invisible: each tracker would
  simply link the card to a different parent. It requires nothing but node builtins, deliberately —
  bundling follows `require()` edges, and a Jira dependency here would vendor a Jira client into the
  GitHub-only skills.

- **A bug file with no frontmatter now gets one.** About half the bug documents in a mature repo
  predate the template and open with a `**Bug ID**:` header block. On those, `upsertFrontmatterKeys`
  returns its input **unchanged, and silently** — so the card was created, the link line written, and
  `jira_key` never persisted, and the next run created a duplicate unless the `synced-from-*` label
  search happened to rescue it. A minimal block is now prepended, seeded from the header block, with
  the body concatenated verbatim. `review-bug` already flags a bold-line header with no YAML block as
  Critical, so adoption clears a finding rather than creating one.

- **`DEFAULT_STATUS_MAP` gains the four bug-lifecycle words it lacked** — `new`, `ready-for-qa`,
  `closed`, `reopened` (`in-progress` was already there). All four were previously *unmapped* and
  fell through `mapStatusCandidates`' verbatim single-candidate pass-through, so a board was offered
  the literal word. `closed` also joins `TERMINAL_LOCAL_STATUSES`, which is what makes
  `resolveTransition`'s `statusCategory=done` fallback available to a closing bug. Adding keys that
  were absent cannot move any existing status, and a test asserts the document lifecycle is unchanged.

- **A security probe now runs, and the engine computes the verdict (task.80).** `task.73` gave the DoD
  security check a probe mode, but the mode was prose: it told the agent to hand-write a script and run
  it, then trusted the `probes_executed` count the agent typed. The guard *"`boundary: true` and
  `probes_executed: 0` → FAIL"* was a self-guard whose input was self-reported — an agent that executed
  nothing could write `probes_executed: 12`.

  New `shared/resources/security-probe.mjs` runs each corpus case in its own child process and computes
  one of four verdicts from what actually happened: **`engages`**, **`present-but-inert`**, **`absent`**,
  **`unverifiable`**. Two properties are the point of it. Zero executed cases yields `unverifiable`,
  never a pass — and `unverifiable` exits **1**, not 0, so a CI check reading `$?` cannot mistake "could
  not tell" for "the control holds". And `declined` is its own state, never folded into `executed: 0`:
  both render as "nothing ran", but one says the engine could not reach the target and the other says it
  reached it and found nothing to run. Collapsing them is the defect `task.73` chased through four QA
  cycles.

  `present-but-inert` is the high-severity verdict, and the ordering is deliberate — worse than
  `absent`, because an inert control has already been reviewed and believed. `engages` additionally
  requires at least one *legitimate* case to pass, so a stub that throws on every input scores
  `unverifiable` rather than a clean probe.

- **`sandboxEnv()` and `snapshotTree()` extracted from `qa-execute-snippets.mjs` (task.80).** The
  hardened containment the snippet path has used since task.67 — a six-key allow-list environment so no
  parent token reaches a child, plus the escape sentinel — is now reusable rather than re-improvised per
  caller. Behaviour-preserving: the extraction landed with parity tests pinning `QA-1…QA-17` and was
  mutation-proved (reverting `sandboxEnv` to spread `process.env` turns the token-leak tests red).

- **`shared/resources/probe-boundary-rule.md` — the written refusal to widen the snippet allow-list
  (task.80).** Making probes runnable through the snippet path would need an interpreter on
  `SAFE_COMMANDS`. It is one line and it looks small. It would let **any fenced bash block in any
  document** run arbitrary code through the QA path, because the classifier cannot tell a probe's `node`
  from a document's `node`. The rule doc records the refusal with its reason, the trust-class argument
  that makes it unnecessary (the engine constructs its own runner; inputs cross as JSON on stdin, never
  as shell text), the honest v1 limits (importable entry points only; no OS-level sandbox), and the
  derivation of the verdict from the corpus `direction` field. The refusal is also asserted in code —
  `qa-execute-snippets.test.mjs` enumerates ten interpreters against both `SAFE_COMMANDS` and
  `COMMAND_RUNNERS`.

### Fixed

- **`bundle_skill.py` no longer reports `in sync` for bundled references it never examined, and
  `npm run bundle` now refreshes them.** Discovery walks a skill's own files and follows references
  to a fixed point; a copy already in `<skill>/references/` that the walk no longer reaches was never
  opened, compared or refreshed — and the bundler said `in sync` anyway. Measured across this repo:
  858 bundled files, 749 regenerated by a clean run, **109 never regenerated**, of which **26 had a
  `shared/resources/` source and 8 were stale**. Two were copies of a pipeline contract carrying
  `"current_step": 1` — the exact value the shared source's own warning block exists to forbid, with
  that block missing from the copy. Zero of the 749 *discovered* files were stale, so the bundler was
  correct on everything it examined and silent about everything else.

  Pass 2 now reconciles against **disk**: a copy is refreshed because it exists and has a source, not
  because discovery reached it. `.json` joins the `references/X` suffix alternation (a skill whose
  only reference was `references/x.json` previously computed an empty needed-set, took the early
  return, and never touched its `references/` at all). Files with **no** shared source are
  skill-native and deliberately untouched — 83 of the 109.

  *Rejected on measurement:* following `references/X` out of shared text, the obvious-looking fix,
  vendored **38 unwanted files** — including a Jira client into GitHub-only skills — because
  `tracker-card-summary.md` names `references/jira-sync.js` in prose while explicitly avoiding the
  `shared/resources/` form so the bundler would not vendor it. A prose mention is not a dependency;
  a regression test pins that.

- **The CI bundle-freshness check now compares per file instead of regenerating and diffing.**
  Regenerate-and-diff inherits the bundler's blind spots by construction: a copy the bundler does not
  write produces no git diff, so a stale file passes. Proved in a pristine worktree at `HEAD` — after
  a developer does exactly what the old check instructs (`npm run bundle`, commit), the old check
  reports **green with 8 stale copies**. The new `bundle_skill.py --check --all` names all 8 and exits
  1. It reuses the bundler's own `rewrite_text`/`inject_header` (hoisted to module level for this), so
  the comparison cannot drift from the transform it checks — a raw checksum can never match, since a
  bundled copy is its source plus a banner plus the path rewrite.

- **`sync-jira-story`, `sync-jira-task` and `sync-jira-epic` now converge: syncing an unchanged
  document twice reports no field changes on the second run, and a card that transitions can be
  synced again without `--force`.** Two defects, both fixed on the bug path in the work above and
  deliberately left in the three siblings, are now fixed there too.

  The first is a label diff that could never match. Each script built its diff input as
  `labels: lib.sanitiseLabels(args.labels || frontmatter.labels) || []` — rebuilt from frontmatter —
  while the payload `collectIssueFields` actually sends appends the `synced-from-*` idempotency
  label. The comparison was therefore always a set-without-the-label against a Jira issue that has
  it, so `labels` was reported changed on **every run**. For `sync-jira-story` and `sync-jira-epic`,
  which gate their PUT on `changedFields.length === 0`, that defeated the gate and fired a write
  every time. `sync-jira-task` has no such gate and PUTs regardless, so there the damage was
  confined to a permanently wrong change summary. The fix is to build the payload first and diff
  against it, now shared as `diffAgainstPayload` in `jira-sync.js` and called by all four scripts —
  the rule the duplication kept losing is *diff the outgoing payload, never a rebuilt field set*.

  The second is a stale timestamp. A transition is a write and bumps Jira's own `updated`;
  persisting the pre-transition value told the next run that Jira had moved since the last sync,
  which is exactly what `guardConcurrentEdit` aborts on. A card synced once and then refused every
  subsequent run — over a change the tool had made moments earlier — recoverable only with
  `--force`, which is the one habit that makes the guard useless when a *real* concurrent edit
  happens. All three now re-read `updated` after any successful transition, best-effort: a failed
  re-read warns and keeps the earlier value, which is no worse than not refreshing.

  `sync-jira-epic` looked half-fixed and was not. It already re-read after a transition, but only
  inside its skip branch — and that branch is gated on `changedFields.length === 0`, which the first
  defect made impossible. The correct code was unreachable. This is why the two fixes had to land
  together: the label fix alone would have activated the skip-path re-read while the update path
  stayed stale, converting a consistent failure into an intermittent one that depends on whether an
  unrelated field happened to drift.

  Behaviour worth stating for anyone parsing output: story, task and epic syncs used to report
  `Updated: labels` on every run. An unchanged document now reports no field changes, and story and
  epic issue no PUT. Nothing in this repo scraped that string, and a caller depending on it was
  depending on a defect.

  **`sync-jira-story --force` gains behaviour**, and it is new rather than restored. It now bypasses
  the no-change fast path and re-publishes the description, matching `sync-jira-epic`. Neither half
  worked before: story's gate never carried epic's `!args.force` term, and a forced unchanged sync
  computed `includeDescription === false` in any case, so the forced write carried only the fields
  the diff had already proved identical. Both were unreachable while the label defect kept the gate
  shut. `--force` is now what an operator repairing a card edited in the Jira UI expects it to be.

  One more consequence of making that gate reachable, caught at PR review: the gate compares only
  what `diffFields` compares, so `assignee`, `due_date`, `components` and `fix_versions` — carried by
  the payload, compared by nothing — were being silently dropped on story and epic. They are folded
  into the meta hash, with a regression test on each script.

  **That fold has a one-off cost, and it is deliberate.** Adding keys to the meta hash changes it for
  every already-synced story and epic, so the next sync of each reports `Updated: metadata` and
  issues one PUT — even where none of the four fields is set. The payload is correct, nothing is
  corrupted, and convergence resumes on the run after. One redundant write per document, once, is
  the price of closing a path that dropped real edits while reporting success.

  The regression coverage is the point as much as the fix. Both defects survived a full unit suite,
  because those tests asserted `diffFields` and `collectIssueFields` each behaved correctly *in
  isolation* and nothing asserted the two agreed with each other. The new end-to-end suites
  (`skills/sync-jira-{story,task,epic}/tests/end-to-end.test.js`) read the payload back from a fake
  Jira, now shared at `shared/resources/fake-jira.js` (vendored into each consuming skill's
  `references/` by the bundler) after being lifted out of the bug suite, where it was
  a private function with bug-specific stubs and no fake for the backlog or project endpoints the
  siblings call. Each script also carries a counterweight test asserting a **genuine** remote edit
  still aborts — without it, the cheapest way to pass everything else would be to disable the guard.

- **The idempotency label is derived from the bug's own filename stem, not its directory.**
  `sync-jira-task` labels by parent-directory basename, which is unique because a task owns its
  directory. A bug does not: a story bug shares a directory with its story, that story's QA reports
  and every sibling bug. Carrying that rule over would have given every bug in a story the same
  `synced-from-*` label, and the pre-flight "have I already created this?" search would then adopt
  the first card it found — so bug 2 would silently update bug 1's card. This label is the sole
  guarantor of idempotent create when the write-back fails, so it must be unique per bug.

- **`sync-jira-bug` diffs against the payload it is about to send, not a separately-computed one.**
  The update path builds `fields` first and diffs `fields.labels`. Diffing a list rebuilt from
  frontmatter compares a set that is missing the `synced-from-*` and mode labels against a Jira issue
  that has them; the two never converge, `labels` is reported changed on **every** run, and the
  skip-when-no-diff path never fires. Caught by the end-to-end test asserting the second sync changes
  nothing. _The three sibling sync scripts appear to share this shape and have not been changed here._

- **`jira_last_synced_at` is re-read after a transition that fired.** The timestamp captured on
  create is from _before_ the status transition, and a transition is a write. Storing the earlier
  value tells the next run that Jira has moved since this sync — which is precisely what the
  concurrent-edit guard aborts on. The symptom is a card that syncs once and then refuses every
  subsequent run with _"Jira issue updated since last local sync"_, pointing at a change the tool
  made itself seconds earlier. Also caught by the end-to-end test. _The sibling scripts appear to
  share this ordering too._


- **`finalise` no longer reports a close it may have just undone (bug.11).** Step 7 transitions the
  card to a terminal status and then re-runs `sync-jira-*` to re-point the Document link at the
  durable branch. Task 40 set that order deliberately and justified it on the premise that the sync
  would then *"find the issue already in Done and no-op"*.

  **That premise only holds when the consumer maps `accepted → Done`** — and this same step
  recommends the opposite, telling boards that want a card to wait for the merge to leave `done` to
  a human. On such a project the sync resolves `accepted` through its own `loadStatusMap`, finds a
  non-terminal candidate and walks the card **backwards out of the status the ladder just set**,
  leaving the resolution stranded where neither a `resolution IS EMPTY` sweep nor a status-is-done
  filter will find it. Observed on a consumer 2026-09-05: closed to `Done` + `resolution: Done`,
  returned by the re-link to `Waiting for Review` still carrying `resolution: Done`, matched by name
  because that workflow offers a transition literally called `Waiting for Review`.

  The order is **unchanged** — reversing it hands the decision back to `loadStatusMap`, which is what
  task 40 removed. What changed is that the block no longer asserts the sync no-ops, names the
  configuration under which it does not, and Step 7 now **requires the terminal status to be re-read
  after the re-link and re-asserted if it moved**, with a matching checklist item. Verification is by
  reading the issue back, never by trusting the transition call's `204`.

  The durable fix — a `--no-transition` flag so the re-link cannot carry a status decision at all —
  is specified in [`bug.11`](docs/bugs/bug.11.finalise-relink-regresses-terminal-status/bug.11.finalise-relink-regresses-terminal-status.md)
  and deliberately not bundled here, to keep this one change. **It has since landed — see below.**

- **`sync-jira-{story,task,epic}` can now be status-neutral: `--no-transition` (bug.11, durable fix).**
  The sync previously had no way to re-point a Document link *without* also deciding the issue's
  status: `syncDocumentStatus` ran whenever frontmatter carried a `status:`. So finalise's link-only
  re-point was unavoidably a second status resolver running after the `tracker-workflow.yaml` ladder
  had already made the call — the mechanism behind the regression above. `finalise` Step 7 now passes
  the flag, and its post-re-link status re-read drops from a repair of expected damage to a cheap
  confirmation (kept, because it still catches a consumer pinned to an older sync).

  **The gate lives inside `syncDocumentStatus`, not at its callers.** There are four call sites across
  the three scripts, and putting the check at the callers means the guarantee is only as good as the
  least-updated one — during this fix, `sync-jira-epic`'s no-field-changes path was in fact missed on
  the first pass while every behavioural test still passed. Gated centrally, `--no-transition` issues
  **no HTTP request at all**, which is what the regression test asserts.

  **The outcome reason is `transition-suppressed`, not `no-transition`.** The latter was already taken
  by the opposite condition — *the board offers no matching transition from here* — which is a real
  skip that must keep failing under `--fail-on-status-skip`. Reusing the name (briefly done, and
  caught) would have silently stopped every genuine unreachable-transition skip from failing. A
  regression test now pins both meanings apart.

  `--no-transition` composes with `--fail-on-status-skip` (a suppressed transition is a run behaving
  as configured, so it exits 0) and writes no Change Log row, because nothing moved. `review-story`'s
  `--doc-branch` sync is unaffected and still drives status — there, the transition is the point.

### Added

- **The security input corpus: the inputs that defeat each sink, written down once (task.79).**
  `shared/resources/security-input-corpus.md` and its machine-readable peer
  `security-input-corpus.mjs` ship 73 cases across five sinks — `url-authority`, `sql-orm`,
  `shell-exec`, `path`, `template-render` — exporting `SINKS`, `corpusFor(sink)` and `allCases()`.

  The DoD security prompt's Step 4 previously asked the agent to *generate* candidates along five
  named axes, from prose, on every run. Two runs of the same probe against the same boundary could
  therefore test different inputs and reach different verdicts, and nothing recorded which inputs
  were tried — `probes_executed: 12` does not say *which* twelve. The prompt now points at the
  corpus and deliberately does not restate its inputs; a contract test reads the corpus and fails if
  any case literal reappears in the prompt, so the two cannot drift into a second copy.

  Two properties make the corpus an oracle rather than a list. Every case carries **`why`** it is
  dangerous and **`correct`** — what a right implementation does to it — so an engine can compute a
  verdict instead of asking an agent to judge one. And every sink carries **`legitimate`** cases as
  well as hostile ones, enforced by the schema test: an implementation that closes a hole by refusing
  everything passes a hostile-only corpus perfectly, and is also a defect.

  The 27 `shell-exec` hostile cases are measured rather than invented — 14 from `task.67.bug.3` and
  13 from `bug.6` — and bug.6's 2 over-refusals seed the accept direction. `corpusFor` **throws** on
  an unknown sink rather than returning `[]`: a typo yielding an empty array would produce a probe
  that executes zero candidates and reports no findings, which is indistinguishable from a boundary
  that held.

  No behaviour change to `finalise`'s returned `security_review` YAML shape. The engine that consumes
  the corpus is `task.80`; the `/review-security` skill is `task.81`.

- **Skill install profiles with dependency closure.** `setup-consumer.sh` now asks which install
  profile you want — `full` (every skill, the default and today's behaviour), `pipeline` (the
  story/task/bug lifecycle) or `minimal` (branching, commits, PRs, code review) — plus optional
  per-skill add-ons, and writes the answer to `skills-config.yaml` so `--update` reproduces it.

  **The measured saving, not an estimate.** Description bytes are what sit in the agent's context on
  every request, before it reads an instruction. Measured on this tree (120 skills; the numbers below
  are for a GitHub consumer, after task 83's tracker filter):

  | Profile    | Skills | Description bytes | ≈ tokens | vs `full` |
  | ---------- | -----: | ----------------: | -------: | --------: |
  | `full`     |    109 |            35,425 |    8,856 |         — |
  | `pipeline` |     36 |            14,281 |    3,570 |  **−60%** |
  | `minimal`  |      5 |             1,893 |      473 |  **−95%** |

  Method matters and is stated because two reasonable ones disagree by ~10%: this sums the
  `description:` frontmatter value of each installed skill. **No test hardcodes these numbers** — the
  assertion measures `full` and `pipeline` in the same run and compares them, so it asserts a
  property of the resolver rather than a fact about one release.

  **A broken selection is unrepresentable.** A profile names *seeds*; the installer resolves each
  seed's transitive callees and installs those too, so choosing `develop-story` cannot leave you
  without the eight skills it invokes as pipeline steps. The wizard prints what the closure added and
  why before it copies anything. The tracker filter from task 83 runs **after** the closure — the
  ordering is load-bearing, because `review-story → ensure-story-jira-issue → sync-jira-story` puts a
  Jira-only skill in a GitHub consumer's closure, and filtering first would silently undo task 83 for
  every profile user. That ordering is mutation-proven.

  **The call graph is declared, not scraped.** Each SKILL.md carries an optional
  `invokes: [a, b]` frontmatter key; `npm run generate-skill-deps` compiles those into
  `shared/resources/skill-dependencies.json`, and CI fails on drift (in `validate.yml`, the PR gate,
  as well as `release.yml`). Task 84 originally specified extracting `/slash-command` tokens from
  prose. That was built first and measured, and it does not work: prose is full of *reverse*
  references — a leaf naming its callers, cross-references, and negations such as
  `review-code`'s literal "`/develop-story` and `/develop-task` do **not** call `/review-code`",
  which the scrape turned into two edges. Every scrape variant either exploded the graph (`minimal`
  and `pipeline` both closed to ~34 of 120 skills — indistinguishable, so the feature would have
  shipped worthless while reporting success) or lost real pipeline steps. An absent `invokes:` key
  means no outgoing edges, which is the safe default. The prose scrape survives as an advisory
  report: `npm run skill-deps:candidates`.

  **Nothing is ever pruned.** A skill outside your profile that is already installed is *kept* and
  reported, exactly as task 83 does for the tracker filter, and the summary states the resulting
  config/disk divergence plainly with the prune recipe — that divergence is the expected state for
  an existing project adopting a profile, not an error. An **absent `skills:` block means `full`**,
  so every config written before this feature behaves identically.

  A skill in `skills.exclude` that something else requires is reported as a **conflict** — named,
  with what requires it and what will break — never silently re-added and never silently dropped.

### Changed

- **`/develop-task` Step 2 now skips the review on *evidence of review* rather than on status alone,
  giving a correct-but-unrecoverable gate a recovery path.** The skip table keyed on `Ready for
  Development` / `In Progress`; a task at `planned` always re-ran `/review-task`, and if the status
  was still `planned` afterwards the post-review table halted unconditionally.

  Both tables were internally consistent — the halt was the *correct* response to a promotion that
  did not happen. What was wrong is that **the only remedy an operator reaches for is provably a
  no-op**: the halt lands before any work exists, which is exactly when re-running the review looks
  like the fix, and whatever withheld the promotion fires again identically on the second pass.

  Two supported configurations do withhold it after a full, successful review —
  `sign-off.enforcement: blocking` with an unsigned row, and `change-log.enforcement: blocking` with
  a missing log. Both are documented in `review-task` Step 9 as declining to promote *"regardless of
  the review outcome, and including the pipeline auto-answer path"*. Under stock defaults neither
  applies, which is why the halt had **never been observed** — it was reported by a consumer who
  predicted it from reading the tables and steered around it by hand, and whose diagnosis (that the
  two tables contradict each other) does not survive measurement.

  Now: `planned` + a **current** review report skips; `planned` with no report, or a stale one, still
  runs the review; and unchanged `planned` halts only when no report was written and none already
  existed. The genuine gate — a review that produced nothing at all — is kept, because buying
  liveness by removing it would trade a needless halt for developing against an unreviewed card.

  **Freshness is defined, not judged, and deliberately does not use mtime.** New pure helper
  `shared/resources/review-report-freshness.js` compares the task's frontmatter `updated:` against
  the report's body `**Reviewed:**` (falling back to `**Review Date:**`). mtime is the checkout time
  in a fresh clone — which is what CI and `/develop-batch` worktrees are — so an mtime rule decides
  differently in the pipeline than on a developer's machine, and that difference is invisible until
  it matters. This **diverges from the mtime-based plan-freshness rule** in
  `develop-pipeline-resume-contract.md`, which is left unchanged; the divergence is now stated in
  the resource rather than left for a reader to trip over. Report frontmatter is not consulted even
  when present: of the 68 tracked task review reports, 20 carry a frontmatter block and only 7 an
  `updated:` field, while every one carries the body form. Every ambiguity — unparseable date, missing
  date, missing report — resolves to *run the review*.

  **The halt message now names which precondition failed.** It carries the status, the report's
  presence and age, and the review's own outcome, plus a pointer at the two enforcement settings.
  The old message said only *"review-task left it Planned"*, and that is how a consumer with every
  relevant file installed still reached a confident wrong diagnosis.

  `/develop-story`'s tables are unchanged and asserted byte-identical — `/review-story` genuinely
  promotes, so an unchanged `Draft` there really is a failed promotion. The asymmetry is deliberate.

  Guarded by **68 tests, every fix mutation-proved**. There was **no prior test net**: the only test
  touching this file asserted that the substrings `review` and `skip` appear somewhere in it, and
  would have passed with both decision tables deleted. Three QA cycles plus a PR review found the
  rule defeatable **seven** ways toward `fresh` — once because two of the first round's own fixes
  cancelled each other out — so the count above is the size of the net that closed them, not a
  measure of how clean the first cut was.

- **⚠️ CI GATE ADDED — a new `ShellCheck` workflow fails any PR that introduces a warning-tier shell
  finding.** Shell was the least-gated language in the repo: `npm run ci` runs `prettier --check` over
  everything and `node --test` over the suite, and nine of those suites *are* shell scripts executed by
  `bash`, but nothing statically analysed shell. A quoting bug could ship on any path the tests do not
  take. This had already cost a QA cycle — task 83 carried a `shellcheck scripts/setup-consumer.sh`
  success criterion through three QA cycles, a gate and a DoD, and no automated step could evaluate it.

  **The gate is `--severity=warning` over the 56 tracked *source* scripts**, pinned to ShellCheck
  **v0.11.0**. Measured on this tree: 0 errors, 26 warnings, 79 info, 81 style. All 26 warnings are
  resolved in this change — **9 by a real fix** (three genuinely dead variables removed, three string
  literals quoted, one `ls | grep` replaced by a glob loop, two assertion messages whose backticks were
  being executed as command substitution) and **17 by a `# shellcheck disable` with a stated reason**.
  A bare disable is a suppression; a disable with a reason is documentation, and the lane's own error
  message says so.

  **What this means for you:** a PR that adds a warning-tier finding — in any tracked `.sh` file, including
  one you did not know was being watched — now goes red. Run it locally first; both the binary and the
  container form are documented in [`CONTRIBUTING.md`](./CONTRIBUTING.md) under "Before you open a PR".
  The lane lints **sources only** (56 files, not 247): the 191 bundled copies under `skills/*/references/`
  would otherwise report every shared finding four or five times — a ~9x inflation.

- **⚠️ BEHAVIOUR CHANGE — `resolve-platform.sh` now reads `.env` when resolving `TRACKER`, and
  `setup-consumer.sh` no longer re-implements that resolution.** Install time and run time answered
  "which platform is this repo?" with two different implementations, and they disagreed on three
  config shapes.

  **Who is affected, and the one-line opt-out.** A repo with **no `tracker:` key** in
  `skills-config.yaml` **and** a `JIRA_URL=` line in a repo-root `.env` now resolves `jira` at run
  time where it previously resolved `github`. If that `JIRA_URL` is stale — left behind by a setup
  that no longer applies — set an explicit **`tracker: github`** in `skills-config.yaml`. An explicit
  key wins outright, above both the environment and `.env`. Since task 83 the wizard always writes a
  `tracker:` key, so **no wizard-generated config can reach this rung at all**; the exposed window is
  hand-authored and pre-task-83 configs.

  The three shapes that used to diverge, install vs run:

  | `skills-config.yaml` | Before (install → run) | Now |
  | --- | --- | --- |
  | no key, `JIRA_URL` in `.env` | `jira` → `github` | **`jira` → `jira`** |
  | `tracker: bitbucket` | `github` → refused | **refused → refused** |
  | `tracker:<TAB>jira` | `jira` → `github` | **`github` → `github`** |

  The first shape is the one that bites: the installer pruned the six GitHub-only skills from a repo
  whose skills then resolved `github` and reached for exactly those skills — a silent install-time
  decision surfacing days later, inside a pipeline step, as a skill that is not on disk.

  **An unrecognised `tracker:` scalar now halts the install.** `docs/reference/configuration.md` has
  always documented that it halts the run, and the runtime resolver has always delivered that; the
  installer fell through to a `github` default and filtered on the guess. Halting is the consistent
  grade — a config the runtime refuses is one whose skills would not start anyway, so a
  working-looking install of the wrong half of the skills was strictly worse than a named error.

  **`--dry-run` may now report the tracker as unresolved.** The dry-run branch returns before the
  release archive is downloaded, and the documented invocation is `bash <(curl …)`, so no copy of
  `resolve-platform.sh` is reachable there. It says so rather than guessing — a dry run that guesses
  differently from the real run is the same bug class this change closes. Run the wizard from a repo
  checkout, or after any install, to preview the filter.

  `_resolve_install_tracker` now delegates to `resolve-platform.sh` in a subshell (the subshell
  contains the resolver's `return 1`, which was the original reason for not sourcing it) and its local
  `awk` parser is deleted. Parity is structural rather than maintained by hand.

- **`setup-consumer.sh` now installs only the tracker skills a consumer's platform can actually
  fire.** 17 of the shipped skills are tracker-specific and mutually exclusive — 11 Jira-only, 6
  GitHub-only — and every consumer received all 17 regardless of platform. A GitHub repo got
  `sync-jira-story`, `jira-sprint-manager` and nine others that can never run.

  The cost worth fixing is **mis-selection**, not disk. Auto-activation matches on the `description`
  field, and the two siblings differ there only in the platform noun, so an agent asked to "sync this
  story to the tracker" can pick the one that cannot work — and the failure is not a clean error at
  the top, because `resolve-platform.sh` is sourced *inside* the skill and the run gets some distance
  in first. The context saving is real but secondary: ~1,493 tokens of ~11,602 for a GitHub consumer,
  about 13%. Install profiles are where the larger saving lives.

  **No existing install loses a skill.** An excluded skill already on disk is *kept*, not pruned, and
  reported as such — the grandfather branch is evaluated before any delete, and is held by a test
  that fails if the branch or its `continue` is removed. `--update` over an existing install is
  therefore byte-for-byte unchanged in what it leaves behind. To prune, delete `.agents/skills/` and
  re-run the wizard; to disable the filter entirely, pass the new `--all-skills` flag.

  Which tracker is resolved mirrors `resolve-platform.sh` — config, then the wizard answer, then
  `JIRA_URL`, otherwise `github` — in **order and in value parsing both**, so a quoted scalar
  (`tracker: "jira"`) or a CRLF line ending resolves the same at install time as at run time. That
  second half is not a detail: while the parse was `awk '{print $2}'` against an `[a-z]` pattern, a
  quoted or CRLF `tracker: jira` fell through to the `github` default and a Jira repo installed with
  none of its eleven Jira skills — silently, the failure surfacing days later inside a pipeline step.
  A parity test now asserts the two resolvers agree across ten spellings rather than asserting a
  hardcoded answer on each side. One asymmetry is deliberate and pinned by its own test: the
  installer additionally reads `.env` for `JIRA_URL`, because it runs once in a plain shell whereas
  the skills run later in a shell that has the variable. That default is load-bearing rather than cosmetic: `write_skills_config` wrote a `tracker:`
  key only for Jira consumers, so a GitHub consumer running `--update` (the path that never runs the
  wizard) matched no probe at all, and an earlier design that resolved such a repo to "unknown" would
  have left the filter inert for precisely the consumers it was built for. The wizard now writes
  `tracker: github` explicitly as well, so a generated config states its own platform.

### Added

- **The PR conformance review now runs inside the develop pipelines, as Step 5c.** `/review-pr`
  shipped deliberately standalone: its **code** lens duplicates the reviewer `/qa-story` and
  `/qa-task` already dispatch every cycle, so wiring it in looked like paying twice. That reasoning
  was sound about the code lens and silent about the **conformance** lens — does the diff *cover*
  what the work item promised, did it drift outside that *scope*, is the artifact *trail* complete
  and honest, is the work item *consistent* with what shipped — which had no counterpart anywhere
  in the pipeline. A run could reach `accepted` on a complete-looking trail that did not hold.

  That is not hypothetical. `/review-pr` itself shipped `accepted` through two QA cycles, a DoD gate
  and 40 contract tests while carrying a glob that collected six files under bash and **zero** under
  zsh, the default macOS shell. What caught it was pointing the instrument at its own PR.

  It runs as the **exit gate of the existing Steps 5–6 QA loop**, not as a ninth pipeline step: a
  gate reading `PASS` or `WAIVED` hands to 5c instead of going straight to `finalise`.
  `REQUEST CHANGES` routes back into `/qa-fix` and consumes a cycle from the **same** 5-cycle
  budget; `CONCERNS` records findings without blocking; `APPROVE` exits. Lite mode degrades it to
  `--effort low` and never skips it. Each completed run leaves one `*.pr-review.{n}.{name}.md`
  beside the work item — a filename `docs/standards/file-naming.md` has defined all along while
  nothing emitted it.

  **`/review-pr` gains no new power.** It still writes no gate file, never submits a formal review
  and never edits code; the orchestrator is what acts on the verdict it reports. Being consulted by
  a pipeline is not the same as gating one, and that distinction is what makes the wiring
  legitimate.

  **`ready-for-merge` moved behind the review.** It used to fire the moment the QA gate read PASS,
  which advertised a card as merge-ready while the run could still loop back into `/qa-fix`. It now
  fires only once nothing can send the run backwards.

  `/develop-next` and `/develop-batch` needed no change — they delegate, so every PR they merge is
  pre-reviewed by inheritance. `/develop-bug` is untouched: it runs its own verify loop. The
  pipeline is still 8 steps, the lock still validates `1..8`, and no `{N}/8` string changed.

- **`/double-check` — an adversarial audit of work the agent has just produced.** Generation and
  verification are different jobs: a finishing turn carries forward its own plan, its own
  assumptions, and a transcript that reads like proof, and none of that is evidence about the
  artifact. The skill discards that carry-forward and rebuilds the picture from the two sources
  that cannot lie about themselves — the user's original words, and the current state of disk.

  Four sequential gates. **A** reconciles every claimed write against `git status`, checks
  wholeness (truncation, overwrite loss, unbalanced fences), hashes what `git diff` cannot speak
  to, and runs the narrowest executable check first. **B** audits negative constraints and
  boundaries — the highest-yield class, since prohibitions get satisfied by accident or not at
  all. **C** re-derives deterministic logic, preferring an executed oracle to a re-derivation
  (which is only another sample from the same model), and sweeps for placeholders sitting inside
  work reported as complete. **D** maps every requirement to named evidence and flags delivered
  work nobody asked for.

  It is a gate, not a second implementation pass, and it runs **at most once per cycle** —
  residual defects are surfaced to the user rather than chased in a loop. Verifying its own patch
  is inside that cycle, not a new one; without that, an `AUTO-CORRECTED` verdict would ship
  unchecked changes, which is the exact failure the skill exists to catch. Gate A is bounded away
  from mutating and destructive commands: a check left unrun and reported honestly beats a green
  bought by breaking the environment.

  Sibling to `/review-code` (which reviews a *diff* for bugs) and to `/qa-story` / `/qa-task`
  (which need a tracked work item and write a gate file). `/double-check` audits a *deliverable*
  against its *contract* — prose, a plan, a calculation, or a config as readily as code — and
  needs neither.

- **Inline pull-request comments, on GitHub and Bitbucket** (`shared/resources/pr-inline-comment.js`,
  specified in `shared/resources/pr-inline-comment-contract.md`). `/review-code --comment` had
  documented "post each finding as an inline review comment at its `file_line`" since it was written,
  and no code implemented it — there was no `pulls/*/comments` or `pulls/*/reviews` call anywhere in
  the repository. `/review-pr` scoped the behaviour out and named it as its own task.

  The CLI is the peer of `tracker-comment.js` one axis over: that one comments on a tracker **issue**
  and resolves `$TRACKER`; this one comments on a pull **request** and resolves `$VCS`. **That is the
  `VCS` axis deliberately** — where a PR lives is a property of the remote, and a Bitbucket repo
  tracking work in Jira must not take a `gh` path that cannot address it. Same exit codes, same
  `--json` `reason` vocabulary, `--findings-file` only.

  **A finding is never dropped — that is the one invariant.** Line anchoring fails routinely (a line
  outside the diff hunk is a 422), so six paths degrade rather than drop: 422, duplicate marker,
  unreadable comment list, stale anchor, update failure, non-anchor batch failure. Each reports
  `anchor-failed`, never `posted`, because reporting a degraded finding as posted makes the failure
  invisible — which from the reader's side is the same outcome as dropping it. Read the per-finding
  `reason`s, not just the top-level one. Re-runs are marker + update-in-place; resolving and replying
  to threads is out of scope, and the rule was chosen so it needs neither.

  QA cycle 1 gated **FAIL (50/100)**: the module whose sole purpose is *"a finding is never dropped"*
  dropped findings on two reachable paths, and the `jq` wiring it into both review skills could not
  execute at all — while its own suite was 40/40 green. **Three of the four worst defects came from
  the independent reviewer, not the self-check.** Cycle 2 ran as a refute pass over the whole diff and
  found eight more, two of them in the original commit and invisible to cycle 1. The durable outcome
  is a guard rather than two corrections: both skill test suites now **extract the documented `jq`
  from `SKILL.md` and execute it** against a schema-shaped fixture, because a snippet that is only
  read will drift again.

  **Known limitation**: the Bitbucket arm has never run against Bitbucket. Payloads and re-run
  behaviour are fixture-tested; the transport is not. Treat a first Bitbucket run as a smoke test.
  (task 70)

### Fixed

- **`develop-bug`'s fix cycle could commit an unformatted tree where the other two pipelines could
  not.** Task 75 put a fast gate (`develop.fastGateCommand`, default `npm run ci:fast`) at two
  points: the develop loop, and each `qa-fix` cycle before its commit. `develop-bug` shares the
  develop-loop document, so it picked that half up for free — but its per-cycle **verify** loop is a
  different document and got nothing. The consequence was concrete rather than theoretical:
  `npm test` does not run `format:check`, so a bug fix cycle could close green, push, and fail CI on
  a file it had just rewritten. That is the task-67 failure, still live for bug fixes only, and it is
  the run least able to afford a round trip through red CI.

  The gate now sits at that document's own pre-commit seam — step **3a** of `5b. Fix`, after the
  no-change check that HALTs and before the commit, mirroring where the qa-fix loop's step `0a`
  sits. It is not a copy: the retry budget is stated as **2 attempts** with `MAX_ITER` described
  honestly as bounding *cycles* rather than this inner retry, and the log filename uses this
  document's own `{N}` cycle-counter convention instead of importing a shell variable it does not
  have.

  **Why it was missed is the durable part.** The other two loop documents live in
  `shared/resources/`; this one is skill-native, authored directly in
  `skills/develop-bug/references/` with no shared counterpart — so a file list drawn from
  `shared/resources/` could not see it. `evals/shared/tests/ci-gate-parity.test.mjs` now iterates
  all three documents at their real sources and fails if any one loses the gate, which is what stops
  the next loop document from drifting out the same way.

- **`advance-pipeline-lock.sh` reported a successful advance for a transition that never happened.**
  The lock file is the develop pipelines' state machine — every `develop-*` orchestrator advances it
  as the last action of each step, and both the `PreCompact` and `Stop` hooks read `current_step` from
  it to decide where to resume. Given a **zero-byte** lock, the script printed
  `advance-pipeline-lock: step 0 → 5`, exited `0`, and left the file empty.

  The cause is a property of `jq` that is silent in both directions: on empty input it emits nothing
  and exits **0**. So the defensive read fell back to `0`, and — the actual hole — the
  `if ! jq … > "$LOCK.tmp"` write guard did not fire either, so `mv` installed an empty file and the
  caller was told the pipeline had moved. A whitespace-only lock was worse: the same path *truncated*
  a file that had content, and still reported success.

  **The same fabrication happened for any input `jq` could parse but that held no object** — a bare
  `null`, `[]`, `"str"` or `42`, where `.current_step = $n` invents `{"current_step":5}` out of
  nothing and reports it as an advance.

  The task was filed claiming that eighteen other malformed `current_step` values — `null`, absent,
  `"abc"`, `-3`, `3.7`, `1e400`, malformed JSON, non-JSON — "all correctly preserve the lock and exit
  non-zero", making the empty file a lone hole in a sound validator. **That claim was inherited
  unverified and is false**: executed against the old script, six of those eight advance and exit 0.
  What actually held is simpler — it failed closed on input `jq` could not *parse*, and advanced on
  everything else. The empty file and the bare `null` both sat in the second group.

  A lock that is **not a JSON object** — empty, whitespace-only, malformed, or parseable-but-not-an-
  object — now fails closed at every site that reads or writes the lock JSON: non-zero exit, file
  untouched, nothing on stdout. One predicate decides (`jq -e 'type == "object"'`); an earlier
  revision tested emptiness separately and mutation proof retired that branch, because with the type
  check present, deleting it left every test green. It survives only to choose the error message.

  **`--complete` is deliberately exempt** — it removes the lock without parsing it, and gating it
  would make a corrupt lock permanently unclearable, which is a worse failure than the one being
  fixed. That exemption is pinned by its own test so a later widening of the guard breaks rather than
  ships.

  Also fixed in the same script: the temp write went to `$LOCK.tmp`, a predictable path whose
  redirect **followed a pre-existing symlink**, writing the JSON through to the target before `mv`.
  It now writes through `mktemp` in the lock's own directory — `O_EXCL` on an unpredictable name, so
  a planted symlink is never opened. (`set -o noclobber` was the weaker alternative: it refuses to
  overwrite an existing file, but a symlink pointing at a *non-existent* target is still created
  through it.) One deliberate side effect: the lock's mode becomes `0600` rather than umask-derived
  `0644`. `.claude/state/` is per-user state, so this is a tightening with no reader affected.

  The two original defects were found by the DoD security probe on task 77 (3029 executed probes) and
  verified byte-identical on `develop` before any change was made; the `null` case and the false
  "single hole" claim were both found by QA on this task's own PR. The new test scenarios run under
  **bash and zsh** (30 total), and each fix was mutation-proved individually — removing the guard
  predicate turns the empty, whitespace and `null` scenarios red on both interpreters; reverting
  `mktemp` turns only the symlink scenario red. Scenario 12's `[]`, `"str"` and `42` shapes are
  asserted but **not** mutation-proved against that predicate: they already failed closed through the
  write path, so they document intent rather than bind it.

- **The registry fallback frontier ignored the `Depends on` column, so it could nominate work whose
  prerequisite was unbuilt.** `compareCandidates` orders tasks by priority then ascending number and
  consults nothing about dependencies, and `DEFAULT_COLUMNS.task` had no `deps` index at all — even
  though the comment directly above it documented the header as `| # | Title | Status | Category |
  Priority | Created | Issue | Deps |`. The `⛔ blocked until X accepted` machinery that handles this
  correctly is **roadmap-only**; nothing equivalent guarded the registry path.

  **The ascending-number tie-break is what hid it.** A dependency usually carries the lower number, so
  it usually won on the tie-break and the ordering looked right by accident. Raise a dependent row's
  priority above its prerequisite's — the exact case this repo's own tasks 83 and 84 would hit — and
  the frontier nominated the dependent with its dependency still `planned`. Every fixture added here
  therefore inverts the numbering or the priority, so a passing test cannot be explained by the
  tie-break alone.

  A dependency is satisfied when **the document it points at** reads `accepted` — the same
  "frontmatter decides, the row only nominates" rule the frontier already applied to the candidate
  itself. References resolve across both registries, so a task may depend on a bug and vice versa,
  and the cell accepts the spellings a hand-maintained table carries (`task.83`, `T83`, `bug.4`,
  `B4`, `#83`, bare `83`). The check runs after the eligibility floor and before the ranked-lower
  branch, so a blocked row reports the dependency rather than claiming it was merely outranked.

  **Three cases are satisfied-with-a-warning rather than blockers**: a `cancelled` dependency, a
  reference naming no row in either registry, and one whose document is unreadable. The direction
  follows the ground task 71 settled the eligibility floor on — selecting early costs one visible
  cycle, since `develop-*` Step 2 reviews before any code is written and HALTs on findings, while an
  unresolvable blocker costs indefinite silence. A wasted cycle beats an invisible row, and all three
  still warn, so the condition is never mute.

  **The check is one level deep by design.** A transitive walk would need cycle detection over a
  hand-maintained table nothing validates; the shallow check needs none, and the deeper ordering
  falls out anyway, because a dependency cannot itself be selected until *its* dependencies are
  accepted. `/develop-batch` is unaffected — `selectBatch` works off the roadmap, where `⛔` already
  covered this.

## [v0.45.0] - 2026-09-02

### Added

- **A QA re-review after a safety failure now re-probes the surface instead of re-reading the fixes.**
  `qa-task` and `qa-story` scope a re-review to files changed since the last gate — correct for cost,
  and wrong on the one axis where it matters. After a security FAIL the files changed since the last
  gate are precisely the *fixes*, so the re-review inspects the patch and never re-reads the surface
  the patch was meant to protect.

  **Measured on task 67.** Cycle 1 found 13 fail-open holes in a safety boundary and returned FAIL.
  `qa-fix` closed all 13. Cycle 2 re-tested those 13, confirmed them closed, found nothing new, and
  returned PASS 90/100 with `security: PASS`. The DoD gate then found **14 more of the same class**,
  two of them commands the code deny-listed by name. Two green gates in a row read as converging
  evidence; they were one piece of evidence counted twice.

  **The carve-out is narrow and keyed on the prior gate's safety state, not on the cycle number.**
  `SAFETY_REPROBE` fires when the prior gate has `nfr_validation.security.status: FAIL`, a
  `severity: high` finding concerning a boundary, or a `gate: FAIL` on a work item whose own success
  criteria say *never* / *must not* / *fails closed* / *refused*. CONCERNS on performance,
  reliability or maintainability keep today's scoping, as does a FAIL on documentation or coverage —
  the non-triggers are stated explicitly, because a trigger wide enough to catch them is one nobody
  can afford to leave on.

  **This composes with the existing cycle-2 refute pass rather than duplicating it.** Cycle 2 already
  gets a full-branch diff and a "find the claim that is FALSE" directive. That directive anchors on
  *the fixes*; the new one anchors on *the surface*, and the two are appended together where both
  apply. The residual gap closed here is cycle 3 and later, where a work item whose security FAIL is
  not fixed on the first attempt was still being narrowed to its own repairs.

  **Widening the diff is half the fix, so the instruction changes too**, and the report must now
  answer both questions: the Re-Review Context table says whether the previous findings were fixed,
  and a new **New Findings This Cycle** section — required *even when empty* — says what else is
  there. On an unscoped cycle reporting zero new findings, the section must state what was searched,
  so "nothing found" is distinguishable from "nothing looked for". The scope decision itself is
  recorded in the QA report's Review Methodology.

  The rule is stated once in `shared/resources/qa-re-review-scope.md`; neither skill restates the
  trigger, and `evals/shared/tests/qa-re-review-scope-parity.test.mjs` enforces that along with the
  wiring and the report requirements. The suite also checks that each `SKILL.md` is the skill it
  claims to be — every other assertion in it is a substring search over two files that should say
  nearly the same things, which makes it blind to one file being overwritten by the other. That
  happened while the suite was being written, and all its tests stayed green over the corrupted
  tree. A parity check that cannot tell its two subjects apart is measuring one file twice. Its replay cases **execute** the trigger probe extracted from
  the shared rule against the real `task.67.gate.1` / `gate.2` fixtures — which is how the probe's
  first draft was caught using `\s`, a GNU extension that BSD awk and mawk neither match nor error
  on, failing the carve-out closed and silently. Reading the snippet did not find that; running it
  did, immediately.

- **The DoD security check now executes candidate inputs instead of grepping for them.**
  The `/finalise` security agent was a read-only inspector: every check asked whether a boundary
  *existed*, none asked whether it *held*. It gains a gated **probe mode** — for work items whose
  deliverable is a boundary, the agent generates candidate inputs, **executes** them against the
  shipped code, and reports only what reproduced.

  **The gap this closes was measured on this repository.** On task 67 a substituted prompt that
  executed candidates found **fourteen fail-open routes** past a deny-list the grep prompt had
  reported `PASS` — two of them commands the list named by hand, reached by adding a quote (`g\h`,
  `cu'r'l`). A QA security gate had passed the same file an hour earlier. Both checks asked whether
  the mechanism existed; neither asked whether it held.

  **"Read-only" is redefined as *does not mutate*, not *does not run*.** The agent runs as an Explore
  subagent and already had `Bash`; the old wording foreclosed a capability it had, and that
  foreclosure was the defect. Execution is confined to a pure predicate, a temporary directory, no
  network and no repository write — three prohibitions stated explicitly and held by contract tests.

  **Detection is gated, and the negative case is explicit.** A boundary is a predicate that accepts or
  rejects — a classifier, validator, sanitiser, allow/deny-list. A CRUD endpoint, renderer, report
  writer, formatter or migration is **not**, however security-adjacent it looks, so the common work
  item pays nothing.

  **Absence is never an answer.** The returned YAML gains a required `boundary:` flag and, under it,
  `probes_executed:`; `probes[]` carries reproduced findings only. A missing `boundary` renders as
  *unverified*, never as "not a boundary" — the agent did not answer the question. A missing
  `probes_executed` counts as zero. **A boundary that executed zero candidates is a finding, not a
  pass**: a step reporting success without having run anything is the exact defect probe mode exists
  to catch, so it is not allowed to hide inside its own output. `/finalise` renders each of these
  states as its own branch, so a boundary that was probed and *held* can never be reported as one
  that was never probed.

  **It found real defects on its first run.** Replayed against the commit that closed the original
  fourteen, probe mode surfaced **twelve further routes** — shell-keyword swallow via `if`/`while`/
  `until`, no-space write redirects, `git -C log push`, sed's `w` write command, apostrophe-span
  quote blanking, quote-unaware heredoc detection, plus two over-refusals of read-only `-o` usage.
  All twelve reproduce deterministically on current `HEAD` and are filed as `bug.6`. That replay is
  now a committed regression corpus rather than a one-off script.

  New: `evals/shared/tests/finalise-dod-prompt-contract.test.mjs` and
  `evals/shared/tests/snippet-classifier-fail-open-replay.test.mjs`. Changed:
  `shared/resources/finalise-dod-security-prompt.md` (the source) and `skills/finalise/SKILL.md`
  (the render). CI now checks out full history so the replay's discriminating half runs rather than
  skipping at depth 1. Task 73.

- **QA now executes a skill's documented shell snippets instead of only reading them.**
  `qa-task` gains **Step 4b** and `qa-story` gains **Phase 1.7**: when a change set adds or modifies a
  `SKILL.md` or a `shared/resources/*.md` prompt containing fenced ```bash blocks, the documented blocks
  are extracted, classified, and executed under **both `bash` and `zsh`**, with disagreements reported
  as findings.

  **The gap this closes was measured, not hypothetical.** Task 66 (`/review-pr`) shipped `accepted`
  after two QA cycles, a DoD gate and forty passing contract tests, carrying a multi-glob `ls` that
  collects the whole paper trail. Under zsh — the default macOS shell — a glob matching nothing aborts
  the entire command, so one absent artifact kind suppressed every kind that was present: **6 files
  under bash, 0 under zsh**. The first person to actually run the skill found it in minutes. Contract
  tests structurally could not: they assert what prose *says*, never what it *does*.

  **Exit status could not have caught it either.** Both shells exit `1` on the defective block. Only
  *stdout* differs, which is why the stdout comparison is the load-bearing signal and is mutation-proved
  as such — reverting it to a status comparison turns the regression fixture red.

  **The safety boundary is an allow-list, and it fails closed.** Only recognised read-only commands
  execute; anything unrecognised classifies as `mutating` and is skipped with a recorded reason. A
  deny-list alone fails *open* — every command nobody thought to forbid runs. `gh` and `curl` are
  excluded in every form, read-only included: a QA gate should not make network calls. Blocks carrying
  template slots or variables nothing binds are skipped as `placeholder`. Execution happens in a
  temporary working copy, never the live tree.

  **A run where zero blocks executed is itself a finding.** That is this step's own failure mode — an
  over-broad classification would make it quietly do nothing, recreating the silent skip it exists to
  eliminate — so it is enforced rather than left to good sense. `zsh` being absent is deliberately *not*
  that case: the arm is guarded on `command -v zsh`, runs bash alone, and records `zsh-unavailable` as
  information, so a CI box without zsh cannot fail a work item for it.

  New: `shared/resources/qa-execute-snippets.mjs` (library + CLI, exit `0`/`1`/`2`) and
  `shared/resources/qa-runnable-prose-detection.md` (the rule, stated once, referenced by both QA skills
  and cross-referenced from the pipeline's step 5–6 doc). Findings map onto the existing `code_review`
  shape — no new report or gate schema.

- **`/review-pr` — review a pull request against the paper trail that is supposed to justify it.**
  The repo could review a *diff* (`/review-code`) and review a *document before implementation*
  (`/review-story`, `/review-task`). Nothing asked the question a human asks when they open a PR:
  *this says it implements task 65 — does it, and is the evidence there?*

  **The gap was structural, not just a missing skill.** Every resolver in the repo ran
  doc → branch → PR: `create-branch` builds a branch name from a document, `qa-fix` finds a PR from
  the current branch. Nothing parsed `feature/task.65.registry-aware-selection` back into
  `docs/tasks/task.65.registry-aware-selection/`. `/review-pr` adds that reverse lookup as a
  six-rung, first-hit-wins cascade — branch stem, `pr_number` frontmatter, gate `pr:` URL, tracker
  issue, a bounded Explore fallback, then degrading to a code-only review. The rung that matched is
  reported as `resolved_via`, because a resolver that silently anchors on the wrong document
  produces confidently wrong findings for every check downstream.

  **Two lenses run over one scoped diff.** The code lens dispatches
  `shared/resources/code-review-prompt.md` verbatim — the same reviewer `/review-code`, `/qa-story`
  and `/qa-task` already use, so it inherits every future improvement to it. The conformance lens is
  a new shared prompt, `shared/resources/pr-conformance-prompt.md`, checking four things the code
  lens cannot see: `coverage` (a criterion the diff does not deliver), `scope` (the diff doing what
  the doc never claimed), `trail` (a gate that never reached PASS, a `top_issues[]` never emptied, an
  `accepted` status with no DoD file), and `consistency` (doc, PR and tracker disagreeing). A PR can
  be flawless code implementing the wrong thing, or correct work whose evidence never closed;
  neither lens sees the other's failures.

  **Bitbucket gets PR review for the first time.** `/review-code`'s PR path resolved its base with
  `gh pr view` and had no Bitbucket branch at all. `/review-pr` builds the diff from `git` rather
  than a host API, so one path serves both platforms, and it branches on `$VCS` for PR-shaped work
  and `$TRACKER` for issue-shaped work — separate axes, since a repo can host code on Bitbucket and
  track work in Jira.

  **Advisory by design.** It writes a co-located `.pr-review.{n}.` report and optionally posts one
  idempotent summary PR comment. It never submits a formal review, never writes a gate `.yml` (only
  `qa-*` skills do), and never edits code. The new artifact kind is registered in
  `docs/standards/file-naming.md`, both Co-located artifacts tables and
  `docs/reference/pipeline-artifacts.md` — a kind that exists in the wild but in no standard is the
  drift this repo has been bitten by before.

  Two sharp edges found by the skill's own QA and worth knowing about, because both fail *silently*:
  `docs/**/…` needs `shopt -s globstar`, which is off by default — the first draft's gate glob
  matched **0 of 110** gate files; and an unanchored `pr_number: ${N}` grep is a prefix match, so
  reviewing PR 28 resolved to a document reading `pr_number: 281`.

- **`/develop-next` now derives its frontier from the registries, so a filed bug or task cannot be
  invisible to the loop.** `select-next.mjs` read exactly one file: the completion roadmap. Everything
  else the repo tracks — `docs/bugs/bug-registry.md`, `docs/tasks/task-registry.md` — was invisible to
  it. A bug could be filed, registered and never picked up, and the loop would cheerfully report
  `roadmap-complete`.

  **The failure mode is silence, which is why it went unnoticed.** `roadmap-complete` is
  indistinguishable from "there is genuinely nothing to do", and `/loop /develop-next` and
  `loop-supervisor` both terminate on it. An overnight run that stops at 23:05 with a Major bug sitting
  registered and unreferenced has not finished the work; it has failed to find it, and reported
  success. That happened here: `bug.2` was filed, registered Major/High, with a documented root cause,
  and the selector reported `roadmap-complete` the same day.

  When — and **only** when — no phase holds an actionable row, selection now falls through to the two
  registries. **Roadmap precedence is absolute**: an authored phase always wins, because the registries
  are a floor, not a re-ranking of deliberate human sequencing.

  - **Only `roadmap-complete` is pre-empted.** `human-gated`, `planning-gap`, `manual-checkpoint` and
    `phase-blocked` still stop the loop. A human gate is never scanned past. This is the sharpest edge
    in the feature — a fallback reachable from any other stop would look like it was working while
    stepping over an operator's decision — so there is one test per stop reason, each asserting the
    strong form: not "no registry item was selected" but *the registry loader was never called*.
  - **The eligibility floor equals what the dispatcher accepts.** A task enters the frontier at `draft`,
    `planned`, `ready-for-development` or `in-progress`; a bug at `new` or `reopened`.

    The floor must be **the set of statuses the dispatching pipeline accepts** — that is the rule, and
    those values are only its current answer. `develop-task` HALTs on `Ready for Review`, `accepted` and
    `Cancelled`, so a task in any of those states is excluded even though `ready-for-review` is
    unambiguously "outstanding": selecting it would produce work the dispatcher refuses, stopping an
    unattended loop that could not then self-recover. A test parses the dispatcher's own status table and
    asserts the relation, so it re-checks itself if the dispatcher changes.

    This bullet originally shipped the *opposite* decision — that the floor **was** the opt-out, so a
    `draft` task was out of the frontier by construction and no `deferred` park value was needed. That
    was reversed before release; see **Changed → the selection floor now equals what the dispatching
    pipeline accepts** below for why. The relation is `===` on the task axis and remains `⊆` on the bug
    axis, which diverges by `in-progress` and `ready-for-qa` deliberately.
  - **Frontmatter decides; the registry row only nominates.** Indexes drift from what they index — six
    rows of this repo's own task registry were stale when this shipped. A row is a candidate only when
    the *document* it points at is eligible, whatever the row says, asserted in both directions.
  - **Out of the frontier, never invisible.** `--lint` gains a `registryFrontier` section naming every
    row considered and why each was passed over. An escape hatch that hid work silently would be the
    original bug wearing different clothes.
  - **`item.source`** (`roadmap` | `bug-registry` | `task-registry`) is on **every** selection,
    roadmap ones included — a field present only sometimes is an implicit contract.
  - `--batch` is unchanged and registry-free: registry rows carry no `touches:` data, so
    write-disjointness cannot be established and they must never enter a parallel batch.

  Absent, empty, header-only and malformed registries all degrade to the previous behaviour rather
  than halting, so a consumer repo with neither registry is unaffected. Override the paths with
  `--bug-registry` / `--task-registry`. Rules:
  `skills/develop-next/references/roadmap-selection.md` §"Registry fallback frontier".

- **`loop-supervisor` `status` and `watch` — an unattended run you can actually see, and one that
  tells you when it stops.** The runner already wrote an accurate record of what it did; there was no
  way to read it back while it was happening. The honest answer to *"how do I see what it's doing"*
  was *tail a JSONL file and parse it in your head* — enough for the person who wrote it, on the day
  they wrote it, and nobody afterwards. That matters more than it sounds, because the failure this
  whole design exists to catch is **silent quality degradation**, and a run that has quietly idled for
  four iterations looks identical to a healthy one until a human glances at it.

  `run-loop.mjs status` prints a snapshot (`--json` for machines); `run-loop.mjs watch` repaints the
  same content every ~2s. Both are **pure readers** — no lock, no writes, nothing spawned — so they are
  safe from a second terminal, over SSH, twice at once, and mid-iteration. Looking cannot disturb the
  run. `watch` repaints in place and **never clears scrollback**: an operator who scrolled up to read
  something does not lose it to a repaint.

  **The states worth knowing about are the last two.** `current.json` present with a live pid is
  `running`; absent is `no run in flight` (the normal state after a clean exit — exit 0, not an
  error); present with a **dead** pid is `CRASHED SUPERVISOR`, and it says the values are the last
  recorded rather than live; present but **unparseable** is `HEARTBEAT UNREADABLE`, explicitly not
  "no run in flight".

  Both exist because the one thing a passive view must never do is state the opposite of the truth.
  Reporting hours-old data as live is one way; answering "no run in flight" for a heartbeat it merely
  failed to parse is the other, and it is worse — a crashed report makes someone look, while "no run
  in flight" ends the investigation. QA caught the second during review of this very change. The
  heartbeat is now written **atomically** (temp file, then rename) so a reader cannot catch it
  half-written, and the reader distinguishes absent from unreadable regardless, rather than trusting
  the writer to be careful.

  Liveness is a `process.kill(pid, 0)` probe and deliberately **not** a heartbeat timeout — the
  runner clears its heartbeat interval while no child is running, so `current.json` legitimately goes
  untouched across the probe and the cooldown window, and a time-based rule would call a healthy loop
  crashed between iterations.

  **`runs.jsonl` has two row shapes, and the thin one is the common one.** A finished iteration
  carries `durationMs`, `costUsd` and `turns`; a *probe-stop* row (`spawned: false`, written when
  the probe finds no work) carries only `outcome`, `reason` and `at` — and that is the normal
  **last** line of a healthy run. The renderer tolerates both and shows `—` for what is absent, never
  `undefined`. Note the field is `turns`, not `num_turns`: the ledger renames the envelope's key on
  write, and a reader written against the envelope's name silently renders nothing.

  `--notify` (macOS `osascript`) and `--webhook <url>` (ntfy-shaped POST, for phone push) fire
  **once, when the loop ends** — halt, error, budget cap or clean completion — naming the reason. Not
  per iteration: a notifier that pings twenty times a night is one you have muted by morning, which is
  worse than none. An eight-hour run that halts at 02:00 otherwise wastes six hours. **A failed
  notification warns and leaves the run's exit status untouched**, proved by a test that breaks the
  webhook on purpose. A double Ctrl-C is deliberately excluded — it exits from inside the signal
  handler, and that operator is already at the keyboard.

  The renderer is a pure function in `skills/loop-supervisor/references/render.js` that both
  subcommands wrap, so the two views cannot drift apart, and the whole formatting surface is testable
  without a terminal, a clock or a live supervisor.

- **`loop-supervisor` — a fresh-context sequential loop runner.** `/loop /develop-next` re-invokes
  the **same** conversation every iteration (both the cron path and the self-paced path do), so item
  five is worked through a context mostly consumed by items one to four, and auto-compaction
  summarises rather than clears. The failure is not a crash — it is **quality degradation with no
  external signal**: the loop keeps reporting success while the work gets worse. `/loop` cannot fix
  this from the inside, because the wakeup lands in the session that already exists and clearing
  context is not an operation a skill can perform on itself.

  `skills/loop-supervisor/scripts/run-loop.mjs` is a host process — launched from a terminal, it
  spawns Claude rather than the reverse. Each iteration is one `claude -p` with a pinned
  `--session-id`, so every iteration stays reopenable afterwards with `claude --resume`. It probes
  `select-next.mjs` before spending a model invocation, tees `stream-json` to a raw log and a
  human-readable one, and stops on an empty frontier, a halt, a budget cap, or consecutive
  no-progress.

  **Outcomes are classified from filesystem post-conditions, never from the assistant's prose.**
  `/develop-next` signals its stop conditions only in its final message — no exit code distinguishes
  them, no run-report file, no stop-marker — so grepping that message would put a model call inside a
  control-flow decision and break silently the first time the wording changed. The classifier is a
  pure module with 39 of the suite's tests to itself.

  Three traps shape it, each tested on both sides of its boundary: **a halt file proves nothing by
  existing** (it is never deleted by a successful run, so only its timestamp counts — a stale one must
  classify `progress`); **a leftover lock is `incomplete`, not an error** (`on-stop.sh` blocks a
  mid-pipeline stop, so a stalled iteration exits cleanly with the lock still on disk — that is the
  system working as designed); and **empty probe stdout is an error, never "no work"**
  (`select-next.mjs`'s direct-invocation guard exits 0 silently when reached through a path that does
  not realpath to the module, and reading that as an empty frontier would report a clean night's sleep
  while doing nothing).

  Sequential by design — two supervisors in one working tree would collide on
  `develop-pipeline.lock`, so a PID lock enforces single-flight. Additive: `/loop /develop-next` is
  unchanged, and the `loopSupervisor:` config block is optional with every key defaulted.

- **The QA loop gains a stall guard, and stops running five cycles when it stopped converging after
  three.** New **Convergence check** in `shared/resources/develop-pipeline-step-5-6-qa-loop.md`:
  after each cycle's gate is written, count the HIGH entries in `top_issues[]`; from cycle 3 onward,
  a count that has failed to *strictly decrease* across two consecutive cycles ends the loop.

  **Measured, not hypothetical.** One task ran 4h52m from first commit to merge; implementation was
  37 minutes and the QA loop was 2h52m. Its five committed gates carry HIGH counts of
  `7, 7, 7, 7, 4` — four consecutive cycles that reduced nothing, and nothing in the pipeline
  noticed. Meanwhile the deliverable changed by 193 lines while the machinery built to verify it
  absorbed ~1,560 lines of rewrite and had both of its mechanisms deleted rather than kept.

  **The structural cause was that the loop's subject drifts onto its own repairs.** Cycle N≥2 was
  scoped to files changed since the last gate — which are exactly cycle N−1's fixes. The Step 3
  develop loop has had a stall guard for exactly this shape (progress = a new tick or a new commit;
  no progress → HALT); the QA loop had no equivalent. That asymmetry was the bug, and the two now
  read alike.

  **It escalates; it never silently accepts.** On the observed task a genuine defect in the
  *shipped* artifact surfaced only at cycle 5 and had been present in the original commit — any rule
  that quietly exits early loses it. The residual findings are handed to a person together with the
  evidence that the loop had stopped working. Both halting exits (loop limit, convergence stall) now
  share one **Loop Escalation** block rather than two escalation paths.

  **`HIGH_N` counts what a gate *raised*, not what is still open, and that distinction is
  load-bearing.** The QA skills stamp `status: closed` on a gate in place after its own cycle's
  fixes land, so a counter that skipped closed entries would read `0` on every mature gate: the
  observed task reads `7, 7, 7, 7, 4` raised versus `7, 0, 0, 0, 0` closed-excluded. The counter is
  pinned to entry indent (gate findings carry multi-line `finding: >-` block scalars whose wrapped
  text can begin with `- `, or contain the words `severity: high`) and carries no `\b`, which is a
  GNU extension that matches nothing under the `awk` shipped on macOS — silently reporting every
  gate as `0` and disarming the guard. Verified under `bash` and `zsh` against the five real gates.

- **Third strike: a file that HIGH findings have circled for three consecutive cycles may not be
  patched again.** The permitted moves are delete the artifact, replace its mechanism, or waive with
  a documented reason — `qa-fix` gains **Step 2.5** to receive the constraint. On the observed task
  the artifact was patched four times before being deleted, and its replacement was deleted too;
  deletion was right both times and the loop took four cycles to reach it.

  The trigger is the gate entry's **`file:`** key, now required on every `top_issues[]` entry
  (`qa-task`, `qa-story`, `qa-gate` schemas, worked examples, and the code-review promotion shape).
  `file:` is checkable against the diff. A field asking the fixer to classify its own findings would
  be written by the party the rule constrains and could not be checked at all — an agent that
  classified its residual findings favourably would exit the loop a cycle sooner and nothing could
  catch it.

- **Cycle 2 is now an independent refute pass over the full branch diff.** `qa-task` **Step 3b** and
  `qa-story` **Phase 1.6** branch on the prior-gate count: cycle 2 reviews the whole branch diff and
  instructs the subagent to *refute rather than review*, probing the four transitions a steady-state
  suite structurally cannot see (teardown · in-flight · error path · reconnect). It overrides the
  Adaptive Review Strategy, which previously made re-reviews *shallower* each cycle. Cycles 3+ keep
  the narrowed scope. The trade is two deep cycles instead of five shallow ones.

- **A waiting protocol for CI, so nobody reaches for `--watch` again.** `develop-next` and
  `develop-batch` named `gh pr checks <PR#>` and stopped there. It does not block — it returns
  immediately with a dedicated **exit code 8** for pending checks. Both skills now carry the
  one-shot rollup read (discriminating on `.status == "COMPLETED"` before `.conclusion`, the form
  `/finalise` already uses), say to background any genuine wait, and name foreground
  `gh pr checks --watch` as forbidden: it burned three 10-minute tool timeouts on a 23-minute CI
  lane.

- **A fifth vacuity shape in `shared/resources/mutation-proving.md`: a textual rule standing in for
  a semantic property.** Whether a spec is meaningful, un-narrowed, or actually executes is not a
  property of its source text. One guard tried to prove it and was defeated nine times across four
  cycles; its own docblock claimed the vocabulary was closed, which was false. Each defeating
  spelling is evidence the *class* is undecidable, not that the rule needed one more case. Two
  things work instead: execute and observe (respecting the lane contract), or make the subject its
  own witness.

  The procedure also gains a **mutation-application check** — diff against a pre-mutation copy and
  confirm the edit landed before running anything. One mutation used a literal `…` where the source
  had `...`, never applied, and the resulting green was recorded as a pass.

### Changed

- **The pipeline's quality gate now runs what CI runs.** `developNext.qualityGateCommand` defaults to
  **`npm run ci`** instead of `npm test`. This is an **observable behaviour change**: a consumer that has
  not set the key inherits a slower, stricter gate. That is the intent — the old default was quietly
  weaker than the CI it exists to predict — but some runs will take longer. An explicit
  `qualityGateCommand:` in `skills-config.yaml` still wins, so a consumer who wants the old behaviour
  states it in one line.

  **The divergence was measured.** `.github/workflows/test.yml` runs three commands — `npm run
  format:check`, `npm test`, `npm run eval:all` — and the gate ran one of them, so two never executed
  anywhere before a merge. On task 67 that shipped a red build: `prettier --check` flagged two new files
  *after* `/finalise` had already accepted the task, costing a diagnosis round trip and a recovery
  commit. `eval:all` had never run locally at any step of any pipeline; it passed in CI, which is the
  only reason nobody noticed. Had it failed, the first signal would have been a red build on
  already-accepted work.

  **The gates are tiered, and the tiering is the point.** A new `develop.fastGateCommand` (default
  **`npm run ci:fast`** — formatting plus the hermetic suite) is what the develop loop and each qa-fix
  cycle run; the full `ci` runs once, at the merge gate. Putting the end-to-end evals in every qa-fix
  cycle would make the correct fix feel expensive enough to be reverted, and a gate people route around
  is a gate that does not exist. Formatting moves the other way — into the loop — because its absence
  from `npm test` is the specific thing that shipped the task-67 red build, and it costs seconds.

  **CI keeps its three separately named steps.** Collapsing them into one opaque `npm run ci` would make
  every failure read the same; the workflow calls the same three scripts the composite calls, so there
  is exactly one list. New contract test `evals/shared/tests/ci-gate-parity.test.mjs` asserts set
  equality in **both** directions — a step in the workflow that the composite does not call is a gate the
  pipeline cannot see, which is the original defect re-created one step at a time — and holds the
  tiering invariant, both orchestrators' documented defaults, and the two shared step docs naming the
  config key rather than a literal.

  New `package.json` scripts: `ci` and `ci:fast`. Updated: `skills/develop-next/{SKILL,README}.md`,
  `skills/develop-batch/{SKILL,README}.md` (its per-item merge gate reads the same key),
  `skills/develop/SKILL.md`, `shared/resources/develop-pipeline-step-{3,5-6}-*.md`,
  `docs/reference/configuration.md`.

- **One commit and one push per QA cycle.** The QA loop's commit block said only what to *exclude*
  from the `fix(...)` commit (the implementation report, which Step 8 owns) and never said where the
  cycle's gate `.yml` and QA report `.md` go — so they fell into `/commit-changes`' default sweep and
  an orchestrator invented a second `docs(...)` commit, pushed separately, seven times on one PR.
  They are evidence for that cycle's fix and now ride in the same commit.

  The three paths with no `fix(...)` commit are covered explicitly: the `PASS`/`WAIVED` exit commits
  on the Step 7 transition *before* `/finalise` (waiting for Step 8's sweep would have `/finalise`
  read a gate the PR does not yet contain), and the no-code-change HALT and the convergence-stall
  escalation each commit before halting.

  **The payoff is not mainly CI minutes.** Four of the five superseded runs on the observed PR died
  within 3m35s — roughly ten minutes of runner time. It is that every fix commit reached merge with
  no completed CI run of its own, because a cycle's own second push kept cancelling its in-flight
  run.

- **The selection floor now equals what the dispatching pipeline accepts, instead of being a strict
  subset of it.** `TASK_ELIGIBLE_STATUSES` in `skills/develop-next/scripts/select-next.mjs` gains
  `draft` and `planned`, making it exactly the set `develop-task` proceeds on.

  **Behavioural, and worth stating plainly**: an unattended `/loop /develop-next` will now pick up
  `draft` and `planned` tasks it previously skipped. A stub or half-written task can consume one
  pipeline run and halt at `develop-task` Step 2 with review findings, where before it was silently
  ignored. That trade is deliberate — a wasted cycle is visible and recoverable; invisibility is
  neither.

  **The gap was the default path, not an edge case.** `/create-task` emits `status: planned`, and
  `planned` was outside the floor. So every task ever filed entered the world invisible to
  `/develop-next` and stayed there until a human remembered to run `/review-task` — reintroducing, for
  tasks, exactly the manual tracking the registry fallback was built to remove for bugs. The effect was
  preventive rather than observed: this repo's task registry holds no `planned` or `draft` rows only
  because every filing so far was promoted by hand, and that hand-promotion is the toil being removed.

  **This reverses a decision shipped earlier in this same `[Unreleased]` block** — *"the eligibility
  floor **is** the opt-out"*, which argued that a `draft` task was a speculative filing and out of the
  frontier by construction, strictly stronger than an opt-out marker because there is nothing new to
  remember. That argument was coherent; three things answer it. The opt-out was never free — it parked
  speculative filings at no cost to their author and charged every real filing a manual promotion step.
  The failure it prevented costs one visible cycle, while the failure it caused costs indefinite
  silence. And the review gate did not disappear, it moved to where it belongs: `develop-task` Step 2
  reviews a `draft` before any code is written and HALTs on NEEDS REVISION or REQUIRES REWORK.

  **There is now no opt-out, by decision.** A filing that should not be worked is `cancelled`, or is not
  filed. No `deferred` park value is added to either lifecycle — that would re-import the "something new
  to remember" cost the reversed argument correctly warned about.

  **The assertion is now two-way.** The test parses `develop-task`'s own status table and fails on a
  divergence in *either* direction, naming which statuses diverged and which way. The old `⊆` could only
  catch a floor status the dispatcher refuses; it was structurally blind to a status the dispatcher
  accepts that the floor withholds, which is precisely where `planned` sat. Over-widening (adding
  `accepted`) now fails too.

  **Bugs are unaffected, and the divergence there is now recorded rather than assumed.**
  `BUG_ELIGIBLE_STATUSES` is unchanged, so no bug becomes newly selectable. Measured: `develop-bug`
  proceeds on `new`, `reopened`, `in-progress` and `ready-for-qa` while the bug floor is `new`,
  `reopened` — a real two-status gap, left open on purpose. Closing it would hand an unattended loop a
  `ready-for-qa` bug whose fix is already written and only awaiting verification: a larger change with
  its own risk profile.

  **Eligibility, not precedence.** The registries remain a fallback consulted only at the terminal
  `roadmap-complete` return, so a wider floor changes nothing while any phase still holds an actionable
  row — asserted by its own test. No API or schema changes.

### Fixed

- **`/review-code` posted PR comments on the wrong axis — it branched on `TRACKER` where the decision
  belongs to `VCS`.** Step 4 chose its comment path by testing `TRACKER=github`, but a comment on a
  **pull request** is a property of where the code is hosted, not of where the issues live. The two are
  separate axes by design — `resolve-platform.sh` sets both precisely because a repo can host code on
  Bitbucket while tracking work in Jira, or on Bitbucket with GitHub issues.

  **In that configuration the failure was silent.** With `VCS=bitbucket` and `TRACKER=github` the step
  took the `gh pr comment` arm against a Bitbucket PR. `gh` cannot address one at all, so the comment
  never appeared — and the run reported success. Nothing was red, and nobody would look.

  **The arm it fell through to did not exist either.** The alternative was labelled *"Bitbucket / Jira"*
  — a VCS grouped with a tracker as though they were alternatives to each other, which is the same
  category error that produced the wrong key — and it delegated to *"mirror `/qa-story` step 6"*.
  `/qa-story` has **no numbered Step 6** in its main review flow; its workflow lives under an unnumbered
  heading. An implementer following the instruction found nothing to mirror. The Bitbucket arm now names
  the credential resolver, the actual REST endpoint, and the marker-based idempotency pattern, pointing
  at `skills/finalise/SKILL.md` **Step 7**, which carries both platform arms side by side and works.

  **`review-pr` already had this right and said so**, so the rule is now stated in `review-code` in
  `review-pr`'s exact words — *"Branch on `$VCS` for everything PR-shaped, on `$TRACKER` for everything
  issue-shaped"* — and a contract test asserts the two skills state it **identically**, so rewording one
  fails until the other follows.

  **`skills/review-code/tests/` is new** — the skill had none — with 12 contract tests and its glob added
  to `package.json`, which hand-lists them (a suite absent from that list runs nowhere). All assertions
  are scoped to the Step 4 section rather than the whole file: the rule is not "never mention `TRACKER`",
  it is "do not branch PR-shaped work on it", and a file-wide ban would forbid a future issue-shaped
  branch where `TRACKER` is correct. Five mutation reverts — branch key, Bitbucket arm, rule statement,
  the dead pointer, the Bitbucket/Jira conflation — each **proved to have actually applied** before its
  red was counted.

  **A sweep classified all 64 `TRACKER=github` occurrences** across 20 source files. `review-code` was
  the only PR-shaped one. Everything else — issue comments, board moves, milestones, tracker linkage,
  sync dispatch — is issue-shaped and correctly keyed; `finalise`'s own PR-comment section already
  branched on `$PLATFORM`/`$VCS`. Behaviour in a GitHub/GitHub repo is unchanged: the two keys resolve
  identically there, which is why this survived as long as it did.

- **The status-vocabulary fix missed one restatement, and the guard that should have caught it was
  too narrow.** `qa-story`'s Key Principle 11 still said *"(PASS/CONCERNS → Ready for Done, FAIL →
  Reopened)"* — the same rule in a parenthesised prose form, with no `Status:` prefix and no quotes,
  so `status-vocabulary.test.mjs` sailed straight past it. It was found by hand while porting the
  fix into a consumer repo, which is precisely the place a guard exists to make unnecessary.

  The test now matches the forbidden **value next to an arrow** in any phrasing, rather than one
  sentence shape, and is mutation-proved against the exact text it previously missed.

- **`qa-story` and `qa-fix` wrote a document status the canonical lifecycle forbids.** Both told the
  agent to set `Ready for Done` on a gate PASS (and `Reopened` on FAIL), while
  `document-status-lifecycle.md` has listed `Ready for Done` as **deprecated** since it was written.
  The two skills were simply never updated to match it. A QA PASS therefore wrote `ready-for-done`
  into the document, which is outside the canonical set
  (`draft` · `planned` · `ready-for-development` · `in-progress` · `ready-for-review` · `accepted` ·
  `cancelled`).

  **Why it stayed hidden for so long.** `finalise` overwrites the value with `accepted` minutes
  later, so nothing is wrong at rest and the bad status exists only inside a short window. The cost
  lands in the *consumer* repo, and only when a commit happens to land inside that window. Observed
  live in `tinker-city`, whose `docs-lint` runs ungated on every PR: it went red on `ready-for-done`
  during a Definition-of-Done verification, and the fault was caught by that DoD pass rather than by
  anything in this repository.

  A gate PASS now **leaves the document at `ready-for-review`**, and a FAIL sends it to
  `in-progress` — the QA loop's backward edge in the canonical state machine. Acceptance stays
  `finalise`'s to write, and only after the DoD check: a PASS says the implementation is good, not
  that the Definition of Done is met, and on a project where CI is a DoD gate it does not even say
  the build is green.

  ⚠️ **The lifecycle doc's own deprecation table gave the wrong replacement**, and that is corrected
  here too. It mapped `Ready for Done` → `Accepted`. Following that advice would have traded a lint
  failure for a worse defect, because `qa-story` runs *before* `finalise` — writing the terminal
  state there announces acceptance ahead of the check that is allowed to refuse it. The mapping is
  now `Ready for Done` → `Ready for Review`.

  Pinned by `evals/develop-story/protocol/status-vocabulary.test.mjs`, so the next regression fails
  **here** rather than in a consumer repo's pull request. The test was mutation-proved: restoring the
  original wording turns it red. It also asserts the distinction an editor could easily collapse —
  **bug-report** statuses are a separate lifecycle in which `Reopened` remains entirely correct, so a
  blanket ban on the word would be wrong.


## [v0.44.0] - 2026-08-20

### Added

- **Read-only verification and `/tracker-reconcile` — the handover checklist is now a ledger, not a
  receipt (task.57).** A committed handover could only ever say "outstanding": it recorded what a
  restricted run wanted at one moment and nothing could tick it back against the live board. Three
  pieces close the loop. `shared/resources/handover-verify.js` is the read-only verification pass —
  per-kind read recipes (board fields via GraphQL reads, issue state via `gh issue view`, comment
  idempotency via the `agent-skills-comment:` marker, Jira status via REST GET, `git ls-remote`
  for pushes) derive one of four states per record: `satisfied` (ticked, struck through, with the
  observed value and time — never deleted, so item count always equals record count), `pending`,
  `divergent` (a value that is neither desired nor the pre-action baseline — someone moved the
  card; the rendered script skips it unless `--all`), and `unverifiable` (a failed or ambiguous
  read — 2+ matches is never coerced to `satisfied`). Every argv is checked against a read-only
  allowlist in-process, and the suite drives the pass with a stub that throws on any mutating
  shape. The new `/tracker-reconcile` skill re-runs that pass against a committed handover days
  later — ticks boxes in place, updates the JSON sidecar, sets the checklist frontmatter `status:`
  to `outstanding`/`partial`/`complete`, and is byte-identical when re-run against an unchanged
  board. Its load-bearing behaviour is the refusal: `--apply` executes only under
  `access.tracker: full` and is refused under `read-only`, `approve`, `command` and `manual`,
  naming the blocking system — a reconcile that quietly applied under `manual` would make `manual`
  meaningless. Only actions reconcile *executed* earn a Change Log row; deferral and observation
  are non-events. The `approve` model now has its handover behaviour: one batched confirmation at
  handover, executing approved records via the committed script, degrading to `command` output
  without a tty — consent is never assumed. The accept gap is made loud (`## Tracker Actions
  Required` populated, a `**Tracker debt:**` line in the implementation report's Completion block,
  a PR comment via the existing escalation path), and `docs/reference/anti-patterns.md` /
  `docs/reference/faq.md` now state explicitly that a deferral with a loud, committed record is
  not the "skipped Step 7 side-effects" anti-pattern — with the finalise-still-accepts decision
  pinned by test so it cannot be quietly "fixed" into a halt.

## [v0.43.0] - 2026-08-20

### Added

- **`/develop-next` and `/develop-batch` can reach bug work — the selector now dispatches
  `/develop-bug`.** The roadmap selector recognised `/develop-story` and `/develop-task` only, so
  bugs were unreachable by the autonomous loop no matter how they were annotated. The failure was
  worse than a gap: a roadmap row that correctly named `/develop-bug` fell through to the
  *manual-checkpoint* stop and hard-stopped the loop with "names no /develop-story or /develop-task
  command", so filing rows for bugs made every subsequent `/develop-next` run halt where doing
  nothing would at least have reported a clean empty frontier. Observed in a consumer whose only
  unparked work was four open bugs. The `develop-bug` skill already existed, so this is wiring, not
  new capability.

  Five sites in `select-next.mjs` were involved, and the two easy to miss are the ones that fail
  quietly. The batch planner derived a row's worktree kind with a **two-way ternary**
  (`command === "/develop-task" ? "task" : "story"`), so a bug row would have been silently branched
  as `story/<slug>` — a wrong label on a real branch, with nothing to notice it. And `workItemPath`,
  the `[story](…)`/`[task](…)` link fallback, matched only filename stems beginning `story.` or
  `task.`: story bugs (`story.2.3.bug.1.x.md`) and task bugs (`task.44.bug.1.x.md`) happened to pass
  on their prefix, but a **general bug** is `bug.{N}.{name}.md` and resolved to null, so a correctly
  authored row stopped with "no resolvable path" — precisely the form the consumer's bugs took. Both
  are fixed alongside the command regex, the selection gate, and the batch readiness predicate.

  Widening the alternation deliberately did *not* become "accept anything": an unrecognised command
  such as `/develop-epic` still returns the manual-checkpoint stop, and the stop's `detail` string
  was corrected so it stays truthful now that three commands are legal. The dispatch directive in
  `develop-next` was generalised too — it previously hard-coded the story/task Phase 0d question
  numbering, which does not map onto `develop-bug`'s three-question set (Q1 branch model, with base
  and PR target derived from it), so it now says *take the recommended option for every question* and
  names each pipeline's set rather than assuming one shape. Batch worktrees are always based off
  `develop`, so a batched bug row is a bugfix; a production hotfix is not expressible in a batch and
  must be run through `/develop-bug` directly. Documented in `roadmap-selection.md`, the roadmap
  template, and both orchestrator SKILL.md files.

  Nine unit tests cover it, and each of the five sites was mutation-checked to confirm the test that
  names it actually fails when that site is reverted — including the two silent ones.

  **Consumer note:** land this before filing `/develop-bug` roadmap rows. Rows first means every
  `/develop-next` run hard-stops until the selector is re-vendored.

### Fixed

- **The implementation report is now committed at pipeline Step 4 instead of being withheld until
  Step 8**, and only its *updates* are deferred thereafter. Holding the file itself out of every
  commit had two costs, one of them close to invisible. The audit trail was absent from the branch
  for the whole QA loop — the stretch of a run a reviewer most wants to read. And any document that
  linked to the report acquired a **dangling relative link that fails only in CI**: the file is
  present in the working tree but untracked, so a link checker run locally resolves it and passes,
  while CI checks out only tracked files and goes red. A red build that cannot be reproduced by
  running the same command in the same directory is the most expensive shape a defect can take, and
  this one survived every local gate.

  The original rationale — that a report still being written should not land in a `fix(...)` commit —
  is sound and is kept: Steps 5–6 still exclude the report, but now they defer *changes to a file
  that already exists*, which cannot dangle. Step 8 still owns its final state. `commit-changes`
  step 3a is rescoped to updates and now carries the general rule the specific case is an instance of
  — *if a document you are committing links to a file, commit the file with it* — plus the diagnosis
  for the CI-only failure mode (`git worktree add --detach` and run the gate against the tracked
  tree). `create-pr`'s `--exclude` documentation no longer claims the orchestrators pass the report
  path, which had become untrue and contradicted Step 4.

  Pinned by `evals/develop-story/protocol/implementation-report-first-commit.test.mjs`, which asserts
  the *distinction* rather than the wording — an editor who collapses "defer the updates" back into
  "withhold the file" reintroduces the bug, so the guard rails against doing so are asserted
  explicitly.

- **The scaffolded Stakeholder Sign-off section no longer claims development is blocked when it is
  not.** Every story and task scaffolded since the gate shipped opened with *"Development must not
  begin until every required role below has signed"* — a description of **blocking** enforcement,
  while `sign-off.enforcement` defaults to **`advisory`**, whose effect this same feature documents
  as *"None — verdict may still be GO, `develop-*` proceeds"*. The sentence and the table shipped
  together and contradicted each other.

  This is not cosmetic, and it was rediscovered independently twice by consumers. It cost a review
  finding on one card, and on another it **halted a `/develop-story` run mid-pipeline** to ask a
  human whether a gate reading *must not begin* could be passed at 0 of 3 signatures. That was the
  correct call by the agent — an explicit gate should not be quietly waived — so the document was
  wrong, not the run. Unattended orchestrators (`/develop-next`, `/develop-batch`) are what this
  hurts most, and `advisory` exists precisely so they do not stall.

  The replacement names `sign-off.enforcement` as the authority and describes **both** values, so a
  project that chooses `blocking` is not handed the mirror-image defect. Corrected in the shared
  source, both story templates, both task templates, the two `SKILL.md` copies, the task
  sections-guide, and the two sign-off eval fixtures whose replay output asserts the emitted text.

### Added

- **Restricted-access narrative layer** — a concept page, a three-question decision
  guide, and a runbook walked against this repo's own GitHub board (`Todo` /
  `In Progress` / `Done`, issue #236). Limits sit next to capabilities: partial
  enforcement, `approve` does not yet ask, `/develop-next` still needs VCS write,
  issue create converges over two runs, `/tracker-reconcile` is not shipped
  (task.57). Vocabulary and the command are registered; a drift guard
  (`tests/restricted-access-docs.test.js`) asserts modes, examples, indexes, and
  honest not-shipped labelling.

- **`tracker-issue.js` — a CLI for the mutations that return a value, and an honest answer to the
  empty capture.** `tracker_write` is the right chokepoint for the ~38 `gh` mutations nobody
  captures: it refuses the call, records it, warns on stderr, and returns 0. For a call whose value
  the caller binds — `ISSUE=$(gh issue create …)` — that is exactly wrong. The capture comes back
  empty and the caller writes nothing, or garbage, into a document's frontmatter. A shell function
  cannot both refuse a call and return the value the call would have produced, so these six calls
  get a CLI rather than another wrapper arm.

  New `shared/resources/tracker-issue.js` is the fourth peer of `jira-stage.js` / `gh-stage.js` /
  `tracker-comment.js` — same `--json` `{reason}` contract, same exit codes, same access gate above
  the first network call. Its one deliberate divergence is that **stdout is the value channel**: the
  produced number goes there and every notice goes to stderr, so a caller's `$( )` captures the
  value or nothing, never a sentence. `--kind` covers create / edit / close / reopen / milestone /
  sub-issue-link; the sub-issue link records as **one** composite record because its fetch-then-mutate
  pair yields two checklist items neither of which a human can perform alone.

  **No placeholder is ever written.** Not `github_issue: 0`, not `<pending>`. A wrong key defeats the
  idempotent `synced-from-*` search that stops the *next* run creating a duplicate, so it converts a
  recoverable state into a permanent one. Instead a value-producing kind records `blocking: true` —
  a **new record field** — and the checklist opens with a banner naming the **two-run convergence**:
  perform the action, write the value into the document, re-run. The middle step is the one that is
  easy to skip and skipping it is silent, so `docs/reference/troubleshooting.md` carries it under the
  symptom a consumer would actually search for: *"I re-ran it and it did nothing again."*

  The roster gains a 23rd kind, `github.milestone.create` — milestone creation is a *create*, not a
  case of `github.issue.edit`, because it yields a number a dependant consumes. 28 bare call sites
  are routed, and `tests/mutation-call-site-coverage.test.js` keeps the count a maintained number
  rather than a one-off audit: it found two bare `gh issue comment` sites on its first run that the
  manual audit had miscounted as covered.

- **A repo-wide heredoc defect, found while fixing two of its instances.** Eight bash blocks in
  canonical prose closed a heredoc with an *indented* terminator (`   EOF`), which bash does not
  accept: it warns "delimited by end-of-file" and swallows everything after it into the body. In
  every case what it swallowed was the `tracker-comment.js` call on the next line — so the comment
  was never posted, the issue was never closed, and the run reported success. Two were introduced by
  the task above; six were already present, in the Jira-path blocks of `create-pr`, `finalise`,
  `review-story`, `review-task` and two pipeline step docs. All eight are fixed, and §5 of the new
  guard blocks the class.

- **`tracker-comment.js` — a comment endpoint that did not exist, and one call site instead of two
  dozen.** `jira-sync.js` had no comment function at all, so *every* Jira comment in this repository
  was an `addCommentToJiraIssue` MCP call an agent made by following prose, and every GitHub issue
  comment was a bare `gh issue comment`. Neither could be intercepted, retried by code, or made
  idempotent — interception needs a chokepoint and prose has none.

  New `addComment()` in `jira-sync.js` goes through the same `http()` factory as every other write,
  so the access gate covers it for free. New `shared/resources/tracker-comment.js` is the third peer
  of `jira-stage.js` / `gh-stage.js`: same `--issue` / `--stage` / `--json` shape, same exit codes
  (0 for every normal outcome, 1 for a skip under `--strict`, 2 for a usage error), and the same
  access gate placed above the first credential read, so a restricted run demonstrably makes no
  network call. The 25 prose sites — including one that had drifted to raw `curl` against REST **v2**
  and was invisible to both interception layers — now make one CLI call each. The Atlassian MCP tool
  survives **only** as the documented `no-credentials` fallback.

  Comments are idempotent via an identity marker: an invisible HTML comment on GitHub, and a small
  italic footer on Jira, because ADF drops unknown nodes and an HTML comment would be stripped
  silently, taking idempotency with it. The cardinality rule is the point — 0 matches posts, 1 match
  reports `already`, and **2+ reports `unverifiable` and posts nothing**. The older PR-comment
  convention resolves that case with `| head -1`, which is how a duplicate comment becomes invisible
  and stays that way.

- **ADF renderer: fenced code blocks and italics.** `adf` gained a `codeBlock` builder and an `em`
  mark, and `textToAdfNodes` now tracks fences. The fence is tracked in that line loop rather than in
  `blockToAdf` because the loop splits on blank lines first — a listing containing a blank line was
  being torn apart and its pieces re-parsed as prose, so a `|` row became a table and a `#` comment
  became a heading. Every existing caller benefits: `sync-jira-{task,story,epic}` previously
  flattened fenced blocks.

- **`gh-stage.js --print-plan`** — the GitHub twin of the Jira flag, and the same contract: it
  resolves which board column a pipeline moment names by reading `tracker-workflow.yaml` alone,
  with **no credentials and no network**, and it runs *above* the `gh auth` check. That placement is
  the whole feature. The consumer who needs it most is the one running `access.tracker: manual`, who
  has no `gh` auth by definition and whose handover checklist still has to say *"move the card to
  **Ready for Review**"* using their board's real column name. `--dry-run` was never a substitute —
  it sits below the auth gate and reads a live board.

  The payload carries the whole target rung, so a caller can prefer whichever name its board has:
  `{stage, reason:"plan", enabled, targets, offLadder, isLastRung, source, authored}`. There is no
  `--from` and no `hops`: a Projects v2 Status is a single-select field, so there is nothing between
  two positions to walk. Where `--print-plan` and `--dry-run` disagree, `--dry-run` is right and your
  ladder file is stale; a test pins `--dry-run`'s `would` as a member of `--print-plan`'s `targets`.

- **A restricted `access.tracker` now stops GitHub board and issue writes too.** Task 53 gated the
  Status field and board membership inside `gh-stage.js`; this closes the rest of the GitHub side:

  - `set-github-project-priority.sh` and `set-github-project-estimate.sh` gained their own gates.
    Neither goes through `gh-stage.js` — that CLI deliberately owns the Status field and nothing
    else — so each called `gh api graphql` directly and was previously unprotected. Both still
    always exit 0; under a restricted mode they record and print `⏸️` with the record id.
  - `tracker_call_with_retry` in `resolve-platform.sh` is now **`tracker_write`**, with a mode check
    prepended to the retry wrapper. That covers roughly 38 `gh` mutations across 11 skill and
    pipeline-step files — `gh issue comment`, `gh pr comment`, `gh issue close` and the rest — with
    **zero call-site edits**. The kind is inferred from argv where the shape is recognised;
    anything else is recorded as the new `github.unknown-mutation` rather than dropped.
    **`tracker_call_with_retry` remains as an alias and is not going away** — call sites, including
    ones in skill prose that people copy by hand, still spell it, and a test pins the alias.

  Neither shell guard re-implements the access-mode table. `defer-mutation.js` gained
  `--resolve-access`, so both ask the same function `gh-stage.js` asks. There were already four
  copies of that contract in the tree and a fifth was one file away.

  **Still not gated, and named plainly in the runtime notice:** Jira writes issued as raw `curl`
  from skill prose or through the Atlassian MCP tools, and the GitHub calls whose stdout a caller
  captures (`gh issue create`, the sub-issue-link graphql). Wrapping those under a deferring mode
  would return an empty capture and the caller would proceed with a blank issue number, so they get
  a purpose-built CLI rather than a wrapper that silently lies.

- **`finalise` understands `deferred`.** The board-move reason table gained the row, and it escalates
  through the existing `not-on-board` path with wording that reads as a declared policy rather than a
  malfunction — pointing at the committed handover checklist and always naming the record id. A
  deferred board move does not affect the Definition of Done: a card a declared restriction stopped
  the pipeline moving is not an incomplete task.

- **The JavaScript gates now read `access.tracker` from `skills-config.yaml`.** Until now only a
  shell that sourced `resolve-platform.sh` saw that key, so the documented bare invocations —
  `node .agents/skills/sync-jira-*/scripts/…`, `jira-create-epic.js`, the sprint scripts — resolved
  to `full` and a restriction an operator had committed to the repo was inert. All four JS gates
  (`jira-sync.js`'s `makeHttp`, `jira-stage.js`, `gh-stage.js`, `jira-create-epic.js`) and
  `jira-sprint-lib.sh` now resolve the same three tiers, most-restrictive-wins.

  There is still exactly **one reader**. `dm.resolveAccessTracker` does not parse YAML: it sources
  `resolve-platform.sh` in a subprocess and uses its answer verbatim, which makes agreement with
  `read-config.sh` structural rather than asserted. Task 53 tried the other way — a second reader in
  JavaScript — and found a high-severity divergence in each of three review rounds. A derived parity
  corpus (`access-config-parity.test.mjs`, 34 fixtures × both reader tiers) pins it anyway.

  Two deliberate differences from the shell path. A config that cannot be read *correctly* resolves
  to `manual` and prints one line naming the file and the reason, rather than throwing — a throw is
  what took down `--check`, `--print-plan` and `--probe-board` during task 53. A typo in the **env**
  tier still throws, unchanged.

  **Breaking only for a repo that declares `access:`** — such a repo's bare `node …` invocations
  begin deferring writes instead of performing them, which is the point. A repo that declares no
  restriction answers `full` and cannot be falsely restricted; the subprocess is skipped only when
  absence is *provable* from the bytes, which is deliberately narrower than "no `access:` key".

- **A restricted `access.tracker` now actually stops Jira REST writes**, in two layers inside the
  shared `jira-sync.js`. Layer 1 sits at the top of `http()`, **above** the retry loop: under any
  mode but `full`, a non-GET is refused, recorded, and answered with a synthetic `202` marked
  `deferred` — so a mutation nobody thought about is loud rather than silently executed, and a
  429 cannot turn one logical mutation into three records. Layer 2 is an additive `defer:`
  annotation on the semantic mutators (`putIssueAtomic`, `moveToBacklog`, the four create-POSTs and
  the epic Team-field PUT), which is what makes `manual` mode say *"Set Team to Platform"* instead
  of printing a URL and a JSON blob. An ADF description is **named**, never dumped: a checklist
  item nobody can read is as useless as none.

  `full` is unchanged and remains the default — the gate is a single early branch on a variable
  that resolves to `full` when `ACCESS_TRACKER` is unset, and the mode is captured at require time,
  before `loadDotEnv()`, so a dot-env file cannot escalate a declared restriction.

  Five kinds newly covered — `jira.issue.create`, `jira.issue.update`, `jira.backlog.add`,
  `jira.sprint.move-issues`, `jira.sprint.set-state` — joining `jira.transition`, which the stage
  CLI already owned, for **6 of the 9** Jira kinds. The three uncovered ones have no call site to
  intercept.

  Two paths outside the shared library carry their own gate, and the exception is stated rather
  than implied: `jsm_curl` in `jira-sprint-lib.sh` (whose defer branch **must** set
  `JSM_HTTP_STATUS=200` and a jq-safe `JSM_BODY`, or a deferral becomes a failed run under
  `set -euo pipefail`), and `jira-epic-creator.js`, which calls global `fetch` directly and so
  layer 1 cannot reach.

  The one read wearing a POST — Jira's JQL search — is allowlisted **by URL**. Refusing it would
  make every sync skill see "no existing issue" and create a duplicate on the next run.

- **`jira.unknown-mutation` is the 21st mutation-record kind**, the catch-all layer 1 writes when
  no semantic mutator annotated the call. Its consequence is `irreversible`, so it renders as a
  confirm gate rather than a bare command: nothing knows what the call would have done, and that is
  the honest default. A record of this kind is also a signal — a mutation path exists that nobody
  has annotated yet.

### Changed

- **`review-task`'s Jira review comment renders as ADF v3 instead of REST v2 plain text.** That site
  was the only comment in the repository posted with a raw `curl`; folding it into `addComment()`
  means its headings and tables now render as real ADF nodes rather than raw markdown characters.
  Visible change to anyone reading those comments, and the reason this was a behaviour change rather
  than a mechanical swap.

- **The three `sync-jira-*` skills report `reason: "deferred"`** with the journal `record` id in
  their `--json` payload. A deferred **create** returns the same null shape as `--dry-run`
  (`jira_key: null`) and **never** a placeholder key — a placeholder would break the idempotent
  `synced-from-*` label search and make the next unrestricted run create a duplicate. A deferred
  **update** returns the real key with `jira_last_synced_at: null`, and the local file is left
  untouched, because a Change Log row saying the issue was updated when it was not is precisely the
  drift this sequence exists to remove.

- **The resolver's `PARTIALLY ENFORCED` notice names Jira as covered and GitHub as the remaining
  gap.** A warning that overstates coverage is worse than none.

- **The access gates resolve the mode from both environment names**, `ACCESS_TRACKER` (the resolver's
  output) and `AGENT_SKILLS_ACCESS_TRACKER` (the knob an operator sets), most-restrictive-wins, in one
  place rather than four hand-rolled copies. Reading only the first left the sprint and epic-creator
  gates inert under exactly the bare invocations their own SKILL.md documents.

  **`access.tracker` in `skills-config.yaml` is not read by the JavaScript gates yet.** A config tier
  has to agree with `read-config.sh` on every input — its discovery rules, its strict subset, its
  refusals — and a second implementation of those in JavaScript diverged high-severity in every review
  round it survived. It is task.61, with parity as its explicit subject. Until then a config-declared
  restriction reaches these gates through a shell that sourced the resolver, which is what every
  pipeline path already does.

- **`access:` in `skills-config.yaml` declares how much access the agent has to each system**, resolved into `ACCESS_TRACKER` / `ACCESS_VCS` by `resolve-platform.sh` alongside the existing `TRACKER` / `VCS`. Five values per system — `full` (default) · `read-only` · `approve` · `command` · `manual`. This is the vocabulary for the restricted-tracker-access sequence, for consumers whose security team will not issue a tracker write token to a locally running agent.

  **It ships no behaviour change on its own.** Nothing intercepts a mutation yet; setting `access: {tracker: manual}` resolves the variable and changes nothing else. It lands first, and separately, to fix the output contract before any caller depends on it — and because it closes a live bug on the way.

  Identity stays a separate axis from access. `tracker:` answers *which* system, `access.tracker` answers *how much the agent may do to it*. Collapsing them into `tracker: manual` would discard exactly the information the feature depends on: emitting "move RAPP-605 to In Review" needs to know it is Jira.

  Access resolves **most-restrictive-wins** across config and `AGENT_SKILLS_ACCESS_TRACKER`, against the order `manual < command < approve < read-only < full` — a deliberate departure from the config → env → detect order used for identity. Picking the wrong tracker is a mistake; picking the wrong access is an escalation. A run or a CI environment can lock itself down without editing committed config, and a stray env var can never loosen a config that deliberately restricts.

### Fixed

- **The no-dependency config reader now refuses YAML it cannot parse, instead of reading it as absent.** `read-config.sh` reads `skills-config.yaml` through two tiers: `python3` + `pyyaml`, a real parser, and `awk`, a set of anchored line regexes. The awk tier had exactly two answers — *a value* and *absent* — so everything it could not read fell into the second one. For `access:` absent means `full`, which made a restriction written with a merge key, an anchor, a quoted key, a space before the colon or a multi-line flow mapping resolve to **no restriction at all**: on a well-formed file, at exit 0, with nothing printed, while the pyyaml tier read the declared value.

  That tier is not a rare fallback. **It is the default tier on a stock macOS host**, where `/usr/bin/python3` ships without `pyyaml`, so the tier consumers run is the one that was wrong.

  Tier 2 now has a documented strict subset and a third answer. Constructs are judged by one question — *can this change what one of the keys the reader consumes resolves to, relative to what its own line says?* The **aliasing family** (anchor, alias, merge key, multi-line flow mapping, explicit tag, BOM, document separator) can, and is refused **file-wide**, because a line-oriented scanner cannot bound which key an alias reaches. **Key-spelling constructs** (a quoted key, a space before the colon, an explicit `? key`) change only the key they spell, and are refused only when that key is one the reader consumes. Everything else — nesting at **any** depth, block sequences, flow sequences, sequences of mappings, block scalars — is read from its own line, cannot mislead, and is never refused. Full tables with examples: [`platform-detection.md`](shared/resources/platform-detection.md) → *Tier 2 — the strict subset*.

  **A duplicated key is refused too, for the consumed keys.** YAML resolves a duplicate last-wins; tier 2's block matcher takes the *first* match and stops. A copy-pasted second `access:` block therefore resolved to whichever value came first — and when that was the permissive one, a config whose author plainly meant the second block granted more than it declared, at exit 0, while tier 1 rejected the shape outright. It is the same defect tier 1's duplicate-key guard was added for.

  A shape-based subset was drafted first and rejected at review: "nothing deeper than two levels" would have refused this project's own documented example config. That config is now a test fixture, derived from the doc at run time so it cannot drift.

  **The refusal fires from one site above the identity block**, and the position is the point rather than a detail. Identity resolves first, so a refusal raised in the access path would never print — `read_config_key tracker` would return the sentinel and enum validation would halt first with *"`__UNSUPPORTED__` is not a recognised value"*: no line, no construct, neither way out. The message an operator actually sees is the entire migration path for the breaking change, so the suite asserts its stderr text rather than the exit code. It reads the scan's verdict directly and never a reader's stdout, so a config whose value *spells* the sentinel stays data and is rejected by validation like any other bad value.

  **Breaking on a host without `pyyaml`:** a config using one of the refused constructs used to resolve to defaults at exit 0 and now halts, naming the line, the construct, and two ways forward — rewrite in the subset, or `pip install pyyaml`, which accepts the file as written. Breaking in the correct direction, but breaking. A file that provably declares no `access` still warns and degrades, exactly as a malformed file always has: the default for access is `full` and must fail closed, while the default for identity is *detection*, which is the documented behaviour rather than a guess.

- **A mapping-valued `access.tracker` is refused on both tiers.** `access:` → `tracker:` → `mode: manual` — an ordinary nesting typo — resolved to `full` at exit 0 under `pyyaml` too, so this was never an awk problem: the parser read it correctly and the strict reader then collapsed its "this is a mapping" signal into the same empty string it uses for "not configured". `__NONE__` and `__MAP__` are now different answers. A genuine null still reads as absent, because the key really is not configured.

- **A parse failure now names its cause.** The reader collapsed every exception to a bare `__ERR__`, so the halt had to enumerate the three parser-legal-but-silent shapes it rejects and leave the operator to work out which was theirs. The signal carries `<line>:<reason>` — the YAML exception's position and message, or the strict loader's own message naming the offending key — sanitised to one line of printable ASCII **before** framing, so it travels the same hardened transport as any value and a reason that cannot be framed is dropped rather than injected. The enumerated list is retired.

  Together these close LIMIT-1 and LIMIT-2, recorded as deferred in task.51 with the condition that LIMIT-1 be closed before any skill gates a mutation on `ACCESS_TRACKER`. `tracker-access.test.sh` grew from 285 to 348 assertions: the `§41 KNOWN LIMIT` block is deleted with all four of its fixtures migrated into a refusal matrix rather than repaired back to the escalating values, `§30`'s awk arm is inverted deliberately, and the subset scan is exercised under `gawk` and `mawk` (both now installed in CI) as well as macOS BWK awk, under `bash` and `zsh`, and on a host with the Python interpreters shimmed away entirely.

- **An unrecognised `tracker:` or `vcs:` value now halts instead of silently meaning `github`.** `read_config_key` returned any value verbatim and every downstream branch was `if TRACKER = jira … else … github`, so `tracker: jria` resolved to **github** and the run pushed to the wrong system without a word. Legal sets are validated **per key** — `tracker` is `{jira, github, auto}`, `vcs` is `{github, bitbucket, auto}` — because one shared set would accept `tracker: bitbucket` and `vcs: jira`, misconfigurations of exactly the class being closed.

  A **mapping**-valued `tracker:` is the documented `tracker.workflowFile` form, not a typo, and resolves as `auto`. The two parser tiers disagreed on it natively (pyyaml returned the dict, awk returned empty); strict validation would have made that disagreement fatal on precisely the machines where tier 1 runs, so it is now asserted under both tiers.

- **All 16 resolver call sites are guarded with `|| exit 1`.** A validator that writes to stderr and returns non-zero halts nothing unless a caller checks, and none of them did — so shipping validation alone would have reproduced the silent-permissive failure it exists to prevent, by a different route. The canonical snippet in `platform-detection.md` now shows the guarded form so new skills inherit it.

- **The nested-config reader's tier-1 probe now finds `python3`.** `read_nested_config_key` invoked a bare `python`, which macOS has not shipped since 12.3, so tier 1 was dead on most machines and awk was silently the only tier. The reader is extracted to `shared/resources/read-config.sh` and shared by both resolvers rather than duplicated — one copy, one place to fix.

- **A malformed `skills-config.yaml` containing an `access:` line now halts** rather than degrading to defaults. The blanket degrade rule is right for identity, where the default is *detect*; for access the default is `full`, so the same rule would silently re-grant credentials on a truncated file. Consumers with no `access:` block are unaffected and still degrade exactly as before.

  **Breaking, deliberately, in three places:** an out-of-domain `tracker:`/`vcs:` value halts; the resolver can now exit non-zero and 16 call sites propagate it; a malformed config with an `access:` line halts. A consumer with no `access:` block and a legal `tracker:`/`vcs:` is byte-identical to today.

### Changed

- **The repo is now Prettier-clean, and CI keeps it that way.** Adopting Prettier as policy in v0.39.0 deliberately stopped short of the repo-wide sweep — running it inside the very PR that documented why not to bury a functional change would have been self-refuting. The consequence was that `npm run format:check` failed on **50 files** from the day it was added and nothing enforced the policy it described. A check that has never once passed is not a check.

  This sweeps them, plus the **56** `skills/*/references/` copies that `npm run bundle` regenerates from the now-formatted shared sources — 106 files, as an isolated `style:` commit that a reviewer can skip in one keystroke. Order is load-bearing: `format` then `bundle`. The bundled copies are `.prettierignore`d so the formatter skips them; they must be reached by regenerating from their formatted sources, never by formatting the copy, because formatting a copy independently of its source is how the two drift.

  **No behaviour changes, proven rather than asserted.** Both the pre- and post-sweep version of all 106 files were normalised through Prettier in-process and compared: zero functional deltas. `npm test` is 1287/1287 either side, `validate:all` 115/115, and a second `npm run bundle` is a no-op.

  `npm run format:check` is now a step in the Test workflow, placed after `npm ci` and before the suite so a formatting failure costs seconds rather than a full run plus the replay evals. The gate was verified to bite before being trusted: a deliberate violation exits 1 and names the file.

- **`.git-blame-ignore-revs` added**, so reformatting churn drops out of `git blame` — verified, not assumed: `gh-stage.js` goes from 113 lines attributed to the earlier `style(gh-stage)` reformat to 0, and `change-log.js` from 25 attributed to this sweep to 0.

  It also lists the **two mixed commits**, `ee12ab7` (v0.29.5) and `08c917b` (task.46), each of which interleaves a whole-file reformat with real functional work. That is a deliberate exception to the file's own rule, taken on measured grounds: across the four affected Jira files those commits held **2,376 lines** of blame attribution, of which roughly **296** are functional. Excluding them left blame technically accurate and practically useless on exactly the files [#179](https://github.com/Gamaroff/agent-skills/issues/179) complained about. Including them drops the attribution to **77 lines** — a 97% reduction, with the residue being additions git cannot re-attribute, which are close to the functional core.

  **The cost is real and bounded**, and the file says so: those ~296 functional lines now attribute to whichever commit last touched the surrounding region, which is wrong. The header carries the `git show` commands that recover the true provenance. The general rule is unchanged — a reformat belongs in its own commit — and nothing further should be added there without measuring the same ratio.

- **`CONTRIBUTING.md` now states the rule the tooling cannot enforce.** A formatter config settles *which* style wins; it does nothing about a reformat being bundled into a functional commit, which is what actually made two diffs unreviewable — the second landing while the issue describing the first was still open. Run `npm run format` as its own `style:` commit.

## [v0.42.0] - 2026-08-17

### Changed

- **The setup wizard now seeds credentials into `.secrets/tooling.env`, not the repo-root `.env`.** v0.40.0 taught both loaders to search `.secrets/tooling.env` first and `.env` second; `scripts/setup-consumer.sh` was left behind, so every consumer onboarded since has been started in the location that release exists to move away from. An Nx workspace loads a root `.env` into the environment of every task it runs, putting tooling tokens into every application process before any application code executes.

  **Nothing breaks for an existing consumer.** `.env` is still read, second. What changes is only where a *new* consumer's credentials land, and the wizard now writes **both** `.secrets/` and `.env` to `.gitignore` — the two had to ship together, because writing a live token to a path with no ignore rule would be strictly worse than leaving it where it was.

  A pre-existing `.env` holding tooling credentials is **detected and reported, never moved**. It holds live secrets, and a wizard that relocates one under the user's feet is one bad path expansion away from destroying the only copy. The exact `mv` is printed; a human runs it. A `.env` holding no tooling credential produces no advice at all — a consumer may legitimately keep application config there, and advice that is usually noise is advice nobody reads.

  `.env.example` deliberately stays at the repo root rather than moving inside `.secrets/`. It is a tracked file describing an untracked one, and the new `.secrets/` rule would otherwise swallow the example describing the file it protects.

### Fixed

- **`.gitignore` creation wrote the two characters `\n` instead of a newline.** `write_file` uses `printf '%s'`, so the wizard's `write_file ".gitignore" ".env\n"` produced a one-line file reading `.env\n` — a rule matching nothing. Only reachable when the consumer repo had no `.gitignore` at all, which is exactly the fresh-project case the wizard exists for. That path now creates the file and uses `append_line`, which terminates its own lines.

- **`append_line` concatenated onto an unterminated last line.** A `.gitignore` ending `dist/` with no trailing newline became `dist/.secrets/` — a rule ignoring neither path, silently, with the credential file it was meant to protect left tracked. It now terminates the previous line first. This affected every caller, not just the credential path.

  `shared/resources/tests/setup-consumer-credentials.test.mjs` is new — 12 tests over the destination path, both gitignore rules, the unterminated-line case, re-run idempotency, the untouched legacy `.env`, the no-credential quiet case, and the overwrite guard. **Mutation-proven rather than merely green**: writing back to `.env` turns 7 red, dropping the `.secrets/` rule 7, dropping the `.env` rule 5, removing the newline guard 3, making `append_line` unconditional 3, moving the live `.env` 3, and reverting the example header 1.

  Two of those tests were themselves wrong first, and the mutation pass is what caught it. The harness returned closures reading a temp directory that `finally` had already deleted, so every absence assertion passed against nothing; and the overwrite-guard test proved nothing, because with the guard removed the same keystroke declines the *write* prompt and leaves the file equally untouched. Both now pin the branch actually taken.

## [v0.41.0] - 2026-08-16

### Added

- **Bitbucket REST auth now supports Bearer as well as Basic, selected by variable name.** Set `BITBUCKET_ACCESS_TOKEN` — a repository, project or workspace access token — and every Bitbucket call sends `Authorization: Bearer`. Leave it unset and nothing changes: `BITBUCKET_USERNAME` plus `BITBUCKET_API_TOKEN` (or the legacy `BITBUCKET_APP_PASSWORD`) still send `--user`, exactly as before. **Existing Basic setups are unaffected and need no change.**

  This exists because the credential type is often not the tooling's decision. A platform team taking central control of token issuance reaches for a scoped, non-personal, independently revocable Bitbucket access token — and those authenticate with Bearer. Until now this repository had no Bearer path for Bitbucket anywhere: every call it instructs was `curl -u`, so a correctly scoped access token authenticated *nothing*, and the only way to keep the tooling working was to argue for the weaker credential. Supporting both makes the choice theirs.

  **The scheme is chosen by variable name, never by inspecting the token.** Sniffing an `ATATT…` prefix to guess would be the obvious shortcut and is the wrong one: Atlassian's credential formats have already changed once inside this project's lifetime — app passwords were removed on 2026-07-28 — and a prefix heuristic silently mis-authenticates the day they change again. A variable name is a decision the operator made; a prefix is a guess about a vendor. Bearer wins when both are set, so an explicit opt-in is not overridden by stale Basic variables left in a `.env`.

  `shared/resources/bitbucket-auth.sh` is new and is the single implementation — sourced once, it sets `BB_CURL_AUTH` (the curl argument vector) and `BB_AUTH_SCHEME` (`bearer` | `basic` | `none`). Every Bitbucket call path in the repository now goes through it: **15** `curl` sites — 14 across `create-pr`, `create-issue`, `develop-next`, `finalise` and `qa-fix`, plus one in `shared/resources/tracker-state-poller-subagent.md` — resolved at 9 source points. It is bundled into **29** skills.

  **It returns non-zero rather than emitting a half-formed credential, and that is the point.** Bitbucket answers an unauthenticated request to a private repo with **404, not 401** — it hides the repository rather than refusing the caller. So `--user user:` with no token, an empty `Authorization: Bearer`, or simply the wrong scheme all come back as an empty list that reads exactly like "there is nothing there". The three preconditions that used to guard this by hand each checked only the Basic variables and would have rejected a valid access token. The rule the docs now state everywhere: **read the status code, never the length of the list.**

  Deliberately **not** extended to Jira or Confluence, though it looks like the symmetrical change. Atlassian API tokens for Jira are Basic by design — scoped tokens included — so Bearer gains nothing there, and Bearer on Jira means OAuth 2.0 3LO, which is not a header swap: it also moves the base URL to `api.atlassian.com/ex/jira/{cloudId}/…` and adds refresh-token rotation. `authHeader()` in `jira-sync.js` is untouched.

  `shared/resources/bitbucket-auth.test.sh` is new — 35 assertions across scheme selection, both Basic variable names, precedence, the empty-variable and username-without-token near-misses, quoting of tokens containing spaces and colons, and silence on the happy path. **Mutation-proven rather than merely green**: swapping the precedence turns 2 red, dropping the `BITBUCKET_APP_PASSWORD` fallback turns 3 red, emitting a half-formed `--user` turns 2 red, treating an empty `BITBUCKET_ACCESS_TOKEN` as set turns 4 red, and making the no-credential path succeed turns 4 red. No test asserts on a token's contents — only on the scheme selected and the exact argument vector.

## [v0.40.0] - 2026-08-14

### Changed

- **Credentials may now live at `.secrets/tooling.env`, and it takes precedence over `.env`.** Both loaders — `shared/resources/jira-sync.js` (bundled into 14 skills) and `shared/resources/gh-stage.js` (8) — search `.secrets/tooling.env` then `.env`, in each repo root they know about.

  This exists because of what a workspace `.env` costs an Nx consumer. Nx loads workspace `.env` files into the environment of **every task it runs**, so tooling tokens kept in the root `.env` are in `process.env` of every application process started or tested through Nx, before any application code executes. Measured in one consumer on 2026-08-09. It is not fixable from the application side: `NX_LOAD_DOT_ENV_FILES=false` loads the file into the CLI's own process before the flag is consulted and children inherit it, and `@nestjs/config` has no `skipProcessEnv` — `ConfigService.get()` consults `process.env` unconditionally. A different **path** is the fix; a flag is not. `.secrets/` sits outside the `.env.*` / `.*.env` names Nx generates from target and configuration names, so it is never auto-loaded.

  **`.env` is second, not replaced, and that is load-bearing.** Every consumer that has not migrated has only `.env`. Given how quietly this loader used to fail (below), dropping it would have taken their tracker syncs from working to silently doing nothing.

  **Every candidate is merged rather than stopping at the first that exists.** A consumer mid-migration has some keys in one file and some in the other, and the pre-existing `!(key in process.env)` guard already makes the earlier file authoritative per key. Merging can therefore only **add** a key relative to the old one-file behaviour — never lose one. The shell still beats every file.

  No consumer action is required. A repo with only `.env` behaves exactly as before.

### Fixed

- **`loadDotEnv()` failed silently, so a missing or relocated credential file made every tracker sync report success while updating nothing.** It `return`ed on a missing file and wrapped everything in `catch (_) {}`. A 401 is diagnosable; a silent no-op is not — it is indistinguishable from "there was nothing to do", which is how it survived this long, and why a consumer could not safely move its credential file at all. `jira-sync.js` now writes a warning to **stderr** naming what it searched, what it loaded, and which keys are still unset.

  **The condition is "the credentials are missing", not "the file is missing".** A file that exists but omits the keys produces the identical silent no-op and now warns too, and it says the file _was_ read — otherwise the reader hunts for a missing file they already have. Conversely a consumer who exports the keys in their shell needs no file and is never nagged: a warning that is usually noise is one nobody reads when it is not.

  Deliberately a warning, not a throw. `loadDotEnv()` runs before any caller has said what it needs, and some commands need no credentials; throwing would break them for no reason. stderr keeps `--json` stdout clean for machine consumers. It fires once per process.

  **`gh-stage.js` gets the path change but deliberately no warning**, and this is the one place the two loaders diverge. The only key it supplies is `GH_PROJECT_STATUS_FIELD` — optional, with a `skills-config.yaml` fallback and then a default — so its absence is the _normal_ case, not a fault. A warning there would fire on essentially every GitHub consumer and mean nothing. `jira-sync.js` warns because its keys are required and their absence is silent; the asymmetry is the point.

  `shared/resources/tests/credential-file-discovery.test.mjs` is new — 15 tests across precedence, merge-not-first-file, shell-wins, the silent no-op, file-present-keys-absent, no-false-alarm, and the `gh-stage` asymmetry. **Mutation-proven rather than merely green**: swapping the precedence order turns 2 red, stopping at the first existing file turns 1 red, restoring the silent return turns 4 red, and overwriting already-set keys turns 2 red.

## [v0.39.1] - 2026-08-14

### Fixed

- **The develop-pipeline Stop hook named the _next_ step, skipping the pending one.** The hook fires when the assistant tries to stop mid-pipeline and returns a `decision: "block"` reason telling the orchestrator what to run. It computed that as `current_step + 1`, which skips a step whenever it fires **during** a step rather than between steps.

  Observed four times on a single story: it asked for `/qa-story` with no PR in existence, `/qa-fix` against findings that did not exist, and — worst — `/finalise` against a CONCERNS gate with an open bug and a running CI lane. `/finalise` is the step that writes `status: accepted`, so that fourth misfire would have marked a story accepted on evidence that did not exist. All four were declined by hand; an unattended run has nobody to decline them.

  No arithmetic is right in both cases, because the lock reads `N` whether the run stalled _during_ step N (run N) or _after_ it (run N+1) — there is no completion flag. The two errors are not symmetric, though, and that asymmetry is the fix: assuming "after" when it was "during" **skips** a step silently, surfacing later as a missing artifact or, at step 7, as an unearned acceptance; assuming "during" when it was "after" merely **re-asserts** a finished step, which the steps are written to absorb idempotently. The hook now names `current_step`, and the reason text tells the reader not to skip ahead on the strength of the message if that step genuinely did finish.

  **The hook had no tests, which is how four misfires went unnoticed.** `shared/resources/develop-pipeline-on-stop.test.sh` is new — 13 tests, with the four observed misfires as the regression corpus. Each asserts both that the correct step is named _and_ that the skipped-to step is not; asserting only the first would pass for a hook that named every step at once. Mutation-proven rather than merely green: reverting to `current_step + 1` turns 7 of the 13 red, and the allow-path tests correctly stay green under that mutation.

- **The `--json` output samples under-documented the payload, in all three `sync-jira-*` skills.** Documenting the v0.39.0 change removed the `*_bitbucket_url` keys from the `--json` samples as well as the frontmatter ones. The frontmatter edit was right — the scripts genuinely stopped writing those keys. The `--json` edit was wrong: all three still emit them there, because that payload reports the absolute URL used for the **Jira** link, built at ADF-render time, rather than anything written to the file. Same key name, different lifetime; one edit treated the name as the identity and got it wrong three times.

  Nothing caught it, because every existing test asserts on behaviour and none compared a documented payload against the emitted one. A consumer scripting against `--json` would have found the extra keys only by printing them.

  The keys are restored, each sample now carries a line saying why it differs from the frontmatter sample, and `tests/json-output-fidelity.test.js` compares the two in both directions so a sample cannot drift from its script again.

  **The guard caught a real subtlety on its first run — against correct documentation.** Selecting the payload by the first `change_summary` key matched `sync-jira-epic`'s no-change fast path (`action: "skip"`), which legitimately omits the URL keys. Selection is now the main path's exact signature, and a second assertion holds every other document-sync payload to a _subset_ of the documented keys — so a secondary path cannot invent an undocumented field, while the skip path is not forced to pad itself with nulls to satisfy a test. Mutation-tested in both directions before being trusted.

## [v0.39.0] - 2026-08-14

### Added

- **Prettier is now repo policy for JavaScript.** `.prettierrc` pins the settings (they are Prettier 3's defaults, which is what the code already follows), `.prettierignore` scopes the tool to JS only, and `npm run format` / `npm run format:check` are wired up.

  This exists because of what QA found in the change below: the two largest script diffs were **96% reformatting** — `sync-jira-task.js` changed 647 lines of which 27 were functional, `sync-jira-story.js` 788 of which 35 were. The reformat itself was correct and the tests were green; the problem is that it was incidental rather than policy, so it buried the functional change in a card whose blast radius is every tracked document in every consumer repo, and would have churned again the next time someone with format-on-save opened those files.

  Markdown, YAML and JSON are excluded deliberately — this repo's documents are hand-wrapped, with tables and ASCII diagrams that a reformat would make harder to read, not easier. Generated `skills/*/references/` copies are excluded too: formatting them independently of their source is how the copies drift from it.

  A repo-wide `npm run format` sweep is **not** included here. **50 files are currently unformatted** — mostly test suites (`shared/resources/tests`, `evals/shared/tests`, `tests/`) plus 7 files in `shared/resources` — and sweeping them into this release would repeat the mistake this entry documents. `npm run format:check` therefore **fails today, by design**: it is an accurate signal of remaining drift, not a gate to wire into CI until the sweep lands.

### Fixed

- **A `# ` inside a fenced code block silently truncated the Jira description.** `sectionRe`'s lookahead is `(?=\n## |\n# |$)`, and a regular expression cannot tell a heading from a shell comment — so a `# every absolute URL, grouped by ref` line inside a ` ```bash ` block **ended the section there**. Every heading and paragraph after it was dropped from the published description, with nothing on stderr and nothing in the output to show it had happened. Invisible from both ends: the document looked complete and the description looked deliberate. Measured on one card, a Technical Background section went from **13,965 characters to 2,283**, discarding a dependency table and an entire open-questions block. The workaround in the wild was indenting the comment two spaces, which is a thing every author had to remember forever.

  It is also a diagnostic trap. The symptom is indistinguishable from `CONTENT_LIMIT_EXCEEDED` truncation, so the first instinct is to blame document size and start cutting prose — which makes the real cause harder to find, not easier.

  `extractSection` now walks lines with a fence tracker and `extractBodySections` routes through it; `extractStoriesTable` in `sync-jira-epic` had the same defect and the same fix. `sectionRe` is kept and still exported — callers match it directly, and a test pins its lack of an `m` flag.

  **Fence tracking had to be CommonMark-correct, and this repo's own corpus proved why.** The first implementation toggled on any `` run, and the "every real task card passes preflight" test failed immediately on `task.42`, which contains ```` `` ```` — four backticks wrapping three, the normal way to show a fence inside prose. Toggling there inverted the parity for the rest of the document, so its later headings became invisible and the card published with sections missing: the same silent truncation, arriving from the opposite direction. Three rules settle it — a backtick fence's info string may not contain a backtick, a closing fence needs the same character with a run at least as long as the opening one, and a closing fence takes no info string. Four unit tests pin the trap so the corpus test is not the only thing standing between it and a release.

### Changed

- **Document links written into local files are now relative; Jira still gets absolute ones.** `sync-jira-task`, `sync-jira-story` and `sync-jira-epic` each stamped an absolute `https://bitbucket.org/<ws>/<repo>/src/<ref>/<path>` URL into every document they touched — once into frontmatter (`task_bitbucket_url` / `story_bitbucket_url` / `epic_bitbucket_url` / `prd_bitbucket_url`) and once into a body line (`**Task File**` / `**Story File**` / `**Epic File**` / `**Parent PRD**`). `<ref>` was whichever branch the sync happened to run on, so a sync from a feature branch permanently recorded a URL that 404s the moment that branch is deleted after merge — while the file itself sits perfectly safe on the default branch.

  **Nothing catches this.** A repository link checker resolves _relative_ paths; an absolute URL is not inspected at all, so the rot accumulates against a green build. Measured in one consumer on 2026-08-13: **1,889** such URLs across **614** documents — a quarter of its docs tree — 44 of them already dead, having never once failed a check. 886 of the 988 body-text occurrences were written by these three scripts, and because the write is an `upsert`, deleting a line does not help: the next sync puts it back. A consumer could not fix this locally.

  Both writes now emit relative hrefs. **Jira loses nothing** — `resolveRelativeLink` already absolutised relative links at ADF-render time, because Jira has no "relative to this file" base path, so the local file and the description always had different correct answers and conflating them was the defect. A new `toRelativeDocLink` helper is the local-file counterpart of `buildBitbucketUrl`.

  **The frontmatter keys are still read.** `sync-jira-epic` documents `prd_bitbucket_url` as a `prd_source` fallback and `sync-jira-story` does the same with `epic_bitbucket_url`; both reads are untouched, so a value set by hand keeps working. Only the write is removed, and stripping keys from documents that already carry one is a consumer's decision rather than this tool's.

  One behavioural improvement falls out: the body line used to be gated on a Bitbucket URL having resolved, so a repo with no Bitbucket remote got no document link at all. A relative link needs nothing but the file's own path, so it is always written.

  `updateTaskFile`, `updateStoryFile` and `updateEpicFile` are now exported and each carries a suite — the write-back had **no** test coverage whatsoever, which is how two scripts came to write a body line that no test ever read. The story and epic suites are the substantive ones: two links per document, both crossing directories, and the epic's rule that a hand-authored **relative** `**Parent PRD**` link wins over the computed one while an authored **absolute** link does not.

  **The same truncation is fixed in `jira-epic-creator`.** `scripts/jira-create-epic.js` kept its own inline copy of the extraction pattern — deliberately, because the script is standalone and importing the shared library would pull the whole Jira client into a skill that does not otherwise use it — and that copy carried the identical `(?=\n## |\n# |$)` lookahead, so a fenced `#` truncated an epic's Stories Breakdown table the same silent way. It now walks lines with the same three CommonMark rules, and the fence check applies to the `### Story N.M` cut as well, so a `###` inside a fenced block no longer ends the table early. The script gained a `require.main` guard and exports, because it had neither — which is exactly why the copy was never covered and kept the old behaviour after the canonical one was fixed. 11 tests.

  **One behaviour change worth naming.** In `sync-jira-epic`, an epic whose `prd_source` does not resolve to a file but which carries a cached `prd_bitbucket_url` now gets **no** `**Parent PRD**` body line, where it previously got an absolute one. Writing that cached URL back into the document is the defect this release removes, and there is no path to build a relative link from. The Jira card is unaffected — it still receives the link.

  **`sync-jira-epic` also stops telling you to hand-write the URL.** Its post-create Story reminder printed `epic_bitbucket_url: "<absolute branch-pinned URL>"` for the author to paste into every story — the same defect arriving by hand, and one no test or link checker would ever catch. It now points at `epic_source` instead, which is what `sync-jira-story` builds the relative `**Epic File**` link from. The key is still _read_, so a value already set keeps resolving.

## [v0.38.0] - 2026-08-13

### Added

- **The develop pipelines assert that reported work exists on the remote.** A pipeline reported a "PR-ready branch pushed" whose branch carried zero commits with every file still uncommitted, and separately claimed a trunk fix was "isolated in its own commit" when no such commit existed. `develop-batch` relayed both claims to two sibling lanes and planned the merge order around them. The merge gate's head-SHA check would have refused the merge, so nothing broken could ship — but it runs at merge time, by which point the false claims had already shaped the batch.

  `shared/resources/verify-push-state.sh` is wired into the blocking Step 8 completion checklist, so `develop-story`, `develop-task` and `develop-bug` all gain it; `develop-batch` additionally runs it from the orchestrator before trusting a green report. The guard is deliberately mechanical rather than prose — the prompt already said to report the PR, and adding "and be accurate" changes nothing, because the failure mode is reporting an intention as an accomplishment without looking. Nine mutation tests each construct the specific broken state and assert the guard bites, including the incident itself: an empty branch push, which satisfies every naive "did you push?" check.

- **The development pipeline now records itself, and the tracker sync stops narrating.** The pipeline is where a document changes most and recorded least. `develop` was instructed to "update the task change log" when, for tasks, no such section existed to write into. `qa-story`, `qa-task` and `finalise` wrote entire new sections — QA Results, Definition of Done — and set `status: accepted`, without a single row. Grepping all nine shared pipeline step documents for "change log" returned nothing. Acceptance, the single most important event in a document's life, left no trace in its own history.

  Four writers now log: `develop` appends one implementation row on **exiting** the loop, `qa-story`/`qa-task` a verdict row per QA cycle, `qa-fix` one row per fix loop exit with the iteration count in the description, and `finalise` the acceptance row **in the same edit** that sets `status: accepted`. `finalise` is the only pipeline writer that bumps `Version`; every other row leaves it blank, so `Version` stays a document revision rather than becoming a step counter. The step documents state the contract and perform no writes — duplicating a write in both the step doc and the skill is how one event produces two rows.

  **The counterpart is that sync stops writing a row on every update.** Previously each of the six sync skills appended `| … | Updated: summary, description |` whenever the body hash moved, so a document taken through one pipeline run accumulated roughly a dozen rows saying which fields changed and nothing about why. A row is now written for exactly two events: issue created, and status transition. Dropping the body-update row loses nothing — both trackers keep a full issue history with actor and timestamp, which is strictly better than a local row naming only the fields, and the document now records the _reason_ the body changed through the pipeline rows above.

  **The no-op guarantee is structural rather than guarded.** Legacy marker migration lives inside `upsertChangeLog`, so a sync that earns no row never passes the document through the engine and never rewrites it. Two consecutive no-op syncs produce zero file writes, and a document migrates exactly once — on the first sync already writing for another reason. Migrating unconditionally would have made every sync rewrite every document, which is the defect `37bcf3f` fixed for `hashBody` reappearing by way of markers. The `skipChangelog` flag that used to suppress the row on the fast path is deleted: the narrowed rules make suppression automatic.

  Two plumbing gaps had to be closed for the status row to be reachable at all, both found by reading the code rather than the plan. `sync-jira-story` gated its file write on `!skippedNoChanges`, so a sync that transitioned the status but left the body alone never wrote the file — the status row could not land on precisely the path that earns it. `sync-jira-epic` was worse: its no-change fast path returned _before_ the transition block entirely, so an epic whose frontmatter status moved while its card body did not never transitioned at all. That one is a pre-existing bug, and it is why epic was the odd one out against story and task.

### Changed

- **`sync-jira-*` call the Change Log engine directly; the task.42 compatibility wrappers are gone.** `fmtEntry`, `buildChangelogBlock`, `upsertChangelog` and the marker/predicate aliases existed to let the sync scripts keep passing a preformatted 2-column row string. There are no 2-column writers left, so they are removed and replaced by `buildChangeLogEntries` — policy (which events earn a row), not a shim. `parseLegacyRow` stays, but its role has changed: it is no longer an adapter for callers, it is a reader of history, parsing rows the old writers left on disk when a block is first migrated.

  Removing the wrappers touched **five** surfaces, not the one the plan anticipated: the publishing-fidelity suite imports `upsertChangelog` by name, all three sync scripts re-export it for their own test seams, and all three per-skill suites call it. Every one is migrated to the structured signature and no shim is left behind — an orphaned compatibility shim is how the next reader concludes there are two supported call styles.

- **Review, edit, and structural-rewrite skills now record what they changed, and `review-*` grades the record.** task.42 defined the section, task.43 made templates emit it; twelve skills went on mutating documents and leaving no trace in them. `review-epic` and `review-task` got a Change Log entry _only_ as a side effect of the Jira sync — so a repo on GitHub, or with no tracker at all, received a fully reviewed document whose history said nothing had happened. `edit-story` closed by suggesting "Consider updating Change Log section if not already done"; `edit-epic` said nothing while applying cascade edits across child stories. Fourteen skills now write the row, and the four `review-*` skills check the section is present and current.

  **The writers split by whether the skill owns the edit.** Direct writers (`review-{prd,epic,story,task}`, `edit-{story,epic}`, `enforce-standards`, `epic-registry-manager`) append the row in the same edit that makes the change, bumping frontmatter `updated`. Proposal writers (`correct-course`, `change-management`) cannot — they emit a Sprint Change Proposal that a PO or SM applies by hand — so each proposal now carries a **"Change Log rows to add"** block giving the exact row per affected artifact, which keeps the proposal the single artifact a human works from instead of making them derive the rows.

  Three rules are stated in every one of the fourteen edits, because they are the ones agents get wrong: bump `updated:` in the same edit; describe _what changed_ rather than _that something changed_ (`AC3 added — offline retry on 5xx`, never `Story edited` — a log of "edited" rows is not a history, it is a restatement of what `git log` already gives you); and `Author` is the skill name. The two skills that already wrote a row were writing it wrong — `review-story` used `Review-Story` and `review-prd` used `Claude`, into a five-column table where the other three document types use four. Both are normalised; `review-prd` now appends four columns and deliberately does **not** rewrite a legacy five-column header, because the log is append-only and widening the table is a manual one-time edit.

  **Sharding writes one log, not N.** `shard-doc` and `shard-prd` destroy the source document's structure, so the generated `index.md` carries the Change Log row recording the shard and each shard gets a one-line provenance note pointing back. Copying the source log into every shard would multiply one history into N copies, none authoritative, with every later edit to any shard making the other N−1 wrong. `enforce-standards` records renames on documents only — source-file renames, component renames and import rewrites get nothing, because that is code and `git log` is already its history — and records the **old filename**, the one thing a moved document can no longer tell you about itself.

  **The grading is the part that could halt every consumer pipeline, so it is deliberately timid.** The check has two halves: presence, and currency (the newest row consistent with frontmatter `status`). Currency is defined narrowly on purpose — it flags only when `status` has advanced past `draft`/`planned` _and_ no row mentions a review, status change, or implementation event. The failure mode being designed against is not a missed stale log; it is a heuristic eager enough to flag legitimately quiet documents, because an ignored check is a check that does not exist. Severity follows `change-log.enforcement`, mirroring sign-off exactly: `advisory` (the default) yields an Important finding and a score deduction with the verdict still GO; `blocking` yields Critical → NO-GO **and withholds the status promotion**, which is what actually stops a run — `develop-*` gates on `Status:`, not on the score.

  There is no backfill, so **every document written before task.43 reports exactly one Important finding**. That is the adoption boundary, not a defect in those documents, and `advisory` is the default precisely so they keep passing. This was confirmed live rather than argued: reviewing task.44's own document — itself written against the pre-task.43 template — produced exactly one Important finding and a GO verdict at 9/10 under default config.

  `documentation-standards-validator`'s check (3) is finally defined. It had been named in a list of seven mechanical checks since the skill was written and never specified. It is now four conditions (heading with optional numbering at H2 or H3, four canonical columns, at least one row, `updated` not older than the newest row), with bug reports explicitly exempt — they carry `## Status History`, which is the richer table because it has a Status column. The deliverable is a definition and not a linter, matching the skill's standing position that each consuming repo implements these against its own layout.

  Twenty-one new protocol tests pin it: the four `review-*` skills document the config gate, link the spec, and name `advisory` as the default; twelve mutating skills instruct writing the row and cite the spec rather than restating the columns; and `review-bug` is asserted to write Status History and to state that bugs carry no Change Log, so a later edit cannot quietly add one. Every skill links `shared/resources/document-change-log.md` — fourteen embedded copies of a column list is the exact failure this series exists to remove.

- **Every document template now emits the canonical Change Log, and every `create-*` skill seeds row one.** task.42 defined the section and built the engine; nothing produced it. Two of the four document types never got a Change Log at creation at all (`create-task`'s template had no such section, `create-epic`'s inline structure had none), the two templates that did have one emitted a **bulleted** `### Change Log` the engine could read but find no rows in, and the brownfield PRD template used five columns where everything else used four. A newly created PRD, epic, story, or task now opens with one Change Log row.

  Placement follows the sign-off precedent rather than inventing a rule: the section is **unnumbered** on tasks, sitting after `## Stakeholder Sign-off` and before `## Progress Tracking`. `countMandatorySections()` matches literal numbered strings, so an unnumbered tail section is invisible to it and the 11-section contract survives — re-asserted in the same test block, exactly as the sign-off addition did. On epics the log is **promoted out of `## Notes & Updates` to its own H2** immediately above it (Open Questions and Decisions Made stay behind), because a document-lifecycle record is not a note. PRDs keep `### Change Log` nested under §1: promoting it would change the 8-section contract in `docs/standards/prd-documents.md`, and the engine reads H3 anyway.

  **The template copies are now byte-locked, and the drift they were hiding was worse than a line count suggests.** Three epic-template copies exist because two skills need the file at bundle time; all three had drifted from _each other_. `documentation-standards-validator`'s copy was 9 lines adrift — three absent frontmatter fields (including `type`, which OKF makes its one hard requirement and `review-*` grades as Critical) plus six stale reference links. `epic-registry-manager`'s copy was **18** lines adrift, carrying a wholly different frontmatter schema (`epic_type`, `estimated_sprints`, `completion_percentage`, `team`, `blocked_by`, and an uppercase `NOT_STARTED | IN_PROGRESS | PARTIALLY_COMPLETE | COMPLETE` status enum). It had the same line count as the canonical copy, which is precisely why nobody noticed: the equality was assumed from `wc -l`. The new test asserts bytes. Reconciling toward `docs/templates/epic-template.md` — the OKF-conformant copy, and the one `review-epic` already loads as its compliance baseline — deliberately **replaces** that schema; `documentation-standards-validator`'s own `prd-structure-guide.md` documented the old shape and was updated in the same change, since the alternative was a skill contradicting its own template.

  Byte-locking survives bundling only because `bundle_skill.py` excludes `references/` from its in-place path rewrite. The two bundled epic copies keep the literal `shared/resources/document-change-log.md` string; the `create-task`/`review-task` template pair is rewritten to `references/…` — but _identically in both_, so `cmp` still passes. The new tests accept either form, mirroring the sign-off assertion.

  Thirteen protocol tests and six eval assertions pin all of it: section present in each template, unnumbered on tasks, the 11-count unchanged, both duplicate families byte-identical, the epic log above `## Notes & Updates` with the bulleted form gone, canonical columns in both PRD and both story templates, and each `create-*` skill linking `shared/resources/document-change-log.md` rather than restating the column list. Six restatements was the problem being solved.

  Known follow-ons, deliberately not fixed here: `review-prd` still writes a five-column row into the now-four-column brownfield PRD table (task.44 owns the writer), and `create-architecture-doc`'s `brownfield-architecture-tmpl.yaml` carries the same five-column form while its three sibling architecture templates already use four — architecture documents sit outside the canonical spec, which covers PRD, epic, story, and task.

- **One canonical Change Log, and one engine that writes it.** A Change Log already existed on PRD, epic, story, and task documents — in four incompatible table shapes, written by nine skills that disagreed about the format, with only the Jira path having any code at all. `shared/resources/document-change-log.md` is now the single definition (four columns: `Date`, `Version`, `Description`, `Author`), and `shared/resources/change-log.js` is the only implementation of it. Nothing changes behaviour yet: `jira-sync.js` keeps its old exports as wrappers, so all three `sync-jira-*` scripts are untouched. Task.43–45 rewire the callers.

  `Version` is what lets one table serve two audiences: authoring and review skills bump it (`1.0` → `1.1`), machine writers leave it blank. Without that convention the alternative is a human log and a machine log that disagree about what happened.

  Three defects die with the extraction, and one new guard arrives:

  - **H3 headings are found.** `/^## Change Log/m` could not see the `### Change Log` that the epic and story templates actually emit, so the update-in-place branch never fired and a **second** block was inserted at the top of the document body — above the Epic Goal. Now H2 or H3 with optional section numbering (`### 1.5 Change Log`), and the level found is the level preserved.
  - **Blocks end where they should.** The old end-scan looked only for `/^## /m`, so an H3 log ran to the next H2 and swallowed its sibling subsections. Now it stops at the next heading of the same or shallower level.
  - **The top-of-body fallback is gone.** "Insert before the first `##`" is how a Change Log ended up above the Epic Goal. Insertion now targets a doc-type anchor (`## Dev Agent Record` / `## Progress Tracking` / `## Notes & Updates`), falling back to end-of-document. An anchor that does not match appends harmlessly; guessing the top does not.
  - **An example is not a section.** Every match — marker pair or heading — is discarded when it falls inside a fenced code block _or an inline code span_. This is the sibling of the existing frontmatter guard, and all of them answer one question: is this text content, or a picture of content? It is not tidiness. Documentation about a Change Log necessarily contains examples of one; the task documents specifying this engine hold eleven fenced headings and two complete fenced marker pairs, and the spec's own Phase 2 checklist names both markers in backticks on adjacent lines. Unguarded, running the engine over its own specification appends live rows into a code fence, migrates an illustrative row into real history, and overwrites the checklist bullet. The inline-code half was found exactly that way — by pointing the finished engine at the document that specified it.

  One marker pair (`<!-- change-log-start/end -->`) supersedes the two legacy pairs (`jira-sync-`, `github-sync-`), which are read and **migrated in place**, never written. A document synced to both trackers had grown two independent logs; on first write they collapse into one, rows merged in date order.

  Two exclusions are stated rather than left implicit: bug reports keep `## Status History` (richer — it has a Status column), and tracker cards never carry the log at all.

- **The last two moments are wired: `changes-requested` and `pr-merged`.** task.37 declared all eight moments; six of them fired. The two that did not were the two covering the parts of a run the board previously could not see at all — a card sat frozen in review through up to five QA fix cycles, and nothing whatsoever fired when the PR actually merged, which is the only moment at which "the code is on `develop`" is known.

  `changes-requested` fires from the shared QA-loop step file on entering each fix cycle, before `/qa-fix`. **It fires once per cycle**, which is the exact opposite of the rule stated a few lines above it for `in-qa`, so both the step file and the reference doc now say why: `in-qa` marks a phase the card enters once, and re-announcing it every cycle tells a board reader nothing new; `changes-requested` marks a state the card _re-enters_, and a board that shows it on cycle 1 and then goes quiet through cycles 2–5 is actively saying something false.

  It is also an **unranked side-state**, like `blocked` — and that is load-bearing rather than incidental. Ranking it would make the second and later entries backward moves, which the monotonicity guard rejects, silently capping the signal at one cycle. Its default candidates deliberately exclude `In Progress` for the same reason: naming a ranked development column would make the guard fight itself.

  `pr-merged` fires from `/develop-next` and `/develop-batch` after the merge succeeds and before the roadmap tick — **not** from the develop pipelines, which finish while the PR is still open. In `/develop-batch` it fires _inside_ the per-item serial merge loop, keyed on that item's own issue; a test asserts the call sits in the loop body, because hoisting it would move whichever card happened to be last in scope — on a shared board, someone else's — and report success either way.

  Both are **absent from the default `pipeline:` map**, so they fire nowhere until a consumer names a status for them. Same discipline as v0.34.0's three opt-in moments: consumers upgrade by replacing a skill directory wholesale, and a moment that defaulted on would start moving cards into columns nobody asked about.

  A board wanting a real merge gate should now **omit `done:` entirely** and let `pr-merged` be the last automated move — Step 7 reaches `done` while the PR is still open, so naming both is coherent only when the post-merge column sits after Done on the ladder.

- **`tracker-workflow.yaml` is scaffolded on install, and never overwritten.** `setup-consumer.sh` writes it when absent and reports `kept (existing)` otherwise, reusing the pattern it already uses for `.env` and `skills-config.yaml`. It emits the file via an inline heredoc like everything else it writes — it deliberately does **not** read a template off disk, because the wizard runs in the consumer's repo where this repo's `docs/examples/` does not exist. When it falls back to the generic ladder it says so loudly, three times, because a ladder that does not match the board resolves nothing and the failure is silence: the pipelines run, report success, and move no cards.

- **`--init-workflow [--force]` on both stage CLIs**, for consumers who upgrade a skill directory without re-running the wizard. On GitHub it **extends the existing `--probe-board --write-ladder`** rather than duplicating it — `--write-ladder` still writes a statuses-only ladder exactly as before, while `--init-workflow` writes a full file with a `pipeline:` block resolved from the same board read the probe just reported, so the two can never disagree. On Jira it converts an existing `jira.workflowRecord` into the YAML ladder: rungs ordered by rank, `enabled: false` becoming **omission** (the format's only way to say off), and each `reason:` string preserved as a **YAML comment** — the same preserve-hand-authored-intent discipline `buildWorkflowRecord` already applies, honoured at the one moment a consumer is least able to notice it being dropped.

  Both refuse to overwrite without `--force`. Moments that resolve to nothing are emitted **commented out** rather than silently omitted: the author needs to see that the moment exists and their board has no column for it.

- **`--check [--offline]` on both stage CLIs** — the CI check `jira-sync.js` has been promising in a comment since v0.34.0. `--offline` validates schema self-consistency (parses; every `pipeline:` key is a real moment; no duplicate rungs) and issues no network call at all — a test asserts zero calls, not just zero writes. The full `--check` adds a live board read and catches the case the offline half structurally cannot: **a renamed column**. That is the most common way a working setup breaks, and it breaks silently — the file still parses, every moment still names a status, and nothing moves.

  > **`--check` is the one mode in this family that exits non-zero on failure.** Every other entry point exits 0 on every documented skip, because pipeline steps run inside shells where a non-zero exit would kill the run. `--check` runs in CI, where a green exit over a broken file is the whole failure. The inversion is commented at both call sites, the module shims are guarded so an unexpected throw under `--check` still exits 1, and tests assert all of it — because a future contributor harmonising it would produce a CI check that cannot fail.

  Two cases exit **0** deliberately: no file at all (nothing to check), and no credentials. The second matters — a fork's PR cannot hold the repo secret, and failing on that basis would penalise exactly the contributors least able to fix it.

### Fixed

- **`develop-bug` signalled four of the eight moments; it now signals the same six as the story and task pipelines.** Its verify loop is the analogue of a QA loop — same entry, same bounded cycles, same passing exit — but it is a skill-native file, so when the shared QA-loop step file grew `--stage` calls this one did not, and a `grep` over it returned zero stage invocations for a whole release. It now signals `in-qa` on entry, `changes-requested` per fix cycle, and `ready-for-merge` on a passing exit.

  This was an oversight, not a decision, and it bit exactly one person: the consumer who turned `in-qa` on and found it worked for stories and tasks but not bugs, with no explanation anywhere. A parity test now asserts that every pipeline with a verify/QA loop signals the same moments.

- **Both develop READMEs described the pre-v0.34.0 world.** `skills/develop-{story,task}/README.md` still claimed three MCP transitions fired from "Phase 0c-reg" — a phase whose tracker signal moved to Step 1 releases ago, and which each README's own line 45 already said had moved. The tracker tables now name **moments** and the CLI that fires them, mark the five opt-in ones, and list `pr-merged` as firing from the merging orchestrators rather than the pipeline.

  Each README's "Verification Checklist (for diagram maintainers)" gains the row that makes this self-policing: every tracker operation named in those tables must map to a `--stage` invocation or a named script, **never a raw API verb**. A raw verb there _is_ the drift — it means the table is describing a status literal the pipeline no longer names. That is why they were wrong for a full release.

- **`tracker-workflow.js` claimed three moments were absent from the default pipeline map when five were.** The comment was written when it was true and was not updated when `changes-requested` and `pr-merged` joined `MOMENTS`. Corrected, and pointed at `DEFAULT_STAGE_MAP` as the thing to count rather than the sentence.

- **`docs/reference/configuration.md`'s `project.yml` section said "It has never been documented here"** — inside the section documenting it.

### Changed

- **The five inline GitHub board blocks are now `gh-stage.js` calls — a consumer's `tracker-workflow.yaml` finally drives their board.** `gh-stage.js` shipped inert in task.39; this is what wires it in. Roughly 240 lines of duplicated `gh api graphql` prose across `develop-pipeline-step-{0,4,5-6,7}*.md` and `skills/finalise/SKILL.md` collapse to one-line invocations that read identically to the adjacent `jira-stage.js` calls.

  The option names that used to be `jq` literals — `ascii_downcase == "in progress"`, `== "in review"`, `== "done"` — are gone. Which column each moment lands on now comes from `pipeline.<moment>` in the consumer's ladder, so a board whose columns are `Backlog / In Development / Ready for Showcase / Shipped` works without editing a single skill file. `gh-stage.js --probe-board` prints a board's real options and which moment each resolves to.

  The paragraph at `develop-pipeline-step-4-create-pr.md:237` that instructed the reader to hand-edit `select(.name == "In Review")` is deleted; its removal was the acceptance criterion for this change. The dead `BOARD_NUM` two lines below it — computed and never used since it was written — goes too. A test now fails on any shipped markdown that reintroduces either.

  One packaging subtlety cost more than the rewrite: **the bundler only follows `shared/resources/X` paths.** A step file naming `.agents/skills/{develop-story|develop-task|develop-bug}/references/gh-stage.js` is invisible to it, so writing the call alone shipped skills referencing a file that was not in their bundle. `jira-stage.js` had never hit this because `jira-transition-protocol.md` happens to name its `shared/resources/` path in prose. Each site now names the engine source explicitly, and a guard asserts that any skill invoking the CLI actually bundles it.

- **GitHub board moves are guarded against regression.** Every move is ranked against the ladder, and a card already on a higher-ranked column stays put and logs `would-regress`.

  This is a real behaviour change and it is the desired one. Step 5-6 previously force-wrote "In Review" at QA start over whatever the card was on. So a card a human had advanced to a showcase or merge column was silently dragged backwards on every QA cycle. It now refuses: the board is ahead of the pipeline, not behind it. `--allow-regress` exists for a deliberate reset, and no pipeline step passes it.

  Note the guard is **inert without a ladder** — on a board with no `tracker-workflow.yaml` every column is unranked, so declaring the ladder is what switches the protection on.

- **`/finalise` runs the stage call before the `sync-jira-*` re-link.** Both could drive the status to Done, but from _different config sources_ — the stage call reads the `tracker-workflow.yaml` ladder, the sync reads its own `loadStatusMap`. One skill resolved Done two ways from two places. Ordering fixes it without a new flag: the ladder goes first, the sync's own transition then finds the issue already there and no-ops, and its real job (re-pointing the Document link at the durable branch) is untouched.

### Fixed

- **`/finalise` matched `"Done"` case-sensitively while every step file matched case-insensitively.** `skills/finalise/SKILL.md` selected the board option where `name == "Done"`, so a board whose column is spelled `done` silently skipped there and worked everywhere else — the kind of split that looks like a flaky board rather than a bug. Routing through the shared engine fixes it by construction: there is now one matcher (exact, case-insensitive, emoji-stripped, no prefix matching) for every caller. Strictly widening — it can only start working where it used to skip, never move a card somewhere different.

- **The Step 0 post-condition check reported success after a failed move.** It asked `[ "$BOARD_STATUS" = "Todo" ]` — "is the card still literally in the column named `Todo`?" — so any board whose first column was named otherwise (`Backlog`, `New`, `Icebox`) printed "✅ Post-condition verified" after a move that had not happened. It is deleted rather than repaired: `gh-stage.js` re-reads the item after mutating and reports the option it actually landed on, which is the check this was trying to be. Some runs that looked clean will now correctly warn.

- **Board mutations are retried.** `tracker_call_with_retry` wrapped the `gh issue` calls but not a single board mutation; the CLI's internal retry now covers them for the first time.

### Added

- **`gh-stage.js` — a GitHub Projects board engine driven by the workflow ladder.** GitHub board moves have been five hardcoded `gh api graphql` blocks inlined in step markdown, with the field name `"Status"` and the option names written as literal `jq` matches. `develop-pipeline-step-4-create-pr.md:237` literally instructs the reader to hand-edit `select(.name == "In Review")` if their board uses a different label — that paragraph is the clearest statement of the problem. `shared/resources/gh-stage.js` replaces it with a deterministic CLI that resolves its target from the `tracker-workflow.yaml` ladder and sets the Projects v2 Status field, with the same exit-code contract as `jira-stage.js`.

  **Nothing is wired to it yet** — the step files are rewritten in task.40. That ordering is deliberate: the interesting failures surfaced here with no card moving.

  The design turns on one asymmetry with the Jira twin, and the module's header comment leads with it because the next reader will arrive from `jira-stage.js` and assume the same model. A Jira workflow is a graph and can refuse a transition; **a Projects v2 single-select cannot** — every option is settable from every other. So there is no transition graph, no "not reachable from here", **no walking**, and no `--print-plan`. Three consequences, none of them cosmetic:

  - **The backward-move guard becomes mandatory rather than advisory.** On Jira the workflow is a second brake; here there is none, and `updateProjectV2ItemFieldValue` will cheerfully drag a card from Done back to In Progress — which is exactly what a resumed run does. Ranks come from the ladder, and unranked either side means no opinion, allow. That has a sharper edge on GitHub than on Jira: on a board with no `tracker-workflow.yaml` every bespoke column is unranked and the guard is **inert**, so declaring the ladder is what switches the protection on.
  - **A skip means something different.** On Jira "no transition from here" is frequently correct. On GitHub `no-option` can only mean the Status field has no such option at all — always a configuration error — so the message is correspondingly louder and lists what the board did offer, plus the `describeAlternatives` hint ported from `jira-stage.js:127` ("Ready for Showcase is present and is the target for moment `pr-merged`"). Jira's "a skip is often correct" wording is deliberately not reused.
  - **`--write-ladder` is the ergonomic win over Jira.** Jira needs `statusRank` hand-authored because a workflow graph has no inherent order. A single-select field is a list, and the team already put it in the order work flows through it — so `--probe-board --write-ladder` simply reads it. An existing ladder is preserved verbatim, never overwritten.

  **It never fans out across boards.** `set-github-project-priority.sh` and `set-github-project-estimate.sh` write to every board an issue is on; that is fine for an estimate and wrong for a status, which is a claim about where the work is, visible to a whole team. Precedence is `--board` → `github.projectBoard` → `project.yml` → skip with `ambiguous-board` **naming the candidates**, and today's step files take `nodes[0]` by accident.

  **`--dry-run` provably issues no write.** This is the one place a naive port of `jira-stage.js` is unsafe: the Jira dry-run is GET-only because that whole flow is GET-then-POST, but step-0's GitHub block runs `gh project item-add` _before_ its read query, so a straight transcription would write during a read-only check. It prints `would add issue #N to board X` instead, and a test stubs `gh` and fails the run on any argv containing a write verb — a comment is not a guarantee.

  Matching is one discipline everywhere: exact, case-insensitive, emoji-stripped, **no prefix matching** — prefix matching is what makes `In Review` match `In Review (blocked)`, and the `startswith("P2")` trick from `set-github-project-priority.sh` is deliberately not reused. Option ids are resolved per call and never persisted, because they are per-project: two boards' `Done` options carry different ids, and anything caching one corrupts a real board while passing hand-written tests.

  Depends on `tracker-workflow.js` and `yaml-subset.js` **only** — never `jira-sync.js`, so a GitHub-only consumer does not bundle ~4,100 lines of Jira machinery. `makeOutput` and `loadDotEnv` are reimplemented locally for that reason, and a test asserts the dependency boundary rather than trusting it. 65 tests across 10 captured fixtures, each pinning one real failure mode; `--probe-board` is read-only and mirrors `probeWorkflow`'s three-verdict shape so the two outputs read side by side.

  New config: `github.projectStatusField` (default `Status`, env `GH_PROJECT_STATUS_FIELD`) and `github.projectBoard`. `docs/reference/configuration.md` also now documents **`project.yml`**, which it never had.

- **`jira-sprint-retrospective` — the sprint-level record nothing was keeping.** `jira-sprint-manager` computes closure and velocity data and prints it; `jira-sprint-review-prep` computes a scope-creep audit and prints that. Both write to stdout, so a sprint's shape survives exactly as long as the terminal does. And neither reads `assignee` — between them they touch the field zero times — so neither can answer "what did this person's sprint look like", which is the question a retrospective is usually asked.

  The skill compiles the sprint from the Agile API, collects commit figures from `git log`, and writes a dated document into the repository at `retrospective.location` (default `docs/development/sprints`), creating the directory and its index on first run. Deterministic content — figures, item rows, the measurement section — is rendered by script; the findings, keep/change and next-sprint ordering are left as marked slots for the caller, because a script cannot decide what a sprint meant and filler is worse than a gap.

  Two classifications are **changelog-based, not date-based**, which is the part worth stealing: `addedMidSprint` asks when an issue _joined the sprint_, not when it was created, so an issue filed months ago and pulled in on day six counts as discovery. `carriedOver` is its mirror — joined at or before the start, having come from another sprint — and is new; nothing in the repo computed carry-over before.

  `--people` scopes the document, matching case-insensitively on display name, email or accountId and falling back to a substring match only when it resolves to exactly one person. **An unmatched or ambiguous name halts and prints the real roster.** A typo that silently rendered an empty retrospective would read as a quiet sprint, which is a worse failure than an error. Unassigned issues are counted and listed rather than dropped — work nobody owns is what a retrospective should surface.

  Per-person commit figures require an explicit `retrospective.identities` map from Jira display name to git email. There is deliberately **no name-matching fallback**: without the map the figures cover the whole repository and the document says so. Inferring an identity from a display name is wrong for anyone using a nickname or a different email domain, and a misattributed commit count in a retrospective is worse than an absent one. The first cut of the renderer got this wrong in exactly that way — it printed the repository-wide total under a "per-author" label — and the fixture test now pins the distinction.

- **`generate_catalog.py`: a `Sprint & Ceremony` category.** `jira-sprint-manager`, `jira-sprint-review-prep` and `jira-standup-auditor` were all falling through to `Other`, along with the new skill. They are a coherent family and now read as one. Same for `docs/reference/commands.md` and `docs/reference/activation-phrases.md`, which carried no rows for any of the four.

- **`--check-card`: an offline preflight that catches a thin tracker card before it publishes.** The card is built from a handful of named `## ` headings, so a document whose headings do not match publishes a thin or empty card **and the sync still reports success**. There is no error to raise, which is how 28 task cards once shipped with empty bodies and ~98% of stories published their acceptance criteria and nothing else. Summarising narrowed the surface further — a task card now reads 3 headings where it read 11, so a mismatch has fewer places to hide.

  `sync-jira-{story,task,epic} --file <doc.md> --check-card` renders the card offline — no auth, no network, no writes — and reports per-block status plus findings with their fixes. Exit 0 = every block resolves, exit 1 = findings. `--json` emits `{ok, findings, blocks}`. Codes: `missing`, `empty`, `no-body`, and `no-table` for an epic Stories Breakdown with no overview table.

  `review-story`, `review-task` and `review-epic` run it in their template-compliance step and treat `missing` / `empty` / `no-body` as **Critical**. In review-story's scored `--validate` gate it lowers **Template Compliance** rather than adding a dimension — a document that cannot produce a usable card is not template-compliant. Deliberately _not_ checked: card length. The builder caps it and every omission carries a `+N more` link, so a long document cannot produce a long card; a review-time length check would only re-verify the builder.

  The fix always belongs in the **document**, which is why this is a review gate and not a sync-time guard: no code can invent a Summary the file does not contain. The repo's own corpus — 41 tasks, 17 stories, 4 epics — now passes clean, pinned by a **zero-tolerance** test that runs the real files. A preflight granted a standing exception is one nobody reads the output of.

- **`task.2`'s criteria list was headed "Definition of Done", so its card published no criteria.** Found by the preflight above. Renamed to `## 11. Success Criteria`, which is what the other 40 of 41 task documents use and what `create-task`'s template emits.

  This is a rename, not a new section: the list was already the task's measurable outcome criteria. The two headings are not synonyms and aliasing them would have been wrong — 36 of 41 task documents carry **both**, because in this repo `## N. Success Criteria` is the numbered in-contract criteria section while the unnumbered `## Definition of Done — PASSED ✅` is the acceptance record appended at completion. `task.2` already had the latter, correctly named; only the criteria list was mislabelled.

  The section **number** is preserved because `§11` references exist in the task file itself and in its sibling `task.2.review.2026-05-05.md`; renumbering to match the template's slot would have broken a historical review document.

### Changed

- **Tracker cards were mirroring the document instead of pointing at it.** A Jira task card published all **eleven** `## ` sections of the task document verbatim — Overview, Motivation, Technical Background, Scope, Breaking Changes, Implementation Plan, Files Summary, Testing Strategy, Success Criteria, Risk Assessment, Rollback Plan — plus the document's entire Change Log as a table, re-rendered on every sync. Story cards published their full uncapped acceptance criteria; epic cards published every per-story `###` subsection of the Stories Breakdown.

  Measured on three real task documents in this repo, the old card was **25,246 / 20,946 / 24,814 characters**. Jira's description limit is 32,767, and over it the whole `PUT` is rejected with `CONTENT_LIMIT_EXCEEDED` — which fails silently and leaves the card showing its _previous_ description. `capDescriptionAdf()` exists because that had already happened. The same three documents now produce **694 / 775 / 852** characters, a ~97% reduction that moves the ceiling from "77% of the limit and climbing" to "not a consideration".

  The card now carries a summary and a link: a prose summary (first paragraph, 4 sentences), criteria capped at 5, metadata, then the document links — which moved to the **end**, so a reader meets the summary first and the route to detail on the way out. Anything trimmed is announced with an exact count and a link (`+7 more in the story document`); trimming silently would leave a reader believing they had read the whole thing.

  Removed from every card: the document's Change Log (Jira keeps its own issue history, and the local file is the authoritative log — the third copy told a reader nothing new), the eight task sections above, epic per-story subsections, and the fixed "Story Requirements" boilerplate, which told story _authors_ which frontmatter keys to set and was never information for a card reader.

  Three details worth knowing:

  - **`hashBody` now hashes what is published**, not the raw sections. Otherwise editing a section the card no longer carries would flip the hash and fire a `PUT` that changes nothing. This also fixes a pre-existing inconsistency where the changelog was rendered into the description but never hashed.
  - **Breaking Changes survives the cut** (capped at 3, omitted entirely when absent) because it is the one piece of detail a board reader should not have to open a file to discover.
  - **`shared/resources/tracker-card-summary.md` is now the single spec** for both platforms. The GitHub path had two hand-maintained copies of its body contract — the create template in `ensure-story-github-issue` and the update prose in `sync-github-story` — and they had **already drifted**: the prose named `User Story / Acceptance Criteria / Description` while the template emitted `## Overview` + `## Acceptance Criteria`. Every writer now links the spec rather than restating it. That includes the two independent builders that had gone their own way: `review-task`'s inline REST call and `jira-epic-creator`.

  `capDescriptionAdf()` stays as a backstop, but after summarisation it should never fire.

### Fixed

- **`jira-sprint-lib.sh`: pagination died with "Argument list too long" on large sprints.** Both paginators merged each page into a running array held in a **shell variable**, passed back to jq via `--argjson`. That routes the entire accumulated result through argv, which fails past roughly 256 KB on macOS — and it fails at the merge, so the caller sees a jq error rather than anything suggesting a size limit. A 30-issue sprint fetched with `expand=changelog` and a `description` field is already over. Both paginators now accumulate into a temp file and merge with `--slurpfile`, which reads from disk and has no such ceiling. `jira-sprint-manager` and `jira-sprint-review-prep` were one large sprint away from the same failure.

- **Sprint scope-creep detection compared timestamps as strings, and Jira does not emit them in one form.** `compile-sprint-review-data.sh` documents the assumption that `changelog.created` and `sprint.startDate` share an ISO-8601 form (`+0000`). Observed live, they do not: sprint meta returned `2026-08-05T14:32:41.210Z` while changelog entries returned `2026-08-05T16:03:00.440+0200`. Lexically `16:03` sorts after `14:32`, so an issue that joined at **14:03Z — half an hour before the sprint started** — was classified as mid-sprint discovery.

  The failure is total rather than marginal: on that board every issue in the sprint read as creep and the committed column was empty, which is not a subtly wrong number but a useless one. `jira-sprint-retrospective` parses both timestamps to epoch seconds and compares numerically; jq's `fromdateiso8601` handles only `Z`, so the offset form is parsed by hand. Pinned by a fixture whose timestamps invert under string comparison. **`jira-sprint-review-prep` still has the string comparison** and is left alone here — fixing it changes numbers that team's agendas already quote, so it wants its own change with its own note.

## [v0.37.4] - 2026-08-09

### Fixed

- **The one shared resource vendored outside `.agents/` carried no do-not-edit warning, and a consumer lost the same fix to it twice.** `setup-consumer.sh` copies `shared/resources/generate-prd-epic-index.mjs` into a consumer's **`scripts/`** so their `docs:epic-index` npm script can reach it. Every other shared resource is protected twice over — it lives under `.agents/`, which consumers' `AGENTS.md` documents as vendored, **and** it carries the bundler's `AUTO-GENERATED — DO NOT EDIT` header. This file's `scripts/` copy had neither, because the installer copies the **source**, not the bundled output the header is injected into. It landed beside the consumer's own tooling, reading like their code, and `--update` overwrote it silently.

  A downstream repo hit exactly that: it fixed a YAML quote-escaping bug in its own `scripts/` copy and lost the fix **twice** to `--update` before anyone noticed. Nothing failed at any point — the fix simply stopped existing, and the bug quietly came back.

  The header now lives in the **source**, so it travels to both destinations. Two regression tests pin it, because the trap for a future reader is that the bundler _does_ add the header to `skills/*/references/`, which makes the source copy look redundant — deleting it would silently un-protect every consumer's `scripts/`. The second test asserts the installer still vendors from `shared/resources/`, so if that ever changes the tests say the source header is no longer needed rather than letting it outlive its reason.

  Note what this does **not** do: `--update` still overwrites without warning. This makes the file announce itself before someone edits it; it does not make the overwrite safe. A checksum-and-refuse in `setup-consumer.sh`, or not vendoring into `scripts/` at all, remain open options.

## [v0.37.3] - 2026-08-08

### Fixed

- **The epic-index generator leaked YAML's escaped apostrophe into every table it wrote.** `frontmatterField` stripped quotes with a single `replace(/^['"]|['"]$/g, '')`, which removes the wrapper but leaves the escaping the wrapper _requires_. A title written `'[Epic 1] Anna''s wallet'` — the only legal single-quoted YAML spelling — rendered as `Anna''s wallet`, doubling visible to every reader of the generated index. The same one-liner also stripped a leading **or** trailing quote independently, so an unquoted value merely _ending_ in one (`Say it "loud"`) silently lost its last character.

  Replaced with an `unquote()` that only strips a **matching pair** and then undoes that pair's escaping — `''` → `'` inside single quotes, `\\"` → `"` inside double quotes.

  Worth recording how this was found, because the mechanism outlasts the bug: a consumer repo had already fixed it — locally, in `scripts/generate-prd-epic-index.mjs`. But `setup-consumer.sh` **vendors this file into `scripts/`** (it copies `shared/resources/generate-prd-epic-index.mjs` over it and prints "vendor-managed — do not hand-edit"). So every `setup-consumer.sh --update` silently reverted the consumer's fix; it had happened twice before anyone noticed, and would have kept happening indefinitely. **A vendored file can only be fixed here.** Two regression tests pin both behaviours.

### Changed

- **The four live workflows now pin `actions/checkout@v7`, `actions/setup-node@v7` and `actions/setup-python@v7`** — previously `@v4`/`@v4`/`@v5`, all of which target Node.js 20. GitHub-hosted runners already force those to Node.js 24 and annotate every run saying so; the deprecation ends with the shim being removed, at which point the pinned versions stop running rather than degrading. Bumping now is the same behaviour without the annotation.

  Each major between the old and new pins was checked against what these workflows actually do, because the version numbers cover three separate breaking changes that don't apply here: checkout v7 blocks fork-PR checkout under `pull_request_target` and `workflow_run` (no workflow here uses either trigger); setup-node v5 auto-caches when `package.json` declares `packageManager` and v6 narrows that to npm (this repo declares no `packageManager`, so nothing turns on); setup-python v7 removes the `pip-install` input (unused — both Python jobs install PyYAML with an explicit `pip install` step). Node 24 runtimes also require runner ≥ v2.327.1, which GitHub-hosted runners satisfy.

  The archived YAML snippets in `.github/workflows/README.md` are deliberately left at their original pins — they record removed workflows as they were, not workflows that run.

## [v0.37.2] - 2026-08-08

### Fixed

- **A ladder walk parked one rung short of a target the board was offering directly.** `walkLadder` planned every intermediate rung between the card's position and the moment's target, then treated a rung the board did not offer as the end of the walk. But `no-transition` does not mean "this gate is closed" — it means "there is no such path from here", which is a statement about the board's _shape_, not about permission. When the destination itself was directly reachable, the walk still stopped at the phantom gate and reported `walk-incomplete`.

  Observed live: `ready-for-merge` from `Ready for Testing` planned a hop through a showcase column the board does not offer from there, while the real destination appeared in the run's **own `available` list**. The CLI exited 0 — correct for a genuinely blocked walk, and indistinguishable from one — so the failure read as a deliberate no-op and a human moved the card by hand. Boards only hit this from positions whose column ordering disagrees with the authored ladder, which is why it survived the original walking work.

  A `no-transition` on an intermediate rung now falls through to the destination before parking. The skip is recorded as `shortcut: true` in `hops`, so a reader auditing "did my ladder do this?" sees the rung that was bypassed rather than a clean walk that quietly omits declared rungs. **Only `no-transition` falls through** — `required-fields`, HTTP errors and the cycle guard are real obstructions and still park the walk, because routing around an enforced gate is the opposite of the bug being fixed. Both properties are pinned by tests.

- **`/finalise`'s CI gate was GitHub-only, which made the skill unable to accept anything on Bitbucket.** The gate reads `gh pr view --json statusCheckRollup`; against a Bitbucket remote that fails, resolving to `UNKNOWN`, which the decision table maps to `PENDING` — never acceptance. Read literally, a Bitbucket consumer could never finalise a story. The gate exists to stop a _pending_ build being rounded up to green, not to make acceptance unreachable on a platform the skill otherwise supports end to end.

  Adds a Bitbucket branch that reads the pipeline for the PR head, with the platform split stated before either query so the GitHub block is no longer the implicit default.

  The Bitbucket path carries a warning the GitHub one does not need: **a `403` is indistinguishable from a repository with no CI.** Bitbucket answers `403` on `/pipelines/` when the token lacks `read:pipeline:bitbucket`, and the commit-status endpoint returns an empty list rather than an error — while the repository root and pull-request endpoints keep returning `200` on the same credential, so nothing looks broken. Two stories in one consumer repo diagnosed this independently, because no part of the output says "scope". The branch therefore checks the HTTP status **before** reading the body, and records `unverified: token lacks read:pipeline:bitbucket` rather than the actively misleading "no CI found".

## [v0.37.1] - 2026-08-07

### Added

- **[Pipeline artifacts](docs/reference/pipeline-artifacts.md) — a user-facing map of every file `/develop-story` and `/develop-task` write.** The information existed, split three ways and joined nowhere: `docs/standards/file-naming.md` gave the filename grammar, `docs/standards/{story,task}-documents.md` gave the directory layout, the runbooks gave the pipeline steps, and only the skill READMEs' Artifact Lifecycle Tables connected a step to the file it produces — written for harness maintainers and eval anchors, not for someone asking "what should be on disk right now?". The new page answers that directly: annotated directory trees per pipeline, a Phase 0e → Step 8 table with a **Committed?** column, plain-language ownership of the seven documents (including that gate files are QA-write-only), and runtime state — the pipeline lock, halt snapshot, test logs, `.summaries/` — in a separate table because none of it should be committed. It also reads a **partial** run: an implementation report with no gate file stopped in Steps 3–5; a gate file with no DoD summary stopped before Step 7.

### Fixed

- **Eight documents still described the epic-integration branch model as mandatory, four releases after it stopped being so** — making a choice that the pipelines have always offered look unavailable. v0.24.0 replaced the mandatory long-lived `feature/epic.{n}.{name}` integration branch with flat Gitflow, and v0.35.0 reinstated it as a per-epic opt-in; neither change propagated past the skills into the consumer docs. `docs/standards/story-documents.md` still tabulated "Story branch → created from Epic branch → PR targets Epic branch"; `docs/runbooks/story-development.md` still drew the two-level branch tree and listed a since-removed "Create epic branch from develop?" prompt; `docs/concepts/getting-started.md` told first-time readers that story branches "always target a parent epic branch, not `develop` directly". `epic-documents.md`, `quickstart-story.md`, `task-development.md`, `troubleshooting.md` and `first-week/day-4-parallel.md` carried the same assumption in smaller pieces.

  Nothing in the skills was wrong. `/develop-story` Phase 0d (Q1 branch base, Q2 PR target) and `/create-branch` Steps 2b–3 have both offered `develop` **and** the epic integration branch on every prompt; the epic's `branch_model:` frontmatter decides only which one is marked _Recommended_, and `branching.epicIntegration.offerWhenUndeclared` (default `true`) keeps the other on the list. The docs are now corrected to state both models, when each is the right call, and the three traps of the integration path: **Q1 and Q2 must name the same branch** (basing on `epic/178.feature-ui` and targeting `develop` yields a PR containing every earlier story in the epic), **selecting the option does not update the epic document** (record `branch_model:` yourself or the next story loses the recommendation), and **nothing promotes the integration branch** — every roadmap row ticked is not the same as the epic having landed.

  `docs/standards/story-documents.md § Branch strategy` is now the canonical statement; the other seven link to it rather than restating it, so the next change to this model has one place to land.

- **The develop-story eval docs named an assertion that does not exist and inverted what it checks.** `docs/contributing/evals/recipes.md` described `prTargetsEpicBranch` as verifying "the PR base is `feature/epic.5.example`, not `develop`" and called it "the primary regression guard for story pipeline drift". The real assertion is `prTargetsBranch(receiptPath, expectedBase)`, and both scenarios that use it (`smoke/01-end-to-end-dry`, `step-isolation/04-create-pr`) pass `"develop"` — so the guard asserts the exact opposite of what the recipe claimed, and a contributor debugging a failure would have been reading the inverse of the truth. `live-github-test.md`'s Step 4 walkthrough likewise scripted three Phase 0 prompts including a since-removed "Create epic branch from develop?", where the pipeline now asks two.

- **Six develop-story step-isolation fixtures still answered the Phase 0 base-branch prompt with `feature/epic.5.example`.** The v0.24.0 rewrite updated the two scenarios that assert on the branch (`01-create-story-branch`, `04-create-pr`) to `develop` and left the rest, because nothing asserted on them — so they were inert, but they modelled a story based on an epic branch, under the _pre_-v0.24.0 name (`feature/epic.*`, not the current `epic/{n}.{slug}`). All eight now answer `develop`. Verified against `npm run eval:develop-story` before and after: 55 protocol tests and 10 replay scenarios pass either way, which is the point — the fixtures were describing a contract nothing was checking.

## [v0.37.0] - 2026-08-06

### Added

- **`/scaffold-tracker-workflow` — generate `tracker-workflow.yaml` from a live board** instead of hand-deriving it. Reads the board's columns and their order from Jira (`/rest/agile/1.0/board/{id}/configuration` plus per-issue-type statuses) or GitHub Projects v2 (the Status single-select field's options, which are already in board order), infers which pipeline moment belongs at each column, and emits an annotated file. Validated through `tracker-workflow.js` — the same engine the pipelines read it with — and it refuses to write anything that fails.

  **The ladder is observed; the mapping is inferred.** Column names are written by humans for humans, so mapping them onto a closed moment vocabulary is inference and is the part that gets things wrong. Every choice is emitted with the evidence behind it, `--print` shows the file before it lands, and four things are flagged for a human rather than guessed: moment **inversions**, ambiguous columns, unmapped moments, and `done`.

  Three behaviours are deliberate, and each came out of a real board rather than a design sketch:

  - **A side-state is lifted off the ladder.** A Blocked column is an interruption, not a position, and boards put it anywhere — the board this was built against has it at index 1, _before_ In Progress. Since a rung's index is its rank, laddering it would rank a blocked card below one being worked on, making the way out a backward move; and because order is the path, the walker would pass _through_ Blocked en route elsewhere. It is emitted as a moment target and omitted from `statuses:`.
  - **Moment order is checked against the ladder and reported, never repaired.** A board arranged for the people who look at it routinely puts QA before review. Rank comes from ladder position, so that makes `in-qa` after `in-review` a backward move the guard refuses — a run that looks frozen with nothing in the log to explain it. The fix is a human deciding whether the board or the expectation is wrong; both answers are legitimate, so the tool states the problem and stops.
  - **`done` is suppressed by default when the board has a merge queue below its terminal column.** Accepting work and merging it are different events, and a pipeline that closes a card on acceptance closes it while its pull request is still open — taking anything tracking it as a parent down with it. The card stops at the merge queue and a human closes it. `--enable-done` overrides. This is derived from the board's own shape, not hardcoded: a board with no merge queue gets `done` mapped normally.

  Also: a moment targets the **entry** of a phase rather than its exit (given "Ready for Testing" and "Testing", `in-qa` takes the first), a Jira column aggregating several statuses becomes one rung with alternatives, and a per-issue-type overlay is emitted only when it changes behaviour — an overlay _replaces_ the ladder, so an inert one is a second copy to keep in step.

### Fixed

- **`develop-batch` worktree seeding now specifies a path-preserving copy.** Step 2 said only "copy every `developBatch.worktreeSeedPaths` entry from the main tree into `<dir>`", which reads naturally as `cp "$p" "$dir/"` — correct for every entry that is a repo-root basename, and silently wrong for any that is not. Two entries sharing a basename both land at the same flattened destination: the second clobbers the first, _and_ the nested location that actually needed the file is never created. Nothing fails; the seed step reports success and the worktree looks configured, so the defect surfaces much later as whatever the missing file was supposed to prevent. Found downstream by a consumer that seeds both a repo-root `.env` and a per-workspace `apps/<svc>/.env` — only the nested one carried the database URL its test run needed, so a flattening copy would have re-created the exact worktree failure the entry was added to fix. Step 2 and `docs/reference/configuration.md` now state that entries are **repo-relative paths**, show the `mkdir -p "$dir/$(dirname "$p")" && cp "$p" "$dir/$p"` form (with `rsync -R` as the one-liner), and name the clobber as the failure mode rather than leaving it to be rediscovered.

## [v0.36.0] - 2026-08-06

### Added

- **Stories and tasks can now carry a stakeholder sign-off gate**, off by default, enabled with a `sign-off:` block in `skills-config.yaml`. `create-story` and `create-task` seed a three-column table — **Role | Signature | Date** — and `review-story` / `review-task` check that every required row is signed before development begins. Canonical spec: [`shared/resources/sign-off.md`](shared/resources/sign-off.md).

  Stakeholders sign by editing the document — in the Bitbucket or GitHub web editor, or via `git` — and **committing the change themselves**. The typed name is the human-readable signature; the commit authorship is the audit trail. Nothing cross-checks the two, and nothing needs to: if they disagree, `git log` shows exactly what happened, and the evidence is durable and inspectable. This is also why the section is **never synced to a tracker** — signing in a Jira or GitHub UI produces no commit and therefore no evidence, so `STORY_SECTIONS` and `TASK_SECTIONS` are deliberately unchanged.

  **Agents scaffold the section but never sign it**, including when asked to sign on someone's behalf — an agent-written signature destroys the only thing the design rests on. The rule is stated in all four skills and enforced by a test.

  **The roster resolves in three levels**: `sign_off_roles` in the individual story/task frontmatter (the one-off — "this one needs the CTO") → `sign-off.{story,task}.required` + `.optional` in config (the project default) → a single `Stakeholder` row. Optional roles carry a ` (optional)` suffix in the Role cell, which is what lets the table stay three columns. **After creation the table itself is authoritative, not the config**: `review-*` grades the rows present in the document, so a `| CTO | | |` typed in during refinement is enforced like any other, and deleting a row removes that requirement — visibly, in the diff. A later config change never rewrites an existing table.

  **Enforcement is per-project via `sign-off.enforcement`.** The default `advisory` flags an unsigned document as Important and docks the readiness score but does not HALT, so `/develop-next` and `/develop-batch` keep running unattended. Under `blocking` it is Critical, and the review **withholds the status promotion** — that, not the numeric score, is what stops the pipeline, since `develop-*` gates on `Status:`.

  The task section is deliberately **unnumbered**, alongside `Progress Tracking` / `References` / `Notes`: the 11-section contract asserted by `countMandatorySections` and `tests/skill-protocol.test.js` is unchanged.

  **Inert for anyone who does not opt in**: with no `sign-off:` block, `create-*` emits nothing and `review-*` checks nothing — exactly the previous behaviour. Existing story and task documents are not backfilled; adoption is additive and going-forward only, matching how OKF frontmatter was rolled out.

  Covered by 9 new protocol tests — including one pinning the two `story-template.yaml` copies byte-identical, since that pair is kept in sync by hand and its task-side equivalent has already drifted — plus a new `fileDoesNotMatch` eval assertion, two new eval scenarios (`create-story/03-sign-off-enabled`, `create-task/04-sign-off-enabled`, the latter pinning frontmatter-beats-config), and negative assertions on both happy paths locking in the default-off behaviour.

### Fixed

- **The release workflow could not run the test suite.** `v0.35.0`'s frontmatter work added a PyYAML dependency — `tests/skill-frontmatter.test.js` asserts the strict, PyYAML-backed validation path is active — and added an `Install PyYAML` step to `test.yml` and `validate.yml`, but not to `release.yml`. `actions/setup-python` provides a bare interpreter, so the first tag cut afterwards failed 4 tests and published no GitHub Release. Fixed and shipped inside `v0.36.0` itself — the tag was re-pointed at the fix and re-pushed, so the published `v0.36.0` tarball contains it.

  This was worth fixing rather than working around: `quick_validate.py` **silently degrades to lenient parsing** when PyYAML is absent, so the release gate would have waved through malformed frontmatter that a consumer install then rejects. The gate was weaker than the PR gate that preceded it.

- **The roadmap no longer offers already-merged work.** `T38` stayed `[ ]` in `project-completion-roadmap.md` and `planned` in `task-registry.md` after PR #194 merged, so `select-next.mjs` picked it as the next candidate — `/develop-next` would have re-run a completed task. Ticking the row moves selection on to `T39`, which is the correct frontier. The roadmap is load-bearing, not descriptive: only `[ ]` rows are candidates and `deps:` are satisfied by `[x]` rows, so an unticked merge is a live defect rather than a tidiness issue.

- **User-facing docs no longer instruct people to create a credential type Atlassian has removed.** v0.35.0 renamed the Bitbucket credential to `BITBUCKET_API_TOKEN` and recorded that app passwords were removed on **2026-07-28**, but only `docs/reference/configuration.md` and `setup-consumer.sh` were updated. `getting-started.md` — the _first-run_ doc — still pointed at "Bitbucket → Settings → App passwords", and `quickstart-story.md`'s troubleshooting table still said to "regenerate app password with `repo:write` + `pullrequest:write` scopes". Corrected across `getting-started.md`, `quickstart-story.md`, `quickstart-task.md`, `troubleshooting.md`, `new-project-setup.md`, and `story-development.md`.

  This mattered beyond naming. A wrong or unscoped Bitbucket credential fails as a **404 that reads as an empty result**, because Bitbucket hides private repositories from anonymous callers — precisely the silent-failure mode v0.35.0 existed to eliminate. Anyone following getting-started landed in it. The auth probes in those docs now use the `${BITBUCKET_API_TOKEN:-$BITBUCKET_APP_PASSWORD}` form the skills actually resolve, and `troubleshooting.md` gained a status-code probe so an empty listing is never read as evidence. The skills and `shared/resources/` were already correct and are untouched.

- **`/document-project` was documented but does not exist.** `commands.md` listed it; the skill is `document-existing-project`. Corrected to the real command name.

- **Broken relative links.** `epic-template.md`'s "Related Documentation" and "Project Resources" sections still pointed at six files carried over from an unrelated source project (`product-requirements.md`, `DEVELOPER-QUICK-START.md`, `IMPLEMENTATION-STATUS.md`, …). Replaced with links that resolve from an instantiated epic's actual location — the PRD, the architecture index and coding standards, and the three registries.

- **This repo's own epic registry sat off-spec.** `docs/standards/epic-registry.md`, `glossary.md`, `invocation.md`, `new-project-setup.md` and 35 skill references all name `docs/development/epic-registry.md`; the file was at `docs/epic-registry.md`. Moved (`git mv`) so the library follows the convention it publishes.

### Changed

- **`commands.md` covers the orchestrators and tracker skills shipped since 2026-05-28.** Added `/develop-next`, `/develop-batch` (both with `--dry-run`), `/loop`, `/develop-bug`, `/review-bug` (+ `--validate`), `/review-code` (+ `--comment` / `--fix`), `/create-issue`, and `/sync-github-epic|story|task` — nine commands that were live but absent. `/create-bug-report` had been described as story-only and now names all three modes. `activation-phrases.md` gained matching natural-language rows, and `workflows.md` gained a **Roadmap-driven orchestration** section covering `develop-next` / `develop-batch` and why the roadmap file is load-bearing.

- **README skill count corrected from 110 to 113** (badge and prose).

## [v0.35.0] - 2026-08-05

### Added

- **Document links in synced Jira issues can now point at the branch the documents actually live on**, via a new optional `jira.docBranch` key (env override `JIRA_DOC_BRANCH`), falling back to `developNext.baseBranch` before asking git. Resolution order is now `--doc-branch` → `JIRA_DOC_BRANCH` → `jira.docBranch` → `developNext.baseBranch` → the current branch's upstream → git's default.

  The bug: `getDefaultBranch()` asked `git symbolic-ref refs/remotes/origin/HEAD`, git correctly answered `main`, and the sync wrote a link to a path that does not exist on `main`. **git was not wrong** — it cannot know that a Gitflow repo's documents live on `develop` and reach `main` only through a release. That is a project convention, so it now comes from config. The `--doc-branch` flag already existed and already fixed this per-invocation, but **none of the 26 automated invocation sites passed it**, so every pipeline-driven sync silently re-derived the default. The fix is therefore a config read, not a new flag: a human can pass a flag on an ad-hoc sync, but `develop-task`, `qa-task` and `finalise` invoke these scripts internally and never will.

  **Config deliberately outranks the current branch's upstream.** A feature branch does contain the document, so a link to it resolves today — and 404s the moment the branch is deleted on merge. The configured branch is the durable one, which is the whole point of writing a permanent link into a tracker issue.

  `developNext.baseBranch` is read as a fallback so that a consumer which has already declared where its work lands does not have to repeat itself under a second key and invent a way for the two to disagree.

  **Inert for anyone who was not affected**: with neither key set, resolution falls through to exactly the previous behaviour. `getDefaultBranch()` keeps its name and now prefers config; the unchanged git-only logic is still available as `gitDefaultBranch()`. New exports: `resolveDocBranch`, `loadDocBranchSetting`, `gitDefaultBranch`, and `parseTopLevelScalar` — the existing `jira:`-block scalar parser generalised to any top-level block, with `parseJiraScalar` kept as a thin wrapper so its callers and tests are untouched. Covered by 14 new tests.

- **Jira now reads `tracker-workflow.yaml` and walks the ladder it declares.** `jira-stage.js` resolves each moment's target from the ladder (falling back to `jira.workflowRecord`, then the built-in defaults, per moment rather than per file), and when that target is not directly reachable it walks the rungs the ladder declares in between. The available transitions are **re-read after every hop**, because they are position-dependent — the set offered from `In Progress` is not the set offered from a showcase column — which is why a walk cannot be planned once and replayed. A board that gates Done behind a review column now works with no transition graph authored; previously the move was skipped, and because every later moment resolves from wherever the card actually sits, one missed hop silently disabled all of them.

  A partial walk is a **third outcome**, distinct from both success and no-op: `reason: "walk-incomplete"` with `landed` naming the rung the card stopped in and `remaining` listing what it did not reach. A gate a human must open is a legitimate board shape, so this is exit 0, not a failure. A walk aborted by the cycle guard reports the same shape — an aborted cycle is a blocked walk, and reporting it as completed would erase exactly the distinction the three outcomes exist to preserve. There is no rollback: the reverse transition may not exist, and attempting one fights the guard that just allowed the forward move.

  Costs `1 + 2n` API calls for an `n`-hop walk, via a new optional `transitions` parameter on `transitionToStatus` that lets a walk hand over the list it has already fetched. A one-rung ladder — which is every consumer without the file — issues exactly the calls it always did.

  New flags: **`--print-plan`** prints the resolved hops with no credentials and no network, which is what the MCP fallback protocol now reads for its candidates; **`--from <status>`** tells it where the card is, without which there is no distance to measure and every plan collapses to the target rung alone (reported honestly as `spansFrom: false`). `--dry-run` no longer overstates itself: it verifies hop 1 against live transitions and labels later hops `unverified (depends on hop 1)`, because the transitions available after a hop do not exist until that hop fires.

  The credential-free fallback (`jira-transition-protocol.md`) stays deliberately **one hop**. It consumes `--print-plan` but refuses to walk: firing hop 1 and stopping, or skipping the gate to jump at the final rung, are both worse than logging and leaving the card for a human.

### Changed

- **The Bitbucket credential is now called what it is: `BITBUCKET_API_TOKEN`.** `BITBUCKET_APP_PASSWORD` is still read as a fallback everywhere — `${BITBUCKET_API_TOKEN:-$BITBUCKET_APP_PASSWORD}` — so no existing consumer breaks and no migration is required.

  The value has not been an app password for some time: Atlassian **removed app passwords on 2026-07-28**, and what the variable holds is an Atlassian API token (`ATATT…`) that must be created with the **Bitbucket scopes ticked** — a scopeless token authenticates against Jira and fails against Bitbucket. Only the older variable _name_ was legacy.

  This is worth more than tidiness because the failure it produced was **silent**. An unauthenticated Bitbucket call returns **404, not 401**, since Bitbucket hides private repositories from anonymous callers — so a missing or wrong credential surfaces as an _empty result_ rather than an error. A query built on a credential that does not resolve reads as "no open pull requests", and it takes a repo-root probe returning 200 to tell the two apart. Every place the variable is introduced now says so, along with the fact that Bitbucket uses **Basic** auth and never Bearer.

  `setup-consumer.sh` prompts for `BITBUCKET_API_TOKEN` and writes the token under **both** names, so new consumers get the honest name without stranding the references that read the old one. It previously prompted for the retired credential type by name — correcting only the prose would have left the documentation right and the tooling wrong, which is worse than being consistently wrong.

  Two setup blocks in `create-pr` and `create-issue` also stopped pointing readers at `bitbucket.org/account/settings/app-passwords/`, a page for a credential that no longer exists, and now point at `id.atlassian.com/manage-profile/security/api-tokens`.

- **`create-pr` no longer aborts on a valid Bitbucket credential.** Its preflight probed `GET /2.0/user`, which needs the `read:user` scope that tokens scoped for PR work routinely lack — it answers 403 while every PR and repository call succeeds, so the check failed good credentials. It now probes the repository instead, which is what `develop-next` already documented and what this contradicted.

- **The done-category fallback no longer fires when `done` has been retargeted away from the end of the ladder.** Rule 4 of `resolveTransition` — "if exactly one transition leads to a `done` status, use it" — asks _is there exactly one way to finish?_, and that question only has a right answer when the target **is** the finish. Terminality is now two conditions, both required: the moment must be one the defaults mark terminal (today `done`, alone) **and** its resolved target must be the ladder's last rung, which `resolveMoment` reports as the new additive `isLastRung` field.

  Before: point `done` at a bespoke column, find it not directly reachable, fall through to the single done-category transition, and **the card goes to Done** — a confident wrong transition, which the resolver's own comments already argued is worse than a skip. After: the moment skips and lists what the board did offer.

  This narrowing is correct rather than merely cautious: a skip is recoverable and a terminal transition is not, and if a board genuinely wants the fallback then its target _is_ the last rung and it still gets it. Only boards that retargeted `done` are affected — which is the case the narrowing exists to protect. No migration path is needed or offered.

  `isLastRung` is computed inside `tracker-workflow.js` against the ladder resolved **for that issue type**, not at the call site: `workflow.ladder` is the base ladder, and a `byIssueType` overlay may replace it with one of a different length, so a caller measuring against it gets the wrong answer for precisely the issue types an overlay exists to serve.

- **The monotonicity guard ranks from the ladder**, so a rung you declare is finally guarded. Previously rank came from the workflow record and then from ranks derived from the built-in candidate lists — whose own comment names "READY FOR SHOWCASE" as the kind of column it deliberately leaves unranked — so the guard had no opinion about a bespoke column and a resumed run would drag a card straight back out of it.

  Ladder ranks are **rung indices** and the legacy ranks are on a different scale entirely, so the two are never mixed: supplying a ladder switches the guard to indices wholesale, and a status off that ladder ranks as _no opinion_ rather than falling through to a number that would be compared at the wrong magnitude. That fall-through would have read an ordinary forward move as a regress and refused it. Off-ladder meaning "no opinion" is also what side-states have always meant. Document, epic, story and task sync pass no ladder and are on the legacy path unchanged.

- **A project can now describe its board as an ordered list of columns, and get rank, multi-hop paths and per-moment enablement out of that one list.** `tracker-workflow.yaml` at the repo root declares the statuses a board actually has, in the order they appear on it, plus which status each pipeline moment targets. Three things that previously needed three separate mechanisms fall out of the ordering alone: a rung's index **is** its rank, so a bespoke column like "Ready for Showcase" is finally guarded instead of returning `null` from `resolveStatusRank` and letting a resumed run drag a card back out of it; the rungs between two positions **are** the path, so a board that gates Done behind a showcase column needs no transition graph authored, where `resolveTransition`'s single hop would have skipped the move and silently disabled every later moment; and a moment omitted from `pipeline:` simply does not fire, replacing `enabled: false` and `defaultEnabled` with absence.

  A status named under `pipeline:` but absent from `statuses:` is an **off-ladder side-state** — `Blocked`, `Cancelled` — entered directly and never walked to. There is no second list to declare side-states in, so the two cannot drift apart.

  **The file is optional.** With no file, a built-in default ladder reproduces the existing candidate lists exactly, rung for rung, pinned by a snapshot test that derives its expectations from `jira-sync.js`'s `*_CANDIDATES` constants rather than transcribing them — so a change to those constants fails loudly instead of passing against a stale copy. Jira reads the file as of the entry above; GitHub execution is task.39 and step wiring task.40. `jira.workflowRecord` and `jira.statusMap` both keep loading, at lower precedence; no migration is required.

  A rung may carry **alternatives** (`names:` with several entries) because today's defaults are candidate _lists_, not single statuses. Flattening them would have moved a board whose column is "Waiting for Review" to "In Review" instead — precisely the behaviour change the default exists to prevent. `resolveMoment` therefore returns `targets` (plural, in preference order) and `planMove` returns rungs rather than first names.

- **`shared/resources/yaml-subset.js`** — the YAML reader from `develop-batch` promoted to a shared module, leaving four hand-rolled readers in the repo instead of five. Behaviour is unchanged and pinned by a contract test that parses the shapes `skills-config.yaml` actually uses; only the export form differs (`export function` → `module.exports`), since `package.json` is `"type": "commonjs"` and the bundler follows only `require("./x.js")`.

  It gains one capability: **quoted mapping keys**. `byIssueType` is keyed on live Jira issue type names such as `"IT / DevOps Task"`, and the previous key pattern admitted no quote, space or slash — so such a row matched nothing and the **entire overlay disappeared with no error**. Bare keys take the identical path, which a dedicated test asserts rather than assumes.

### Fixed

- **`bundle_skill.py` could not carry a shared dependency into any skill whose script is `.mjs`.** Pass 1 walked `*.md`/`*.js`/`*.sh` only, `rewrite_text` had no `.mjs` branch, and `JS_SHARED_RE` matched `require(…)` but never `import`. All three had to hold, and none did — so an ESM skill script importing `shared/resources/…` was never collected, never copied into `<skill>/references/`, and never rewritten. The result would have been a skill that works in a checkout and is broken in every tarball and zip install, because the un-bundled relative path resolves here and only here. `npm test` cannot see this: the in-repo suites resolve that same path. `tests/bundle-mjs.test.js` now runs the real bundler against throwaway fixture skills and asserts the collection, the rewrite, dynamic and side-effect imports, ESM sibling following, and idempotency.

- **The setup wizard generated a `jira.statusMap` that silently disabled status syncing on any board not using vanilla names.** The block was correct when it was written (`088af2b`, 2026-06-30): a map entry was one name, and one name was all there was. Candidate lists arrived in `2e14043` (2026-07-29) and made an override _replace_ the list rather than seed it — so the same seven generated lines began pinning every status to one vanilla name, discarding the five candidate lists behind them. A project whose board said "Waiting for Review" stopped syncing that status entirely, with the sync still reporting success. The generator never changed; its meaning did.

  `setup-consumer.sh` now emits commented guidance instead of a live block, pointing at `--probe-workflow`. Nothing is rewritten in existing consumers — this repo does not edit a config it did not just create — so detection is the only route out, and it runs in two places. `--probe-workflow` reports any narrowed entry, distinguishing the generated fingerprint (every entry) from a partial one that may well be deliberate; gating only on "every entry" would have stayed silent for the project that hand-fixed one status, which is the project closest to noticing. And when a sync actually skips a status, the warning now names the candidates that status's override discarded — the one moment the reader is looking. `docs/reference/configuration.md` gains that recipe (delete the block, probe, re-add only what the probe shows being skipped, as ordered lists), and its two worked examples no longer teach the narrowing shape — one of which had asserted the values were "the built-in defaults", which is what let the drift survive review.

## [v0.34.1] - 2026-08-03

### Fixed

- **A stage that found no transition told the reader to edit the wrong key.** The skip message named `jira.statusMap`, which configures document-status syncing and has no effect on pipeline stages — so anyone following it would edit a key that could not change what they had just seen. The advice now depends on which caller is asking, pointing a stage skip at the workflow record instead.

## [v0.34.0] - 2026-08-03

### Added

- **The develop pipelines can drive more of a board than three columns, and a project can describe its board once instead of every consumer re-deriving it.** Until now `/develop-story` and `/develop-task` signalled exactly three points — In Progress, a review status, Done — with the candidate lists written out as **literals in prose** inside the step files, and an LLM executing the matching loop against the Atlassian MCP tools. Project configuration had no effect on any of it: `jira.statusMap` is read only by `jira-sync.js`, i.e. only by the `sync-jira-*` skills. Every other column a team actually uses — testing, merge queue, blocked — was moved by hand or not at all.

  Adds a **stage vocabulary** distinct from the seven document statuses: `work-started`, `in-review`, `in-qa`, `ready-for-merge`, `blocked`, `done`. A stage is a point in a _run_; a document status is a word in a _file_. They are a superset, not a rename — `in-qa` names a column no document status has ever named, and `draft` names a state no run signals.

  Three of the six **alias the existing frozen candidate constants** rather than re-declaring them. A second, independently overridable copy of the review candidates would let `/sync-jira-story` and `/develop-story` be configured to disagree about the same transition on the same board — precisely the drift this is meant to end. Only `in-qa` and `ready-for-merge` introduce new lists.

  **The three new stages default off.** Consumers upgrade by replacing a skill directory wholesale; a stage that defaulted on would start moving cards into columns that project has never used, with nobody having asked. `work-started`, `in-review` and `done` behave byte-identically to v0.33.0.

- **`jira.workflowRecord` — a machine-readable description of the board**, default `docs/development/jira-workflow.json`. Declares which stages to drive, per Jira issue type, plus the status ranks the monotonicity guard uses. Keyed on the **live Jira issue type name**, not the `story|task|epic` docKind `jira.statusMap` uses: one board routinely gives several task types genuinely different workflows, which a three-way layer cannot express. Absent or unreadable → built-in defaults, so a project with no record behaves exactly as before. `--probe-workflow --write-record <path>` generates it and preserves hand-authored `enabled`/`reason`/`worklog` intent on regeneration.

  JSON rather than YAML because the record nests three levels where the hand-rolled parser handles one, and because it is meant to be generated and `--check`ed in CI — JSON round-trips with zero dependencies where YAML would need a writer too.

- **`shared/resources/jira-stage.js` — the deterministic half of the transition protocol.** One command per stage point (`--issue KEY --stage in-review`), replacing an LLM executing a prose algorithm. The prose protocol survives as the **fallback**, not as dead weight: the MCP path rides Claude's Atlassian connector and needs no API token, so deleting it would regress every consumer that has the connector but no `.env`. Absent credentials is therefore a normal exit-0 outcome carrying `reason: "no-credentials"` — the signal the caller uses to take that fallback.

  Exit codes are the load-bearing part of the contract. Pipeline steps run inside shells; a non-zero exit on "this board has no review column" would kill the run. So 0 for transitioned, already, disabled, no-transition and no-credentials alike; 1 only for a skip under `--strict`; 2 for usage errors. `--dry-run` is strictly GET-only, so a whole ladder is re-verifiable against a live board without moving anything.

  On a skip it names the transitions the board _did_ offer and flags any leading somewhere a later stage wants. Stages resolve from wherever the issue currently sits, so one missed hop silently disables every stage after it; this turns a silent ladder failure into a one-line diagnosis.

- **`jira.worklogTimeSpent` — opt-in, satisfies a time-spent workflow validator.** A required _field_ is visible in `expand=transitions.fields`; a _validator_ ("Please enter the time spent in order to move the task") is not, and surfaces only as a 400 on the transition. When the setting is present and the 400 names time, the transition is retried once with a worklog in the `update` verb — not `fields`, which Jira rejects outright.

  Deliberately a retry rather than a pre-emptive attach: a worklog sent to a transition whose screen has no Log Work field is _itself_ rejected, so attaching one unconditionally would break transitions that would otherwise have succeeded. Both behaviours were observed on the same board. Safe to retry because a failed validator is atomic — Jira applies nothing, so the first call cannot have booked time. Fires at most once; worklogs are cumulative and cannot be silently undone. Never invented: unset means such a transition fails exactly as it always did.

### Fixed

- **`.env` was not found inside a linked git worktree**, so every `/develop-batch` agent silently degraded to "no credentials" and skipped every tracker update. `git rev-parse --show-toplevel` returns the _worktree_ root there, `.env` is gitignored, and `git worktree add` carries no ignored files. Falls back to `--git-common-dir`, which points at the main repo. Fixes all five sync scripts, not only the new CLI.

- **A resumed pipeline could drag a card backwards.** Boards routinely offer backward transitions, so re-running an earlier step after a resume would move an issue that had already progressed. `transitionToStatus` now takes the rank it is moving to and refuses when the card already sits higher, overridable with `--allow-regress`. Unranked on either side means no opinion.

- **`git rev-parse` printed `fatal: not a git repository` when run outside a repo.** Every such call already sat inside a try/catch reading failure as "no config, use defaults"; inheriting stderr turned that silent fallback into five `fatal:` lines that read as a broken tool.

- **`develop-pipeline-step-7` fired the Done transition a second time**, after `/finalise` had already driven it. Harmless — the second call resolved to `already` — but it meant the candidate list was derived in two places, which is how two paths drift apart. Step 7 now treats the CLI as a **repair** for when `/finalise` reports its Jira step failed or skipped.

- **Nothing asserted that the prose protocol and `resolveTransition` stayed in step**, though `jira-transition-protocol.md` claimed they must. The candidate lists quoted in the prose are now compared against the JS constants by a test.

## [v0.33.0] - 2026-08-01

### Added

- **An epic can opt in to an integration branch again — per epic, by declaration, and only where it is argued for.** v0.24.0 removed the epic-integration model wholesale, because it had been **mandatory**: every epic got a long-lived `feature/epic.{n}.{name}` branch whether or not it needed one, and the resulting drift, deferred integration and big-bang merges are the well-known failure mode of that pattern. Nothing about that reasoning has changed, and `develop` remains the default and the recommendation. What returns is the narrow case the blanket removal also took with it: an epic whose stories are meaningless apart — a workspace foundation, a migration, a compliance boundary — where a partial landing on `develop` is worse than no landing. Such an epic now declares itself:

  ```yaml
  branch_model: epic-integration
  integration_branch: "epic/178.feature-ui"
  ```

  `/create-branch` gains **Step 2b**: for a story input, resolve the parent epic, read the declaration, and offer the integration branch as a base — **Recommended when the epic declares one, offered-but-not-recommended when it does not**, and creating the branch from `develop` (then pushing it) if it does not yet exist. `/develop-story` Phase 0d derives Q1/Q2 from the same declaration, so the autonomous orchestrators inherit correct behaviour with no new prompt and no change to the two-question count. **An epic that declares nothing behaves exactly as it did in v0.32.0** — this adds an option, never a default.

  The declaration is read, never written: choosing the integration branch at the prompt does not edit the epic document. Record the keys in the epic's frontmatter so later stories in the same epic get the recommendation instead of depending on whoever runs them next remembering.

- **`epic/{n}.{name}` is a new namespace, deliberately distinct from `feature/epic.{n}.{name}`.** The latter already exists and means something else — an ordinary short-lived branch for editing the epic **document**, which `/review-epic` creates. Reusing one name for both would have made a doc-review branch and an integration branch the same ref, quietly gating epic-document edits behind the entire epic's delivery. The split also makes the two expressible separately in branch protection, which matters because an integration branch must never be force-pushed while `feature/*` stays force-pushable. `create-branch`'s Gitflow reference gains a row for it; both documents state the distinction outright, and an eval test asserts they keep stating it.

- **`branching.epicIntegration.*` configuration — all optional, no configuration required.** Frontmatter key names (`epicFrontmatterKey`, `epicFrontmatterValue`, `branchKey`), the fallback branch name (`branchPattern`, default `epic/{n}.{slug}`), and `offerWhenUndeclared` (set `false` to restrict integration branches to epics that opted in explicitly). Defaults are the conventions above, so a consumer that wants this needs to add nothing; a consumer that spells its conventions differently overrides the names rather than renaming its documents.

### Changed

- **`develop-next` / `develop-batch` are only partly automated for an epic-integration epic, and now say so.** The merge step needed no change — the platform merges each PR into the base the PR itself declares, so a story based on `epic/178.feature-ui` merges there rather than into `develop`. But **nothing promotes the integration branch to the base branch**: the epic-completion check and the epic→base promotion were removed in v0.24.0 along with the mandatory model, and reinstating them is not part of this opt-in feature. `develop-next`'s SKILL.md previously asserted "there is no epic integration branch to promote", which is now false; it instead states where the automation stops and that the final `epic/{n}.{name}` → base PR is raised by hand. The trap this closes is reading "every row in this epic is ticked" as "the epic has landed" — the roadmap tracks stories, not branches, and for these epics the two diverge. A half-automated flow that looks complete is worse than one that says where it ends.

- **`develop-story`'s skill description no longer asserts that an epic is "never a git integration branch."** It is the string the model matches on when selecting the skill, so leaving it would have argued against the feature at the point of use.

### Fixed

- **The eval guard for the flat flow asserted the absence of a phrase rather than the presence of the behaviour.** `develop-branch-flow-rules.test.mjs` failed on any occurrence of `EPIC_BRANCH` anywhere in step-0 — so it could not distinguish "the mandatory model is back" from "an opt-in path is documented", and it would have blocked this change without indicating what was actually wrong. It now pins the invariants that matter: `develop` stays the recommendation when an epic declares nothing, the opt-in path fails open when the epic cannot be resolved, Phase 0 stays side-effect-free, and the pre-v0.24.0 machinery (`Step 1a`, `create-epic-branch`, `EPIC_BRANCH_EXISTS`) stays gone. All three new assertions were falsified individually before shipping.

  The namespace guard was written twice. The first version hunted prose for a bad phrasing and flagged the very sentence that draws the distinction correctly — so it now asserts **positively** that the disambiguation is present. A guard that cries wolf gets disabled, which is worse than no guard.

## [v0.32.0] - 2026-07-31

Four defects in Jira sync, every one of which **reported success while publishing something wrong**. They are grouped because that is the shared property, not the shared file: each prints `✅` and exits `0`, so none was findable by watching for failures. Falsified before shipping — the new test file fails 11/15 against the pre-fix code and passes 15/15 after.

### Fixed

- **A story's body did not reach Jira, and the sync said it did.** `STORY_SECTIONS` named `User Story`, but that heading is nearly extinct in practice: measured across 426 story documents, `## Story` appears 234 times, `## Story Statement` 161 and `## User Story` **7**. For ~98% of stories the section simply did not resolve, so the published description contained the acceptance criteria and nothing else — which reads as a thin story, not a broken sync. `extractBodySections` now accepts an **alias array** for a section (`["User Story", "Story", "Story Statement"]`), tries alternatives in order, and still emits the _canonical_ first name so switching between accepted spellings does not churn `hashBody` into a no-op PUT. When a section genuinely is missing, the warning now names every accepted spelling — telling a reader only "User Story not found" sends them to rename a heading that was already fine.
- **A description over Jira's limit failed the whole PUT, leaving the issue silently stale.** Above ~32,767 extracted characters Jira returns `CONTENT_LIMIT_EXCEEDED`; the update is rejected wholesale, so the card keeps its _previous_ description while the error names neither the size nor the cause. New `capDescriptionAdf()` trims to fit by dropping **whole top-level blocks** — never slicing one, since a half-emitted table is invalid ADF and rejected for a different and even less obvious reason — and announces the truncation twice: in the published description, so a Jira reader knows they are seeing part of it, and on stderr, so the operator knows it happened. Truncating quietly would have been the same defect class as the failure it replaces.
- **The changelog could be written into a document's YAML frontmatter.** Both the hand-written-changelog finder and the insert-point search scanned the whole file with `/^## /m`, so a frontmatter value that _quotes_ a heading name — a `description:` block scalar mentioning `## Change Log` — captured the insertion point. The changelog was then written inside the frontmatter, which still parsed as valid YAML, so nothing errored and the mangled value was published to Jira as part of that field. Both searches now start after the frontmatter block.
- **Every synced document came back prettier-dirty in a `singleQuote: true` repo.** `formatYamlScalar` hardcoded double quotes while writing frontmatter back, so the sync — an author of files the repo then formats — put every card it touched out of house style until someone reformatted it. Quote style now follows the consuming repo's Prettier config (`.prettierrc`, `.prettierrc.{json,yaml,yml}`, or the `prettier` key in `package.json`), defaulting to double quotes so a repo with no config sees no change. `JIRA_SYNC_QUOTE_STYLE=single|double` overrides detection. Single-quoted output escapes an embedded quote by doubling it, per YAML — a backslash is literal inside single quotes and would have corrupted the value.
- **`sync-jira-epic` deleted the only Parent PRD link that works outside Jira.** It rewrote the `**Parent PRD**:` line to hold just the Bitbucket URL, dropping any in-repo relative link — the one that resolves in an editor, on a checkout, in a diff. The rewritten line is still valid Markdown pointing at something real, which is why no check caught it. An existing relative link is now preserved and the Bitbucket URL appended beside it.

### Added

- `capDescriptionAdf()`, `adfTextLength()` and `JIRA_TEXT_LIMIT` exported from `shared/resources/jira-sync.js`; wired into all three sync skills.
- `shared/resources/tests/jira-sync-publishing-fidelity.test.mjs` — 15 tests. Four deliberately pass against the pre-fix code: they are the regression guards (normal changelog placement, no-frontmatter documents, the double-quote default, unquoted scalars) and would be worthless if they moved.

## [v0.31.1] - 2026-07-31

### Fixed

- **`documentation-standards-validator` told agents to write an emoji into frontmatter `status:`, and the resulting Jira transition silently did nothing.** Its epic frontmatter example shipped `status: 🔄 In Progress`, and a note beside the story schema asserted "emoji status is epics only" — both contradicting this repo's own [`document-status-lifecycle.md`](shared/resources/document-status-lifecycle.md), which is kebab-case for every document type. The failure was invisible rather than loud: an emoji value canonicalises to `🔄-in-progress`, matches no `sync-jira-*` transition candidate, and the transition is skipped with no error — the card stays in whatever state it was in while the sync reports success. The example is now `status: in-progress`, the note points at the lifecycle spec, and the Standard Status Icons block states outright that those icons are body prose only and never a frontmatter value.
- **`superseded` removed from the story `status` enum in `documentation-standards-validator`.** It was listed as a valid required-field value, but `develop-story` halts at Phase 0 on any status outside its own enum, which does not include it — so a story following this skill's advice became undevelopable. Use `cancelled`, or leave the story at `draft` and record the supersession in the Change Log.
- **CANCELLED and NONE are undecided CI states in `finalise`, not verdicts.** The CI gate bucketed `CANCELLED` with `FAILURE`. On a repo whose workflow sets `concurrency: cancel-in-progress`, every push cancels the previous run, so a rollup sampled in that window contains CANCELLED entries that say nothing about the code — treating them as red blocks acceptance on healthy work, the mirror of the bug this gate was written to prevent. `NONE` had the same shape: an empty rollup is the normal state in the seconds between a push and its run registering, but the gate concluded "no checks configured" from a single sample. Both now resolve by re-sampling before any conclusion is drawn; `FAILURE` still means failure.

### Removed

- **The "Runnable lint/census" section of `documentation-standards-validator`, and the linter invocation in `create-parallel-stories`.** Both ran `node docs/tasks/task.12.documentation-conventions-normalization-validator/scripts/lint-docs.mjs` — a consumer repo's task directory hardcoded into a vendored skill, so it could never have resolved anywhere except the one repo that happened to have a task 12. The missing file was the symptom; the portability violation was the bug. The skill still _defines_ the seven checks (status vocabulary, frontmatter completeness, Change Log header, FR-tags, registry⇔PRD parity, `estimated_stories` parity, stray `PROGRESS*.md`) — each consuming repo implements them as its own gates against its own layout and canon, which beats one linter guessing at everyone's doc roots. `create-parallel-stories` now describes the `estimated_stories` parity check in prose.

## [v0.31.0] - 2026-07-29

### Changed

- **Jira status transitions are now workflow-agnostic — they adapt to the board instead of assuming one vocabulary.** A local status no longer maps to a single hardcoded Jira status name; it resolves against an ordered list of candidates (`In Review` / `Code Review` / `Waiting for Review` / …) matched against the transitions the issue actually offers. Any board whose workflow used different words was previously having _every_ status change silently skipped while the sync still reported success. Resolution order is: already-in-a-candidate → `to.name` across all candidates → transition `name` (catching workflows that name the action, e.g. an `Implemented` transition leading to `Waiting for Review`) → for `accepted`/`cancelled` only, the single transition into the `done` category. Most projects can now delete their `jira.statusMap` entirely; `mapStatus()` still returns the primary candidate, so existing callers are unaffected.

  A statusCategory fallback for `new`/`indeterminate` was implemented and then **rejected**: dry-run against a real board showed it picking _wrong_ transitions — `ready-for-review` resolving to "In Progress", `in-progress` resolving to "Waiting for Review" — because those categories hold several unrelated states. It is restricted to terminal statuses, with a regression test pinning that.

### Added

- **Required transition fields are now satisfied from the transition's own schema.** Transitions are fetched with `expand=transitions.fields`, and a required `resolution` is filled from that transition's `allowedValues` — preferring `Done`/`Resolved`/`Fixed` for `accepted` and `Won't Do`/`Cancelled`/`Declined` for `cancelled`. Previously a workflow requiring a resolution on its Done transition returned a bare HTTP 400 that was swallowed as a warning, so issues silently never closed. Any _other_ required field is reported by name and the transition skipped rather than sent — a request the workflow has already declared incomplete cannot succeed. Overridable via `jira.doneResolution` / `jira.cancelledResolution` (or `JIRA_DONE_RESOLUTION` / `JIRA_CANCELLED_RESOLUTION`).
- **`--probe-workflow` on all three sync skills.** Read-only diagnostic printing the project's statuses per issue type, the live transitions from a sampled issue of each type, and exactly which transition each canonical local status would take and by which rule. Replaces guess-and-check when adopting a new board; transitions nothing.
- **`--fail-on-status-skip`.** Opt-in non-zero exit when a requested status change did not happen. Regardless of the flag, a skipped transition now prints an explicit end-of-run summary line naming the reason, the candidates tried, and the transitions available — previously the only signal was a warning buried mid-run, and all three sync scripts discarded `transitionToStatus`'s return value entirely.
- **`jira.statusMap` accepts ordered lists and a per-issue-type layer.** Values may be a scalar (as before), a flow sequence (`[A, B]`), or a block sequence; a nested `story:` / `task:` / `epic:` sub-map layers over the flat map, for projects running a different workflow per issue type (e.g. an Epic with only `Open`/`Done` beside a Story with a full review-and-test lane).

### Fixed

- **`transitionToStatus` no longer makes a network call when the issue is already in the target status** — the check now happens before fetching transitions, and considers every candidate rather than one name.
- **`finalise` no longer carries its own divergent transition prose.** It referenced neither `jira-transition-protocol.md` nor its MUST-NOT clauses, giving a third implementation of the same matching logic; it now defers to the protocol. The protocol itself, the develop-pipeline step candidate lists, and the tracker-state poller's done-check were all aligned with the library's resolution order.

## [v0.30.0] - 2026-07-29

### Added

- **`jira.defaultAssignee` in `skills-config.yaml` — assign every synced card without repeating an accountId in each document.** Read by all three sync skills; a document's frontmatter `assignee` still wins. Left unset in both places the field is **omitted entirely**, so an update leaves Jira's existing assignee untouched rather than clearing it — that distinction is why the resolver returns `""` rather than `null` for "send nothing". It lives in config rather than in the template because an accountId is specific to one Jira site and one person, so hardcoding one into a shared skill would make the template wrong for every other consumer. Overridable per-run with `JIRA_DEFAULT_ASSIGNEE`. Documented in `docs/reference/configuration.md` and scaffolded (commented) by `setup-consumer.sh`.

### Fixed

- **`assignee: TBD` shipped in the task template, and the sync passed it to Jira verbatim as an accountId.** Every task card created the intended way and then synced came back `HTTP 400` with nothing in the message naming the cause — the template and the tool disagreed, again, and the failure pointed nowhere. `create-task/scripts/lib.js` made it worse by listing `assignee` as a **required** answer and substituting it unvalidated; its own test asserted `assignee: platform-team`, a team name, which would have failed identically. Now: the template ships the key with a **blank** value and a comment stating it must be an accountId; `populateTaskTemplate` no longer requires it and only substitutes when one is supplied; and `resolveAssignee` refuses a placebo list (`TBD`, `TBA`, `none`, `unassigned`, `unset`, `todo`, `n/a`, `na`, `-`, `?`, case- and whitespace-insensitive) in **either** frontmatter or config, warning with the reason and the three ways to fix it instead of letting Jira reject it. A frontmatter placeholder falls through to the configured default rather than aborting. Two guard tests added: one asserts the shipped template value is blank, one asserts omitting the answer leaves the key present and empty.

## [v0.29.5] - 2026-07-29

> **Note added 2026-08-17.** This release also contains a whole-file Prettier reformat of `shared/resources/jira-sync.js` and `skills/sync-jira-epic/scripts/*.js` that is unrelated to the fixes below and was not declared at the time. The release commit (`ee12ab7`) carries **5,669 insertions**; roughly **40** of them are the functional change described here. The reformat came from a contributor's editor hook at a point when this repo had no formatter config of its own, so the style applied was not the project's. Nothing is broken by it — Prettier is deterministic and the suite was green — but the diff cannot be reviewed at a glance, and `git bisect` / `git log -L` over `jira-sync.js` hit a wall at this commit. Prettier was subsequently adopted as repo policy in v0.39.0, and the repo swept to match under task.59 — see the `Unreleased` entry at the top of this file. Issue: [#179](https://github.com/Gamaroff/agent-skills/issues/179).

### Fixed

- **Every task card created the intended way published a Jira description with no body, and nothing reported a problem.** `create-task`'s own template emits `## 1. Overview` … `## 11. Rollback Plan`, and `create-task/scripts/lib.js` requires those literal numbered strings (`countMandatorySections`, pinned by `tests/skill-protocol.test.js`). But `sectionRe` in `shared/resources/jira-sync.js` matched `## ${name}` only — no numbering — so `extractBodySections(task-template.md, TASK_SECTIONS)` returned **0 of 11**. Two subsystems in this repo disagreed about the heading contract, and the sync silently omitted every section it could not match: no warning, no non-zero exit, a `✅ Task updated` and a Jira issue containing Change Log, Source Documents and Metadata and nothing else. Found in a consumer repo where four consecutive cards had been synced that way; the two cards there that _did_ render were hand-deviations from the template, not the conforming ones. `sectionRe` now tolerates an optional `1.` / `1)` prefix and returns the **canonical** unnumbered name, so `hashBody` does not churn and no description is rewritten merely because a doc gained or lost numbering.
- **`sectionRe` was not anchored to line start, so a sub-heading could impersonate its parent section.** `## Foo` matched as a substring of `### Foo`, `#### Foo`, and of prose (`see ## Foo`). A document with `## 4. Scope` and a nested `### Scope` under it returned the _nested_ content as the whole section — verified before the fix. This was independent of the numbering bug but compounds with it, since tolerating numbering makes the two forms co-occur more often. Now anchored with `(?:^|\n)`, which still admits a section at position 0 of the body. `### Sub-headings` inside a section body remain part of it: the terminating lookahead matches `\n## ` and `\n# `, neither of which matches `\n### `.
- **An empty section swallowed the section after it.** The `\s*\n+` heading terminator consumed the blank line separating `## Overview` from an immediately following `## Motivation`, capturing Motivation's heading _and_ body as Overview's content — mislabelling one section and dropping the other. Tightened to consume the heading line only (`[ \t]*\n`); leading blank lines now fall inside the capture, which is harmless because callers `.trim()`.
- **The same pattern was inlined in two more places and did not move when the canonical one was fixed.** `sync-jira-epic`'s `extractStoriesTable` now calls the shared `sectionRe`. `jira-epic-creator`'s copy is standalone (requiring the shared module would vendor the whole Jira client into a skill that does not use it) so it stays inline, but is corrected in step and carries a pointer to the canonical comment. That third copy additionally required exactly `\n\n` after the heading, so a single newline before the table silently yielded no stories at all.

### Added

- **`extractBodySections` warns about sections it could not find**, given an optional `output` handle. This is the deeper fix: silence is why the mismatch above survived across 28 cards. Two messages — a plain "not found, omitted" list when _some_ sections resolve, and a louder "the Jira description will have no body" naming every expected heading when _none_ do, because all-missing is a contract mismatch rather than an incomplete document. Wired into `buildDescriptionAdf` in all three sync skills and deliberately **not** into `hashBody`, which extracts from the same body in the same run and would double-warn; routed through `output.warn` so `--json` output stays parseable.
- **`shared/resources/tests/jira-sync-sections.test.mjs`** — the first test file for `jira-sync.js`, which previously had none. The load-bearing case feeds the **real** `create-task` template through the **real** section list and asserts all 11 resolve; it fails against the pre-fix code. Every pre-existing test used hand-written unnumbered fixtures, which is exactly why none of them caught this — at least one test must stay wired to real artifacts. Also pins the line anchoring, the empty-section case, exact name matching (`Testing` must not match `Testing Strategy`), metacharacter escaping, the absence of the `m` flag (with it, the lookahead's `$` would mean end-of-line and truncate every section to one line), and the warning behaviour. `skills/sync-jira-task/tests/sync-jira-task.test.js` gains the warning assertion its existing "omits sections with no body match" case lacked — that test asserted the empty document and stopped, encoding the silence.

## [v0.29.4] - 2026-07-28

### Fixed

- **`finalise`'s CI gate accepted work while CI was still running — a _pending_ rollup was computed as `SUCCESS`.** The gate's decision table was already correct (`PENDING` and `FAILURE` both block; only `SUCCESS` passes) and the surrounding prose already warned against exactly this failure, but the jq feeding it could never _produce_ `PENDING` for a GitHub Actions job. The query normalised nodes with `.conclusion // .state`, and while a `CheckRun` is in flight GitHub returns `conclusion: ""` — an **empty string**, not `null`. jq's `//` only falls through on `null`/`false`, so `""` was taken as a real value, matched none of the `PENDING` tokens, and dropped to `else "SUCCESS"`. A `portal-e2e` job that had not started yet therefore read as green, and `/finalise` could mark a story `accepted` on CI that later failed. Verified live against a queued job, then reproduced in isolation: `{"status":"IN_PROGRESS","conclusion":""}` returned `SUCCESS` before the fix and `PENDING` after. The rollup mixes two node types with different field sets (`CheckRun` has `.status`/`.conclusion`; `StatusContext` has only `.state`), so the query now discriminates on `.status` — a `CheckRun` is only decided at `COMPLETED` — and treats an empty normalised value as `PENDING` rather than green. `SKIPPED`/`NEUTRAL` still count as passing (a `paths:`-filtered job is not a failure), and `FAILURE` still wins over a concurrent `PENDING`. Adds a standing note that any future change to this jq must be tested against a running check, since a gate whose logic is right but whose input is mis-parsed is worse than no gate — it reports success.

## [v0.29.3] - 2026-07-27

### Added

- **Runbook tutorial wrappers (epic 3) — "Before you start" anchors, satellite callouts, and a first-time-errors section.** The runbooks were written as reference material and read as such: correct, dense, and hostile to anyone arriving without the shape of the pipeline already in their head. `story-development.md` and `task-development.md` now open with a **Before you start** block that says plainly what the page assumes, points first-timers at the 60-minute quickstart instead, lists the three standards worth skimming (file-naming, status-lifecycle, epic-registry), and — most useful when someone has landed in the wrong place — enumerates the conditions under which a _different_ runbook is the right one, with the decision tree as the fallback. The four satellite runbooks (`bug-fix`, `hotfix`, `change-management`, `create-parallel-stories`) get the short form of the same callout, so no runbook is now an entry point without saying so.
- **`docs/runbooks/{story,task}-development.md` gain a "Common first-time errors" section** — five friction events **actually hit** during this PRD's dogfood run of epics 1–3, not a hypothetical list. Each entry is written in symptom-first order (`You see:` / `Cause:` / `Fix:`) so it is greppable from the error text a reader is staring at: the `PIPELINE-PAUSED` compaction banner, a Phase-0 base prompt with no `develop` option (repo initialised from `main` without one), a stale `develop-pipeline.lock` blocking a fresh run, Step 4 marked done with an empty PR URL after an interrupt, and `/finalise` flagging a missing CHANGELOG entry on work `/develop` judged docs-only. Every entry carries a `_Provenance:_` line naming the implementation report it was observed in, so each claim is traceable to the run that produced it rather than to someone's recollection.
- **`docs/reference/configuration.md` documents Claude Code hooks and environment variables** — the `.claude/settings.json` hook surface, the Jira / Bitbucket / GitHub environment variables, and the platform resolution order that decides between them.
- **`.env.example`** — a copy-and-fill template for the environment variables above, annotated with which are required versus optional and _why_ each optional one exists (`JIRA_BOARD_ID` for Scrum backlog placement only; the `JIRA_EPIC_LINK_FIELD` / `JIRA_EPIC_NAME_FIELD` overrides for classic projects only; `BITBUCKET_REPO_URL` when remote auto-detection needs overriding). GitHub is deliberately the odd one out — it authenticates through `gh auth login` rather than a variable, with `GH_TOKEN` documented as the CI-only path where interactive login is unavailable.

## [v0.29.2] - 2026-07-27

### Fixed

- **`develop-next` can now merge on Bitbucket — Step 3 was GitHub-only, making the skill inoperable on Bitbucket repos.** All four hosting calls (`gh pr merge`, `gh pr view --json headRefOid`, `gh pr checks`, and the Step 1 already-done `gh pr list`) were unconditional `gh` invocations with no platform detection, unlike `create-pr`/`qa-fix`/`create-issue` which already branch on `resolve-platform.sh`. `gh` cannot address a Bitbucket remote at all (`gh repo view` fails with _"none of the git remotes … point to a known GitHub host"_), so this was not a graceful degrade: the loop would select an item, run its full pipeline, open the PR — then halt at the merge, defeating one of the three manual gaps `develop-next` exists to close, and leaving a run-state file mid-flight on every item. Step 0 now resolves `VCS` once via the shared resolver (auto-bundled into `references/`) and Steps 1 and 3 branch on it; the GitHub path is byte-identical to before.
- **`mergeStrategy` is translated for Bitbucket rather than passed through.** The config key is documented in `gh` vocabulary (`merge`/`squash`/`rebase`) but Bitbucket's `merge_strategy` accepts a **non-overlapping** set (`merge_commit`/`squash`/`fast_forward`), so the default value `merge` is rejected outright by the API. Step 3 maps `merge → merge_commit` and `rebase → fast_forward`, and `--delete-branch` → `close_source_branch: true`. Consumers keep writing `gh` names in `skills-config.yaml`; unknown values now HALT rather than reaching the API.
- **Bitbucket CI checks are best-effort, and auth is never preflighted against `/2.0/user`.** Reading commit statuses requires the app password's `read:pipeline` scope, which PR-scoped credentials commonly lack; a `403 "credentials lack one or more required privilege scopes"` is now logged and stepped past instead of failing the merge of an otherwise-green PR (`qualityGateCommand` still runs unconditionally, on both platforms, and remains the real gate). An empty `values[]` means _no CI reported_, not _CI failed_. Relatedly, `GET /2.0/user` is explicitly rejected as a credential preflight — it needs `read:user` and returns 403 while PR and repository calls succeed, so it produces a false negative that would block every run.
- **`select-next.mjs` resolves both sides of its direct-invocation guard through `realpath`.** Consumer projects symlink `.claude/skills` -> `.agents/skills`, so `process.argv[1]` arrives symlinked while `import.meta.url` is already real; comparing them raw makes the guard false, `main()` never runs, and the CLI exits 0 with no output. The failure is silent and _misreads as a verdict_ — `develop-next` Step 1 sees no JSON and the loop does nothing, rather than reporting an error. This is the same bug fixed in `schedule.mjs` in v0.29.0, whose changelog recorded `select-next.mjs` as knowingly still carrying it; both guards now match and `schedule.mjs`'s cross-reference comment is updated so it no longer claims otherwise. Reproduced against a real symlinked layout (0 JSON objects emitted pre-fix, 1 post-fix) and pinned by a unit test that creates an actual symlink and invokes through it — verified to fail against the pre-fix guard.
- **Portable `sed` in every git-remote parser — the existing form is rejected outright by BSD `sed` (macOS default).** `s|.*bitbucket\.org[:/]([^/]+/[^/]+?)(\.git)?$|\1|` uses `+?`, a GNU extension; BSD `sed` exits with _"RE error: repetition-operator operand invalid"_ on **every** input, so `BB_PATH`/`REPO_SLUG` come back empty and each subsequent API call is built against a malformed URL. Replaced with a two-pass strip (`s|.*host[:/]||; s|\.git$||`), verified equivalent across SSH, HTTPS and `.git`-less remotes. Fixes 5 call sites across `create-pr` (2), `create-issue` (2) and `qa-fix` (1) in addition to the new `develop-next` code.

### Changed

- **`develop-next`'s protocol suite grew by 4 checks** pinning the above: that every `gh` call site has a Bitbucket counterpart, that `mergeStrategy` is translated rather than forwarded, that `/2.0/user` is never used as a preflight, and that no BSD-incompatible lazy quantifier survives. The last two scan **executable content only** — fenced `bash`/`sh` blocks with shell comments stripped — because the prose deliberately names both anti-patterns in order to warn against them, and a whole-document match fired on the warnings themselves. All 4 verified to fail against the pre-fix SKILL.md.

## [v0.29.1] - 2026-07-27

### Fixed

- **`finalise` granted acceptance without ever looking at CI.** It verified the PR _review_ decision (`pr_review_decision == APPROVED`) and stopped there — grepping the skill for `gh pr checks` or `statusCheckRollup` returned nothing — so an approved-but-red or approved-but-still-running PR passed the gate either way. Observed live: a task was marked `accepted` while its Playwright lane was still `queued`; the job then failed and the acceptance had to be withdrawn by hand. **Approval is a human judgement about the diff; the rollup is a machine result about the code**, and the skill was reading only the first. Adds a CI column to the decision matrix and a resolver that maps the rollup to `SUCCESS` / `FAILURE` / `PENDING` / `NONE` / `UNKNOWN`, with the raw per-job conclusions recorded in the DoD running summary so the decision stays auditable. Only `SUCCESS` accepts. `PENDING` is explicitly non-acceptance — _waiting is the correct action, assuming is not_ — and `UNKNOWN` (a failed query) degrades to `PENDING` rather than to success, so the resolver cannot fail open. `NONE` is recorded in the DoD summary as _unverified by CI_ instead of being silently rounded up. A green rollup on an ancestor commit is likewise called out as evidence about _that_ commit.
- **`finalise` treated a previous run's acceptance banner as this run's evidence.** A reopened story/task still carries its old `## Definition of Done - PASSED ✅` / `**Status:** ACCEPTED` section verbatim in the body, and this skill reads those sections — so unless they were explicitly discounted the prior verdict was inherited wholesale. In the observed case run 1 passed 7/7, the task was reopened the same day with an eighth criterion, and the stale banner was still in the body: inheriting it would have declared 7/7 complete against a bar that now had 8 items, where the eighth was the entire reason for the reopen. `finalise` now counts prior acceptance blocks, treats every one of them as **superseded** when the document's `status:` is no longer `accepted`, re-verifies each criterion against the code, flags an unmarked stale banner as a finding in its own right (it is a trap for the next reader and the next run), and always scopes its verdict to a new `dod.{N}` file rather than editing a previous run's summary.
- **`qa-task` skipped re-review on a gate that had gone stale.** The skip branch keyed only on the _content_ of the last gate — `PASS` with an empty `top_issues` — and never on whether that gate still described the current state. A reopened task carries its old `PASS` forward, so the one situation most in need of QA (work accepted and later found wanting) was precisely the one that skipped it; in the observed case the stale gate would have short-circuited the re-review that then found seven further defects. Skip now additionally requires that no source commit has landed since the gate was written, that the task document has not been edited since (`updated:` comparison), and that its status has not moved backwards from `accepted`. Any of those failing forces a re-review with the reason named in the message. **A green gate is a statement about a commit, not a property of the task.**

## [v0.29.0] - 2026-07-26

### Added

- **`develop-batch` gains a capacity-aware rolling scheduler (`scripts/schedule.mjs`)** — placement and admission move out of operator improvisation and into deterministic code. Previously the skill had **no routing seam at all**: the Step 2 dispatch directive carried exactly two placeholders (`<dir>`, `<baseBranch>`), so on a multi-machine setup _which host ran which suite_ had to be hand-injected into every sub-agent prompt; Step 2 was wave-barriered, so a freed lane sat idle until its slowest sibling finished; and `maxParallel` was read as a global cap by the skill while at least one consumer's config described it as a per-host cap. New optional `developBatch.resources` declares named execution resources (`name`, `capacity`, `testCommand`, optional `env` and `probe`), with `maxParallel` now unambiguously the **global** ceiling and `capacity` the per-resource one (`min(maxParallel, sum(capacity))` when both are set). `schedule.mjs plan` returns `{admit[], hold[], inflight, globalCap}`; `resources` and `probe` are diagnostics. Placement filters to resources under static capacity, under probe-effective capacity and not saturated, then spreads by utilisation ratio with declaration order as the tiebreak. **Zero-config projects are byte-identical to before** — no `resources` yields one implicit resource at `maxParallel` and the four new directive paragraphs are omitted entirely. Exports 8 pure functions with 41 unit tests (`evals/develop-batch/unit/schedule.test.mjs`); `select-next.mjs` is deliberately untouched, since selection answers _what can run together_ and scheduling answers _where and when_.
- **Capacity probes, with safety properties chosen so enabling one cannot hurt.** A probe is any shell command (`probe.command`, so `curl … | jq -e` suffices and no query-language interpreter enters this repo): exit 0 = available, exit 0 with `{"freeSlots": N}` = effective capacity `min(capacity, inflight + N)`, non-zero = saturated with the first stdout line logged as the reason, timeout/spawn-failure = **treated as available and flagged degraded**. Three invariants: a probe can only ever _subtract_ capacity (static `capacity` stays the primary guard, so a probe bug slows a batch but can never overload a host); a flaky probe can never stall a batch; and placement happens **once, at admission** — no preemption, no migration — with a settle window (default = `intervalSec`) so three items cannot pile onto a "load 0.5" host in three seconds before the load average reacts.
- **`developBatch.worktreeSeedPaths`** — gitignored files copied from the main tree into each fresh worktree. A `git worktree add` carries none, and a missing runner config typically degrades _silently_ (falling back to a local run) rather than failing, so a batch item can report green having never touched the machine it was assigned.
- **Interrupted is now distinct from HALTed** (`classifyStop`, `developBatch.maxResumeAttempts`, default 2). A pipeline that stopped citing an _external_ directive — plan mode, a permission denial, context compaction, a user interrupt, a tool outage — is re-dispatched and **re-placed** (not pinned to its old resource, since the point is that a different one may now be idle); a pipeline that failed **its own gate** (review NO-GO, develop stall, 5 QA cycles, qa-fix no-op, DoD gaps, rebase/merge conflict) is never re-dispatched. Ambiguous text with no live `develop-pipeline.lock` **fails safe to `halt`**: wrongly halting costs one manual resume, wrongly resuming can re-run a pipeline that had already decided to stop. Exhausting the budget yields `haltKind: "interrupted-exhausted"`. Step 0 also gains an explicit **"do not run this skill in plan mode"** preflight — plan mode forbids writes, so it stops every dispatched pipeline at once.
- **Step 5.5 — immediate re-batch**, admitting rows the just-completed merges unblocked, gated by `shouldRebatch` on three guards: the previous batch must have ticked ≥1 roadmap row (the real anti-spin guard, making progress monotonic against the roadmap), the new `batch[]` id set must differ from the last, and `developBatch.maxRebatches` (default 3) must not be reached. Mid-Step-2 top-up of hard-`excluded[]` rows is explicitly refused as unsafe: while a conflicting PR is open but unmerged, a newly-admitted item branches from a base that lacks it and is guaranteed to collide at merge.
- **`references/execution-resources.md`** — the resource model, probe contract, rolling-admission loop, and a _rejected alternatives_ section recording why rolling merges, capacity-aware selection, an HTTP probe type with a selector DSL, preemption, and a state `status` enum were all declined.

### Fixed

- **`schedule.mjs` resolves both sides of its direct-invocation guard through `realpath`.** Consumer projects symlink `.claude/skills` → `.agents/skills`; comparing a symlinked `process.argv[1]` against a realpath'd `import.meta.url` makes the CLI silently no-op (exit 0, no output). `select-next.mjs` still has this bug and is unchanged here.

### Changed

- **`develop-batch`'s protocol suite grew to 30 checks**, pinning the rolling loop (the old "in waves of that size" language must be gone), the background-dispatch mandate and its degraded fallback, the new directive paragraphs, the v2 state schema (and the absence of the ad-hoc `wave`/`lane` fields), the deferred-merge precondition, and Step 5.5. The banned-consumer-facts list now also rejects literal IP addresses, consumer runner-script names and host nicknames, and covers the new reference doc — it immediately caught real leaks in this change's own worked examples.

## [v0.28.0] - 2026-07-23

### Added

- **`develop-batch` skill** — parallel roadmap orchestrator, the fan-out sibling of `develop-next` (which builds one item at a time). Selects the maximal set of unblocked, **write-disjoint** roadmap items (via `select-next.mjs --batch`), fans each into its own git worktree, runs their `/develop-story` or `/develop-task` pipelines concurrently and fully autonomously, then merges the green PRs **serially** — rebasing each on the new base tip — and ticks the roadmap + Change Log per item. Develop in parallel, merge serially. Crash-safe via a batch run-state file (`.claude/state/develop-batch.state.json`), so re-running resumes where the last run stopped and a crash between any item's merge and tick can never re-select or re-dispatch it. Stops at an empty frontier, manual/blocked rows, planning gaps, or any pipeline HALT. Invoke with `/develop-batch`, `/develop-batch --dry-run` (read-only batch preview — fetch only, no worktrees/state), or wrap in `/loop /develop-batch` for continuous runs. Adds one batch-only config key `developBatch.maxParallel` (default `4`, waves beyond it) and otherwise reuses every `developNext.*` key (roadmap, base branch, merge gate, strategy) so single-item and batch runs never diverge. `create-branch` gains a linked-worktree-safe exception (branches from the base ref without checking it out). Ships a protocol test suite (`evals/develop-batch/`).
- **`develop-batch` warns when the `--batch` selector co-schedules multiple un-annotated `touches:` rows, and can defer them.** A roadmap row with no `touches:` field defaults to `+own` (assumed to share no resource) and never hard-conflicts, so several un-annotated rows could be fanned out in parallel on the silent assumption that they are write-disjoint — an authoring failure mode. The selector now preserves whether the field was written at all (an explicit `touches: +own`/`-` is a deliberate "no shared resource" declaration; an absent field is a forgotten annotation), emits a `lint.warnings` line plus a structured `unannotated[]` when ≥2 field-less rows land in the same batch, and — under the new opt-in `developBatch.requireTouches` config key (default `false`, non-breaking) or the `select-next.mjs --require-touches` flag — defers all but one un-annotated row per batch so an unverified write footprint can never over-parallelize. A lone un-annotated row stays silent (not a co-scheduling risk); a deliberate `+own` is never flagged. 5 new selector unit tests and a protocol assertion.

## [v0.27.0] - 2026-07-23

### Added

- **`develop-next` gains a `--batch` parallel-worktree planning mode.** `node .agents/skills/develop-next/scripts/select-next.mjs --batch` returns the maximal set of roadmap rows that are both dependency-ready (the exact predicate single-item selection uses) **and** write-disjoint, for fanning work out across git worktrees. It's a planning aid orthogonal to selection — selection answers "what's next", batch answers "what can N agents safely do at once" — and is advisory only: it emits a plan (`batch[]`, `excluded[]` hard conflicts, `softOverlaps[]` accepted rebase points, `skippedPhases[]`, and `git worktree add … develop` commands) and runs nothing. Reads a new optional `touches:` write-footprint field on roadmap rows (comma-separated resource tags, each `!` hard/exclusive or `~`/unmarked soft/additive; `+own`/`-` = no shared resource), terminated by `·` so it never disturbs the `deps:`/`gate:`/`flag:` captures beside it. Two rows hard-conflict when they share a tag either side marks `!`; soft overlaps are allowed and surfaced. Phase discipline is relaxed for planning — batch advances past a phase whose ready frontier is empty (recording it) rather than STOPping like the autonomous loop. Single-item selection is unchanged (pinned by a parity test). Documented in `references/roadmap-selection.md` §Parallel batch, with 6 new unit tests (suite 12).

### Added

- **`shared/resources/generate-prd-epic-index.mjs`** — the epic-creating skills now emit and refresh a PRD→epic index automatically, so a consumer's `docs:epic-index:check` never fails in normal flow. The generator injects a marker-delimited `## Epics` table (`<!-- epics-index-start --> … <!-- epics-index-end -->`) into each sharded sub-PRD (`prd.<feature>.md`), linking down to its child epic files with each epic's status — closing the PRD↔epic loop (the reverse `prd_source` link already existed). Promoted verbatim from the `rebirth-wallet` consumer copy (byte-for-byte output preserved — same markers, table header, auto-generated line, H1 placement, numeric sort) with two generalizations: the PRD root is no longer hardcoded (resolves `--prd-root` → `prd.prdShardedLocation` in `skills-config.yaml` → default `docs/prd`), and a new `--strict` flag turns a canonical epic file missing `epic_number` into a hard error instead of a silent skip. Keeps `--check` (CI drift gate) and `*.review.*.md` exclusion. Dependency-free (Node stdlib only). Covered by a new `shared/resources/tests/generate-prd-epic-index.test.mjs` suite (idempotency, review exclusion, relative-link shape, `--check` exit codes, `--strict`, and PRD-root resolution) wired into `npm test`.
- **`create-epics-from-shards`, `create-epic`, and `sync-jira-epic` regenerate the PRD epic index** after they write/update epics and the epic-registry. New final step in each runs the vendored `scripts/generate-prd-epic-index.mjs` (falling back to the skill's bundled `references/` copy), then stages the changed `prd.*.md` in the same commit. `sync-jira-epic` runs it post-sync so a status transition is reflected in the index.

### Changed

- **`create-epics-from-shards` now writes `epic_number` into new epic frontmatter.** It previously embedded the number only in the `title`/filename, so the index generator (which keys off `epic_number`) would silently skip those epics — the exact gap `--strict` now guards. Aligns with the required-field schema in `docs/standards/epic-documents.md` and with `create-epic` (which already wrote it).
- **The bundler/packager understand `.mjs`.** `bundle_skill.py` maps `.mjs` to the `//` auto-generated header comment and inserts it after a `#!/usr/bin/env node` shebang; `REFS_REF_RE` now discovers already-bundled `references/*.mjs` on re-runs. `package_skill.py` already zips `.mjs` verbatim.
- **`setup-consumer.sh` vendors the generator to the consumer's canonical `scripts/generate-prd-epic-index.mjs`** on install and `--update`, sourced from the release's `shared/resources/`, so the CI script and the skills' logic are one vendor-managed file. **Consumer note:** this file is now vendor-managed — do not hand-edit it downstream (it is currently hand-authored in `rebirth-wallet`); change it in agent-skills and re-run `--update`.

## [v0.25.0] - 2026-07-21

### Added

- **`review-bug` skill** — bug-report review, the bug-side sibling of `review-story`/`review-task`. Dual-mode (interactive default + `--validate` GO/NO-GO with a 1–10 fix-readiness score). Checks template/frontmatter compliance, reproducibility _from the report_, severity/priority correctness, and mode/linkage; runs two read-only pre-pass Explore scans — a **duplicate scan** (sibling bugs + `bug-registry`) and an **already-fixed/stale scan** of the root-cause area. Emits READY TO FIX / NEEDS DETAIL / DUPLICATE / STALE. Never mutates the bug lifecycle `status`; may edit the report to add missing detail. Slots into `develop-bug` as its Step 2 gate (validate-and-apply). Handles story / task / general bugs.
- **`develop-bug` skill** — end-to-end bug-fix lifecycle orchestrator. Takes an existing bug report (story / task / general mode) and runs it from open to a closed, verified, documented fix: create-branch → reproduce & triage → investigate & fix → create-pr → verify & fix loop (bounded, up to 5 cycles) → finalise & close → commit-changes. Researches the root cause, implements the fix plus a regression test, and writes the fix record (Investigation, Fix Implementation, QA Verification, and the `## Resolution Summary` that closes the bug) back into the bug file. Supports both bugfix (off `develop`) and production-hotfix (off `main`) branch models. Reuses the shared develop-pipeline hooks / lock / resume / autonomous-defaults infrastructure with bug-specific step docs. Fills the gap between `create-bug-report` (creates the file) and `qa-fix` (interim fix record, stops at `ready-for-qa`). Includes a docs contract test suite wired into `npm test`.

### Changed

- **`develop-bug` Step 2 is now `/review-bug`** (validate-and-apply), replacing the previous bespoke "reproduce & triage" step — full symmetry with `develop-story`/`develop-task` Step 2. The actual reproduce folds into Step 3 (investigate & fix). The pipeline now HALTs on a duplicate, already-fixed, or under-specified bug before any fix work.
- **`review-pipeline-step-0a-branch-setup.md`** gains a `review-bug` variant (validate-mode short-circuit, bug-branch auto-skip, base default `develop`) — additive; review-story/task/epic behaviour unchanged.
- **`develop-pipeline-install-hooks.sh`** now also discovers `develop-bug` hook script dirs; **`develop-pipeline-on-stop.sh`** gains a `develop-bug` arm with its own step-name map (Step 2 = REVIEW BUG) — additive, story/task behaviour unchanged.
- Cross-linked `review-bug` + `develop-bug` from `create-bug-report`, `qa-fix`, `docs/standards/bug-documents.md`, and `docs/operations/workflows.md` (Bug pipeline: `create-bug-report → review-bug → develop-bug`).

## [v0.24.0] - 2026-07-21

### Added

- **`create-bug-report` gains a third mode for general (ownerless) bugs** — cross-cutting sweep bugs with no single story or task owner. General bugs live in `docs/bugs/bug.{N}.{name}/` with global, never-reused numbering allocated from `docs/bugs/bug-registry.md` (bootstrapped on first use), mirroring the task-registry mechanics. The skill now opens with a 3-mode type decision (story / task / general). The previously-duplicated inline bug template is consolidated into a single bundled `assets/bug-report-template.md` (now carrying OKF `type: bug` frontmatter), shared across all three modes, and the dangling `docs/templates/bug-report-template.md` reference is removed. New schema and rules docs land at `docs/standards/bug-documents.md` and `docs/standards/bug-registry.md`, with a Bug Registry TL;DR added to `AGENTS.md` and the `file-naming.md` core-document table.

### Changed

- **Story development switched from an epic-integration-branch model to flat Gitflow feature branches.** `develop-story` previously cut a long-lived `feature/epic.{n}.{name}` branch from `develop` (Step 1a `create-epic-branch`), branched each story off _that_, targeted story PRs at it, and left `develop-next` to promote the epic branch to `develop` only once every story in the epic was accepted. Long-lived integration branches drift from `develop`, defer integration (the one thing CI exists to force), and end in a big-bang merge — the less-recommended pattern. Story branches are now cut from `develop` and PR back to `develop`, short-lived and integrated continuously; epics remain an organisational construct (Jira/docs) and are never a git branch. Concretely: Step 1a is gone (Step 1 is just `create-story-branch`); Phase 0d asks the same two questions as `develop-task` (Q1 branch base, Q2 PR target, both defaulting to `develop`, both overridable — e.g. `main` for a hotfix story) rather than an epic-branch creation/confirmation prompt; Step 4 targets the resolved Q2 base. `develop-next` drops the epic-completion check, the epic→`develop` promotion, and the "epic boundary" stop — story PRs merge straight to the base branch and the loop runs continuously across epics (`select-next.mjs` loses its now-dead `--epic-status`/`epicStatus` surface; `T`-row exclusion from epic sections is retained for selection). The review pipeline (`review-story`, `review-epic`, `review-task`) is flattened the same way: `review-story` branches a story feature branch from `develop` with no epic-branch resolution; `review-epic` still creates a `feature/epic.{n}.{name}` branch, now framed explicitly as an ordinary epic-**document** feature branch (from `develop`, PR to `develop`), not an integration branch. `create-branch`'s Gitflow reference and every affected SKILL.md/README were updated to match, and the eval protocol/unit tests + scenario fixtures were rewritten to pin the flat contract (story branch base = `develop`, PR target = `develop`, no `create-epic-branch` step). **Consumer note:** in-flight epics that already have a `feature/epic.*` integration branch should be merged to `develop` manually on next release; new stories will branch from `develop` regardless.

### Fixed

- **The pre-commit hook rewrote your commit, sweeping in bundled copies whose source the commit did not carry:** it ran `git add skills/*/references/` unconditionally, staging every pending bundle change. Two failures followed, both silent, and both biting exactly when work is split into logical commits. First, a commit touching any `SKILL.md` absorbed unrelated bundled copies. Second and worse, `npm run bundle` regenerates from the **working tree** while a commit carries the **index**, so the blanket add could stage bundles built from `shared/resources/` edits deliberately left unstaged — producing commits whose bundled copies had no corresponding source at all. Hit while committing the v0.23.2 lite-mode fix: a naming-conventions-only commit absorbed four step-0 bundles built from unstaged shared source, and had to be reset and reordered. The hook now snapshots the dirty set under `skills/*/references/` before and after bundling and stages only the difference — what that run produced. The normal flow (edit a shared resource, stage it, commit) is unchanged and still auto-stages the bundles it generates; pre-existing drift is left alone and reported rather than swept in; and if bundling changes `references/` while a shared source has unstaged edits, the hook now **fails** rather than commit copies embedding source the commit does not include. (The complete fix for that last case is bundling from the index via `git stash --keep-index`; rejected because stashing inside hooks is fragile — an aborted commit can strand work in a stash.) One subtlety is called out in the hook itself: `REFS_PATHSPEC='skills/*/references/*'` needs its trailing `*`, because as a _git pathspec_ `skills/*/references/` matches nothing — unlike the _shell_ glob the old `git add` relied on, which the shell expanded to real directories first. Getting it wrong makes every set silently empty, so the hook stages nothing and source lands without its bundles — the same drift inverted. Verified against all three cases: pre-existing drift left unstaged with only the intended file committed; normal flow auto-staging source plus all bundled copies; unstaged shared source exiting 1 with an actionable message.

## [v0.23.2] - 2026-07-16

### Fixed

- **Phase-0 lite-mode detection instructed every consumer to run a CLI that has never existed, then told it not to use the only path that worked:** `develop-pipeline-step-0-resolve-and-prepare.md` ordered Agent 3 to `npm run lite-mode` — "do NOT re-evaluate the FR3/FR17 conditions in prose" — claiming the CLI wrapped "production parsers" (`parseLiteModeInputs` / `decideLiteMode` / `parseSuccessCriteria`) for a byte-identical decision. No such CLI, npm script, or parser exists in this repo or in its history; the entire subsystem was fabricated by v0.13.0's `607380a`, which cited `[task.16/M3]` for authority (task.16 is `review-story-prepass-subagent` and mentions none of it). Every `/develop-story`, `/develop-task`, `/qa-story`, `/qa-task` run in every consumer since has failed the command and taken the documented fallback — prose evaluation, the exact thing the instruction forbade — so the docs asserted a rigour the shipped artifact could never deliver, and implementation reports inherited the claim. This was **not** a bundling miss: there was nothing to bundle. Prose evaluation is now the documented primary path, framed as normal rather than degraded, with the extraction rule for each input stated (`risk_level` absent ⇒ `"absent"`, never inferred from tone; an arguable module boundary ⇒ `single_module: false`, since `standard` is the safe default and lite mode shortens QA). Agent 3 no longer returns `pipeline_mode` at all — the Aggregation block already recomputed `PIPELINE_MODE` from the three booleans as defence-in-depth, and no other step consumed the field, so removing it deletes the drift surface rather than detecting it. Resolves the contradiction with `develop-pipeline-lite-mode.md`, the canonical contract, which always said the mode is decided "after reading the document" and never mentioned a CLI.
- **`develop-story` / `develop-task` SKILL.md documented a Mastra execution surface that does not exist:** the "Execution Surfaces" section described a `developStoryWorkflow` / `developTaskWorkflow` at `src/mastra/pipelines/`, a factory at `create-develop-pipeline.ts`, four named `state.approvalGates`, and a table of halt-time behaviour differences readers were warned "do not assume parity" about. `src/mastra` has never existed in this repo's history — same fabricating commit as the lite-mode CLI. Section removed from both skills.

- **`qa-story` / `qa-task` shipped a step-0 doc pointing at `develop-pipeline-autonomous-defaults.md`, which was never bundled into either skill:** found by sweeping the live shipping surface after the lite-mode fix. This is a genuine instance of the defect class the lite-mode report _hypothesised_ — a referenced file that exists at source but never reaches consumers. Root cause is a bundler blind spot worth knowing about: `bundle_skill.py` detects dependencies **only** via the literal `shared/resources/X` string, so a shared doc referred to by its **post-bundle** name (`references/X.md`) is silently un-declared. `develop-story`/`develop-task` received the file only by accident — they also bundle `step-2-review.md`, which happens to cite the `shared/resources/` form — while `qa-story`/`qa-task`, which don't bundle step-2, got nothing. Fixed by writing all five such refs (across step-0, step-3-develop-loop, and autonomous-defaults itself) in the `shared/resources/` form: the bundler copies the file **and** rewrites the ref back to `references/X`, so bundled output is byte-for-byte unchanged (the four step-0 copies keep md5 `6602de0f…`) while the dependency becomes visible. Only rewrote refs whose target actually exists in `shared/resources/`, so the pass can't invent a dependency.
- **Four skills pointed at `docs/standards/naming-conventions.md`, which has never existed in this repo:** the file is `docs/standards/file-naming.md`. Worst in `enforce-standards`, whose protocol opens _"Read `docs/standards/naming-conventions.md` to refresh on naming rules"_ — so the skill named for enforcing naming conventions silently proceeded without them. Also cited by `create-bug-report` (×2), `review-epic`, and `review-prd`. Predates the fabricated-CLI commits (2026-05-11 or earlier); same failure shape — prose pointing at something that was never there, failing silently.

### Added

- **Bundle-time guard against instructing consumers to run what we don't ship** (`tests/executable-instructions.test.js`, in the existing `tests/*.test.js` CI glob): every interpreter invocation in skill prose (`node x.ts`, `bash references/y.sh`) must resolve to a real file, and every `npm run X` must be in our `package.json` or explicitly classified in `CONSUMER_PROVIDED_NPM_SCRIPTS` — making the ours-vs-theirs call a deliberate act rather than an omission. Deliberately narrow, because a guard that cries wolf gets disabled: it targets imperative invocations only, never paths that prose merely _describes_. Ambiguity is resolved structurally — a bare `scripts/x.sh` is ours when the owning skill ships a `scripts/` dir (`create-skill`) and the consumer's when it doesn't (`deploy-remote`) — and bare filenames, absolute paths, and `{placeholder}` forms are skipped as unjudgeable. Verified by construction: it flagged the four stale lite-mode bundles and nothing else before the fix, and is green after.
- **The same guard covers doc references**, since a doc a skill is told to _read_ is as load-bearing as a script it is told to run, and an unreadable one fails just as silently. Every `references/X.md` must resolve within its skill, and every `docs/{standards,reference,operations,contributing,runbooks}/X.md` must exist. In `shared/resources/`, a `references/X.md` ref naming a real shared doc is itself the failure — that spelling is invisible to the bundler — and the message says to write `shared/resources/X.md` instead. Verified by construction against both bugs it was written for: reintroducing either makes it fail. `create-skill/SKILL.md` is exempt from the doc-ref check alone (as the authoring guide, its `references/finance.md`-style refs illustrate a hypothetical skill's layout rather than files it ships); its scripts remain covered.

## [v0.23.1] - 2026-07-15

### Fixed

- **`develop-next` silently dropped `T`-prefixed task dependencies, dispatching work whose hard prerequisite was unbuilt:** the selector's item-id grammar was digit-anchored, so a standalone-task row (`T22`) parsed as id-less — benign in itself, but it also meant `deps: T22` on a dependent row was discarded with only a lint warning (`dep segment "T22" on 28.2 has no item id — ignored`), one of ~35 on a real roadmap. The dependent then carried an incomplete dep set and `/develop-next` would select and build it while its declared prerequisite was still outstanding: the selector failed **open**, on the single decision it exists to get right. Found in a consumer repo where `deps: T22` gated an epic's stories behind an engine migration — the loop would have built them against the old engine. `ID_RE_SRC` now accepts an optional `T` prefix (load-bearing: a Task 22 and an Epic 22 can both exist, so a bare `22` would be ambiguous; `T` must be followed by a digit, so prose like "Task 22" still reads as `22`). `T`-rows are excluded from epic completion sets — such a row lives in its _consumer_ epic's section for readability but is not a story of it, and without this exclusion, making it parseable would strand that epic's promotion forever; they stay in `byId`/`idInstances`, so deps still resolve. `references/roadmap-selection.md` gains an "Item ids" section: the convention previously had no written home, which is how it drifted from the parser in the first place. **Consumer note:** a `T`-row with no `⏭️`/`manual` marker is now an ordinary candidate and **will** be auto-selected when reached. That is the intended fix, but any repo relying on a T-row being unreachable should mark it `⏭️ SKIP` to state that policy explicitly.
- **`develop-next` now warns when a dep is satisfied only because its target is `⏭️ SKIP`:** `idDone()` counts an all-SKIP id as done, so such deps passed mute. The behaviour is intended — a deferred block must not stall the loop — but it is the same silently-satisfied-dep family as the bug above, so it is now surfaced (`X dep Y is ⏭️ SKIP — dep treated as satisfied`) rather than left invisible.
- **`develop-next` recognises `deps: —` as no-deps:** `\b` cannot follow a dash (both sides non-word), so the old `…|-)\b` alternation never matched an em-dash and every such row emitted a spurious "has no item id — ignored" — noise in the exact channel that hid the dropped `deps: T22`.

## [v0.23.0] - 2026-07-15

### Added

- **Relative markdown links now resolve to absolute Bitbucket URLs in Jira descriptions:** a link written relative to a doc's own directory (`[runbook](task.4.runbook.md)`) resolves fine in a Bitbucket file viewer but is dead the moment that prose is copied into a Jira description — Jira has no "relative to this file" base path. `shared/resources/jira-sync.js` gains `resolveRelativeLink` / `makeRelativeLinkResolver`, threaded as an optional `linkResolver` through `textToAdfNodes` → `blockToAdf` → `tableLinesToAdf` → `inlineMarkdownToAdf`, so links resolve in prose, list items, and table cells alike. `#fragments` are preserved. Links carrying a scheme (`http:`, `mailto:`), in-page anchors, and targets that do not exist on disk are deliberately left as-authored — a broken link stays visibly broken rather than being masked by a confident-looking URL that 404s. Wired into `sync-jira-story`, `sync-jira-epic`, and `sync-jira-task`; requires a detectable Bitbucket repo (`bitbucket.org` remote or `BITBUCKET_REPO_URL`) and silently no-ops back to prior behaviour without one.
- **Jira "Source Documents" now cross-links each doc's companions,** discovered structurally from the filesystem rather than from a frontmatter field nobody remembers to update, so new companions appear on the next sync with no manual step. The three doc types have different folder shapes, so each discovers what it actually has instead of sharing one wrong abstraction: **tasks** link flat siblings (runbooks, scan reports); **stories** link their durable artifacts (plan, review, QA, implementation, DoD) and skip point-in-time ones (dated `validate.<date>` runs, `sprint-review-summary.md`, non-`.md` gate files) because those age out and a stale link is worse than none; **epics** link child story cards under `stories/<story-dir>/`, identified by the card matching its own directory name rather than a blocklist of artifact types that would rot as new kinds appear, ordered numerically so `story.2.10` follows `story.2.2`. Repeated story artifact types are qualified by instance ("Story review 1", "Story review 2").

### Changed

- **`hashBody` in all three `sync-jira-*` scripts now incorporates the link resolver and related-doc links.** Without this the change-detection hash could match while the rendered description differed, silently skipping the Jira update. This adds no new branch sensitivity — the hash already embedded branch via the `*BbUrl` fields. **Operational note:** because the hash's shape changed, the first sync of each already-synced doc rewrites its Jira description and appends one `Updated: description` Change Log entry, including for docs containing no links at all. This is one-time; subsequent syncs are quiet again.

### Fixed

- **`sync-jira-story.js` was invisible to grep:** `withCodeBlocksMasked` used raw NUL bytes as fenced-code-block placeholders, embedded directly in the source rather than written as escape sequences. A single NUL makes the whole file "binary" to `file(1)`, GNU grep, and ugrep, so the script was silently skipped by every recursive grep over the repo — it never appeared in results, and nothing signalled it had been passed over. Now uses `\x01` written as a source escape, matching the existing placeholder convention in `jira-sync.js` (`PH = "\x01"`); the two never share text, so no collision is possible. Runtime behaviour is unchanged — the file on disk is simply plain UTF-8 again.
- **`npm test` never ran four skill test suites:** the `test` script enumerates test paths as explicit per-skill globs rather than discovering `skills/*/tests/`, so `sync-jira-epic`, `sync-jira-story`, `sync-jira-task` (node) and `jira-sprint-review-prep` (shell) had never executed — locally or in CI, which only invokes `npm test`. That was 232 passing tests providing no protection: the suite went green precisely _because_ they never ran. All four pass as-is, so wiring them in only added coverage (239 → 471 tests, zero failures), confirming they were unrun rather than broken. Adding a new `skills/<name>/tests/` still requires adding its glob by hand.

## [v0.22.0] - 2026-07-13

### Changed

- **`develop-next` reworked around a deterministic roadmap selector:** item selection moved from SKILL.md prose to `scripts/select-next.mjs` (parser + algorithm + linter, JSON output) — the unattended loop's highest-stakes decision is now unit-tested code. Parsing is tolerant (a roadmap is a living backlog: a dep naming no current row means "shipped", not error; only a file with no parseable rows halts) and models the real marker vocabulary: `⏭️ SKIP` (non-blocking defer), epic-level and slash-group deps, strikethrough recaps, `-NFR`-suffixed ids, `gate:`/`flag:`, `⛔ BLOCKED`, and story paths from `[story](…)` links. `--dry-run` is now genuinely read-only (fetch only); a run-state file makes merge→tick crash-safe and idempotent; epic promotion uses `--assume-ticked` (decoupled from tick ordering); the merge gate verifies the PR `headRefOid` against local HEAD plus `gh pr checks`; `/create-*` rows stop the loop before authoring; a missing roadmap offers to scaffold from `assets/project-completion-roadmap.template.md` rather than fabricating work.
- **`develop-next` consumer-specific facts moved to config:** roadmap path, base branch, quality-gate command, and merge strategy are now `developNext.*` keys in `skills-config.yaml` (`docs/reference/configuration.md`), replacing values hard-coded into the library skill.

### Added

- **Four-layer eval suite for `develop-next`** (previously none): unit tests over the selector (one fixture per rule, both sides of each boundary, plus a synthetic real-world-shaped roadmap), protocol tests for SKILL.md invariants incl. a no-consumer-facts guard, replay/CI step-isolation scenarios, and a live smoke. The two riskiest rules (SKIP-non-blocking, archived-dep tolerance) are sabotage-verified. Wired into `npm test` and `npm run eval:develop-next[:smoke]`.

## [v0.21.0] - 2026-07-11

### Added

- **New `develop-next` skill — roadmap loop orchestrator:** selects the next unblocked item from the consumer project's `docs/development/project-completion-roadmap.md` (deterministic selection rules in `references/roadmap-selection.md`: phase boundaries, `deps:` vs ship-`gate:` vs `flag:`, `manual`/`⛔`/`🚧` skips, `→`/`‖` flow), dispatches `/develop-story`/`/develop-task` with an AUTONOMOUS RUN directive that auto-answers the Phase 0d Upfront Setup prompt with the auto-derived recommended options (recorded in the Decisions Log), verifies green (QA gate PASS + local lint/typecheck/test — consumer CI on PRs may not exist yet), merges the PR (`env gh pr merge --merge`; story→epic, and epic→develop when the epic's last story lands), ticks the roadmap `[x]` + Change Log, and reports. Stops (with a push notification) at epic boundaries, `manual`/ops/legal-gated items, authoring items (`/create-story`/`/create-epic`), any pipeline HALT, or a merge/quality-gate failure. Supports `--dry-run` (selection rationale only) and continuous runs via `/loop /develop-next` (self-paced; one item per iteration). Re-enters a live `develop-pipeline.lock` run's resume path instead of selecting a new item. One-time consumer setup (pipeline hooks, permission allowlist incl. `env gh pr merge`, acceptEdits mode) documented in the skill README. No shared-resource references — bundling is a no-op. Catalog category: Development — Orchestration.

## [v0.20.0] - 2026-07-09

### Added

- **`github.projectEstimateField` config key resolves the GitHub Projects estimate field name:** `shared/resources/set-github-project-estimate.sh` now resolves the estimate field name from the `GH_PROJECT_ESTIMATE_FIELD` env var (precedence), then `github.projectEstimateField` in `skills-config.yaml` (parsed via Python `yaml` with an `awk` fallback), falling back to the built-in default `"Estimate"`. This lets projects whose GitHub Projects board names the field something other than "Estimate" mirror story/task estimates without patching the script. Consumed by `ensure-story-github-issue`, `ensure-task-github-issue`, `sync-github-story`, and `sync-github-task` (bundled `references/` copies updated). The new key is documented in `docs/reference/configuration.md` with a worked example and resolution/failure-mode notes.

### Changed

- **`documentation-standards-validator` documents the story plan filename pattern:** `story.EPIC.STORY.plan.descriptive-name.md`, co-located in the story's subdirectory, is now the documented required naming pattern for story plan files, with a corresponding checklist item for validating plan filenames.

### Fixed

- **`develop-pipeline` Stop/PreCompact hooks are now cwd-independent:** the registered hook `command` was a bare relative path (`bash .agents/skills/.../on-stop.sh`), which Claude Code resolves against the shell's cwd at hook-fire time — so it broke with "No such file or directory" the moment any command in the session had `cd`'d into a subdirectory, even though the script existed (regression reported 2026-07-09). Both installers (`shared/resources/develop-pipeline-install-hooks.sh` and the inline patcher in `scripts/setup-consumer.sh`) now emit `bash "${CLAUDE_PROJECT_DIR}/<base>/on-{event}.sh"`, with the literal, escaped `${CLAUDE_PROJECT_DIR}` expanded to the project root at fire time, independent of cwd. New exact-match de-registration helpers run across all candidate bases before patching, so a re-run migrates a legacy bare-relative entry in place instead of stacking a second still-broken one alongside the fix. A behavioural eval (`install-hooks-behavior.test.mjs`) plus static guards cover the migration, subdir resolution, and the legacy form as a negative control. Bundled `references/` copies (`develop-story`, `develop-task`, `develop`) updated to match.
- **`skills-config.yaml` Jira parser now strips YAML inline `#` comments:** the hand-rolled scalar/status-map parser in `shared/resources/jira-sync.js` captured everything after the colon verbatim, so a value carrying a trailing comment — e.g. `devEstimateField: customfield_10594 # optional — ...` — was passed to Jira including the comment text, which Jira rejected on issue creation. This was self-inflicted: `setup-consumer.sh` scaffolds exactly that shape (a commented `devEstimateField` hint plus a `statusMap:` opener with a trailing `# local document status -> ...` comment). The `statusMap:` opener regex also required nothing after the colon, so the scaffolded `statusMap` block was **silently dropped** whenever the trailing comment was present. New quote-aware `stripInlineComment()` helper (a `#` starts a comment only at the start of the token or when preceded by whitespace, never inside quotes — matching YAML) is applied to `parseJiraScalar()` and `parseStatusMapBlock()` value captures; the `jira:` and `statusMap:` block-opener regexes now tolerate a trailing comment. A `#` that is part of a value (`abc#def`) or inside quotes is preserved. The `.env` loader is intentionally left unchanged (secrets can contain `#`). Regression tests added to the `sync-jira-story`/`sync-jira-task`/`sync-jira-epic` suites; bundled `references/` copies regenerated.

## [v0.19.1] - 2026-06-30

### Changed

- **`develop-pipeline` reference docs document the Stop-hook re-prompt-on-pause as expected behaviour (not a bug):** `shared/resources/develop-pipeline-hooks.md` now explains that `stop_hook_active` only suppresses a _second_ block within the **same** stop attempt, so every mid-step pause (most commonly while waiting on background subagents, or any pause while `current_step` is in `[1, 7]`) is a _fresh_ stop attempt that re-fires the continue-prompt — the hook has no signal for "background work is in flight." The correct response is to ignore the re-prompt and keep working, performing the Bash → Edit → banner → invoke transition only once the step's own work and gates have completed; advancing early is the actual failure mode. A new troubleshooting-table row captures the same guidance. Bundled per-skill `references/` copies (`develop-story`, `develop-task`) updated to match.

## [v0.19.0] - 2026-06-30

### Added

- **`jira.devEstimateField` config key mirrors a story/task's `estimated_effort_hours` onto a Jira numeric custom field:** in addition to the built-in `timetracking.originalEstimate`, `sync-jira-story` and `sync-jira-task` now optionally write the numeric estimate to a configured custom field (e.g. `customfield_xxxxx` backing a "Dev Estimate (hour)" field). The field id is resolved from the `JIRA_DEV_ESTIMATE_FIELD` env var (precedence) or `jira.devEstimateField` in `skills-config.yaml`; unset → the field is skipped (no behaviour change). Numeric `estimated_effort_hours` is written as a raw number; non-numeric values are skipped. Create and update are resilient — if Jira rejects the configured field (wrong id, not on the screen), the sync warns, drops just that field, and retries, so a misconfigured field can never block the sync (the existing single-field timetracking strip path was generalised to drop multiple rejected fields from one 400). Implemented via two new pure, unit-tested helpers in `shared/resources/jira-sync.js` — `parseJiraScalar()` (a no-YAML-dependency indentation scanner for direct children of the `jira:` block) and `loadDevEstimateField()` — bundled into the `create-story`, `create-task`, `sync-jira-epic`, `sync-jira-story`, and `sync-jira-task` `references/`. `setup-consumer.sh` scaffolds a commented `devEstimateField` hint in the generated Jira config block; `docs/reference/configuration.md` documents the key (table row + "Jira estimate field" section + worked example), cross-linked from `docs/standards/{story,task}-documents.md` and both SKILL.md files.

### Changed

- **`setup-consumer.sh` scaffolds an active `jira.statusMap` block in the generated `skills-config.yaml` when tracker is Jira:** the setup wizard previously emitted only `tracker: jira`. It now also emits a `jira.statusMap` block keyed by the canonical kebab-case lifecycle statuses (`draft`, `planned`, `ready-for-development`, `in-progress`, `ready-for-review`, `accepted`, `cancelled`) mapped to the built-in default Jira targets, ready for consumers to edit to match their own workflow. Canonical kebab-case keys are used deliberately — underscore keys (e.g. `in_progress`) never match real statuses because `mapStatus()` does not normalise `_`↔`-`. The `docs/reference/configuration.md` worked example is kept in sync.

## [v0.18.0] - 2026-06-29

### Added

- **Open Knowledge Format (OKF) v0.1 conformance for document tooling (task.35):** a new single-source-of-truth mapping doc `shared/resources/open-knowledge-format.md` documents the repo's conformance (`okf_version: "0.1"`), the `updated` ≡ OKF `timestamp` and tracker-URL (`github_url`/`jira_url`, or derived from `github_issue`) ≡ OKF `resource` mappings, the validation severities, the migration path for existing docs, and the intentionally out-of-scope OKF features. Linked from `AGENTS.md` and all four `docs/standards/{epic,story,task,prd}-documents.md` schemas, and bundled into the ten consuming `create-*`/`review-*`/`documentation-standards-validator` skills.

### Changed

- **Document templates and skills now emit OKF recommended fields (task.35, additive, going-forward only):** every document template emits a non-empty `type` (OKF's one hard requirement). `skills/create-task/resources/task-template.md` was converted from a bold-line header to a YAML frontmatter block (`id`, `title`, `type: task`, `description`, optional `tags`, `category`, `status`, `priority`, `created`, `updated`, `assignee`). `docs/templates/epic-template.md` and the `create-task`/`create-epic`/`create-story`/`create-prd`/`create-doc` skills now emit `type`, a recommended `description`, and optional `tags`. `docs/standards/{epic,story,task}-documents.md` gained `description`/`tags`/`resource` schema rows + the `updated`≡`timestamp` mapping note; `docs/standards/prd-documents.md` gained a full frontmatter schema table (it previously had none). No existing `docs/` document was retrofitted.
- **Review tooling enforces OKF `type` (task.35):** `review-epic`, `review-story`, `review-task`, `review-prd`, and `documentation-standards-validator` now flag a missing/empty `type` as **Critical**, a missing `description` as **Important**, and malformed `tags`/`resource` as **Optional**. Previously `review-epic` and `documentation-standards-validator` did not enforce `type`. Existing docs are not retrofitted — the gate applies to docs created/edited under the updated skills (a one-line `type:` fix on next review).

## [v0.17.1] - 2026-06-27

### Fixed

- **`develop-pipeline` PreCompact hook now snapshots resume state before it removes the pipeline lock (task.48):** the `develop-pipeline-on-precompact.sh` hook removed the lock via an unconditional `trap 'rm -f "$LOCK"' EXIT`. A harness kill (SIGTERM/timeout) before the graceful-pause flow completed still fired the trap, deleting the lock with **no resume artifact** — leaving the pipeline both unlocked _and_ un-resumable (no lock, no `last-halt.json` for Phase 0b; observed live in the task.46 run). The hook now writes `develop-pipeline.last-halt.json` (a lock superset tagged `pause_reason: "precompact"`, `paused_at`, `halt_step = current_step`) **once, early** — before the EXIT trap is armed and before any `rm` — with a `cp` fallback that still preserves `current_step` when `jq` is absent. `LOCK` is parameterised via `PIPELINE_LOCK` (mirroring `advance-pipeline-lock.sh`) so the hook can be sandboxed in tests. New regression test `develop-pipeline-on-precompact.test.sh` (wired into `npm test`) covers the jq-absent mid-run kill, the success path (snapshot tagged, `PIPELINE-PAUSE-SIGNAL` still emitted), and the no-lock re-fire noop. Docs (`develop-pipeline-hooks.md`, `develop-pipeline-pause.md`, `pipeline-resume-detector-prompt.md`) note the snapshot-before-removal guarantee and that the resume detector reads `pause_reason` for precompact snapshots. Bundled per-skill `references/` copies updated to match.

## [v0.17.0] - 2026-06-27

### Added

- **New `review-code` skill (`/review-code`):** a standalone, self-hosted alternative to the built-in `/code-review`. Runs the same adversarial diff reviewer the QA skills use, but against any diff (working tree, a `<base>...<head>` range, `--staged`, or a PR) with no work-item document or quality gate required. Advisory by default; `--comment` posts findings as inline PR comments, `--fix` applies them to the working tree (no commit). `--effort low|medium|high|max` scales coverage. The reviewer subagent stays read-only — commenting/fixing are orchestration decisions the skill makes from the returned findings.

### Changed

- **`/develop-story` and `/develop-task` now run a code-review-and-fix loop by default.** The diff code review that `qa-story` (Phase 1.6) / `qa-task` (Step 3b) already perform each QA cycle is now **gate-blocking by default within the pipelines**: the QA-loop step passes a run-level `code_review_blocking=true` override, so high-confidence (`confidence: high`) correctness bugs (`category: bug`) are appended to the gate `top_issues[]`, fixed by `qa-fix`, and re-reviewed on the next cycle — until clean or the 5-cycle limit. Cleanups and uncertain findings stay advisory. A story/task opts **out** with `code_review_blocking: false` in its frontmatter (escape hatch; an explicit `false` always wins over the run-level override). Standalone `/qa-story`/`/qa-task` behaviour is unchanged (advisory unless the doc sets `code_review_blocking: true`). The blocking decision is now a single **canonical resolution** (run-level override + per-doc flag, with a resolution matrix) documented in `shared/resources/code-review-prompt.md` and implemented verbatim by both QA skills. `code_review_blocking` field docs in `docs/standards/{story,task}-documents.md` updated for the new default.
- **Renamed shared resource `qa-code-review-prompt.md` → `code-review-prompt.md`** and reframed it as the tool-neutral single source of truth shared by `/review-code`, `/qa-story` (Phase 1.6), and `/qa-task` (Step 3b). The prompt template is now caller-agnostic; QA-specific behaviour (gate `top_issues[]` mapping, `code_review_blocking` opt-in) and standalone behaviour (`--comment`/`--fix`) are documented as separate caller-responsibility sections. `qa-story` and `qa-task` references updated to the new filename; no behaviour change to the QA gate. Customise the reviewer for all three skills by editing the one shared source and running `npm run bundle`.

## [v0.16.0] - 2026-06-25

### Added

- **`qa-story` and `qa-task` gain an adversarial diff code-review pass (`qa-story` Phase 1.6 / `qa-task` Step 3b):** a read-only Explore subagent reviews the change-set diff for correctness bugs (logic/null/async/race, API misuse, broken invariants) and cleanups (reuse, simplification, efficiency) — the lens the document-anchored QA checks don't provide. The reviewer persona, scope, and YAML output contract live in a new single-source-of-truth shared resource `shared/resources/qa-code-review-prompt.md` (bundled into both skills' `references/`) and are dispatched verbatim by both skills. Findings are **advisory by default** and always recorded in the QA report `## Code Review` section and the PR comment. A story/task opts into gate-blocking by setting `code_review_blocking: true` in its frontmatter — then `category: bug` + `confidence: high` findings are appended to the gate `top_issues[]` (keyed `finding:`, matching the ingester / `qa-gate` schema) and the existing deterministic gate rules apply unchanged. The diff is scoped to the PR base (resolved via `gh pr view --json baseRefName`, defaulting to `develop`), and on re-review to files changed since the last gate; raw diff bytes are kept out of main context via a temp patch file. Lite mode runs exactly one light code-review pass (the sole exception to "skip parallel agents"). New optional `code_review_blocking` frontmatter field documented in `docs/standards/story-documents.md` and `docs/standards/task-documents.md`.

## [v0.15.4] - 2026-06-20

### Fixed

- **`develop-pipeline` Steps 4 and 8 no longer sweep unrelated untracked files into the PR (PR #207 root cause):** pipeline-mode commit staging previously used `git add -A -- '.' ':(exclude){report}'` — a denylist that staged every untracked path except the implementation report. Sibling task dirs and stray `.plans/` artifacts scaffolded in the same batch were pulled into the work item's PR (reproduced in PR #207). Step 4 now builds `SCOPE = {work-item-dir} ∪ {top-level dirs from git diff --name-only {base}...HEAD}` and passes the paths as `--scope` flags to `/create-pr`, which forwards them to `/commit-changes`; Step 8 passes `--scope {work-item-dir}` for the final commit. A pre-flight guard (`git status --porcelain`) detects any untracked path outside the scope set, moves it to a temporary hold dir before the PR, and restores it after — automating the manual hold-aside workaround from PR #207. Bundled copies in `skills/develop-story/references/` and `skills/develop-task/references/` updated to match.

### Added

- **`commit-changes` gains a repeatable `--scope <path>` allowlist flag:** when one or more `--scope` paths are passed, staging uses `git add -u` (tracked modifications, any path) plus `git add -- <scope-paths>` (explicitly named new-artifact dirs); `git add -A` is never invoked in scope mode. `--scope` and `--exclude` coexist — the scope set is staged first, then `git restore --staged -- <exclude-path>` removes excluded paths from within it ("exclude wins inside scope"). New untracked files outside the named scope dirs must be listed explicitly; `git add -u` will not pick them up. Standalone invocation without `--scope` is byte-identical to prior behaviour.
- **`create-pr` gains a matching repeatable `--scope <path>` flag:** values are collected into `SCOPE_PATHS` and forwarded to `/commit-changes --scope p1 --scope p2 …` when uncommitted changes are present. Silently ignored (with a log line) when no uncommitted changes exist, mirroring `--exclude` behaviour.

## [v0.15.3] - 2026-06-19

### Added

- **`develop-task` SKILL.md gains an "Execution Surfaces" section (task.16 / M2):** documents that the skill (Claude Code orchestrator) and the Mastra `developTaskWorkflow` are two surfaces of the same 8-stage pipeline, lists the four opt-in approval gates (`review-clarifications`, `qa-clarifications`, `pre-finalise`, `on-halt`) and their default-off/autonomous semantics, and states the inactive-`on-halt` HALT-artifact difference (the workflow emits a terminal `halt` without the skill's report-entry / tracker-comment / lock-snapshot artifacts).

### Changed

- **`develop-pipeline` Phase-0 lite-mode detector (Agent 3) now runs a deterministic CLI instead of re-deriving the FR3 rule in prose (task.16 / M3):** the detector shells out to the consumer's `npm run lite-mode -- <doc>` (a pure CLI wrapping the production `parseLiteModeInputs` / `decideLiteMode` / `parseSuccessCriteria`), merges the result with its own skills-config discovery (adding `ac_count`, preserving `skills_config_exists` / `always_load_files`), and the Aggregation block recomputes `PIPELINE_MODE` from the returned booleans (`risk_level ∈ {low,absent} AND phase_count < 3 AND single_module`) as defence-in-depth. The "do not re-evaluate conditions inline" guidance is revised to permit this mechanical boolean AND of pre-computed values (distinct from the forbidden prose re-derivation of the rule from the document). A prose fallback remains if the CLI is unavailable. Bundled copies in all four `develop-*`/`qa-*` skills updated to match.

## [v0.15.2] - 2026-06-15

### Fixed

- **`develop-pipeline` Step 3 high-risk gate no longer references a stale Q3 answer:** the high-risk gate bullets in `develop-pipeline-step-3-develop-loop.md` previously conditioned on a Q3 answer from Upfront Setup that was removed when `qa-planning` was made fully silent/automatic (no user question). Both bullets (develop-story and develop-task) now unconditionally auto-select "Skip" and log `high-risk gate: auto-skipped qa-planning` in the Decisions Log. Bundled copies in `skills/develop-story/references/` and `skills/develop-task/references/` updated to match.

## [v0.15.1] - 2026-06-15

### Fixed

- **`sync-jira-{story,task,epic}` status mapping consolidated and made configurable:** three defects addressed. (1) `draft`, `ready-for-review`, and `accepted` were absent from all per-skill `STATUS_MAP` constants and leaked verbatim to Jira's transition matcher, causing failures on any Jira workflow. The three maps had also drifted (epic was a superset of story/task). (2) Transition target names were hardcoded (`To Do` / `In Progress` / `Done`), preventing projects using custom workflow names (e.g. `Selected for Development`) from overriding them. Fixed by adding a `DEFAULT_STATUS_MAP` (full-lifecycle superset covering all canonical statuses and historical aliases), a `loadStatusMap()` function (reads `jira.statusMap` from `skills-config.yaml` and merges with the default), and a shared `mapStatus()` helper in `shared/resources/jira-sync.js`; per-skill duplicate `STATUS_MAP` consts and `mapStatus()` copies removed. The no-match warning now lists available Jira transition names and points at `jira.statusMap`. `docs/reference/configuration.md` documents the new `jira.statusMap` key with a defaults table, override example, and behaviour notes; `shared/resources/document-status-lifecycle.md` gains an "External Tracker Mapping (Jira)" section.

## [v0.15.0] - 2026-06-11

### Changed

- **Canonical `[Epic N]` / `[Story N.M]` / `[Task N]` bracket form adopted across templates, skill instructions, and tooling:** the bracket form is now the single canonical title form, replacing the colon (`Epic N:`, `Story N.M:`) and hyphen (`Story N-M:`) variants. Templates (`docs/templates/epic-template.md`, the `story-template.yaml` for `create-story`/`review-story`, `prd-template`/`brownfield-prd-template` yaml) and prose examples (`prd-template`, `create-epic`, `create-epics-from-shards`, `change-management`, `qa-story`, `documentation-standards-validator`, `epic-registry-manager`) now emit bracket-form titles. `jira-epic-creator` gains a `normaliseEpicSummary` helper (strips any colon/bracket prefix and re-wraps as `[Epic N]`, with `epic_number` frontmatter taking precedence over an id embedded in the title), and the `ensure-epic/story/task-github-issue` + `sync-github-epic` strip logic now handles both the colon form and an already-bracketed prefix to prevent a double prefix like `[Epic 1] Epic 1: …`.

### Added

- **`review-epic` and `review-story` flag non-canonical title forms:** `review-epic` adds a Major check flagging colon-form titles (with fix guidance and a Recommendations-table row); `review-story` adds a Title Format check (Major) flagging colon/hyphen/bare prefixes, noting that the hyphen form is not stripped on Jira push.

## [v0.14.3] - 2026-06-11

### Fixed

- **`sync-jira-story`, `sync-jira-task`, `sync-jira-epic` now emit the canonical bracket summary:** the three Jira sync scripts previously normalised the Jira issue summary to a colon prefix (`Story 1.3: …`, `Task 5: …`, `Epic 1: …`), diverging from the bracket form (`[Story 1.3] …`, `[Task 5] …`, `[Epic 1] …`) used by `create-story`, the `sync-github-*` siblings, and relied upon by `review-story`'s dedup search (`summary ~ "[Story {epic}.{story}] {title}"`). Each script now strips whatever prefix the `title` frontmatter carries (bracket or colon) and re-wraps it in brackets via a new pure, unit-tested helper (`normaliseStorySummary` / `normaliseTaskSummary` / `normaliseEpicSummary`). The transform is idempotent and resolves the id from the title's prefix, the filename (story/task), or `epic_number` (epic, which takes precedence). **One-time correcting change:** after consumers re-install the skills, the first sync of any previously-synced story/task/epic will rewrite its Jira summary from the colon form to the bracket form. Repairing already-mislabeled live issues otherwise requires a re-sync or a manual edit in Jira.
- **`sync-github-story` / `sync-github-task` update path no longer risks a malformed issue title:** both skills' update path (Step 5b / 4b) build the GitHub issue title from `${STORY_TITLE}` / `${TASK_TITLE}`, but their Step 3 only extracted the raw `title` frontmatter and never defined or stripped that variable — so updating an existing issue could emit an empty title (`[Story 1.3] `) or a double prefix (`[Story 1.3] Story 1.3: …`). Step 3 now instructs stripping the `Story {E}.{S}: ` / `Task {N}: ` (or already-bracketed) prefix into `STORY_TITLE` / `TASK_TITLE`, matching `sync-github-epic`. The create path was already correct (it delegates to the `ensure-*-github-issue` sub-routines, which strip).

## [v0.14.2] - 2026-06-11

### Changed

- **`create-prd` warns against artificially collapsing epics:** added a callout block, a worked example table (authentication, notifications, data sync, reporting), and an anti-pattern pitfalls entry to guide authors toward correct epic granularity when a feature naturally spans 4+ functional areas.

## [v0.14.1] - 2026-06-09

### Fixed

- **Epic body `Source PRD` link now works in all markdown renderers (GitHub, Bitbucket, VS Code):** `create-epic` previously wrote a bare repo-relative path as the link target, which resolved incorrectly in both GitHub (relative to file directory) and Bitbucket (relative to the domain root). `create-epic` now resolves a full `https://` URL at write-time — using `gh repo view` on GitHub repos or normalising the `git remote get-url origin` on Bitbucket repos — so the link is clickable wherever the epic file is rendered.

## [v0.14.0] - 2026-06-09

### Added

- **Parent PRD reference flows into every epic artefact:** stakeholders can now navigate from an epic straight to its source PRD. `create-epic` gained a **Discover Parent PRD** step that resolves `prd_source` from the epic's location (canonical `prd.{feature}.md` → glob fallback → `brownfield-enhancement` sentinel) instead of leaving the `[source-document].md` placeholder, and writes a `**Source PRD**: [View document](…)` link into the epic body. GitHub epic issues now include a `📋 Parent PRD` link in their `## Document` block on both the create path (`ensure-epic-github-issue`) and the update path (`sync-github-epic`), matching the PRD link `sync-jira-epic` already embedded.

### Changed

- **Epic templates carry the PRD body link:** `docs/templates/epic-template.md` and the bundled `epic-registry-manager` / `documentation-standards-validator` reference templates now express the Source PRD as a `**Source PRD**: [View document]({{PRD_SOURCE_PATH}})` line tied to the `prd_source` frontmatter field, replacing the hardcoded `../product-requirements.md#section-name` placeholder.
- **`review-epic` validates PRD linkage:** template-compliance now flags a missing/placeholder/unresolvable `prd_source` as Critical and a PRD reference that lives only in frontmatter (not the rendered body) as Major, skipping both for `brownfield-enhancement` epics.

### Fixed

- **Created the missing canonical `docs/templates/epic-template.md`:** `review-epic` cited this file as its template-compliance baseline but it did not exist. Added it using **Schema A** (`epic_number`, `domain`, `estimated_stories`, `created`, `target_completion`, `prd_source`) — the schema `create-epic` actually emits and that real epics use.
- **Reconciled `review-epic`'s frontmatter checks to the real schema:** Step 2 now validates the Schema A field set instead of the stale `epic_type` / `estimated_sprints` / `completion_percentage` set, and the Step 6 consistency checks plus the Epic Split heuristic are guarded so they no longer force false failures on Schema A epics.
- **`docs-link-check` CI now skips `docs/templates/`:** template files contain placeholder links (`{{PRD_SOURCE_PATH}}`, `[spec-name].md`, etc.) that are intentionally unresolvable; the workflow now filters them out before passing changed files to `markdown-link-check`.

## [v0.13.4] - 2026-06-08

### Fixed

- **`commit-changes` pipeline lock preserved during nested orchestration:** the pipeline lock is now only removed at Step 8 (the final lock-release step), not on any earlier nested invocation of `commit-changes`. Previously, a nested call from within `develop-story` or `develop-task` could prematurely clear the lock, allowing concurrent pipeline runs to proceed unsafely.

## [v0.13.3] - 2026-06-04

### Fixed

- **`review-story` validate-and-apply contract for orchestrated `develop-story` flow (SF-1):** standalone validate mode is strictly read-only (unchanged); a new `validate-and-apply` variant (`MODE=validate + APPLY=true`) is used by the orchestrator — it applies critical/important fixes, promotes Draft → Ready for Development on GO (HALTs on NO-GO), and writes a canonical `story.{epic}.{story}.review.{n}.{name}.md` report, eliminating the artifact-name mismatch that caused Step-2's `.review.*.md` lookup to fail.
- **QA-loop exit now treats a pre-existing WAIVED gate as done (SF-2):** a gate with `waiver.active` and a documented waiver skips to `finalise` instead of cycling through `qa-fix`, matching `finalise`'s own accept-eligible treatment. Applies to both `develop-story` and `develop-task` pipelines via the shared `develop-pipeline-step-5-6-qa-loop.md` resource.
- **Pipeline Step-7 references updated to note `finalise`'s doc-link re-point (SF-3):** the orchestration reference and completion checklist now document that `finalise` re-syncs the tracker issue with `--doc-branch` (durable integration branch), ensuring closed tracker issues do not point at deleted feature branches.

## [v0.13.2] - 2026-06-04

### Changed

- **Document codes glossary consolidated into the docs reference:** Removed the duplicated "Document Codes and Abbreviations" section from the `create-story` and `review-story` skill bodies (it was loaded into context on every trigger with no payoff, and was never injected into generated stories). The codes (AC, FR, CR, IV, US, REQ, OQ-D, TBD, QA, SM, UX, E2E, IaC, PR, CI/CD) now live in the canonical [`docs/reference/glossary.md`](docs/reference/glossary.md), alongside the existing PRD/DoD/NFR entries.

## [v0.13.1] - 2026-06-04

### Changed

- **`review-story` consolidates its three interactive question points into a single unified gate:** the Interactive-mode question points (QP1 after Step 3, QP2 after Step 5, QP3 final) are collapsed into one **Unified Question Point** after Step 8. Analysis now runs as a single pass that batches every finding — compliance gaps, epic conflicts, technical inaccuracies, UI wireframe opportunities — then asks up to 4 consolidated questions in one `AskUserQuestion` turn. The "zero interruptions" protocol is scoped to finding-clarification only, carving out the Step 0 output-format, Step 0a branch-setup, and Step 2 tracker-sync gates that must still fire mid-flow. A question slot is reserved for unresolved split/wireframe decisions so they can't be crowded out of the 4-question budget. Validate mode is unchanged (still never prompts). Also fixes pre-existing off-by-one step references in the Pre-pass Summary Consumption section and dangling "Phase 1.5"/"Step 7.7" references.

## [v0.13.0] - 2026-06-04

### Added

- **`markdown-wireframe` skill integration in story workflows:** Integrated the `markdown-wireframe` skill into both `create-story` and `review-story` to check if a story describes a UI that can be wireframed. In Interactive mode, the agent asks if a wireframe should be generated and embedded into the story's Dev Notes, along with a task to Stitch it.
- **Document codes and abbreviations glossary in story skills:** Added a "Document Codes and Abbreviations" reference section to the `create-story` and `review-story` skills, defining common terms such as AC, DoD, FR, NFR, CR, IV, US, REQ, OQ-D, PRD, QA, SM, TBD, UX, E2E, IaC, PR, and CI/CD.

## [v0.12.0] - 2026-06-04

### Added

- **`markdown-wireframe` skill:** Creates low-fidelity, mobile-focused outline wireframes to visualize bespoke user interfaces strictly based on provided briefs. Integrates with the Stitch workflow to generate functional, monochrome, outline-based components with grayscale styling and crossed-diagonal image/icon placeholders. Includes reference guides for prototyping techniques, wireframe examples, and ergonomic testing.

## [v0.11.0] - 2026-06-03

### Added

- **`sync-github-epic` skill:** completes the `{epic,story,task} × {github,jira}` sync matrix — the GitHub epic sync was the only missing leaf. Mirrors `sync-jira-epic`'s semantics (top-level work item, milestone-carried hierarchy) with `sync-github-story`'s GitHub mechanics (`gh` CLI, project board, Change Log, status reconciliation). The create path delegates to `ensure-epic-github-issue` so an epic synced here converges on the same issue as one auto-created during story work.

### Changed

- **Jira sync uses current-branch upstream for Bitbucket document links:** `sync-jira-epic`, `sync-jira-story`, and `sync-jira-task` now resolve the current branch's remote-tracking name (e.g. `feature/story.5.1.foo`) and use it as the `branch` in embedded Bitbucket doc links, falling back to the repo's default branch. A `--doc-branch <name>` CLI flag lets callers pin links to a durable integration branch after merge so closed issues don't point at deleted feature branches.
- **`finalise` re-points document links to the durable branch:** after accepting a story or task, `finalise` re-runs the Jira sync with `--doc-branch` (pointing at the integration branch) and surgically rewrites `blob/<branch>/<path>` in GitHub issue bodies — so closed tracker issues link to the long-lived branch, not the deleted feature branch.
- **Dynamic doc-link branch resolution in GitHub sync skills:** `ensure-epic/story/task-github-issue` and `sync-github-epic/story/task` now resolve the document branch dynamically (current-branch upstream → `gh repo view defaultBranchRef` → `develop`) instead of hardcoding `blob/develop/`.

## [v0.10.0] - 2026-06-02

### Changed

- **Opt-in tracker sync extended to the epic skills** (completes the v0.9.0 family — `create-story`/`create-task`/`review-story`/`review-task` already covered):
  - `create-epic`: the auto-on "Create Tracker Issue" step (opt-_out_ via `SKIP_TRACKER=1`) is replaced with an opt-_in_ "Offer Tracker Sync" step gated behind `AskUserQuestion` (Sync to GitHub / Sync to Jira / Skip — docs only). A remote issue is **never created unprompted**; the existing frontmatter idempotency guard (`github_issue`/`jira_key` present → silent skip) is retained. The `SKIP_TRACKER=1` env-var opt-out is removed from this skill (the "Skip" option replaces it), matching the story/task siblings.
  - `review-epic`: gains Step 11.6 — an opt-in path that offers to create a tracker issue for an **unlinked** epic (one with no `github_issue`/`jira_key`), via the `ensure-epic-github-issue` / `ensure-epic-jira-issue` sub-routines. Mutually exclusive with Step 11.5 (which re-syncs an already-linked Jira epic). Skipping keeps the unlinked-epic gap flagged and never halts. `resolve-platform.sh` + `platform-detection.md` are now bundled into the skill's `references/`.

### Docs

- **Dropped dead `SKIP_TRACKER=1` references:** the env var is no longer read by any live skill (the opt-in "Skip — docs only" prompt replaced it across all six create/review skills). Updated `docs/concepts/getting-started.md`, `docs/concepts/quickstart-story.md`, `docs/concepts/quickstart-task.md`, and `docs/reference/troubleshooting.md` to point at the prompt instead. Historical task/story artifacts under `docs/tasks/task.6.*` and `docs/prd/onboarding/**` are left as-is (they record what was true at the time).

## [v0.9.0] - 2026-06-02

### Changed

- **Tracker sync is now opt-in across doc-authoring and review skills:** remote issue creation (GitHub/Jira) is gated behind an explicit `AskUserQuestion` prompt with a "Skip — docs only" option, and is never performed unprompted. Previously `create-story`/`create-task` synced unconditionally and `review-story`/`review-task` asked a free-text yes/no.
  - `create-story`: Step 5.2a renamed "Create Tracker Issue" → "Offer Tracker Sync (opt-in)"; detect → `AskUserQuestion` (Sync to GitHub / Sync to Jira / Skip) → act-on-answer flow; scope banner, forbidden/allowed-writes lists, and the 5.2-est estimate hand-off updated.
  - `create-task`: mirrors the same opt-in flow at step 4.5; scope banner, forbidden/allowed-writes lists, critical-rule step 5, and the 4.4 estimate hand-off updated.
  - `review-story` / `review-task`: free-text "Should I create one now?" prompt replaced with the `AskUserQuestion` opt-in gate for both Jira and GitHub paths; skip keeps the Important gap flagged and never halts.
  - All skip paths log a "run `/sync-*-{story,task}` later" hint and continue.

## [v0.8.2] - 2026-06-01

### Fixed

- **`develop-pipeline` case-insensitive board moves — source/bundle drift:** the v0.8.1 case-insensitive board-status fix (`ascii_downcase` / `tr` matching) had been applied **only to the bundled `references/` copies**, not to the `shared/resources/develop-pipeline-step-{0,4,5-6,7}.md` sources — so `npm run bundle` silently reverted it. Forward-ported the fix into the shared sources, making bundling idempotent. Side benefit: `qa-story` and `qa-task` (which bundle step-0 + step-7) previously never received the fix and now do.
- **CI — docs link check scoped to changed files:** `docs-link-check.yml` now checks markdown links only in the files a PR (or push) actually changes — computed against the real base via a 3-dot diff — instead of scanning the whole `docs/` tree. Whole-tree scanning flagged pre-existing dead links in committed pipeline artifacts (`docs/prd/**` dogfood output, `docs/tasks/**`) on every unrelated docs edit. Replaces the `gaurav-nelson` action, whose single `base-branch` default (`master`) didn't fit this repo's gitflow (PRs target `develop`, sometimes `main`).
- **CI — eval replay fixtures now tracked:** blanket `.gitignore` rules (`*.log`, `.claude/`) excluded committed replay fixtures the eval runner copies into its sandbox — `…/replay/.eval/halt.log` (create-task `02-id-collision`, create-story `02-missing-core-config`) and `…/replay/.claude/state/develop-pipeline.lock` (develop-story/develop-task step-isolation scenarios). `npm run eval:all` passed locally (fixtures present on disk) but failed in CI on a fresh clone. Re-included the entire `evals/**/replay/` subtree via a `.gitignore` negation block (placed at end-of-file so it overrides all prior rules) and committed the 6 fixtures. `eval:all` now passes from a clean checkout.

### Removed

- **`develop-pipeline` `PostToolUse`/`on-skill-return.sh` hook:** removed the third pipeline hook that auto-advanced the lock and injected a "skip to next step" reminder when a sub-skill "returned". The Skill tool executes **inline** in the orchestrator's context, so a `PostToolUse:Skill` hook fires the instant a sub-skill's instructions are _loaded_ — before any of its work runs — and Claude Code has no skill-_completion_ hook event. The hook therefore mis-fired on every sub-skill call (`/review-story`, `/develop`, `/create-pr`, `/finalise`, …), advancing the pipeline before the step did any work; followed literally it produced empty PRs and premature DoDs. Lock advancement now relies on the correctly-timed layers: **sub-skill self-advance** (an inline instruction that runs _after_ the work) plus the **`Stop`** hook backstop. Deleted the canonical script, both skill wrappers, and bundled copies. `install-hooks.sh` and `setup-consumer.sh` now register only `PreCompact` + `Stop` and **actively de-register** any stale `PostToolUse`/`on-skill-return.sh` entry from older installs (self-healing on next run). Docs realigned to the two-hook model; regression coverage added in `evals/develop-story/protocol/stall-and-cleanup-protocol.test.mjs` (`#2d`).

## [v0.8.1] - 2026-06-01

### Fixed

- **`develop-pipeline` GitHub board moves:** Kanban column matching is now case-insensitive when moving issues, so columns named `in progress`, `In Progress`, or `IN PROGRESS` all match correctly.

## [v0.8.0] - 2026-06-01

### Fixed

- **`develop-pipeline` GitHub board moves:** Step 0 (`In Progress`) now logs `item-add` outcome, waits for Projects API propagation, and retries the project-item query once if it returns empty — previously the move could silently no-op on a slow-propagating board. Step 4 (`create-pr`) now moves the issue to `In Review` on the GitHub Projects board (previously only the Jira path transitioned; the GitHub path posted a PR comment but never moved the board column). Applied to `develop-story` and `develop-task` (plus `qa-story`/`qa-task` Step 0) via bundled `shared/resources/develop-pipeline-step-{0-resolve-and-prepare,4-create-pr}.md`.

### Added

- **`develop-pipeline` QA-start board re-assert:** Steps 5–6 (QA loop) now re-assert `In Review` on the GitHub Projects board once at QA start — a no-op when already `In Review`, a corrective move when Step 4's transition was skipped. GitHub-only, non-blocking. Applied to `develop-story` and `develop-task` via bundled `shared/resources/develop-pipeline-step-5-6-qa-loop.md`.

## [v0.7.2] - 2026-05-31

### Fixed

- **`jira-sync`:** fix issue-type lookup and auto-set Team field on epic create.

### Docs

- **`prd` directory convention:** rename to `prd.{feature}/` format.

## [v0.7.1] - 2026-05-28

### Changed

- **Docs:** reformat markdown tables in contributing and standards docs for improved readability.
- **`epic-registry`:** fix registry path reference in docs.

## [v0.7.0] - 2026-05-28

### Removed

- **`scrum-master` skill:** deleted as redundant — its `description:` triggered on the same phrases as `create-story` (the more specific match always won), it was not invoked by any other skill, and most of its body duplicated content in `create-story`. The Story Section Ownership table migrated to `docs/standards/story-documents.md`; the parallel/validate/pivot decision pointers folded into `create-story`'s "When to Use" section. `owner: scrum-master` role identifiers in `story-template.yaml`, lifecycle docs, and historical Change Logs are intentionally left as-is — they refer to the story-authoring role, now performed by `create-story`. Catalog now lists 106 skills.

## [v0.6.0] - 2026-05-28

### Added

- **`develop-pipeline` tracker milestone comments:** Steps 2, 3, and 5–6 now post non-blocking issue comments at review outcome, development completion, QA cycle result, and QA fix summary milestones. Covers GitHub (`gh issue comment`) and Jira (`addCommentToJiraIssue`); silently skipped when `TRACKER_ISSUE` is empty. Applied to `develop-story` and `develop-task` via bundled `shared/resources/develop-pipeline-step-{2-review,3-develop-loop,5-6-qa-loop}.md`.

### Fixed

- **`sync-jira-story` / `sync-jira-task` status map:** `ready-for-development` now maps to `"To Do"` so stories synced from that lifecycle state land in the correct Jira column instead of being silently unmapped.
- **`review-prd` / `review-story` filename convention:** review report filename derivation aligned across both skills; GitHub sync paths added to review output.

## [v0.5.0] - 2026-05-27

### Added

- **`jira-sprint-review-prep` skill:** automates Sprint Review data collection — collects completed increments, evaluates Definition of Done compliance, highlights scope creep/uncompleted items, and formats meeting agenda or release notes. Ships `scripts/compile-sprint-review-data.sh`, `scripts/compile-sprint-review-agenda.sh`, `scripts/compile-release-notes.sh`, `references/dod-rules.md`, and a fixture-based offline DoD eval test. Triggers on "prepare for sprint review", "compile demo agenda", "generate release notes".
- **`create-skill` packager `.sh` bundling:** `bundle_skill.py` and `package_skill.py` now walk `.sh` files alongside `.md`/`.js`, rewriting `shared/resources/<name>` → `references/<name>` so shell scripts under `<skill>/scripts/` can source bundled libs. Transitive sibling-source detection pulls in shared `.sh` files that source other shared `.sh` files. Executable bit is preserved and re-synced on bundled `.sh` files. Applied to 30 already-bundled skills.

### Changed

- **`jira-sprint-manager` lib extraction:** moved `_lib.sh`, `discover-sp-field.sh`, `get-active-sprint.sh`, `list-sprints.sh` out of the skill to `shared/resources/{jira-sprint-lib,discover-sp-field,jira-get-active-sprint,jira-list-sprints}.sh` so they're reusable by `jira-sprint-review-prep`. Remaining scripts updated to source the bundled lib from `../references/jira-sprint-lib.sh`.
- **`develop-pipeline` hook scripts extraction:** canonical implementations of `install-hooks`, `on-precompact`, `on-skill-return`, `on-stop` moved to `shared/resources/develop-pipeline-*.sh`; `develop-story` and `develop-task` now ship thin wrappers that `exec` the bundled canonical, eliminating ~1100 lines of duplicated bash. Stall-and-cleanup eval invariants now assert on the canonical; wrapper tests assert byte-identity.

### Fixed

- **`jira-standup-auditor` Jira `expand` payload:** `get-recent-jira-activity.sh` passes `expand: "changelog"` (string) instead of `["changelog"]` (array). The `/rest/api/3/search/jql` endpoint expects comma-separated string; the array form silently omitted changelog data and broke standup audits.
- **`create-skill` `quick_validate` shared-ref scan:** `collect_shared_refs` drops empty matches from trailing punctuation.

### Docs

- **`review-story` filename derivation:** `{descriptive-name}` placeholder replaced with `{story-name}` across SKILL.md and README.md, with explicit rule that the slug MUST be the parent story file's own name slug (not a free-form summary of the review focus). Worked example included.

## [v0.4.0] - 2026-05-26

### Added

- **`jira-standup-auditor` skill:** generates async daily standup updates by correlating recent Jira activity (issues + changelog filtered to current user's `accountId`, with `nextPageToken` pagination) with local Git telemetry (active branch, last-48h commits, uncommitted file status). Ships `scripts/get-recent-jira-activity.sh`, `scripts/get-local-git-activity.sh`, and `references/setup.md` (token creation, scopes, troubleshooting). Triggers on "standup prep", "daily update", "async update", "EOD summary", "what did I do yesterday", "what should I work on today".
- **`.github/workflows/test.yml` CI workflow:** runs `npm test` (L1–L4 hermetic) and `npm run eval:all` (L4 replay) on every PR and push to `main`/`develop` under Node 22.

### Changed

- **Release checklist (`docs/contributing/releases.md`):** collapsed the separate `npm test` and hermetic-evals checklist items into a single "`test.yml` CI workflow is green on the release commit" item, reflecting the new combined workflow.

## [v0.3.0] - 2026-05-26

### Added

- **`jira-sprint-manager` skill:** Jira sprint lifecycle operations via the Agile REST API — start/close sprints, audit velocity, detect unestimated issues, list active/future sprints, migrate leftover scope to backlog or next sprint. Includes `scripts/` wrapping endpoints (check-auth, list-sprints, get-active-sprint, get-sprint-issues, manage-sprint-state, move-sprint-issues, discover-sp-field) with shared `_lib.sh` (pagination, 429/5xx retry, JSON output) and `references/jira-agile-api.md`.

### Fixed

- **`develop-pipeline` Jira transition matching:** strict deterministic matching prevents LLM from picking fallback transitions when no candidate matches. Previously, workflows missing "In Review" caused Step 4 to silently move issues from "In Progress" back to "To Do". New `shared/resources/jira-transition-protocol.md` documents the algorithm and MUST-NOT clauses (no fallback, no status-category inference, no silent retry); referenced by Step 0c-reg, Step 4, Step 7. Bundled into `develop-story`, `develop-task`, `qa-story`, `qa-task`.

## [v0.2.0] - 2026-05-25

### Added

- **`review-story` Step 1 parallel fan-out:** collapses Step 1 + Phase 1.5 into a single 4-subagent dispatch (discovery + epic/architecture/codebase pre-pass) to cut latency.
- **`review-story` Tracker Dedup Fallback Search Addendum:** structural label search (`story-{epic}.{story}`) when primary title-prefix match returns zero — wired into both Jira (`searchJiraIssuesUsingJql` by label) and GitHub (`gh issue list --search label:`) dedup paths.
- **`review-story` Missing Diagram Proactive Draft Rule:** generates a sample mermaid snippet inline when a diagram is absent but recommended.
- **`review-story` Critical Scoring Engine Floor Gate:** caps Implementation Readiness Score at 5/10 when Technical Accuracy or Completeness < 6, forcing NO-GO regardless of other dimensions.
- **`review-story` Step 9.5 Atomic Rollback Protocol:** snapshots the story before the auto-fix Edit batch and reverts all edits if any individual edit fails.
- **`review-{epic,story,task}` Jira body push (Step 11.5 / 9.6 / 8.6):** after Step *.5 fixes, pushes body edits to Jira via the bundled sync script, refreshing `jira_last_body_hash` and appending a Change Log. Skipped when TRACKER=github, in validate mode, or no body edits.

### Fixed

- **`ensure-{epic,story,task}-jira-issue` + `jira-epic-creator` script paths:** replaced nonexistent `.scripts/jira-sync*.js` references with the bundled `.agents/skills/sync-jira-{epic,story,task}/scripts/...` paths, with explicit notes warning agents not to look for `.scripts/` in the consumer repo root.

### Changed

- **`review-story` QUESTION POINT 1/2:** demoted from h3 headings to bold to prevent TOC noise.

## [v0.1.1] - 2026-05-18

### Added

- **`scripts/release.sh --retry [<tag>]`:** recovery flag for orphan tags — when CI fails between tag push and `gh release create`, re-runs the release pipeline by deleting and re-pushing the tag at the latest `main` HEAD. Skips bump/CHANGELOG/commit; refuses if a GitHub Release is already published for that tag.
- **`workflow_dispatch` trigger on `.github/workflows/release.yml`:** re-run a failed release from the GitHub UI or `gh workflow run release.yml -f tag=<tag>` without touching the tag — checks out the tag's commit and passes it to `gh release create` via a job-level `RELEASE_TAG` env var.
- **`docs/contributing/releases.md`:** new "Recovering from a failed release" section documenting when to use `workflow_dispatch` vs `--retry`.

### Fixed

- **CI Node version:** `.github/workflows/release.yml` now uses Node 22 so `node --test` expands the quoted glob patterns in `npm test`. Node 20 treated them as literal paths and aborted the release before the GitHub Release was published.
- **`scripts/setup-consumer.sh` silent exits:** `_read_config_path` and `env_get` appended `|| true` so a non-matching `grep` doesn't kill the wizard under `set -euo pipefail`. The wizard previously died after the skills-config skip prompt with no error message.

### Changed

- **`scripts/setup-consumer.sh` end-of-wizard summary:** per-step status table with `ok` / `skipped` / `warn` / `fail` badges, coloured `✓` / `⚠` / `✗` banner, and an actionable Warnings block (e.g. "Skills pinned to main — set `SKILLS_VERSION=<tag>` once a release exists"). An `EXIT` trap ensures the summary prints even when a sub-step aborts mid-run.

## [v0.1.0] - 2026-05-15

### Added

- **Release automation:** `.github/workflows/release.yml` triggers on `v*.*.*` tag push — runs `npm test`, fails if the skill catalog is out of date, validates all skills via `quick_validate.py`, then creates a GitHub release with auto-generated notes (source tarball attached automatically).
- **`scripts/release.sh`:** end-to-end semver release script (`--major|--minor|--patch`, `--dry-run`). Confirms a clean `main` branch in sync with `origin/main` (with direction-aware push/pull hints), runs pre-release checks (`npm test`, `validate:all`, `generate-catalog`), bumps version from the latest git tag, moves `[Unreleased]` → `[vX.Y.Z]` in CHANGELOG, commits, tags, and pushes. Verifies `[Unreleased]` has non-empty content before tagging. Portable across BSD/GNU sed (uses awk for the multi-line CHANGELOG insert).
- **CI catalog-stale guard:** `validate.yml` regenerates the skill catalog on every PR and `develop`/`main` push and fails if it differs from the committed file — drift is caught at PR time rather than at release time.
- **`scripts/setup-consumer.sh --update`:** flag that skips the full wizard and re-downloads only the latest skills release into `.agents/skills/`. For day-to-day skill upgrades after the initial wizard run. Clearly distinguished in docs from the first-install path (full wizard, no flag).
- **`scripts/setup-consumer.sh` docs scaffold (step 7):** creates `${PRD_DIR}/`, `${ARCH_DIR}/index.md`, and three required always-loaded stubs (`concepts/coding-standards.md`, `concepts/tech-stack.md`, `concepts/source-tree.md`). Honours user-customised paths from `skills-config.yaml` (parser strips quotes and trailing comments). Idempotent; warns when stubs need filling in.
- **`SKILLS_VERSION` env var:** consumers can pin `setup-consumer.sh` installs to a specific release tag (e.g. `SKILLS_VERSION=v1.0.0`). Download failures (e.g. invalid tag → 404) surface as explicit errors that point at `gh release list` and the releases API.
- **`README.md`:** "Start here" callout block (lines 15–19) — links to decision tree (`docs/concepts/which-path.md`), task quickstart, and story quickstart; visible within the first viewport at 1080p.
- **Docs (onboarding & rationale):** `docs/concepts/getting-started.md` (install → first command), `docs/concepts/architecture.md` (system view + dependency map + design principles), `docs/reference/glossary.md`, `docs/reference/faq.md` (design rationale), `docs/reference/anti-patterns.md`, `docs/reference/commands.md` (every `/foo` consolidated), `docs/reference/activation-phrases.md`, `docs/contributing/doc-style.md`, `docs/contributing/releases.md`.
- **CI:** `.github/workflows/docs-link-check.yml` + `.github/markdown-link-check.json` — markdown link checker on every PR touching docs.
- **`configuration.md`:** worked-example `skills-config.yaml` blocks (typical project, greenfield, task-only).
- **`generate_catalog.py`:** scope-notes preface explaining foundational vs workflow-specific vs stack-specific vs specialised categories.
- **Docs:** `docs/runbooks/` — 12 step-by-step walkthroughs (story-development, task-development, qa-flow, bug-fix, hotfix, sprint-cycle, pm-workflows, jira-publish, new-project-setup, create-parallel-stories, change-management, document-existing-project) with per-runbook prereqs, Mermaid pipeline diagrams, called-skills maps, and verification commands.
- **Docs:** `docs/standards/` — split document schemas into `prd-documents.md`, `epic-documents.md`, `story-documents.md`, `task-documents.md`; new `file-naming.md`, `status-lifecycle.md`, `epic-registry.md`, `task-registry.md`, `plan-file-locations.md`.
- **Docs:** `docs/reference/` — added `configuration.md` (consolidated `skills-config.yaml` keys + placeholders) and `troubleshooting.md` (common pipeline failures + recovery).
- **Docs:** subdirectory indexes (`README.md`) for `concepts/`, `reference/`, `standards/`, `contributing/`, `operations/`.
- **`skill-catalog.md`:** featured starting-points preface emitted by `generate_catalog.py`.
- **`develop-pipeline`**: Phase 0 parallel fan-out (task.25) — three Explore subagents (resolver + tracker-state-poller + lite-mode/board-detector) dispatched in a single parallel tool-call block; results aggregated before Step 1. Adds tracker state poller and lite-mode detector as new Phase 0 signals; `0c` and `0c-load` updated to consume `LITEMODE_RESULT` directly.
- **`develop-pipeline`**: stale-context detector Explore subagent dispatched as Phase 0a on resume — reads lock + `.summaries/step-*.json` + artifact mtimes; returns `recommended_step`, `deltas_since_pause`, and `blocking_issues`. Narrows Phase 0b artifact verification scope. Wired into both `develop-story` and `develop-task` resume flows.
- **`develop-pipeline`**: `devLoadAlwaysFiles` resolution (Phase 0c-load) — reads `skills-config.yaml` `devLoadAlwaysFiles` key and passes those files as labelled context to `/develop` on the first iteration.
- **`develop-pipeline`**: Explore audit subagent replaces inline loop reads for pre-develop codebase mapping.
- **`develop-pipeline`**: test-failure triage Explore subagent for structured diagnosis on failing test suites.
- **`develop-story`**: epic-branch-first branching enforced — story branches always created from their parent epic branch (`feature/epic.{n}.{name}`), never directly from `develop`.
- **`create-pr`**: diff-aware PR body generation via Explore subagent — richer, context-aware PR descriptions from actual diff content.
- **`review-story`**: Phase 1.5 pre-pass with 3 parallel Explore subagents for deeper pre-review codebase analysis.
- Subagent summaries persisted as `.summaries/` JSON artifacts by the pipeline orchestrator.
- Shared tracker state poller Explore subagent available for create-pr/finalise flows.
- `docs/`: PRD/story and task document reference guides (`prd-story-reference.md`, `task-reference.md`).
- `GOVERNANCE.md`, `CITATION.md`, and Copilot agent instructions (`copilot-instructions.md`).

### Changed

- **Skill install model:** replaced `npx skills add` (third-party Vercel Labs `skills` npm package, unrelated to this repo) with direct tarball download from this repo's GitHub releases. `setup-consumer.sh` resolves the latest release tag via the GitHub API and downloads from `archive/refs/tags/<tag>.tar.gz`. Manual installs and CI use the same URL pattern.
- **`docs/contributing/releases.md`, `docs/concepts/getting-started.md`:** rewritten to describe the tag-driven release flow (push `v*.*.*` → workflow creates release → consumers pull pinned tarball). New release workflow split into three sections in `releases.md`: "Branch flow" (`develop` → `main` promotion with direct-fast-forward and PR-based variants, plus a Merge-type aesthetics table), "Cutting a release" (`release.sh` invocation and what `release.yml` does), and "Sync develop with main after release" (universal sync step that applies after any branch-flow variant). Removed `npx skills add` install commands across `README.md`, `AGENTS.md`, `docs/concepts/quickstart-{task,story}.md`, `docs/runbooks/first-week/day-1-tasks.md`, `docs/reference/troubleshooting.md`, `docs/contributing/{packaging,authoring-skills}.md`, `docs/architecture/concepts/tech-stack.md`, `shared/resources/develop-pipeline-hooks.md`, `skills/develop-{story,task}/scripts/install-hooks.sh`, and example PRD/epic templates.
- **`setup-consumer.sh` pipeline hooks:** registers `PreCompact`, `Stop`, and `PostToolUse` hooks inline via `jq` instead of delegating to a separate `install-hooks.sh` invocation. Registration no longer depends on `install-hooks.sh` living inside an installed skill, so the wizard can register hooks at any point regardless of skills install order.
- **Docs reorganisation:** `docs/` restructured into audience-driven subdirectories — `concepts/`, `runbooks/`, `reference/`, `standards/`, `contributing/`, `operations/`. Flat docs moved with `git mv` (history preserved): `overview.md` → `concepts/`; `usage.md` → `reference/invocation.md`; `skill-catalog.md` → `reference/`; `creating-skills.md` → `contributing/authoring-skills.md`; `packaging.md`, `evals.md` → `contributing/`; `workflows.md` → `operations/`; `prd.md` → `standards/story-documents.md` (split, see Added); `task.md` → `standards/task-documents.md`; `conventions.md` → `standards/file-naming.md` (split, see Added). `placeholders.md` folded into `reference/configuration.md`. `evals.md` split into `contributing/evals/{README,recipes,reference,secrets}.md`.
- **`AGENTS.md`:** trimmed duplicated content — file-naming table, status lifecycle, configuration snippet, plan-file-locations, task-registry rules, development pipeline, and evals descriptions now link to canonical homes under `docs/standards/`, `docs/reference/`, `docs/operations/`, and `docs/contributing/`.
- **`README.md`:** skill-categories list replaced with link to generated `docs/reference/skill-catalog.md` + a short curated featured-starting-points list.
- **`generate_catalog.py`:** output path `docs/skill-catalog.md` → `docs/reference/skill-catalog.md`.
- **Agent-agnostic repo guidance**: `CLAUDE.md` content migrated to `AGENTS.md`; `CLAUDE.md` is now a thin redirect shim and is gitignored. All "Claude Code"-specific language in `AGENTS.md` replaced with neutral agent terminology.
- **`qa-gate`**: gate files co-located with their story/task documents instead of central `docs/qa/gates/` — gate path is now `<story-dir>/story.{e}.{s}.gate.{n}.{name}.yml`.
- PRD/epic/story doc paths canonicalized across skills for consistent path resolution.
- `.agents/plans/` is now version-controlled; `.agents/state/` is gitignored as a runtime-artifact directory.
- Pipeline Step 7 (finalise) hardened: DO-NOT-inline rule added, completion checklist documented; lite mode confirmed to still execute all finalise side-effects (post DoD to PR, comment issue, update board).
- CI workflows disabled to stay within GitHub Free tier action-minute limits.

### Fixed

- **`create-skill`**: validator now handles both quoted and plain (block-scalar) multi-line `description` fields in `SKILL.md` frontmatter.

### Removed

- `skills/offline-first-enforcer/references/offline-capabilities-prd.md` — 1900-line product-specific PRD; skill is now self-contained with generic offline-first patterns.
- Stale `api-endpoint-validator.zip` build artifact at repo root.

### Changed

- **Decoupled skills from private monorepo.** Replaced `@{org}/<lib>` import examples with `@your-org/<lib>` across `platform-separation-validator`, `testing-setup-shared|nestjs|react-native`, `test-co-location-enforcer`, `documentation-standards-validator`, `epic-registry-manager`, `react-native-debug`, `nestjs-debug`, `develop`, `create-task`.
- **Loosened "NX monorepo" hard requirements** in `develop`, `qa-fix`, `nestjs-debug`, `testing-setup-shared`, `testing-setup-nestjs` so skills apply to any workspace setup.
- **Genericized leftover product references**: `my-wallet:start:device` → generic dev-command example; "this platform" / "financial coverage 95%" → neutral wording.
- `CODE_OF_CONDUCT.md` and `SECURITY.md` now list a contact email directly instead of pointing to a GitHub profile.

### Added

- `docs/placeholders.md` — legend for `{project}`, `{api-service}`, `{db-service}`, `{cache-service}`, `@your-org/...` template tokens used across skills, with substitution guidance.
- Placeholder notes in `docker`, `deploy-remote`, `nestjs-debug`, `qa-task` linking to `docs/placeholders.md`.
- `CHANGELOG.md`.
- `examples/README.md` pointing at `docs/tasks/` as a worked record of the develop/QA pipeline.

### Notes

- This pass is the OSS-readiness sweep: domain-specific business entities (financial wallets, mobile-money market analysis, etc.) and references to non-existent private libraries were removed or genericized so that every skill stands on its own when installed into an arbitrary project.

## Earlier history

See `git log` for the pre-OSS-prep history. Notable inflection points:

- `46bd6ca` — Mermaid diagrams added for `develop-story` and `develop-task`.
- `3f97fd3` — Skill catalog generator, CI packaging smoke test, npm scripts.
- `c2d8e4b` — Public-facing documentation overhaul for OSS release.
- `241abe1` — Skill content normalization and initial OSS anonymization pass.
