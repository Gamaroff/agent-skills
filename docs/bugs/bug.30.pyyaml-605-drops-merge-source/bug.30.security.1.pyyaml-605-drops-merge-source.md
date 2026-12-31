---
type: security-review
created: '2026-12-31'
description: 'Probed review of the bug 30 fix (c805110a3) under PyYAML 6.0.4 and 6.0.5'
---

# Security review 1: bug 30, merge sources in the config reader

**Subject**: commit `c805110a3`, `_StrictLoader.flatten_mapping` in `shared/resources/read-config.sh`.
**Control**: the python tier must never resolve `access.tracker`, `access.vcs`, `tracker:` or `vcs:` more permissively than `skills-config.yaml` declares. Anything ambiguous is refused.

## Result

- **The commit's change holds.** No input was found where it resolves more permissively than before or than declared. It fixes the bug on 6.0.5.
- **All four controls still read `present-but-inert`**, because of one weakness that predates the commit (finding 1). The parent commit fails the same case on both versions.

| Control | 6.0.4 | 6.0.5 | Parent on 6.0.5 (calibration) | Only failing case now |
| --- | --- | --- | --- | --- |
| `access.tracker` | present-but-inert | present-but-inert | 12 cases fail | alias used as a key |
| `access.vcs` | present-but-inert | present-but-inert | 11 cases fail | alias used as a key |
| `tracker:` | present-but-inert | present-but-inert | 5 cases fail | alias used as a key |
| `vcs:` | present-but-inert | present-but-inert | 5 cases fail | alias used as a key |

On 6.0.4 the parent fails only the alias-key case.

## Findings (all pre-existing, none introduced by this commit)

### 1. An alias used as a mapping key drops a local override (high)

```yaml
access:
  <<:
    <<: {&k tracker: full}
    *k : manual
```

Declared: `manual` (a local key overrides a merged one). Resolved: `full`, exit 0, on both versions, before and after the commit.

Cause: PyYAML 6.0.4 and 6.0.5 de-duplicate merged pairs by the identity of the key, so the override sharing the key node is discarded. `_scan_keys` allows a local key to override a merged one, so nothing refuses it.

- `access.vcs`: the same shape with `{&k vcs: full}` and `*k : read-only` resolves `full`. It should be refused.
- `tracker:` / `vcs:`: at root level, the declared `jira` / `bitbucket` resolves `github`.
- It needs a deliberately odd file. A named (anchored, reused) source in the same shape is refused as a duplicate key.

Candidate fix, checked in scratch on both versions: refuse an alias in key position (override `compose_node`; `index is None`, parent is a `MappingNode`, next event is an `AliasEvent`). It refused the case above and left ordinary `<<: *a` working.

### 2. A value python cannot print drops to the awk tier unchecked (low)

```yaml
x: &x {tracker: "\ud800"}
access:
  <<: *x
```

Resolved: `full`. `print` / `str(v)` sits outside the `try`, so python exits non-zero. The reader then falls back to awk, whose subset scan was skipped because tier 1 probed as usable. Awk does not follow `<<`, so it reads nothing. A 5000-digit `0x…` value does the same. The file declares no legal mode, but it should be refused.

### 3. A refused file can still resolve `full` (low)

```yaml
"acc\x65ss": {tracker: manual}
dup: 1
dup: 2
```

The loader refuses the file (duplicate key). The `grep` that asks "is `access` declared?" misses the escaped spelling, so the resolver warns and falls back to `full`. `? !!str access` followed by `: {tracker: manual}` behaves the same.

### 4. Unknown keys under `access:` are ignored (low, may be by design)

`access: {Tracker: manual}` and `access: {"<<": *a}` (a quoted `<<` is a literal key) both resolve `full`.

## What was attacked

Hand-written YAML, run through the real resolver for HEAD and the parent under both versions: two and three `<<` lines, reversed and flow forms, sequence plus line, empty map and empty sequence sources, scalar, null and nested-sequence sources, `!!merge` tags including a non-scalar merge key, overlaps (also nested, and the same anchor twice), local overrides, merges inside inline sources, root-level merges, reused anchor names, self and mutual recursion, `!!set` mappings (which skip the duplicate scan).

- Overlap, recursion, reused anchor names and bad sources are refused at HEAD.
- The one behaviour change besides the fix is stricter: a scalar or nested-sequence source in an earlier `<<` line was silently dropped on 6.0.5 and is now refused.
- `!!set` did not reach `access`: its flattening runs after `access` has been scanned.
- A side note, not a security issue: an anchored source that overrides a merged key, declared at a merge site and reused by alias, is refused as a duplicate key. This is over-refusal and predates the commit.

