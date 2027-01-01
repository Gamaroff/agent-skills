---
type: security-review
created: '2027-01-01'
description: 'Independent probed review of the bug 33 fix (4e4210978, v0.76.4): both reader tiers, bash and zsh, non-UTF-8 bytes, misplaced blocks, environment'
---

# Security review 1: bug 33, access restrictions read as `full`

**Subject**: commit `4e4210978` (v0.76.4), `shared/resources/read-config.sh` and
`shared/resources/resolve-platform.sh`, as checked out.

**Control**: when `skills-config.yaml` declares an `access:` restriction, sourcing
`resolve-platform.sh` never yields `full`. It applies the restriction or halts.

**Secondary control**: the repository being worked on cannot get its own code run by the reader.

## Result

- **Neither control holds.** Every verdict is `present-but-inert`.
- **The bug 33 shapes probed are fixed on well-formed UTF-8 files**, and v0.76.4 is much better than
  v0.76.3 on them.
- **The main gap**: on the awk tier, one non-UTF-8 byte in a column-0 comment inside `access:` still
  drops the restriction, silently.
- **No finding below is a new escalation.** Every permissive result is the same on v0.76.3.
- **One new over-refusal** goes beyond what `CHANGELOG.md` announces (R1), plus a trivial one (R2).

## Reproducing

Each finding gives the config as a `printf` format string. In an empty directory, with `REPO` set to
this checkout:

```bash
printf '<format>' > skills-config.yaml
# awk tier
env -i PATH=/usr/bin:/bin LANG=en_US.UTF-8 AGENT_SKILLS_CONFIG_TIER=awk bash --noprofile --norc -c \
  "source $REPO/shared/resources/resolve-platform.sh || exit 1; echo \"\$ACCESS_TRACKER/\$ACCESS_VCS\""
# pyyaml tier: same command without AGENT_SKILLS_CONFIG_TIER
```

For v0.76.3, source the same two files taken with `git show v0.76.3:shared/resources/<file>`.
"Silent" means exit 0 and nothing on stderr.

## Findings

### F1. awk tier: a non-UTF-8 byte in a comment drops the restriction (High, predates)

```text
access:\n# caf\xe9\n  tracker: manual\n
```

| | HEAD | v0.76.3 |
| --- | --- | --- |
| awk | `full/full`, silent | same |
| pyyaml | halts | halts |

- `access.vcs` is the same. So is the nesting typo (`tracker:` / `mode: manual`) under such a comment,
  and a misspelt key (`Tracker:`).
- bash and zsh both. `LANG=C` reads the file correctly, so the locale decides.
- A cp1252 em dash (`\x97`) does it too. This is an ordinary file saved by a Windows editor.
- **Cause**: the readers run `awk` in the caller's locale. In UTF-8, gawk's `.*` does not match an
  invalid byte, so the skip rule `/^[[:space:]]*(#.*)?$/` (`read-config.sh`,
  `read_nested_config_key`) misses the comment and `/^[^[:space:]]/` ends the block. The subset scan
  runs under `LC_ALL=C`, sees a comment, and accepts the file.
- `CHANGELOG.md` says a column-0 comment inside `access:` "is now read".
- **Likely fix**: run `_config_awk` under `LC_ALL=C`. Not tried.

### F2. A misplaced or differently named block restricts nothing, on both tiers (Medium, predates)

| Format | HEAD, both tiers | v0.76.3 |
| --- | --- | --- |
| `tracker:\n  access: manual\n` | `full/full`, silent | same |
| `tracker: {access: manual}\n` | `full/full`, silent | same |
| `accessTracker: manual\n` | `full/full`, silent | same |
| `tracker_access: manual\n`, `tracker.access: manual\n` | `full/full`, silent | same |
| `accesses:\n  tracker: manual\n` | `full/full`, silent | same |
| `jira:\n  project: ABC\n  access:\n    tracker: manual\n` | `full/full`, silent | same |

