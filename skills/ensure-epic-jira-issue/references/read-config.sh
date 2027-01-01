#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/read-config.sh. Regenerate via `npm run bundle`.
# read-config.sh — shared readers for skills-config.yaml.
#
# Usage (in a skill, script, or another shared resolver):
#   source shared/resources/read-config.sh
#
# Provides:
#   config_python                     — echo an interpreter that can parse YAML; return 1 if none
#   config_file_status                — echo missing | ok | malformed | unverified
#   read_config_key <key>             — top-level scalar. Echoes the value, "auto" when the key is
#                                       absent/null, or "__MAP__" when the key holds a mapping or
#                                       sequence rather than a scalar.
#   read_nested_config_key <p> <c>    — two-level scalar. Echoes the value or an empty string.
#   config_child_shape <parent>       — echo absent | mapping | scalar. Lets a caller reject a key
#                                       written in a shape it cannot honour, instead of silently
#                                       reading nothing out of it.
#
# Two tiers:
#   Tier 1 — python + pyyaml. Full YAML: distinguishes a mapping from a scalar, an absent key from
#            a parse failure, and understands the inline flow form. Its answer is AUTHORITATIVE —
#            when tier 1 runs, tier 2 is not consulted. (Letting an "absent" answer fall through to
#            awk is what made `tracker: null` halt: tier 1 correctly said "not configured", awk then
#            returned the literal text `null`, and validation rejected it.)
#   Tier 2 — awk. Handles `key: value`, two-level block mappings, and the inline flow mapping
#            `parent: {child: value}`. No dependencies.
#
# The tier-1 probe tries `python3` first and falls back to `python`, and is MEMOISED — it used to
# re-run `command -v` plus `import yaml` on every call, costing ten python spawns and about a second
# per `source`. The copies this file replaces invoked a bare `python`, which macOS has not shipped
# since 12.3, so tier 1 was dead on most machines and awk was silently the only tier.
#
# The config path and every key name are passed to python as ARGUMENTS, never spliced into the
# program text. Splicing made a path containing a quote both break the parse and execute arbitrary
# code.
#
# Testing hook: AGENT_SKILLS_CONFIG_TIER=awk forces the tier-2 path; =python skips the tier-2
# fallback. Unset (normal operation) tries tier 1, then tier 2. The tiers can only be told apart on
# inputs a real parser grades differently, so any suite covering those must force each tier
# explicitly — and must SKIP loudly, not silently pass, when the forced tier is unavailable.

# Where the config path came from. An explicit SKILLS_CONFIG_FILE is a redirect, and a redirect that
# lands on nothing must be refused rather than degraded — see the check in resolve-platform.sh.
#
# Decided by comparing against the literal default rather than by "was the variable set?", because
# this file is sourced more than once per shell (the resolver sources it as a sibling) and after the
# first source the variable is always set — by this very line. A memoised "was it set the first
# time?" answer is then wrong for a caller that sets the variable BETWEEN two sources, and wrong in
# the fail-open direction. Stateless is the fix: the only value this misreads is an explicit
# `SKILLS_CONFIG_FILE=skills-config.yaml`, which names the default and so behaves identically to
# leaving it unset.
if [ -n "${SKILLS_CONFIG_FILE:-}" ] && [ "$SKILLS_CONFIG_FILE" != "skills-config.yaml" ]; then
  # Quoted: `env` is a shell builtin, so an unquoted assignment is read by
  # ShellCheck (SC2209) as a mistyped `$(env)`. Both arms quoted for symmetry.
  _CONFIG_FILE_ORIGIN="env"
else
  _CONFIG_FILE_ORIGIN="default"
fi
SKILLS_CONFIG_FILE="${SKILLS_CONFIG_FILE:-skills-config.yaml}"

# Memoised probe result: "" = not yet probed, "-" = no usable interpreter, else the interpreter.
_CONFIG_PY=""
# The isolation flag that interpreter accepts: "-P", "-I", or "" (neither). See _config_probe.
_CONFIG_PY_ISOLATE=""
# "-E", or "-Es" when the user site could be inside the repository. See _config_probe.
_CONFIG_PY_BASE="-E"
# Prologue prepended to every probe command, for the same reason the shared program carries one.
_CONFIG_PY_SAFE_PATH='import sys; sys.path[:] = [p for p in sys.path if p not in ("", ".")]; '

# One program, three modes — so a single file read serves every question and there is one place
# where YAML semantics are decided. Sentinels are chosen to be impossible YAML scalars.
_CONFIG_PY_PROG='
import sys
# `python -c` prepends the CURRENT DIRECTORY to sys.path, so a file named yaml.py beside
# skills-config.yaml was imported instead of PyYAML — arbitrary code execution on merely sourcing
# the resolver, and total control of the resolved access value. This reader is carefully hardened
# against the config as DATA (record forgery, NUL, separators); that hardening is worth nothing if
# the parser itself can be replaced. `sys` is a builtin module and cannot be shadowed, so this
# runs before anything importable is touched. _config_probe additionally passes -P/-I where the
# interpreter supports it, which closes the same hole earlier (at site import) — this line is what
# covers the interpreters that support neither.
sys.path[:] = [p for p in sys.path if p not in ("", ".")]
import re
import yaml

# YAML says last-wins on a duplicate key; that is technically correct and operationally awful here.
# A copy-pasted second `access:` block made the first one vanish, silently resolving a declared
# `manual` back to `full` — and the same shape flipped `tracker:`. Treat a duplicate as the config
# error it is, so the malformed branch fails closed rather than quietly picking one.
class _StrictLoader(yaml.SafeLoader):
    def compose_node(self, parent, index):
        # An alias used as a KEY is the same node as the key it names. PyYAML keeps one pair per
        # node when it flattens a merge, so a local override was dropped and `manual` resolved to
        # `full` (bug 31). No config needs one, so refuse it. A mapping key has no index.
        if (index is None and isinstance(parent, yaml.MappingNode)
                and self.check_event(yaml.events.AliasEvent)):
            raise yaml.composer.ComposerError(
                None, None, "an alias is used as a mapping key", self.peek_event().start_mark)
        return super().compose_node(parent, index)

    def flatten_mapping(self, node):
        # PyYAML 6.0.5 keeps only the LAST `<<` key of a mapping, so a restriction merged by an
        # earlier line vanished and resolved to `full` (bug 30). Combine them into one list of
        # sources first, which every version merges whole. The order does not matter: _scan_keys
        # refuses overlapping sources. Overriding the method also covers its own recursion into a
        # source declared at the merge site.
        merges = [(k, v) for k, v in node.value if k.tag == "tag:yaml.org,2002:merge"]
        if len(merges) > 1:
            sources = []
            for _, v in merges:
                sources.extend(v.value if isinstance(v, yaml.SequenceNode) else [v])
            key = merges[0][0]
            joined = yaml.SequenceNode("tag:yaml.org,2002:seq", sources,
                                       start_mark=key.start_mark, end_mark=key.end_mark)
            node.value = [(key, joined)] + [
                (k, v) for k, v in node.value if k.tag != "tag:yaml.org,2002:merge"]
        super().flatten_mapping(node)

def _merge_source_keys(loader, mapping, seen=None):
    """Every key ONE mapping node contributes, including those it inherits through its own `<<`.

    The recursion is the point. Collecting only the keys written directly on the source made a
    nested merge invisible to the overlap check below: `<<: {<<: *restrictive, x: 1}` contributes
    `tracker` but spells only `x`, so pairing it with a permissive source read as disjoint and the
    permissive one won, silently, at exit 0. A NAMED source happened to be covered by accident —
    flatten_mapping mutates the anchored node in place when it is constructed, so its inherited keys
    are already written on it by the time the alias site is scanned — but a source declared AT the
    merge site is never constructed in its own right and so was never flattened.

    `seen` guards a recursive anchor, which is legal YAML and would otherwise spin here."""
    if seen is None:
        seen = set()
    if id(mapping) in seen:
        return set()
    seen.add(id(mapping))
    ks = set()
    for k, v in mapping.value:
        if getattr(k, "tag", None) == "tag:yaml.org,2002:merge":
            for sub in (v.value if isinstance(v, yaml.SequenceNode) else [v]):
                if isinstance(sub, yaml.MappingNode):
                    ks |= _merge_source_keys(loader, sub, seen)
            continue
        ks.add(loader.construct_object(k, deep=True))
    return ks