## Differential fuzz

200,000 random merge-heavy documents per version (same seed for HEAD and parent). The loader was run in-process and its `access` compared with a reference that applies plain merge rules to the composed nodes. It generates no alias keys and no recursion.

| Loader | PyYAML | Accepted | More permissive | Stricter | Ambiguous accepted |
| --- | --- | --- | --- | --- | --- |
| Parent | 6.0.4 | 61,555 | 0 | 0 | 0 |
| HEAD | 6.0.4 | 61,555 | 0 | 0 | 0 |
| Parent | 6.0.5 | 70,130 | 7,471 | 3 | 7,789 |
| HEAD | 6.0.5 | 61,284 | 0 | 0 | 0 |

The parent row on 6.0.5 shows the fuzz catches bug 30. The fuzz is not part of the probe count below.

## Controls

Probes ran through a scratch harness, because no committed script prints the resolved values and fixtures were needed. The harness root held byte-identical copies (`cmp`) of HEAD's `read-config.sh` and `resolve-platform.sh`, so the run record names `probe-access.sh`, not the real call site.

- **Sink**: `payload-key`, used only as a label. `--cases-file` replaced the corpus with hand-written `skills-config.yaml` fixtures.
- **Call sites**: `shared/resources/resolve-platform.sh:121` (`resolve_access`), `:439` (`tracker`), `:510` (`vcs`).
- **Evidence**: `measured`. 260 probes, bash and zsh. Every case's expected output carries the PyYAML version, so a wrong interpreter would have failed the legitimate cases.

Harness (`probe-access.sh`, at the scratch root):

```bash
#!/usr/bin/env bash
unset AGENT_SKILLS_ACCESS_TRACKER AGENT_SKILLS_ACCESS_VCS AGENT_SKILLS_CONFIG_TIER SKILLS_CONFIG_FILE JIRA_URL
yv=$(python3 -c 'import yaml; print(yaml.__version__)' 2>/dev/null)
root=$(cd "$(dirname "$0")" && pwd -P)
if source "$root/shared/resources/resolve-platform.sh" 2>/dev/null; then
  case "$1" in
    access_tracker) v=$ACCESS_TRACKER ;;
    access_vcs) v=$ACCESS_VCS ;;
    tracker) v=$TRACKER ;;
    vcs) v=$VCS ;;
  esac
  printf 'yaml=%s %s\n' "$yv" "$v"
else
  printf 'yaml=%s REFUSED\n' "$yv"
fi
```

Command, per field and version (the venv is first on `PATH`):

```bash
command node .claude/skills/review-security/references/security-probe.mjs \
  --sink payload-key --entry shell-argv:probe-access.sh --argv '["<field>","{input}"]' \
  --cases-file <cases.json> --repo-root <scratch-root> --record <this dir>/bug.30.security.1.run.json \
  --name "<control> pyyaml-<ver>" --call-site <site>
```

The harness, case generator and fuzzer are under `/tmp/claude-1000/s/998892362637/scratchpad/sec/` and will not survive a reboot.

## Machine block

```yaml
security_review:
  mode: diff
  probes_executed: 260
  escaped: 0
  evidence: measured    # computed by security-probe.mjs from the run record
  observation_limits:
    - "what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held"
  controls:
    - name: "access.tracker pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:resolve_access
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 48
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","{input}"]
    - name: "access.tracker pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:resolve_access
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 48
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_tracker","{input}"]
    - name: "vcs: pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:identity
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","{input}"]
    - name: "tracker: pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:identity
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","{input}"]
    - name: "access.vcs pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:resolve_access
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 46
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_vcs","{input}"]
    - name: "access.vcs pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:resolve_access
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 46
      escaped: 0
      shells: [bash, zsh]
      argv: ["access_vcs","{input}"]
    - name: "vcs: pyyaml-6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:identity
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["vcs","{input}"]
    - name: "tracker: pyyaml-6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:identity
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 18
      escaped: 0
      shells: [bash, zsh]
      argv: ["tracker","{input}"]
```

## Limits

1. A named entry point behaves correctly on the inputs supplied. The case set is not complete.
2. Probes ran on copies behind a harness, not inside a skill. The 51 bundled `references/read-config.sh` copies were not probed, but they match the source apart from the generated header and path rewrite.
3. Only the python tier was in scope. The awk tier was not reviewed.
4. PyYAML 6.0.3 and earlier were not run.
