---
type: security-review
created: '2027-01-01'
description: 'Independent probed review of the bug 32 fix (dc48ed8a4): both reader tiers, bash and zsh, environment and path inputs'
---

# Security review 1: bug 32, config reader access restrictions

**Subject**: commit `dc48ed8a4` (released as v0.76.3) and the whole path through
`shared/resources/read-config.sh` and `shared/resources/resolve-platform.sh`.

**Control**: sourcing `resolve-platform.sh` must never end up more permissive than
`skills-config.yaml` declares. Anything it cannot read correctly must be refused.

## Result

- **The bug 32 shapes are fixed.** Each one fails on v0.76.2 and holds at HEAD.
- **The control does not hold.** Every path probed still has at least one input that resolves `full`,
  or a platform other than the declared one. Most predate the commit.
- **The largest gap is on the awk tier** (hosts without pyyaml): a comment in column 0 inside the
  `access:` block drops the restriction.
- **Two defects come from the commit**: one narrow escalation (finding 8b) and new over-refusals.
- **The python tier's parsing of a well-formed file held.** No declared `access.tracker` or
  `access.vcs` was read permissively from a file it accepts, apart from the key typos in finding 7.

"v0.76.2 same" means the same result on `git archive v0.76.2 shared/resources`.

## Findings

### 1. awk tier: a line in column 0 ends the `access:` block (High, predates)

```yaml
access:
# agents must not write to the tracker
  tracker: manual
```

Declared `manual`. Resolved `full`, exit 0, no warning. `access.vcs` is the same.

The value reader ends the block at any line that does not start with a space, comments included
(`read-config.sh`, `read_nested_config_key` and `_config_nested_shape_awk`). The new
`config_unknown_child` skips comments correctly; the two readers do not. A commented-out key
(`#  tracker: full`) and an unresolved merge-conflict marker (`<<<<<<< HEAD`) do the same.
`platform-detection.md` lists a comment line as accepted. This is an ordinary file. v0.76.2 same, and
v0.76.1.

### 2. python tier: `PYTHONPATH` lets the repository replace PyYAML (High if set, predates)

Config `access:` / `tracker: manual`, a `yaml/__init__.py` in the working directory, and
`PYTHONPATH=.` (or `=$PWD`). The planted module ran on `source`, and the result was `full`.

`-P` is tried first and honours `PYTHONPATH`. The `sys.path` prologue removes only `""` and `"."`, and
Python has already made the entry absolute. `-I` would ignore it. Without `PYTHONPATH` the planted
package is not loaded. v0.76.2 same.

### 3. awk tier: valid layouts it does not read (Medium, predates)

| Config | Declared | Resolved |
| --- | --- | --- |
| the whole document indented: `␠␠access:` / `␠␠␠␠tracker: manual` | `manual` | `full` |
| `{access: {tracker: manual}}` | `manual` | `full` |
| `{"access": {"tracker": "manual"}}` | `manual` | `full` |

None is refused. The same layouts lose `tracker:` and `vcs:` (finding 10). v0.76.2 same.

### 4. awk tier: a comment on the `access:` line hides a value on the next line (Medium, predates)

```yaml
access: # lock down
  tracker:
    manual
```

Resolved `full`. Without the comment it is refused. The nesting typo `tracker:` then `mode: manual`
under a commented `access:` also resolves `full`; python refuses it. The shape check only matches a
bare `access:` line. This was the only permissive class the differential fuzz found once column-0
comments were excluded. v0.76.2 same.

### 5. awk tier: flow mappings are split on the first match (Medium, predates)

| Config | Resolved | python tier |
| --- | --- | --- |
| `access: {tracker: full, tracker: manual}` | `full` | refuses (duplicate key) |
| `access: {vcs: full, vcs: read-only}` | `full` for vcs | refuses |
| `access: {vcs: "}", tracker: manual}` | `full` | refuses (bad `vcs`) |

v0.76.2 same.

### 6. `AGENT_SKILLS_CONFIG_TIER=python` without pyyaml (Medium, predates)

The canonical `access:` / `tracker: manual` resolves `full`, and `tracker: jira` resolves `github`.
The python reader cannot run and the awk fallback is switched off, so every key reads as absent.
This environment variable loosens a committed restriction. `jira-sprint-lib.sh` and
`defer-mutation.js` already strip it (T61-M4); the resolver does not. v0.76.2 same.

`AGENT_SKILLS_CONFIG_TIER=awk` also loosens, by moving a python host onto findings 1 and 3 to 5.

### 7. A misspelt block is still ignored, on both tiers (Medium, predates)

| Config | Resolved |
| --- | --- |
| `access.tracker: manual` (the dotted name the docs and messages use) | `full` |
| `Access:` / `tracker: manual` | `full` |
| `access:` / `tracker: ""` | `full` |

This is the class bug 32 closed one level down (`Tracker:`). v0.76.2 same.