def _merge_source_keysets(loader, node):
    """The key sets each source of ONE `<<` contributes, as written.

    A source is a mapping node, or a sequence of them. An alias is already the anchored node by the
    time the composer is done, so no dereferencing is needed here."""
    sets = []
    for sub in (node.value if isinstance(node, yaml.SequenceNode) else [node]):
        if isinstance(sub, yaml.MappingNode):
            sets.append(_merge_source_keys(loader, sub))
    return sets

def _scan_keys(loader, node):
    """Reject a duplicate among the keys of ONE mapping node, as written."""
    seen = set()
    merged = []          # key sets contributed by every merge source at this mapping
    for k, v in node.value:
        if getattr(k, "tag", None) == "tag:yaml.org,2002:merge":
            # OVERLAPPING merge sources are the escalation: pyyaml resolves them last-wins and
            # silently, so an operator merging a restrictive default and then a permissive one gets
            # the permissive one with no diagnostic. DISJOINT sources are not — pyyaml merges them
            # deterministically, `<<: [*a, *b]` is the documented way to compose two blocks, and the
            # same composition spelled as two `<<` lines means exactly the same thing. Rejecting the
            # whole shape (an earlier, blunter version of this guard) refused a legal config and
            # halted the run, which is the opposite failure and just as bad.
            for ks in _merge_source_keysets(loader, v):
                for prior in merged:
                    clash = prior & ks
                    if clash:
                        raise ValueError(
                            "overlapping merge sources define %s" % (sorted(map(repr, clash))[0],))
                merged.append(ks)
            continue
        key = loader.construct_object(k, deep=True)
        if key in seen:
            raise ValueError("duplicate key: %r" % (key,))
        seen.add(key)

def _scan_merge_sources(loader, node):
    """Scan mappings that appear AS a merge source at this site.

    A merge source defined at the merge site — `<<: {a: 1, a: 2}`, or an anchor declared right
    there, or a sequence of such — is spliced in by flatten_mapping without ever being constructed
    in its own right, so it never reaches the duplicate check. Its duplicates then resolve
    last-wins, silently: a declared `manual` became `full`. A NAMED node is already covered,
    because it is constructed where it is defined."""
    for k, v in node.value:
        if getattr(k, "tag", None) != "tag:yaml.org,2002:merge":
            continue
        for sub in (v.value if isinstance(v, yaml.SequenceNode) else [v]):
            if isinstance(sub, yaml.MappingNode):
                _scan_keys(loader, sub)
                _scan_merge_sources(loader, sub)

def _no_dupes(loader, node):
    # Scan the keys AS WRITTEN, before flatten_mapping runs. Order matters twice over:
    #   * scanning before means a `<<` merge key is skipped explicitly rather than blowing up for
    #     want of a constructor (which graded a legal config malformed);
    #   * scanning before ALSO means an inherited key and a local key that overrides it are not
    #     mistaken for a duplicate — flatten_mapping PREPENDS the merged pairs, and overriding is
    #     the entire purpose of `<<`.
    _scan_keys(loader, node)
    _scan_merge_sources(loader, node)
    loader.flatten_mapping(node)
    # Generator, not a plain return: construct_yaml_map yields the dict before filling it, which is
    # what lets a recursive anchor resolve. Returning a finished dict broke those.
    for data in yaml.SafeLoader.construct_yaml_map(loader, node):
        yield data

_StrictLoader.add_constructor(
    yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _no_dupes)

def _err(exc):
    # `__ERR__:<line>:<reason>` — the same signal, now carrying WHY.
    #
    # A bare `__ERR__` made every halt generic, so the resolver had to enumerate the shapes this
    # reader rejects (duplicate key / two overlapping merge sources / a NUL byte) and hope the
    # operator recognised theirs. A yaml.YAMLError carries `problem_mark.line` and `problem`, and
    # the strict loader raises ValueError naming the offending key. Both beat a list of guesses.
    #
    # The reason is DATA and travels the same hardened transport as any value, so it is flattened
    # to one line, stripped to printable ASCII and truncated HERE — before framing, while the bulk
    # encoder separator check can still refuse it. Line 0 means no position was available, which is
    # the case for the semantic errors: they are about a key, not a column.
    mark = getattr(exc, "problem_mark", None)
    line = (mark.line + 1) if mark is not None else 0
    reason = getattr(exc, "problem", None) or str(exc)
    reason = " ".join(str(reason).split())
    reason = "".join(c for c in reason if 32 <= ord(c) < 127)[:120]
    return "__ERR__:%d:%s" % (line, reason)

path, mode = sys.argv[1], sys.argv[2]
try:
    # UTF-8 first: in a Latin-1 locale a byte-order mark read as part of the first key. A file that
    # is not UTF-8 is then read in the encoding of the locale.
    with open(path, "rb") as f:
        raw = f.read()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        # getencoding reports the locale itself. getpreferredencoding answers utf-8 in UTF-8 mode,
        # the default from Python 3.15 (bug 36). Python before 3.11 has only the latter.
        import locale
        enc = locale.getencoding() if hasattr(locale, "getencoding") else locale.getpreferredencoding(False)
        text = raw.decode(enc)
    d = yaml.load(text, Loader=_StrictLoader)
except Exception as exc:
    print(_err(exc)); sys.exit(0)
if d is None:
    d = {}
if not isinstance(d, dict):
    print("__ERR__:0:the top level of the file is not a mapping"); sys.exit(0)

def emit(v):
    if v is None:
        print("__NONE__")
    elif isinstance(v, bool):
        print("true" if v else "false")
    elif isinstance(v, (dict, list)):
        print("__MAP__")
    else:
        print(v)

def answer(spec):
    """Return (kind, payload). The KIND comes from provenance, never from what the payload spells —
    inferring it from the text meant a config containing the literal `__MAP__` was classified as a
    signal and obeyed, which is the forgery this framing exists to stop."""
    kind, _, rest = spec.partition(":")
    if kind == "status":
        return ("s", "ok")
    if kind == "key":
        return _scalar(d.get(rest))
    if kind == "shape":
        p = d.get(rest)
        return ("v", "absent" if p is None else ("mapping" if isinstance(p, dict) else "scalar"))
    if kind == "nested":
        parent, _, child = rest.partition(".")
        p = d.get(parent)
        if not isinstance(p, dict):
            return ("s", "__NONE__")
        v = p.get(child)
        # An empty access mode would read as "not configured", which is `full`. Hand the caller a
        # value it must reject instead (bug 33).
        if parent == "access" and isinstance(v, str) and not v.strip():
            return ("v", "(empty)")
        return _scalar(v)
    if kind == "stray":
        return _stray(re.compile(rest))
    if kind == "extra":
        # The first key of <parent> outside the known list, escaped to printable ASCII.
        parent, _, known = rest.partition(".")
        p = d.get(parent)
        for k in (p if isinstance(p, dict) else ()):
            if k not in known.split(","):
                return ("v", ascii(k)[:40])
        return ("s", "__NONE__")
    return ("s", "__ERR__")   # unknown spec — fail closed, never "absent"