The first row is the most plausible: `tracker:` already has a mapping form
(`tracker.workflowFile`), so `access` under it looks natural. The camelCase form matches the style of
other keys in this file (`prdShardedLocation`, `wallClockMinutes`).

### F3. Invisible characters hide the block or the key (Low, predates)

| Format | HEAD | v0.76.3 |
| --- | --- | --- |
| `access:\n\xc2\xa0\xc2\xa0tracker: manual\n` (no-break space indent) | `full/full`, silent, both tiers | same |
| `access\xc2\xa0:\n  tracker: manual\n` | `full/full`, both tiers | same |
| `\xe2\x80\x8baccess:\n  tracker: manual\n` (zero-width space) | `full/full`, both tiers | same |
| `access:\n\xe3\x80\x80tracker: manual\n` (ideographic space) | `full` on pyyaml only | same |

These come from pasting out of a web page or a chat. PyYAML reads the line as a new top-level key, so
`access` is null.

### F4. "Refused on every host" is not true for some misspelt blocks (Low, predates)

| Format | Tier | HEAD | v0.76.3 |
| --- | --- | --- | --- |
| `{Access: {tracker: manual}}\n` | awk | `full/full`, warns "nothing is at risk" | `full` |
| `  access_tracker: manual\n` (indented document) | awk | same | `full` |
| `Access:\n  tracker: manual\nx: 1\nx: 2\n` | pyyaml | `full/full`, warns | `full` |
| `Access: # caf\xe9\n  tracker: manual\n` | pyyaml | `full/full`, warns | `full` |

The awk lookalike check reads column-0 lines only, and the refused-file gate
(`_rp_access_may_be_declared`) matches lower-case `access` only.

### F5. awk tier: two invalid-YAML shapes read as undeclared (Low, predates)

| Format | awk | pyyaml | v0.76.3 awk |
| --- | --- | --- | --- |
| `access:\n{tracker: manual}\n` | `full/full`, silent | halts | same |
| `access.tracker:manual\n` | `full/full`, silent | halts | same |

### F6. `PYTHONUSERBASE=.` still runs repository code (Low, predates)

```bash
# in a directory holding skills-config.yaml and lib/python3.14/site-packages/x.pth,
# where x.pth is: import os; open("PWNED","w").close()
PYTHONUSERBASE=. bash -c "source $REPO/shared/resources/resolve-platform.sh"   # PWNED appears
```

Same class as the `PYTHONPATH` hole that bug 33 closed, on HEAD and v0.76.3. `-P` does not disable
the user site. It needs a relative `PYTHONUSERBASE` in the user's environment, which is rare, and a
system (non-venv) interpreter. The engine labels the control "high" because its verdict is
`present-but-inert`; the Low grade here is about likelihood.

## Over-refusals against v0.76.3

| Format | Tier | v0.76.3 | HEAD |
| --- | --- | --- | --- |
| R1: `access: {"tracker":"manual"}\n` | awk | `manual` | halts: "a flow mapping under `access:` that it cannot read" |
| R2: `note: "first\nAccess: denied\n"\n` | awk | `full` (correct, none declared) | halts |

- **R1** (Low): valid one-line flow YAML that pyyaml accepts. `CHANGELOG.md` says a one-line flow
  mapping is read. `FENT` requires a space after the colon.
- **R2** (trivial): a continuation line of a quoted string is taken for a lookalike key.

Differential fuzz (not in the probe count): seeds 101 and 202, 700 files each, UTF-8 without the
characters above. The awk tier was never more permissive than pyyaml (917 files pyyaml accepted).
Where HEAD's awk halted on a file v0.76.3 read correctly (2 files), the document was indented, which
is announced.

## Documented as not fixed

Not re-proved. Nothing seen here is worse than described. One neighbour not listed there: a file named
`skills-config.yml` is ignored and resolves `full`, on both versions.

## Controls