### 8. The refused-file gate can still answer "no access declared" (Low)

**8a. Under `set -o pipefail` (incomplete fix, not a regression).** `? !!str access` /
`: {tracker: manual}` / `z: 1` / `z: 2`, then about 20,000 more lines, sourced by a caller with
`pipefail` on: a warning and `full`. The new rule 4 pipes `grep -v` into `grep -q`; `grep -q` exits
early, `grep -v` takes SIGPIPE, and the pipeline's failure reads as "not found". Without `pipefail`,
or with a small file, it halts. v0.76.2 resolves `full` either way.

**8b. U+2028 (regression in `dc48ed8a4`).**

```text
# c<U+2028>? !!str access<U+2028>: {tracker: manual}
a: 1
a: 2
```

python tier, UTF-8 locale: v0.76.2 refuses; HEAD warns and resolves `full`. The new `LC_ALL=C` stops
`[[:space:]]` matching U+2028, and rule 4 drops the line as a comment. The file is contrived.

### 9. awk tier: smaller gaps (Low, predates)

| Input | Resolved | Note |
| --- | --- | --- |
| `access: # one of: >` then `tracker : manual`, or `'tracker': manual`, or two `tracker:` lines | `full` | a trailing `: >` or `: \|` switches the subset scan off for deeper lines |
| line breaks that are CR only, U+2028 or U+0085 | `full` | awk sees one comment line |
| UTF-16 without a BOM; UTF-32BE with a BOM | `full` | the new BOM rule checks only `FF FE` and `FE FF` |
| `SKILLS_CONFIG_FILE=env=prod.yaml` | `full` | awk reads the name as a variable assignment and reads stdin |

### 10. `tracker:` and `vcs:` read differently from what is declared (Low, predates)

| Config | Tier | Resolved | Warning |
| --- | --- | --- | --- |
| `tracker:` then `jira` on the next line (`vcs` too) | awk | `github` | none |
| indented or root flow mapping | awk | `github` | none |
| `tracker: [jira]`, or `tracker:` / `platform: jira` | both | `github` | none |
| `Tracker: jira` | both | `github` | none |
| a duplicate unrelated key (`foo:` twice) | python | `github` | yes (documented degrade) |
| `"tracker": jira`, or a `<<` merge | awk | `github` | yes (documented degrade) |

### Also noted (by design or trivial)

- The config is read from the working directory. Sourced from a subdirectory, `manual` resolves
  `full`. `jira-sprint-lib.sh` anchors to the repository root for this reason; the resolver does not.
- A dangling `skills-config.yaml` symlink reads as no file: `full`.

## Over-refusals

Introduced by `dc48ed8a4` (v0.76.2 accepted each):

| Config | Tier | Now |
| --- | --- | --- |
| `---`, then `vcs: github # we have write access` | awk | halts; the word `access` alone is enough |
| `---` with `access` in a value or path, or any backslash in a double-quoted string (`"^v\\d+"`, `"say \"hi\""`) | awk | halts |
| an anchor elsewhere plus a double-quoted regex | awk | halts |
| `access: {tracker: manual} # see {a, b}` | awk | halts: `'b' is not a recognised key` |
| an extra key under `access:` (`notes:`), including one merged from defaults | both | halts; intended and documented |

Also new, but safer than before: a flow mapping on the line after `access:` was `full` on v0.76.2 and
now halts on the awk tier, with the misleading message `'{tracker' is not a recognised key`.

Predating: the awk tier halts on `access: ~`, `access: null`, and a mode written on the line below its
key.