def _stray(word):
    """The first thing here that nothing reads, although whoever wrote it meant something by it."""
    def name(k):
        return ascii(k)[:40]
    for k in d:
        # A pasted no-break or zero-width space makes `access` or an indented `tracker` a new key.
        if isinstance(k, bytes) or (isinstance(k, str) and not all(" " <= c <= "~" for c in k)):
            return ("v", "the key %s, which holds a character that is not plain text" % name(k))
        if isinstance(k, str) and k.lower() in ("tracker", "vcs") and k != k.lower():
            return ("v", "the key %s (write it in lower case)" % name(k))
    for parent in ("tracker", "vcs"):
        if isinstance(d.get(parent), list):
            return ("v", "a list under `%s:`" % parent)
    # Any key that reads as an access setting, anywhere but the top-level `access:` block.
    stack, seen = [(d, True)], set()
    while stack:
        node, top = stack.pop()
        if id(node) in seen:
            continue
        seen.add(id(node))
        if isinstance(node, dict):
            for k, v in node.items():
                if (isinstance(k, str) and not (top and k == "access")
                        and word.match(re.sub("[^a-z]", "", k.lower()))):
                    return ("v", "the key %s" % name(k))
                stack.append((v, False))
        elif isinstance(node, list):
            stack.extend((v, False) for v in node)
    return ("s", "__NONE__")

def _scalar(v):
    if v is None:
        return ("s", "__NONE__")
    if isinstance(v, bool):
        return ("v", "true" if v else "false")
    if isinstance(v, (dict, list)):
        return ("s", "__MAP__")
    return ("v", str(v))

if mode == "status":
    print("ok")
elif mode == "key":
    print(answer("key:" + sys.argv[3])[1])
elif mode in ("shape", "stray"):
    print(answer("%s:%s" % (mode, sys.argv[3]))[1])
elif mode in ("nested", "extra"):
    print(answer("%s:%s.%s" % (mode, sys.argv[3], sys.argv[4]))[1])
elif mode == "bulk":
    # One spawn, many answers, NUL-framed and TYPED: each record is
    #     <index> US <kind> US <payload> RS          US = 0x1f, RS = 0x1e, kind ∈ {v, s}
    # `v` = a value the config actually contains; `s` = a signal from this reader.
    #
    # Two earlier attempts failed here and both failures were the same mistake in different clothes:
    # putting data and control on one untyped channel. Bare lines let a multi-line value shift every
    # later answer. Escaping fixed the shifting but added an encoder with no decoder, and mangled the
    # trailing newline every block scalar carries, so a working config started halting.
    #
    # ASCII US/RS need no escaping: they survive command substitution (NUL does not — bash strips it,
    # which is why the obvious choice is unusable here) and do not occur in a real config. And they
    # are belt to the kind bytes braces: a value that somehow contained a separator could at worst
    # truncate its own record, which then fails enum validation loudly. A config containing the
    # literal text `__MAP__` arrives as DATA and is validated like any other value, rather than being
    # obeyed as a signal.
    out = []
    for i, spec in enumerate(sys.argv[3:], 1):
        kind, payload = answer(spec)
        # An unescaped framing is only safe if the payload cannot contain a separator. Without this
        # a value could inject a whole record — records are emitted in index order, and the decoder
        # takes the FIRST match, so a payload in record N lands ahead of every real record after it
        # and wins. That silently turned a declared `manual` into `full`.
        #
        # NUL is here for a different reason than US/RS: it frames nothing, but bash and zsh DELETE
        # it during command substitution, so `access.tracker: "\0"` arrived as an empty payload and
        # read as unconfigured — full, exit 0, no warning. Three bytes the transport cannot carry;
        # refusing costs nothing, since no legal value (enum or filesystem path) contains any of them.
        if any(c in payload for c in ("\x1f", "\x1e", "\x00")):
            kind, payload = "s", "__ERR__"
        # A block scalar always carries a trailing newline; `$( )` used to strip it, so stripping
        # here keeps the bulk path and the individual readers agreeing on the same file.
        if kind == "v":
            payload = payload.rstrip("\n")
        out.append("%d\x1f%s\x1f%s\x1e" % (i, kind, payload))
    sys.stdout.write("".join(out))
'

# _config_probe — populate $_CONFIG_PY; return 0 when tier 1 is usable.
#
# Deliberately sets a global and echoes nothing. Every reader below runs inside a command
# substitution, so a probe that returned its answer on stdout would be memoising into a subshell
# that exits immediately — the cache would never reach the parent and the probe would re-run on
# every call. That is what made one `source` cost ten python spawns. The probe therefore runs ONCE
# at source time (bottom of this file) and the readers consult the variable.