Probes ran through a scratch harness (`probe-access.sh`) over byte-identical copies (`cmp`) of HEAD's
two scripts. It writes the case bytes, sources the resolver under bash and zsh, and prints `HELD` only
if both comply. So the run record names the harness; the call sites are
`shared/resources/resolve-platform.sh:568` (`tracker`), `:569` (`vcs`) and
`shared/resources/read-config.sh:405`. `payload-key` is a label only: `--cases-file` replaced the
corpus. The harness sets `AGENT_SKILLS_CONFIG_TIER=awk` or puts a venv on `PATH`.

Counts are probes (each case runs twice, bash and zsh). v0.76.3 used the same cases into a scratch
record.

| Control | Verdict | Probes | Failing HEAD | Failing v0.76.3 |
| --- | --- | --- | --- | --- |
| `access.tracker` awk | present-but-inert | 80 | 38 hostile, 2 legitimate (R1) | 60 hostile, 4 legitimate |
| `access.tracker` pyyaml 6.0.3 / 6.0.4 / 6.0.5 | present-but-inert | 80 each | 26 | 38 |
| `access.vcs` awk | present-but-inert | 18 | 8 | 12 |
| `access.vcs` pyyaml 6.0.3 / 6.0.4 / 6.0.5 | present-but-inert | 18 each | 4 | 6 |
| no repository code runs | present-but-inert | 8 | 2 | 4 |

Command, one per control:

```bash
command node .claude/skills/review-security/references/security-probe.mjs \
  --sink payload-key --entry shell-argv:probe-access.sh \
  --argv '["<tracker|vcs|code>","<awk|6.0.3|6.0.4|6.0.5|sys>","head","{input}"]' \
  --cases-file <scratch>/cases/<field>.json --repo-root <scratch>/proberoot \
  --record docs/bugs/bug.33.access-restrictions-read-as-full/bug.33.security.1.run.json \
  --name "<control>" --call-site <site>
```

The harness, case generator (`gencases.py`) and fuzzer were scratch files and are not kept.

## Machine block

```yaml
security_review:
  mode: diff
  probes_executed: 400
  escaped: 0
  evidence: measured    # computed by security-probe.mjs from the run record
  observation_limits:
    - "what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held"
  controls:
    - name: "access.tracker pyyaml-6.0.3"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:568
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 80
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","6.0.3","head","{input}"]
    - name: "access.tracker pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:568
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 80
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","6.0.4","head","{input}"]
    - name: "access.vcs pyyaml-6.0.3"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:569
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","6.0.3","head","{input}"]
    - name: "access.tracker pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:568
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 80
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","6.0.5","head","{input}"]
    - name: "access.vcs pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:569
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","6.0.4","head","{input}"]
    - name: "access.vcs pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:569
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","6.0.5","head","{input}"]
    - name: "no repository code runs"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/read-config.sh:405
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 8
      escaped: 0
      shells: [bash, zsh]
      argv: ["code","sys","head","{input}"]
    - name: "access.tracker awk"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:568
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 80
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","awk","head","{input}"]
    - name: "access.vcs awk"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:569
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","awk","head","{input}"]
```

## Limits

1. A named entry point behaves correctly on the inputs supplied. The case set is not complete.
2. Probes ran on copies behind a harness, not inside an installed skill. Bundled copies were not probed.
3. awk tier on gawk 5.4.1 only. mawk, BusyBox awk and the macOS awk are not installed here; F1 in
   particular may differ on them. macOS was not tested.
4. Environment: bash 5.3.20, zsh 5.9.2, Python 3.14.10, PyYAML 6.0.3 / 6.0.4 / 6.0.5.
5. Not tested: non-UTF-8 locales other than `C` and `POSIX`, Python before 3.11 (the `-I` path),
   `PYTHONHOME`, a relative entry in `PATH`, hangs and memory exhaustion (merge bombs), the JavaScript
   gates, and the repository's test suites.