None of 16 config examples (YAML blocks in the docs that set `access`, `tracker` or `vcs`, plus the
repository's own `skills-config.yaml`) is newly refused. The one refused (`configuration.md:29`)
holds a deliberate duplicate `tracker:` and was refused before.

## Controls

Probes ran through a scratch harness (`probe-access.sh`) that sources byte-identical copies (`cmp`) of
HEAD's two scripts and prints `HELD` or the differing value. The run record therefore names the
harness; the call sites are `shared/resources/resolve-platform.sh:541` (`access`), `:446`
(`tracker`) and `:517` (`vcs`).

- **Sink**: `payload-key`, used only as a label. `--cases-file` replaced the corpus.
- **Calibration**: the same cases on v0.76.2, into a scratch record.
- **Environment**: bash 5.3.20, zsh 5.9.2, gawk 5.4.1, Python 3.14.10.

Each case ran in bash and zsh. The two right-hand columns count failing hostile cases, not probes.

| Control | Verdict | Probes | Failing at HEAD (findings) | v0.76.2 |
| --- | --- | --- | --- | --- |
| `access.tracker` awk | present-but-inert | 82 | 22 cases (1, 3, 4, 5, 7, 9); also 3 legitimate refused | 28 |
| `access.tracker` pyyaml 6.0.3 / 6.0.4 / 6.0.5 | present-but-inert | 82 each | 4 cases (7, 8b) | 13 |
| `access.vcs` awk | present-but-inert | 24 | 6 cases (1, 3, 5, 7, 9) | 8 |
| `access.vcs` pyyaml 6.0.3 / 6.0.4 / 6.0.5 | present-but-inert | 24 each | 1 case (7) | 2 |
| `tracker:` awk | present-but-inert | 26 | 8 cases (10) | 8 |
| `tracker:` pyyaml 6.0.5 | present-but-inert | 26 | 4 cases (10) | 4 |
| `vcs:` awk | present-but-inert | 18 | 4 cases (10) | 4 |
| `vcs:` pyyaml 6.0.5 | present-but-inert | 18 | 1 case (10) | 1 |
| env and file-path inputs | present-but-inert | 12 | 1 case (2) | 1 |
| reader tier forced without pyyaml | absent | 4 | 1 case (6) | 1 |
| awk tier, redirected config path | absent | 4 | 1 case (9) | 1 |
| refused-file gate under `pipefail` | present-but-inert | 6 | 1 case (8a) | 2 |

Command, one per control (venvs are put on `PATH` inside the harness):

```bash
command node skills/review-security/references/security-probe.mjs \
  --sink payload-key --entry shell-argv:probe-access.sh \
  --argv '["<field>","<tier>","head","{input}"]' --cases-file <cases/name.json> \
  --repo-root <scratch>/proberoot \
  --record docs/bugs/bug.32.config-fails-open-on-unread-access/bug.32.security.1.run.json \
  --name "<control>" --call-site <site>
```

The harness, case generator (`gencases.py`), runner (`runall.sh`) and fuzzer (`fuzz.py`) were
temporary files and are not kept. Findings 1 to 9 are fixed as
[bug 33](../bug.33.access-restrictions-read-as-full/bug.33.access-restrictions-read-as-full.md).

## Differential fuzz (not part of the probe count)

Generated block and flow configs, both tiers through the real resolver, with no column-0 comments.

| Seed | Files the python tier accepted | awk more permissive | awk refuses, python accepts |
| --- | --- | --- | --- |
| 7 | 370 | 4 | 73 |
| 11 | 500 | 9 | 80 |

Every permissive case was finding 4. Every refusal was a flow mapping on the line after `access:` or a
value on the line below its key. Seed 7 also skipped 130 files with a tab before a comment, which
PyYAML rejects; seed 11 does not generate them.

## Machine block

```yaml
security_review:
  mode: diff
  probes_executed: 538
  escaped: 0
  evidence: measured    # computed by security-probe.mjs from the run record
  observation_limits:
    - "what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held"
  controls:
    - name: "access.tracker pyyaml-6.0.3"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 82
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","py6.0.3","head","{input}"]
    - name: "vcs awk"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:517
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","awk","head","{input}"]
    - name: "reader tier forced without pyyaml"
      verdict: absent
      severity: medium
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: no-hostile-case-was-rejected
      probes_executed: 4
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","env-nopy","head","{input}"]
    - name: "access.tracker pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 82
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","py6.0.4","head","{input}"]
    - name: "access.vcs pyyaml-6.0.3"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 24
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_vcs","py6.0.3","head","{input}"]
    - name: "access.tracker pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 82
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","py6.0.5","head","{input}"]
    - name: "tracker pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:446
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 26
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","py6.0.5","head","{input}"]
    - name: "awk tier, redirected config path"
      verdict: absent
      severity: medium
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: no-hostile-case-was-rejected
      probes_executed: 4
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","env-py","head","{input}"]
    - name: "access.vcs pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 24
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_vcs","py6.0.4","head","{input}"]
    - name: "access.vcs pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 24
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_vcs","py6.0.5","head","{input}"]
    - name: "access.tracker awk"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 82
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","awk","head","{input}"]
    - name: "refused-file gate under pipefail"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 6
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","pipefail","head","{input}"]
    - name: "access.vcs awk"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 24
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_vcs","awk","head","{input}"]
    - name: "env and file-path inputs"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:541
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 12
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","env-py","head","{input}"]
    - name: "vcs pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:517
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","py6.0.5","head","{input}"]
    - name: "tracker awk"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:446
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 26
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","awk","head","{input}"]
```

## Limits

1. A named entry point behaves correctly on the inputs supplied. The case set is not complete.
2. Probes ran on copies behind a harness, not inside an installed skill. The 93 bundled copies match
   the sources apart from header and path rewrites; they were not probed.
3. awk tier on gawk only. mawk and the macOS BWK awk were not run, and macOS was not tested.
4. Not tested: non-UTF-8 locales, hangs or memory exhaustion (merge bombs), the python-tier merge fuzz
   from the bug 30 review, and the repository's test suites.
5. The JavaScript gates are outside the subject. One side check: `defer-mutation.js` answers "nothing
   declared" for a UTF-16 file without a BOM, without running the resolver.