# `PATH` without its relative and empty entries. No word splitting: zsh does none.
_config_abs_path() {
  local rest="${PATH}:" entry out=""
  while [ -n "$rest" ]; do
    entry=${rest%%:*}
    rest=${rest#*:}
    # bash expands a quoted `~/` when it searches, so it is a place the user can name.
    case "$entry" in \~/*) entry="${HOME:-}/${entry#??}" ;; esac
    case "$entry" in /*) out="$out${out:+:}$entry" ;; esac
  done
  printf '%s' "$out"
}

# _config_real_dir [dir] — its physical path. bash keeps a leading `//`, which would make two paths to
# one place differ. `builtin`, redirected: what a caller's `cd` wrapper or `chpwd` hook prints is not
# a path.
_config_real_dir() {
  local real
  real=$(CDPATH='' builtin cd -P -- "${1:-.}" >/dev/null 2>&1 && builtin pwd -P) || return 1
  case "$real" in //*) real=${real#/} ;; esac
  printf '%s' "$real"
}

# The repository the current directory is in, as a physical path; outside one, the directory itself.
_config_repo_root() {
  local here dir
  here=$(_config_real_dir .) || here=$(builtin pwd -P 2>/dev/null) || here=/
  dir=$here
  while [ -n "$dir" ] && [ ! -e "$dir/.git" ]; do dir=${dir%/*}; done
  printf '%s' "${dir:-$here}"
}

# Python's `--user` install location is trusted only as an absolute path outside the repository
# root (outside a repository, the current directory). `HOME=.` and a relative or in-repository
# `PYTHONUSERBASE` are not; one elsewhere, as an XDG layout sets, is. A home directory that is
# itself a repository (dotfiles) keeps its install, unless git tracks files in it.
_config_user_site_safe() {
  local base="${PYTHONUSERBASE:-${HOME:-}/.local}" root dir tracked
  case "$base" in /*) ;; *) return 1 ;; esac
  base=$(_config_real_dir "$base") || return 0 # nothing to load
  root=$(_config_repo_root)
  dir=""
  [ -e "$root/.git" ] && dir=$root
  case "$base/" in "$root"/*) ;; *) return 0 ;; esac
  [ -n "$dir" ] && [ "$root" = "$(_config_real_dir "${HOME:-/nonexistent}")" ] || return 1
  # Only `lib`, where Python's site is: dotfiles often track scripts in `~/.local/bin`.
  tracked=$(git -c core.fsmonitor= -C "$root" ls-files -- "$base/lib" 2>/dev/null) && [ -z "$tracked" ]
}

# _config_try_python <interpreter> — use it when it can import pyyaml; return 1 when it cannot.
_config_try_python() {
  local flag
  # Pick the strongest isolation this interpreter accepts AND under which pyyaml is still
  # importable. Order matters and so does the second half of that sentence:
  #   -P  (3.11+) drops only the current directory from sys.path — exactly the hole, nothing else.
  #   -I  (3.4+)  also ignores PYTHONPATH and user site-packages. That closes the hole one step
  #               earlier (before `site` runs) but can hide a `pip install --user pyyaml`, and
  #               demoting such a host to the awk tier would be a worse outcome than the risk —
  #               hence the import check per flag rather than a blind choice by version.
  #   ""          neither flag exists; the program's own sys.path prologue is the whole defence.
  # -E goes with every flag: -P honours PYTHON* variables, and `PYTHONPATH=.` in a developer's
  # shell let the repository run its own code (bug 33).
  for flag in -P -I ""; do
    if [ -n "$flag" ]; then
      "$1" "$_CONFIG_PY_BASE" "$flag" -c "${_CONFIG_PY_SAFE_PATH}import yaml" >/dev/null 2>&1 || continue
    else
      "$1" "$_CONFIG_PY_BASE" -c "${_CONFIG_PY_SAFE_PATH}import yaml" >/dev/null 2>&1 || continue
    fi
    _CONFIG_PY="$1"
    _CONFIG_PY_ISOLATE="$flag"
    return 0
  done
  return 1
}

# _config_find_python <name> <search path> <repository root> — try every <name> on the path, in
# order. Only the first used to be tried, so an active virtual environment without pyyaml halted a
# config the system Python could read (bug 35). The first is the one the user's own shell runs; a
# later one is used only from outside the repository, whose files may not be the user's.
#
# The files are looked up by path, not with `command -v`: a caller's alias or function of this name
# is not an interpreter, and one hid pyyaml or named a file in the repository (bug 34).
_config_find_python() {
  local rest="$2:" entry real first=1
  while [ -n "$rest" ]; do
    entry=${rest%%:*}
    rest=${rest#*:}
    [ -f "$entry/$1" ] && [ -x "$entry/$1" ] || continue
    if [ -z "$first" ]; then
      real=$(_config_real_dir "$entry") || continue
      case "$real/" in "${3%/}"/*) continue ;; esac
    fi
    first=""
    _config_try_python "$entry/$1" && return 0
  done
  return 1
}

_config_probe() {
  [ "${AGENT_SKILLS_CONFIG_TIER:-}" = "awk" ] && return 1
  if [ -z "$_CONFIG_PY" ]; then
    _CONFIG_PY="-"
    local search root
    # The user site runs `usercustomize.py` and can supply `yaml`, so it is switched off when it
    # could be the repository's own (bug 34).
    _CONFIG_PY_BASE="-E"
    _config_user_site_safe || _CONFIG_PY_BASE="-Es"
    # A relative or empty `PATH` entry would run a `python` the repository ships (bug 34).
    search=$(_config_abs_path)
    root=$(_config_repo_root)
    _config_find_python python3 "$search" "$root" || _config_find_python python "$search" "$root" || :
  fi
  [ "$_CONFIG_PY" != "-" ]
}

# Public form — echoes the interpreter, for callers and tests that want to know which one won.
config_python() {
  _config_probe || return 1
  echo "$_CONFIG_PY"
}

_config_py_run() {
  # _config_py_run <mode> [args...] — run the shared program, or return 1 if tier 1 is unavailable.
  _config_probe || return 1
  # Two explicit branches rather than an unquoted "$flag": an empty unquoted expansion is elided by
  # both shells, but relying on that is exactly the class of shell subtlety this file has already
  # been bitten by twice (${!var}, $ACCESS_MODES). Spell it out.
  # A crash (a value python cannot print) is a refusal, never "tier 1 unavailable": the awk tier
  # skipped its subset scan when the probe succeeded, so it must not answer in its place (bug 32).
  if [ -n "$_CONFIG_PY_ISOLATE" ]; then
    "$_CONFIG_PY" "$_CONFIG_PY_BASE" "$_CONFIG_PY_ISOLATE" -c "$_CONFIG_PY_PROG" "$SKILLS_CONFIG_FILE" "$@" 2>/dev/null
  else
    "$_CONFIG_PY" "$_CONFIG_PY_BASE" -c "$_CONFIG_PY_PROG" "$SKILLS_CONFIG_FILE" "$@" 2>/dev/null
  fi || printf '__ERR__:0:the config reader failed on this file\n'
}

# _config_awk <awk args...> — run awk on the config file, silently. A relative path gets `./`, or awk
# takes one holding `=` for a variable assignment and reads stdin instead (bug 33). Not a `<`
# redirect: zsh reports a missing file from a redirect whatever `2>/dev/null` says. LC_ALL=C: in a
# UTF-8 locale `.*` stops at a byte that is not valid UTF-8, so a comment read as content (bug 34).
_config_awk() {
  local file="$SKILLS_CONFIG_FILE"
  case "$file" in
    /*) : ;;
    *) file="./$file" ;;
  esac
  LC_ALL=C awk "$@" "$file" 2>/dev/null
}

# A key, with everything but its letters removed, that reads as an access setting: `access_tracker`,
# `tracker.access`, `accessTracker`, `jira_tracker_access`, `access_restriction`. The middle group
# is `access` with letters doubled, dropped or swapped (`acess`, `acccess`, `acsess`). One
# definition, used by both tiers.
_CONFIG_ACCESS_WORD='^((tracker|vcs|jira|github|agent|skills)s?)*(a+cc+e+s+|a+c+e+ss+|a+c+s+e+s+|a+s+c+e+s+|accs+)(es)?((tracker|vcs|level|mode|control|restriction|rule|policy|policies|right|limit|setting|config)s?|to)*$'

# config_file_status — can skills-config.yaml be trusted?
#
#   missing     — no file. Every key is absent; callers use their defaults.
#   ok          — tier 1 parsed it and it is a mapping (or empty).
#   malformed   — tier 1 failed to parse it, or tier 2 saw a line that cannot be valid YAML.
#   unverified  — tier 2 only, nothing obviously wrong. NOT a promise of validity.
#
# The distinction matters to one caller: resolve-platform.sh fails closed on `malformed` when an
# `access:` block is present, because silently degrading an access control to its permissive default
# is the one failure that must never happen.
config_file_status() {
  local out
  [ -f "$SKILLS_CONFIG_FILE" ] || { echo missing; return 0; }

  if out=$(_config_py_run status); then
    [ "$out" = "ok" ] && echo ok || echo malformed
    return 0
  fi

  # Tier 2: reject only what cannot be valid YAML in block context — a line whose first non-space
  # character is ':'. Nothing else.
  #
  # This lint used to also require every non-indented line to look like `key:`, which rejected
  # perfectly legal files: a root-level block sequence (`- item` at column 0), a quoted key, a key
  # containing '/' or a space. With an `access:` block present those became a hard halt, and only on
  # hosts without pyyaml — so the same file worked on one machine and bricked the pipeline on
  # another. A heuristic that is not a parser must not invent malformation it cannot prove.
  #
  # Block scalars are still tracked so their free-form body is never graded as YAML.
  if _config_awk '
    {
      n = match($0, /[^ \t]/)
      indent = (n ? n - 1 : -1)
    }
    /^[[:space:]]*$/                         { next }
    in_bs && indent > bs_indent              { next }
                                             { in_bs = 0 }
    /^[[:space:]]*#/                         { next }
    /:[[:space:]]*[|>][0-9+-]*[[:space:]]*$/ { in_bs = 1; bs_indent = indent; next }
    /^[[:space:]]*:/                         { bad = 1; exit }
    END                                      { exit (bad ? 1 : 0) }
  '; then
    echo unverified
  else
    echo malformed
  fi
}

# ── Tier 2's grammar: the documented strict subset ──────────────────────────────────────────────
#
# Tier 2 is a set of anchored line regexes, not a parser, and until now it had only TWO answers:
# a value, or absent. Everything it could not read fell into "absent" — which for `access:` means
# `full`. A merge key, an anchor, a quoted key, a space before the colon: each read as absent, at
# exit 0, with nothing printed, while tier 1 read the declared restriction. Six QA cycles in
# task.51 each closed one more spelling and each left the siblings open, because a regex added per
# spelling is not a grammar.
#
# This is the third answer. `__UNSUPPORTED__` says "I did not read this", which is a different
# statement from "it is not there", and the resolver halts on it rather than defaulting.
#
# WHAT IS REFUSED is judged by ONE question: can this construct change what one of the six keys
# this reader consumes resolves to, relative to what its own line says? Two answers, and they have
# different blast radii:
#
#   NON-LOCAL — an anchor, an alias, a merge key, a flow mapping spanning lines, an explicit tag, a
#   BOM, a document separator. Each can move or reinterpret content declared elsewhere, so a
#   line-oriented scanner cannot bound which key it affects. Refused FILE-WIDE. Local reasoning
#   about "but that anchor is inside a section we never read" is exactly what failed six times in
#   task.51, and the aliasing family is narrow enough that a real config rarely carries one.
#
#   LOCAL — a quoted key, a space before the colon, an explicit `? key`. These change only how ONE
#   key is spelled, and only that key. `"access":` hides the access block from `^access:` and must
#   be refused; `"my key": 1` beside a perfectly readable `access:` block cannot mislead anything
#   and refusing it would lock a consumer out of their own config for a key we never read. So these
#   are refused only when the key so spelled is one this reader CONSUMES ($_CONFIG_GUARDED_KEYS),
#   or when the quoting hides an escape a parser would resolve and this scanner cannot.
#
# That is a closed rule over a closed key set — a grammar, not one more spelling patched shut.
#
# Everything else is read from its own line and cannot mislead, so nesting at ANY depth, block
# sequences, flow sequences and sequences-of-mappings are IGNORABLE and never refused. A
# shape-based subset ("nothing deeper than two levels") would refuse this project own documented
# example config — see docs/reference/configuration.md, whose canonical block carries three- and
# four-level nesting, a flow sequence and a sequence of mappings.
#
# RELATIONSHIP TO config_file_status's awk lint — they are INDEPENDENT and stay that way.
# config_file_status answers "is this YAML at all" and rejects only what cannot be valid YAML in
# block context. This scan answers "can I read it CORRECTLY". A file can be flawless YAML and still
# sit outside the subset; that is the entire point. Two overlapping awk lints with an unstated
# relationship drift — the way _config_denull drifted across two call sites — so the relationship
# is stated here and in config_file_status's own header rather than left to be inferred.
#
# `access:` is NOT read on this tier. Bugs 30 to 34 each closed one more layout and left the next
# one reading as absent, which is `full`; resolve-platform.sh now halts on any file that may mention
# access when tier 1 is unavailable, so this scan only protects identity and the path keys.
#
# "-"  = within the subset, or tier 1 is authoritative, or there is no file.
# else = "<line>:<construct>" naming the FIRST construct outside it.
_CONFIG_SUBSET_VERDICT=""

# Every key any reader in this file can be asked for — the closed set the LOCAL rules above are
# judged against. It is deliberately a LIST rather than a lookup on the caller args: the scan runs
# once, at source time, before any reader is called, so it cannot know what will be asked. Keep it
# in step with the call sites:
#
#   read_config_key                 tracker | vcs
#   read_nested_config_key          prd.prdShardedLocation | architecture.architectureShardedLocation
#                                   observations.workspace | subagents.wallClockMinutes (set-waiting-on.sh)
#   read_nested_config_key_strict   access.tracker | access.vcs
#                                   changelog.enforce (changelog-enforce.sh)
#   config_child_shape              access
#
# Widening the surface without widening this list would re-open the hole for the new key, quietly.
# tracker-access.test.sh pins the list against the live call sites so that cannot pass unnoticed.
_CONFIG_GUARDED_KEYS='access|tracker|vcs|prd|architecture|prdShardedLocation|architectureShardedLocation|observations|workspace|subagents|wallClockMinutes|changelog|enforce'

# Where a guarded key COUNTS as consumed, for a key whose bare name is too generic to guard at any
# depth. `name:-` = only as a top-level key; `name:parent` = only as a child of that top-level
# parent. A key not listed here is guarded wherever it appears, as before. Without this, guarding
# `enforce` refused a consumer config holding a quoted `"enforce":` under some unrelated block, and
# every reader — `tracker` included — answered __UNSUPPORTED__ (task.241, BUG-3). Every name here
# must also be in _CONFIG_GUARDED_KEYS: this narrows the guard, it never adds one.
_CONFIG_GUARDED_SCOPES='changelog:-,enforce:changelog'

# _config_subset_scan — populate $_CONFIG_SUBSET_VERDICT. Echoes nothing.
#
# ONE awk pass, run ONCE at source time from the bottom of this file — exactly like _config_probe,
# and for exactly its reason: every reader here runs inside a command substitution, so a scan
# memoised on first use caches into a subshell that exits immediately, never reaches the parent,
# and re-runs on every call. That is what made one `source` cost ten python spawns. A
# `$(_config_subset_scan)` call site is self-defeating — the `$( )` is the very subshell the memo
# cannot escape.
#
# Skipped entirely when tier 1 is usable: tier 1 is authoritative when it runs and tier 2 is never
# consulted, so the subset is not a property of that run and scanning would cost an awk spawn to
# produce an answer nobody may act on. That is also what keeps the merge-key and anchor configs
# tier 1 supports working exactly as before.
#
# LC_ALL=C so the byte-order-mark test compares bytes and the character classes stay byte-oriented
# across BWK awk, gawk and mawk.
_config_subset_scan() {
  _CONFIG_SUBSET_VERDICT="-"
  [ "${AGENT_SKILLS_CONFIG_TIER:-}" = "python" ] && return 0
  _config_probe && return 0
  [ -f "$SKILLS_CONFIG_FILE" ] || return 0
  [ -r "$SKILLS_CONFIG_FILE" ] || return 0

  _CONFIG_SUBSET_VERDICT=$(LC_ALL=C awk -v guarded="$_CONFIG_GUARDED_KEYS" -v scopes="$_CONFIG_GUARDED_SCOPES" '
    function refuse(what) { printf "%d:%s", NR, what; found = 1; exit }
    # True when a key name is one this reader consumes AT THIS POSITION — the LOCAL rules refuse
    # only those. A scoped name (see _CONFIG_GUARDED_SCOPES) counts only at its own position, read
    # from the current line indent and the top-level key the line sits under.
    function consumed(name) {
      if (name !~ ("^(" guarded ")$")) return 0
      if (!(name in scope)) return 1
      if (scope[name] == "-") return (indent == 0)
      return (indent > 0 && top == scope[name])
    }

    BEGIN {
      # Built here rather than written inline because the program is inside shell single quotes,
      # so a literal apostrophe cannot appear in it. \047 is the POSIX octal escape for one.
      QKEY = "^[[:space:]]*[\"\047][^\"\047]*[\"\047][[:space:]]*:"
      ns = split(scopes, sc, ",")
      for (i = 1; i <= ns; i++) { split(sc[i], kv, ":"); scope[kv[1]] = kv[2] }
    }

    # A BOM sits before the first key and hides it from every anchored regex below.
    NR == 1 && substr($0, 1, 3) == "\357\273\277" { refuse("a UTF-8 byte-order mark") }
    NR == 1 && (substr($0, 1, 2) == "\377\376" || substr($0, 1, 2) == "\376\377") { refuse("a UTF-16 byte-order mark") }

    # YAML also breaks a line at a lone CR, U+0085, U+2028 and U+2029. awk does not, so what it
    # reads as one line, perhaps a comment, is several lines to a parser.
    /\r./                                    { refuse("a bare carriage return as a line break") }
    /\302\205|\342\200\250|\342\200\251/     { refuse("a Unicode line break") }

    { n = match($0, /[^ \t]/); indent = (n ? n - 1 : -1) }

    /^[[:space:]]*$/                         { next }
    # A block scalar body is free text, not YAML. Grading it would refuse prose.
    in_bs && indent > bs_indent              { next }
                                             { in_bs = 0 }
    /^[[:space:]]*#/                         { next }

    # A `---` before any content starts the only document there is.
    !started && /^---[ \t]*(#.*)?\r?$/       { next }
    /^---([[:space:]]|$)/                    { refuse("a document separator (`---`)") }
    /^\.\.\.[[:space:]]*$/                   { refuse("a document separator (`...`)") }

    # Every top-level key is read at column 0, so a document written any other way hides them all.
    !started {
      started = 1
      if (indent > 0) refuse("an indented document")
      if ($0 ~ /^[{[]/) refuse("a flow-style document")
    }

    # A trailing comment cannot alias anything, and scanning it would refuse a config that merely
    # DESCRIBES an anchor. Stripping can only remove text, so it can never invent a refusal.
    { s = $0; sub(/[[:space:]]#.*$/, "", s); sub(/[[:space:]]+$/, "", s) }
    # Judged on the stripped line: a comment ending `: >` is not a block scalar header. The header
    # line itself is still checked below; only its body is skipped.
    s ~ /:[[:space:]]*[|>][0-9+-]*$/         { in_bs = 1; bs_indent = indent }

    # The top-level key every following indented line sits under — what a scoped key is judged by.
    indent == 0 { top = s; sub(/^["\047]/, "", top); sub(/["\047]?[[:space:]]*:.*$/, "", top) }

    s ~ /^[[:space:]]*<<[[:space:]]*:/            { refuse("a merge key (`<<`)") }
    s ~ /^[[:space:]]*\?([[:space:]]|$)/          { refuse("an explicit key (`? key`)") }
    s ~ /^[[:space:]]*:([[:space:]]|$)/           { refuse("an explicit key value (`: value`)") }
    # `&` in a real value is always mid-token (a URL query), so requiring a non-space after it is
    # both strict and safe. `*` is looser on purpose in the other direction: a leading alphanumeric
    # matches every real alias name and excludes the globs a path value plausibly carries
    # (`*.env`, `**/x`), which would otherwise be refused for looking like one.
    #
    # That narrowness means the alias rule alone MISSES an alias whose name starts with a
    # non-alphanumeric — `*.d` is a legal alias, and this pattern does not match it. It is not a
    # hole, and the reason is structural rather than lucky: a legal alias requires its anchor to
    # have been declared EARLIER in the same file, `&[^[:space:]]` matches that anchor whatever its
    # name, and the scan reports the FIRST construct it meets. The anchor line is always first, so
    # the file is refused before the alias line is reached. The alias rule is therefore defence in
    # depth, not the primary catch — do not "tighten" it to `[^[:space:]]` without checking what
    # that does to a path value containing a glob.
    s ~ /(^|[[:space:]])&[^[:space:]]/            { refuse("an anchor (`&name`)") }
    s ~ /(^|[[:space:]])\*[A-Za-z0-9_]/           { refuse("an alias (`*name`)") }
    s ~ /(^|[[:space:]])![^[:space:]]/            { refuse("an explicit tag (`!tag`)") }
    # LOCAL rules — the key name decides, because only the key so spelled can be misread.
    s ~ QKEY {
      qk = s
      sub(/^[[:space:]]*["\047]/, "", qk)
      sub(/["\047][[:space:]]*:.*$/, "", qk)
      # A backslash inside a quoted key is an escape a parser resolves and this scanner cannot, so
      # the name it compares is not the name pyyaml would see. Refuse rather than compare.
      if (index(qk, "\\") > 0) refuse("a quoted key containing an escape")
      if (consumed(qk)) refuse("a quoted key (`\"" qk "\":`)")
    }
    s ~ /^[[:space:]]*(-[[:space:]]+)?[A-Za-z0-9_.-]+[[:space:]]+:/ {
      sk = s
      sub(/^[[:space:]]*(-[[:space:]]+)?/, "", sk)
      sub(/[[:space:]]+:.*$/, "", sk)
      if (consumed(sk)) refuse("a space before the colon (`" sk " :`)")
    }

    # A DUPLICATED guarded key. YAML resolves a duplicate last-wins; this reader\047s tier-2 block
    # matcher takes the FIRST match and exits. So `access:` written twice resolves to whichever
    # value was written first — and when that is the permissive one, a config whose author plainly
    # meant the second block silently grants more than it declares, at rc=0. Tier 1 refuses the
    # shape outright (see _no_dupes), so tier 2 was the only tier that both accepted it and picked
    # the permissive reading. read-config.sh\047s own header names this shape as the reason tier 1
    # rejects duplicates: "a copy-pasted second `access:` block made the first one vanish, silently
    # resolving a declared `manual` back to `full`".
    #
    # Scoped to the CONSUMED keys, like the other local rules. A duplicated `jira:` cannot change
    # what any of the six keys resolves to, and refusing it would halt a consumer over a section
    # this reader never reads — the over-refusal the subset is shaped to avoid.
    {
      if (indent == 0) {
        cur_parent = ""; child_indent = -1
        if (match(s, /^[A-Za-z0-9_.-]+[[:space:]]*:/)) {
          k = substr(s, RSTART, RLENGTH); sub(/[[:space:]]*:$/, "", k)
          if (consumed(k)) {
            if (k in seen_top) refuse("a duplicate `" k ":` key")
            seen_top[k] = 1
            cur_parent = k
            for (ck in seen_child) delete seen_child[ck]
          }
        }
      } else if (cur_parent != "" && match(s, /^[[:space:]]+[A-Za-z0-9_.-]+[[:space:]]*:/)) {
        # Only the FIRST child level under a consumed parent — that is the only level the nested
        # readers look at, so a repeat deeper down cannot change what they return.
        ck = s; sub(/^[[:space:]]+/, "", ck); sub(/[[:space:]]*:.*$/, "", ck)
        ci = match(s, /[^ \t]/) - 1
        if (child_indent < 0) child_indent = ci
        if (ci == child_indent) {
          if (ck in seen_child) refuse("a duplicate `" ck ":` key under `" cur_parent ":`")
          seen_child[ck] = 1
        }
      }
    }

    # An unbalanced `{` opens a flow mapping the next line continues — the shape that used to read
    # as "not configured" and resolve access to `full`. Counting braces (rather than matching the
    # opener) also catches a bare `{` continuation line. Quoted values carrying balanced braces,
    # like `branchPattern: "epic/{p}.{n}.{slug}"`, are unaffected.
    { if (gsub(/\{/, "{", s) > gsub(/\}/, "}", s)) refuse("a flow mapping spanning lines") }

    END { if (!found) printf "-" }
  ' 2>/dev/null <"$SKILLS_CONFIG_FILE")

  # An awk that died, or a file it could not read, must not read as "clean".
  [ -n "$_CONFIG_SUBSET_VERDICT" ] || _CONFIG_SUBSET_VERDICT="0:an unreadable file"

  # awk cannot be relied on to see a NUL, so count them outside it (UTF-16 or UTF-32, no BOM).
  if [ "$_CONFIG_SUBSET_VERDICT" = "-" ] &&
    [ "$(LC_ALL=C tr -d '\000' 2>/dev/null <"$SKILLS_CONFIG_FILE" | wc -c)" -ne "$(wc -c <"$SKILLS_CONFIG_FILE")" ]; then
    _CONFIG_SUBSET_VERDICT="0:a NUL byte (a UTF-16 or UTF-32 file)"
  fi
}

# _config_subset_refuses — true when the tier-2 scan found a construct outside the subset.
# The `-n` guard matters: an EMPTY verdict means the scan has not run (read-config.sh sourced
# without reaching the bottom of the file), which is not the same as "outside the subset" and must
# not be read as one.
_config_subset_refuses() {
  [ -n "$_CONFIG_SUBSET_VERDICT" ] && [ "$_CONFIG_SUBSET_VERDICT" != "-" ]
}

# config_child_shape <parent> — absent | mapping | scalar
# A caller that only knows how to read `parent.child` uses this to tell "not configured" from
# "configured in a shape I am about to ignore". Ignoring it silently is how `access: manual`
# resolved to `full` with exit 0.
config_child_shape() {
  local parent="$1" out
  if out=$(_config_py_run shape "$parent"); then
    case "$out" in
      absent | mapping | scalar) echo "$out"; return 0 ;;
      __ERR__ | __ERR__:*) : ;;
    esac
  fi
  [ "${AGENT_SKILLS_CONFIG_TIER:-}" = "python" ] && { echo absent; return 0; }

  _config_awk -v p="$parent" '
    $0 ~ "^"p":[[:space:]]*$"      { print "mapping"; found=1; exit }
    $0 ~ "^"p":[[:space:]]*\\{"    { print "mapping"; found=1; exit }
    $0 ~ "^"p":[[:space:]]*#"      { print "mapping"; found=1; exit }
    $0 ~ "^"p":[[:space:]]*[^[:space:]]" { print "scalar"; found=1; exit }
    END { if (!found) print "absent" }
  '
}

# _config_denull <value> — echo "" for any YAML null spelling, otherwise the value unchanged.
#
# Shared by BOTH readers. It lived inline in read_config_key first and the nested reader was left
# without it, so `access.tracker: null` halted every guarded call site on an awk-only host and
# `architectureShardedLocation: ~` produced ARCH_ROOT=~ — which unquoted expands to $HOME. One
# definition is the fix; two call sites of one helper cannot drift the way two copies did.
_config_denull() {
  case "$1" in
    null | Null | NULL | '~' | '') printf '' ;;
    *) printf '%s' "$1" ;;
  esac
}

read_config_key() {
  local key="$1" val=""
  # Tier 1 is authoritative when it runs — including when it says "absent".
  if val=$(_config_py_run key "$key"); then
    case "$val" in
      __NONE__) echo auto;     return 0 ;;
      __MAP__)  echo __MAP__;  return 0 ;;
      __ERR__ | __ERR__:*) : ;;             # unparseable — let awk try
      "")       : ;;                        # interpreter died — let awk try
      *)        echo "$val";   return 0 ;;
    esac
  fi

  [ "${AGENT_SKILLS_CONFIG_TIER:-}" = "python" ] && { echo auto; return 0; }

  # Tier 2 only, and file-wide: an aliasing construct anywhere may change what a later line means,
  # so the verdict is not per-key. Returning "absent" here is what silently granted `full` — the
  # defect this whole task exists to close. Read the global; do NOT re-scan (see _config_subset_scan).
  _config_subset_refuses && { echo "__UNSUPPORTED__"; return 0; }


  # Tier 2: simple top-level `key: value`. Strips a trailing inline comment and surrounding quotes —
  # without which `tracker: "jira"` and `tracker: jira  # why` would be rejected by validation, both
  # being legal YAML naming a legal platform.
  #
  # The value is everything after the FIRST colon, taken from the whole line. Splitting on `-F': *'`
  # and taking $2 truncated at the SECOND colon, so the documented flow form
  # `tracker: {workflowFile: .github/tracker-workflow.yaml}` (docs/reference/configuration.md)
  # yielded the field `{workflowFile`, which reached validate_enum and was rejected — and with this
  # task's `|| exit 1` guards on every call site, that aborted the run. It aborted it on the DEFAULT
  # tier of a stock macOS host, where /usr/bin/python3 ships without pyyaml, so the awk tier is the
  # only tier. A flow mapping or sequence is reported as __MAP__, which is what tier 1 already
  # returns for it and what the resolver reads as "no scalar override" → auto.
  val=$(_config_awk "/^${key}:/{
    v = \$0
    sub(/^[^:]*:[[:space:]]*/, \"\", v)
    if (v ~ /^[{[]/) { print \"__MAP__\"; exit }
    sub(/[[:space:]]+#.*\$/, \"\", v)
    gsub(/^[[:space:]]+|[[:space:]]+\$/, \"\", v)
    gsub(/^[\"\\047]|[\"\\047]\$/, \"\", v)
    print v
    exit
  }")
  # __MAP__ is this reader's own signal, not a config value — pass it through untouched so the
  # caller resolves it exactly as it does the tier-1 answer.
  [ "$val" = "__MAP__" ] && { echo __MAP__; return 0; }
  val=$(_config_denull "$val")
  [ -z "$val" ] && val="auto"
  echo "$val"
}

read_nested_config_key() {
  # Args: $1 = parent key (e.g. "prd"), $2 = child key (e.g. "prdShardedLocation")
  # Echoes the value or empty string — NEVER a sentinel.
  #
  # `__UNREADABLE__` (awk met a flow map it cannot read on one line) is meaningful only to the
  # access path, which halts on it. It used to be returned for ANY parent, so resolve-paths.sh —
  # which by contract never fails — produced PRD_ROOT=__UNREADABLE__, consumed by 34 files, and
  # render-retro.sh got as far as `mkdir -p "__UNREADABLE__"`. Callers that want the signal ask for
  # it explicitly via read_nested_config_key_strict.
  local parent="$1" child="$2" val="" raw
  if raw=$(_config_py_run nested "$parent" "$child"); then
    case "$raw" in
      # Tier 1 ran and found nothing — authoritative. Do not let awk invent an answer.
      __NONE__ | __MAP__) echo ""; return 0 ;;
      __ERR__ | __ERR__:*) : ;;              # unparseable — let awk try
      "")                 : ;;               # interpreter died — let awk try
      *)                  echo "$raw"; return 0 ;;
    esac
  fi

  [ "${AGENT_SKILLS_CONFIG_TIER:-}" = "python" ] && { echo ""; return 0; }

  # This reader NEVER fails and NEVER emits a sentinel — resolve-paths.sh is its caller and its
  # roots have safe defaults. `__UNSUPPORTED__` is mapped to "" here for exactly the reason
  # `__UNREADABLE__` was: the sentinel reached PRD_ROOT, which 34 files consume, and render-retro.sh
  # got as far as `mkdir -p "__UNREADABLE__"`. Callers that want the signal use the _strict variant.
  _config_subset_refuses && { echo ""; return 0; }

  # Tier 2: block form (`^parent:` then an indented `child:`) and the inline flow form
  # (`parent: {child: value, ...}`). The flow form used to read as empty here, so an operator who
  # wrote `access: {tracker: manual}` silently got the permissive default on any host without pyyaml.
  val=$(_config_awk -v p="$parent" -v c="$child" '
    # A blank or comment line, at any indent, does not end a block (bug 33).
    /^[[:space:]]*(#.*)?$/ { next }
    $0 ~ "^"p":[[:space:]]*\\{" {
      # A flow map that does not close on this line is beyond what awk should attempt. Emitting
      # nothing here read as "not configured" and resolved access to `full` — a silent escalation.
      # Say so instead; the caller halts. This tier is documented as not a parser, and the right
      # response to syntax it cannot read is to refuse, not to guess.
      if ($0 !~ /\}/) { print "__UNREADABLE__"; exit }
      line = $0
      sub(/^[^{]*\{/, "", line)
      sub(/\}.*$/, "", line)
      n = split(line, parts, ",")
      for (i = 1; i <= n; i++) {
        eq = index(parts[i], ":")
        if (eq == 0) continue
        k = substr(parts[i], 1, eq - 1)
        v = substr(parts[i], eq + 1)
        gsub(/^[[:space:]]+|[[:space:]]+$/, "", k)
        gsub(/^[[:space:]]+|[[:space:]]+$/, "", v)
        gsub(/^["\x27]|["\x27]$/, "", k)
        gsub(/^["\x27]|["\x27]$/, "", v)
        if (k == c) { print v; exit }
      }
      next
    }
    $0 ~ "^"p":" { in_block=1; next }
    in_block && /^[^[:space:]]/ { in_block=0 }
    in_block && $0 ~ "^[[:space:]]+"c":" {
      sub("^[[:space:]]+"c":[[:space:]]*", "")
      sub(/(^|[[:space:]]+)#.*$/, "")
      gsub(/[[:space:]]+$/, "")
      gsub(/^["\x27]|["\x27]$/, "")
      print
      exit
    }
  ')
  [ "$val" = "__UNREADABLE__" ] && val=""
  _config_denull "$val"
}

# read_nested_config_key_strict <parent> <child> — as above, but MAY echo `__UNREADABLE__` when the
# awk tier meets a flow mapping it cannot read on one line. Only the access path opts in: for a key
# with a safe default (the path roots) the default is the right answer, whereas silently defaulting
# an access control is the failure this whole task exists to prevent.
read_nested_config_key_strict() {
  local parent="$1" child="$2" raw
  if raw=$(_config_py_run nested "$parent" "$child"); then
    case "$raw" in
      # `__NONE__` is absent — the key really is not there, and the caller's default applies.
      # `__MAP__` is NOT absent. Collapsing the two to "" is how `access:` → `tracker:` →
      # `mode: manual` resolved to `full` at rc=0 under pyyaml: a nesting typo, read as a config
      # that declares nothing. It is a shape this reader cannot honour, so it says so and the
      # caller halts. The non-strict reader keeps collapsing both, so resolve-paths.sh is
      # unaffected — the same split, for the same reason, as `__UNREADABLE__` before it.
      __NONE__)            echo ""; return 0 ;;
      __MAP__)             echo "__MAP__"; return 0 ;;
      __ERR__ | __ERR__:* | "") : ;;
      *)                   printf '%s\n' "$raw"; return 0 ;;
    esac
  fi
  [ "${AGENT_SKILLS_CONFIG_TIER:-}" = "python" ] && { echo ""; return 0; }

  # Tier 2. The `__UNREADABLE__` branch that used to live here — one awk probe for an unclosed flow
  # mapping under this one parent — is FOLDED into the subset scan, not run beside it. It was one
  # construct handled narrowly during task.51; `__UNSUPPORTED__` is the class it belongs to, and the
  # scan sees the whole file rather than one parent's opening line.
  # Tier 2 only, and file-wide: an aliasing construct anywhere may change what a later line means,
  # so the verdict is not per-key. Returning "absent" here is what silently granted `full` — the
  # defect this whole task exists to close. Read the global; do NOT re-scan (see _config_subset_scan).
  _config_subset_refuses && { echo "__UNSUPPORTED__"; return 0; }

  # A mapping-valued child on tier 2. `  tracker:` with nothing after it is either a null (absent,
  # correctly) or the parent of a deeper mapping (a nesting typo, which must NOT read as absent).
  # The two are told apart by the indent of the next content line — the same distinction tier 1
  # draws with `__MAP__` above, so both tiers now refuse the shape instead of granting `full`.
  case "$(_config_nested_shape_awk "$parent" "$child")" in
    mapping) echo "__MAP__"; return 0 ;;
  esac
  read_nested_config_key "$parent" "$child"
}

# _config_nested_shape_awk <parent> <child> — echo "mapping" when tier 2 can see that
# `parent.child` holds a block mapping rather than a scalar or a null. Echoes nothing otherwise.
# Split out of the strict reader so the look-ahead has one home and cannot drift into a second copy.
_config_nested_shape_awk() {
  _config_awk -v p="$1" -v c="$2" '
    /^[[:space:]]*(#.*)?$/ { next }
    $0 ~ "^"p":[[:space:]]*(#.*)?$" { in_block = 1; next }
    in_block && /^[^[:space:]]/ { exit }
    in_block && !want && $0 ~ "^[[:space:]]+"c":[[:space:]]*(#.*)?$" {
      n = match($0, /[^ \t]/); child_indent = (n ? n - 1 : 0)
      want = 1; next
    }
    want {
      n = match($0, /[^ \t]/); indent = (n ? n - 1 : 0)
      if (indent > child_indent) print "mapping"
      exit
    }
  '
}


# config_unknown_child <parent> <known,known> — echo the first child key of <parent> that is not in
# the list, quoted; echo nothing when every key is known. A key nobody reads is a restriction that
# does nothing: `access: {Tracker: manual}` resolved `full` (bug 32).
config_unknown_child() {
  local out
  if out=$(_config_py_run extra "$1" "$2"); then
    case "$out" in
      __NONE__ | __ERR__ | __ERR__:*) : ;;
      *) printf '%s' "$out" ;;
    esac
    return 0
  fi
  [ -f "$SKILLS_CONFIG_FILE" ] || return 0

  # Tier 2: the flow form on the parent's line, or every line at the first child's indent.
  _config_awk -v p="$1" -v known="$2" '
    function check(entry,   k) {
      k = entry
      sub(/:([[:space:]].*)?$/, "", k)
      gsub(/^[[:space:]]+|[[:space:]]+$/, "", k)
      gsub(/^["\047]|["\047]$/, "", k)
      if (k != "" && !(k in ok)) { printf "\047%s\047", k; exit }
    }
    BEGIN { n = split(known, names, ","); for (i = 1; i <= n; i++) ok[names[i]] = 1 }
    $0 ~ "^"p":[[:space:]]*\\{" {
      line = $0
      sub(/^[^{]*\{/, "", line)
      # The first `}`: a later one belongs to a trailing comment.
      sub(/\}.*$/, "", line)
      n = split(line, parts, ",")
      for (i = 1; i <= n; i++) {
        entry = parts[i]
        sub(/:.*$/, "", entry)
        check(entry)
      }
      next
    }
    $0 ~ "^"p":[[:space:]]*(#.*)?$" { in_block = 1; child = -1; next }
    !in_block || /^[[:space:]]*(#.*)?$/ { next }
    /^[^[:space:]-]/ { in_block = 0; next }
    {
      at = match($0, /[^ \t]/) - 1
      if (child < 0) child = at
      if (at <= child) check(substr($0, at + 1))
    }
  '
}

# config_stray_key — describe the first thing in the file that nothing reads although it looks
# meant: a misplaced or misspelt access key, `Tracker:`, a list under `tracker:`. Echo nothing when
# there is none (bugs 33, 34). Tier 2 checks identity only: it never gets a file mentioning access.
config_stray_key() {
  local out
  if out=$(_config_py_run stray "$_CONFIG_ACCESS_WORD"); then
    case "$out" in
      __NONE__ | __ERR__ | __ERR__:*) : ;;
      *) printf '%s' "$out" ;;
    esac
    return 0
  fi
  [ -f "$SKILLS_CONFIG_FILE" ] || return 0

  _config_awk '
    /^[^[:space:]#]/ && /:([[:space:]]|$)/ {
      k = $0
      sub(/[[:space:]]*:([[:space:]].*)?$/, "", k)
      gsub(/^["\047]|["\047]$/, "", k)
      if (k != tolower(k) && tolower(k) ~ /^(tracker|vcs)$/) {
        printf "the key \047%s\047 (write it in lower case)", k; exit
      }
      if (k ~ /^(tracker|vcs)$/ && $0 ~ /:[[:space:]]*\[/) { printf "a list under `%s:`", k; exit }
    }
  '
}

# config_bulk <spec>... — answer several questions in ONE python spawn.
#
# WIRE FORMAT (read this before consuming it): a NUL-framed stream of typed records,
#     <index> US <kind> US <payload> RS             kind: v = value from the config, s = signal
# US/RS (0x1f/0x1e) do not occur in a real config and survive command substitution, so nothing needs
# escaping; the kind byte is what stops a value from ever being read as a signal. Use `config_bulk_get` to read a record rather than open-coding the framing — an earlier
# version shipped an encoder with no decoder and the two drifted immediately.
#
# Specs: `status` | `key:<K>` | `shape:<P>` | `nested:<P>.<C>` | `extra:<P>.<C,C>` | `stray:<regex>`. Prints one line per spec, in order,
# using the same sentinels as the individual readers (`__NONE__`, `__MAP__`, `__ERR__`).
# Returns 1 when tier 1 is unavailable, so the caller falls back to the individual readers — which
# is also the only correct behaviour, since the awk tier has to answer each question separately.
#
# Exists because the resolver asks six questions per source. One spawn each cost ~500 ms; batching
# them is the difference between a working pyyaml tier being affordable and being a tax on every
# call site.
config_bulk() {
  _config_py_run bulk "$@"
}
# config_bulk_get <index> <stream> — echo `<kind> <payload>` for one record, or nothing.
# The kind byte is what keeps a config value spelling `__MAP__` from being obeyed as a signal.
config_bulk_get() {
  # String comparison, not awk's default numeric strnum compare — otherwise 01, 1.0, " 1", +1 and
  # 1e0 all match index 1, which widened the record-forgery surface.
  printf '%s' "$2" | awk -v want="$1" -v RS="$(printf '\036')" -v FS="$(printf '\037')" '
    ($1 "") == (want "") { printf "%s %s", $2, $3; exit }'
}

# Probe once, here, in the sourcing shell — see _config_probe for why this cannot be lazy.
_config_probe || true
# Scan once, for the same reason and in the same place. Order matters: the scan asks the probe
# whether tier 1 is authoritative, and skips itself when it is.
_config_subset_scan
