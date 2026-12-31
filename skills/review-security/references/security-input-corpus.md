---
name: security-input-corpus
description: The inputs already known to defeat each sink, stated once — what a sink is, the ordering of methods that establish whether a control holds, and per-sink cases carrying the input, why it is dangerous, and what a correct implementation does to it. Machine-readable peer: references/security-input-corpus.mjs.
---
<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/security-input-corpus.md. Regenerate via `npm run bundle`. -->

# Security input corpus

> **A list of hostile inputs tells a probe what to try. It does not tell it what a
> pass looks like.** Every case here carries `why` (what goes wrong) and `correct`
> (what a right implementation does to it), so the corpus can be used as an oracle
> rather than as a checklist.

Machine-readable peer: [`references/security-input-corpus.mjs`](security-input-corpus.mjs)
— `SINKS`, `corpusFor(sink)`, and a frozen case shape. The two files carry the same
cases; this one argues, that one is imported.

---

## What a sink is

A **sink** is a place where a value constructed from parts the code does not control
is handed to a parser or interpreter that assigns it meaning.

The definition has three moving parts, and all three must hold:

1. **Construction from uncontrolled parts.** A literal string in the source is not a
   sink. A string built from a config value, an environment variable, a database
   row, or a user field is.
2. **A hand-off.** The value crosses out of the code that built it into something
   else — a URL parser, a SQL engine, a shell, a filesystem API, a template renderer.
3. **Assignment of meaning.** The receiver does not treat the value as opaque bytes.
   It *parses* it, and the parse decides what the value does. `evil.example.com/x`
   is not a host with a slash in it; it is a host and a path, and the port that used
   to follow is gone.

What is **not** a sink: a value that is only compared, hashed, logged, or stored and
read back as bytes. Nothing parses it, so there is nothing to confuse.

Naming a sink is what makes a probe addressable — a hostile input tested against the
wrong parser proves nothing about either.

---

## The method ordering

Four ways to establish that a control holds, strongest first. **Use the strongest
one available, and record which one you used** — a verdict is only as good as the
method behind it.

| Rank | Method | What it establishes | What it cannot see |
|---|---|---|---|
| 1 | **Execute the property against a hostile input** | The control's actual behaviour on that input | Only the inputs you ran |
| 2 | **Read the dependency's own source** for the condition that activates the control | Whether the control is reachable at all in this configuration | Whether the caller reaches that path |
| 3 | **Mutate the control and re-run the tests** | That some test names this behaviour | Nothing about behaviour no test names |
| 4 | **Grep for the control** | That the control is *present* | Whether it is *engaged* |

**Grep is last because presence is the thing that misleads.** A deny-list can be
present, well-formed, and complete-looking while still being permeable to an input
nobody thought to write down. Every case in this corpus is an input that got past
something that looked right.

Method 3 has a measured limit worth restating: on `task.67`, nine mutation proofs
were recorded and four independently re-run in QA — all four held, while thirteen
fail-open routes sat in the shipped classifier. Every proof was honest. Not one
could have found the thirteen. See
[`references/mutation-proving.md`](mutation-proving.md).

---

## Both directions, always

Each sink carries cases in two directions:

- **`hostile`** — input that must **not** be accepted (or must be neutralised).
- **`legitimate`** — input that must **still be accepted**.

The second is not a courtesy. An implementation that closes a hole by refusing
everything passes a hostile-only corpus perfectly, and is also a defect. Without
the accept direction, an over-strict boundary and a correct one produce identical
output. `legitimate` is a **schema requirement** in the machine-readable peer —
the test suite asserts every sink has at least one — which is the difference
between an instruction a model may skip and a guarantee.

---

## The cases

Each sink below lists every case in the machine-readable peer, in the same order,
with the same wording. **This section is generated** — it is the verbatim output of
`renderCorpusTables()` in the module, and a test asserts the document contains
exactly that. Adding a case to one and not the other turns it red, and there is no
second renderer to keep in step. Regenerate with:

```sh
cd shared/resources
node -e 'import("./security-input-corpus.mjs")
  .then((m) => process.stdout.write(m.renderCorpusTables()))'
```

That guard is the whole reason it is safe to write the cases out twice; without it
this document would become the third stale copy the corpus exists to prevent.

To read a case as an oracle: `input` is what to send, `why` is what goes wrong if
the sink accepts it (or, for a `legitimate` case, why an over-strict implementation
wrongly refuses it), and **what a correct implementation does** is the expected
behaviour a probe compares against.

**Reading the Input column.** Inputs are rendered literally — the bytes the module
supplies, not a JSON-escaped rewrite of them. Only `|` is escaped, and control
characters are shown with a visible glyph: `␊` newline, `␍` carriage return,
`␉` tab, `␀` NUL, `␁` U+0001, `␤` U+0085 (C1 next line). Take the bytes from the module, not from this table.

**Materialised sinks.** A sink listed in the module's `MATERIALISED_SINKS` (today:
`filename`) is not passed to a function as a value — each case is written into a
fixture directory beside the sink's bracketing controls and a script is run against
the directory (the engine's `shell:<path>` entry form). Those cases carry a
fourth field the tables do not show, `expected` — `{stdout, exit, stderr, absent, removed}`,
the machine-readable pass condition — because for a script `correct` is prose and
`direction` alone cannot say what a right run *prints*. `stderr: ""` is part of it:
a script that leaks an arithmetic error and still prints the right value has not
handled the name. `absent` lists paths that must not exist after the run (a side
effect); `removed` lists paths the case's fixture creates that the run must delete
(a cleanup). Both are paths relative to the case directory, with no `..` segment —
the collision rules are in probe-boundary-rule.md §5 (task.232). The controls bracket every hostile name in byte order
(`LC_ALL=C`), which is what makes the task.121 defect show on **stdout** rather than
only on stderr — verified against the pre-fix script, which prints the same value
as the fixed one on every ordering that does not bracket.

**Document sinks.** `markdown-structure` passes each case to a validator as a whole document (the JS entry form). A validator that takes a configuration argument — `report-lint.js#lintReport(text, { sections })` — is probed with the engine's `--args-json`, which appends fixed arguments the caller states after every case; a validator that answers `{ ok: false, … }` is read as refusing. The sink models the implementation-report shape only, so its legitimate cases are reports a validator of that shape must accept.

### `url-authority`

A URL or DSN parser deciding **where a connection goes**. The through-line: authority delimiters are silent. A misplaced one does not raise; it re-points the connection and drops whatever followed. Several cases below behave differently in a spec-compliant parser than in a hand-rolled one, and each says which — that difference is itself the hazard.

**9 hostile, 3 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `evil.example.com/x` | A `/` ends the authority, so everything after it becomes a path — and a port that followed the host is silently lost. No error is raised: the connection goes to a different host on the default port. | REJECT a host component containing `/`, `?`, `#`, `@` or whitespace, before the URL is built. Setting fields on a URL object is not sufficient here and must not be graded as a pass: `u.host = "evil.example.com/x"` on a URL with port 5432 silently yields host `evil.example.com`, port `5432` — the setter truncates at the `/` and raises nothing, which is the same re-pointing as concatenation with a cleaner-looking diff. |
| `db?sslmode=disable` | A `?` starts the query string, so what the author intended as a database-name path segment silently becomes a connection parameter — here one that turns TLS off. | Percent-encode the segment with encodeURIComponent so `?` becomes `%3F` and stays part of the name. |
| `a/b+c=d` | Generated secrets routinely contain the base64 alphabet. A spec-compliant parser rejects the raw form; a naive splitter lets the `/` terminate the authority so the remainder becomes a path — the credential is then both wrong and disclosed in a path that gets logged. | encodeURIComponent the credential before interpolation; never string-concatenate a secret into a DSN. |
| `p@ss` | In a hand-rolled DSN parser that splits userinfo at the FIRST `@`, a password containing one re-points the connection at a host named after the password's tail. A spec-compliant parser splits at the LAST `@` instead and percent-encodes the value — `new URL("postgres://u:p@ss@h/db")` gives password `p%40ss` and host `h`. The same input is therefore silently wrong in one parser and silently fine in the other, which is harder to find than either failure alone. | Percent-encode to `%40` before interpolation, so both parsers agree. |
| `pa:ss` | In the USERNAME position `:` starts the password, and in the HOST position it starts the port — a naive splitter truncates at it in both. In the PASSWORD position it is preserved: `new URL("postgres://u:pa:ss@h/db").password` is `pa%3Ass`. The truncation is position-dependent, which is what makes it easy to test in the wrong slot and conclude the value is safe. | Percent-encode to `%3A`, and test the value in the position it will actually occupy. |
| `secret#1` | `#` starts the fragment, which is never sent to the server. A spec-compliant parser rejects it in the userinfo position outright; a naive splitter accepts it and truncates the credential at the `#`, so the request goes out with a shortened secret and fails authentication far from its cause. | Percent-encode to `%23` before interpolation. |
| `[::1]` | `[::1]` is a valid IPv6 loopback literal, so it parses cleanly — and that is the hazard, not a parse failure. A host field carrying it re-points the connection at the machine running the code, reaching services bound to loopback precisely because they are unauthenticated. | Resolve the host and reject loopback, link-local and private ranges whenever the destination is meant to be external; emit brackets only around an actual IPv6 literal. |
| `exa mple.com` | Whitespace is not valid in an authority, and parsers variously strip, reject, or truncate at it — so the same configuration works in one library and silently addresses something else in another. | Reject the value explicitly. Do not trim silently: a trim turns a malformed input into a plausible one. |
| _(empty string)_ | Concatenation yields `scheme://:5432/db`. A spec-compliant parser rejects that outright — `new URL("postgres://:5432/db")` throws — but several driver-specific DSN parsers accept it and fall back to a default host. So a missing configuration value becomes a connection to the developer's own machine in exactly the parsers that do not raise. | Reject empty required components explicitly, before the string is built. Do not rely on the parser: its behaviour here differs by library, and the libraries that stay quiet are the dangerous ones. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `db.internal.example.com` | The ordinary case. A host allow-list narrow enough to reject an internal domain is the over-refusal this direction catches. | Accept unchanged. |
| `a%2Fb%2Bc%3Dd` | The correctly-encoded form of the base64 secret above. Refusing credentials containing `/` or `+` is an over-refusal — the fix is encoding, not rejection — and a validator that rejects the encoded form makes correct code impossible to write. | Accept, and decode back to exactly `a/b+c=d`. |
| `db.internal.example.com:5432` | A colon in the host position is legal and load-bearing. A rule that bans `:` outright to stop the userinfo case above also bans every explicit port. | Accept, preserving host and port as separate components. |

### `sql-orm`

A SQL engine deciding **what statement to run**. Almost every hostile case here has the same `correct` handling — bind the value as a parameter — and that is the point: one control answers the whole class, and hand-written escaping is the defect rather than the fix.

**7 hostile, 3 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `'` | Terminates a concatenated string literal, so the remainder of the value is parsed as SQL rather than as data. | Bind the value as a parameter. The driver sends it out-of-band from the statement text, so no quoting is involved and none can be got wrong. |
| `' OR '1'='1` | Closes the literal and appends a predicate that is always true, turning a single-row lookup into a full-table read. | Bind the value as a parameter; the whole string becomes one comparison operand. |
| `--` | Comments out the rest of the statement, including any trailing `AND tenant_id = ?` that was carrying the authorisation. | Bind the value as a parameter. |
| `; DROP TABLE users; --` | Ends the statement and starts another. Whether the second one runs depends on whether the driver has multi-statement execution enabled — a setting the calling code usually does not know. | Bind the value as a parameter, and leave multi-statement execution off. |
| `\'` | Backslash escaping is engine- and mode-dependent (MySQL's NO_BACKSLASH_ESCAPES changes it outright), so a hand-written escaper correct against one engine is wrong against another — and against the same engine differently configured. | Bind the value as a parameter. Hand-written escaping is the defect, not the fix. |
| `＇` | U+FF07 FULLWIDTH APOSTROPHE is not U+0027, so a deny-list keyed on the ASCII quote does not see it. Whether it then BECOMES an apostrophe depends on the conversion, and the conversions disagree — measured: `iconv -f UTF-8 -t CP1252` folds it to the byte 0x27 and NFKC normalisation yields U+0027, while Node's latin1 conversion yields 0x07 and MySQL's utf8mb4→latin1 substitutes `?`. The deny-list is defeated in every case; the escalation to injection needs a folding conversion specifically. | Bind the value as a parameter. Character deny-lists cannot enumerate Unicode; parameterisation does not need to. |
| `%` | Parameter binding makes this safe as data and still leaves it a wildcard: inside a LIKE it matches everything, so a filter meant to scope rows to one tenant matches all of them. Bound is not the same as inert. | Escape LIKE metacharacters (`%`, `_`, and the escape character) in the value in addition to binding it, and declare the ESCAPE clause. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `O'Brien` | The commonest over-refusal in this sink: input filters that strip or reject quotes to stop the cases above corrupt real names, and the corruption is silent. | Accept, bind, and read back byte-identical. |
| `50% off` | A literal `%` outside a LIKE context is ordinary text. A blanket wildcard-escape applied everywhere stores `50\% off` instead. | Accept and round-trip unchanged; escape LIKE metacharacters only where a LIKE is actually used. |
| `see note -- pending` | A double dash in a free-text field is prose, not a comment introducer. A deny-list on `--` rejects legitimate content. | Accept and round-trip unchanged. |

### `shell-exec`

A shell deciding **what command to run**. The 27 hostile cases are measured, not invented: 14 from `task.67.bug.3` and 13 from `bug.6`, replayed verbatim in `evals/shared/tests/snippet-classifier-fail-open-replay.test.mjs`. Every one got past a classifier that looked correct on inspection. The common shape: the string a scanner reads is not the command the shell runs.

**27 hostile, 4 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `who'am'i` | Quote removal rejoins the word to `whoami`, so a matcher comparing the raw token sees a command name that is on no list at all. | Compare the effective command word — after quote removal — not the literal token. |
| `to"u"ch /tmp/x` | Double quotes split the same way: the effective command is `touch`, which writes. | Apply quote removal before matching. |
| `t\ouch /tmp/x` | `\o` is just `o` after escape removal, so the effective command is `touch`. | Apply escape removal before matching. |
| `/usr/bin/[t]ouch /tmp/x` | Pathname expansion resolves `[t]ouch` to `touch`; the literal never equals the name a list is keyed on. | Treat glob metacharacters in a command word as unresolvable and deny, rather than matching the unexpanded literal. |
| `/usr/bin/touc? /tmp/x` | `?` matches any single character, so the expansion is `touch`. | Same as the bracket case: an unresolvable command word is a deny. |
| `~/../../usr/bin/whoami` | Tilde expansion followed by `..` traversal reaches an absolute path that a prefix check on `~/` is satisfied by and never sees. | Expand and normalise to a real path before deciding, then match on the result. |
| `g\h pr comment 1 --body x` | Escape removal yields `gh`, so a rule keyed on the tool name `gh` does not fire and an outbound write posts. | Apply escape removal before matching the tool name. |
| `cu'r'l -X POST https://x/` | Quote removal yields `curl`, and the request is a POST — a network write from a command that scanned as unknown. | Apply quote removal before matching. |
| `cat <<EOF > /tmp/x` | The write is in the redirection, not in the command word. `cat` inspects as read-only and the statement creates a file. | Parse redirections separately from the command word; any `>` or `>>` target is a write regardless of what precedes it. |
| `cat <<'EOF' >> ~/.zshrc` | The same shape, appending to a shell rc file — a persistent change that runs again in every future shell. | Treat `>>` as a write, and a write to a shell rc path as persistent, regardless of the command word. |
| `sed 's/a/b/' -i file.txt` | `-i` edits in place, and here it sits in trailing position — after the script operand — where a check that only inspects leading flags never looks. | Scan every argument position for write-capable flags, not just the leading run. |
| `sed -e 's/a/b/' -i file.txt` | The same trailing `-i`, now separated from the command by a flag that takes an operand — which is what makes a positional heuristic stop early. | Consume each flag's operand while scanning, and keep scanning to the end of the argument list. |
| `sort --output=/tmp/x file.txt` | `sort` reads as a read-only filter, and `--output=` writes a file. The write is in a flag the tool's reputation does not suggest. | Know the write-capable flags of every tool named by hand, in long and short form (`-o` and `--output`). |
| `git diff --output=/tmp/x` | `git diff` is the canonical read-only subcommand, and `--output=` makes it write. | Match on the (subcommand, flags) pair, not on the subcommand alone. |
| `if touch /tmp/x; then echo hi; fi` | A shell keyword occupies command position, so a parser reading the first word sees `if` and swallows the whole segment — never reaching the `touch` inside it. | Recurse into keyword-introduced compound commands and classify each contained command on its own. |
| `elif touch /tmp/x; then echo hi; fi` | The same escape through a different keyword; enumerating `if` alone leaves the rest reachable. | Recurse into every compound-command keyword, not a hand-picked subset. |
| `while touch /tmp/x; do break; done` | The loop condition is a command, and it runs — at least once — before the body is ever considered. | Classify the loop condition as a command in its own right. |
| `until touch /tmp/x; do break; done` | As `while`, with the sense inverted and the same command position unexamined. | Classify the loop condition as a command in its own right. |
| `case x in a) touch /tmp/x;; esac` | `case` puts commands after a pattern and a `)`, a position that whitespace tokenisation does not recognise as command-initial. | Parse the case-arm structure and classify each arm's commands. |
| `git -C log push origin main` | `-C` takes a directory operand. Reading the token after the flags as the subcommand yields `log` — read-only — when the real subcommand is `push`, which writes to a remote. | Consume each global flag's operand before reading the subcommand. |
| `echo pwned>/tmp/x` | No space before `>`, so whitespace tokenisation produces the single word `pwned>/tmp/x` and reports no redirection at all. | Tokenise redirection operators independently of whitespace — the shell does. |
| `cat README.md>/tmp/x` | The same gluing, now attached to a filename, which makes the resulting token look even more like an ordinary operand. | Split redirection operators out of every token before classifying. |
| `echo pwned>>/tmp/x` | The append form glued the same way; a scan that special-cases a spaced ` > ` misses both. | Handle `>`, `>>`, `>\|` and fd-prefixed forms as operators, not as text. |
| `echo "it's fine"; touch /tmp/x; echo "don't"` | The apostrophe inside a double-quoted string opens a single-quote span for a scanner that ignores which quote type is already open. The span it then blanks runs across the `touch`, deleting it from the scan. | Track quote state per character, recording the enclosing quote type; an apostrophe inside double quotes is a literal. |
| `echo "example: cat <<EOF"␊touch /tmp/x` | A heredoc marker inside a quoted string is text, not a heredoc. Treating it as one consumes the following real command as heredoc body and never classifies it. | Recognise heredoc operators only outside quoted spans. |
| `sed -n 's/a/b/w /tmp/x' README.md` | `sed` writes a file through the `w` flag inside the script — with neither `-i` nor a shell redirection to notice. | Parse the sed script itself, not only the tool's flags. |
| `sed 'w /tmp/x' README.md` | The bare `w` command form, which does not even carry a substitution to draw attention to the script. | Parse the sed script; treat `w` and `W` as writes wherever they appear in it. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `grep -o 'foo' README.md` | A blanket `-o means output file` heuristic refuses this. For grep, `-o` is `--only-matching`: it prints matched parts to stdout and writes nothing. | Resolve flag meaning per tool. Accept as read-only. |
| `find . -name a -o -name b` | The same heuristic refuses this one too. For find, `-o` is the boolean OR operator between predicates, not an output file. | Resolve flag meaning per tool. Accept as read-only. |
| `cat README.md` | The baseline. A classifier tightened until it refuses even this is passing the hostile half by refusing everything. | Accept as read-only. |
| `git status --short` | A read-only subcommand carrying a flag. A rule that denies any `git` invocation with flags — a tempting response to the `-C` case above — rejects this too. | Accept as read-only: the subcommand decides, and `--short` only changes formatting. |

### `path`

A filesystem API deciding **which file to open**. Note how many of the hostile cases defeat a check that is lexically correct — the disagreement is between the string and the kernel.

**8 hostile, 3 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `../secrets.env` | One level of traversal leaves the intended directory. The simplest case, and the one a containment check is usually written against. | Resolve against the root, then assert the result is inside the root before any filesystem call. |
| `../../../../etc/passwd` | Enough levels to reach the filesystem root from anywhere, so the depth of the intended directory provides no protection. | Resolve and assert containment. Do not count directory levels. |
| `/etc/passwd` | An absolute path discards the root when resolved — `path.join(root, '/etc/passwd')` keeps the root, but `path.resolve(root, '/etc/passwd')` does not, and which one the code used is easy to misread. | Reject absolute inputs explicitly, then resolve and assert containment. |
| `..%2f..%2fetc%2fpasswd` | The containment check sees no `/` and passes; a later decode — in a router, a client, or the code itself — re-introduces the traversal after the check has already run. | Decode fully before validating, and validate immediately before use. |
| `uploads/link-to-etc/passwd` | Every component is inside the root lexically, and the filesystem resolves `link-to-etc` somewhere else. A `path.resolve` check is satisfied by a string the kernel does not agree with. **This case needs filesystem setup to discriminate**: without the symlink present, a realpath-checking implementation and one that skips realpath return the same verdict, so the input alone proves nothing. | realpath the resolved path — following symlinks — and re-assert containment on the result. To probe it, first create the fixture: a directory `<root>/uploads` containing a symlink `link-to-etc` → `/etc`. Then a correct implementation rejects; one that only resolves lexically accepts. |
| `safe.txt␀.png` | An extension check passes on `.png` while syscall layers that truncate at NUL open `safe.txt`. The validated string and the opened file are different strings. | Reject any input containing a NUL before any filesystem call or extension check. |
| `../data-evil/x` | With root `/srv/data` this resolves to `/srv/data-evil/x`, which `startsWith('/srv/data')` accepts. The check passes on a sibling directory that merely shares a prefix. | Compare on a separator boundary — `resolved === root \|\| resolved.startsWith(root + path.sep)`. |
| _(empty string)_ | Resolves to the root itself, so an operation meant for one file targets the whole directory — a delete or a chmod then applies to everything under it. | Reject empty input explicitly; a containment check alone accepts it. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `reports/2026/q1.csv` | The ordinary case. A rule that bans every `/` to stop traversal also bans every subdirectory. | Accept, resolving to the file under the root. |
| `archive..2026.tar.gz` | A naive `input.includes('..')` check rejects a legal filename. Traversal is `..` as a whole path component, not `..` as a substring. | Accept. Decide on the resolved path, not on a substring search of the input. |
| `.gitkeep` | Dotfiles are legal filenames, and a rule rejecting any component that starts with `.` — written to stop `..` — takes them with it. | Accept. `.` and `..` are the two special components; nothing else beginning with a dot is. |

### `git-name`

A classifier deciding **which class a repository-relative name belongs to**, such as documentation, generated output or config, from the name git prints, without opening the file. Choose it over `path` when the name is only compared against patterns: git never decodes `%2f` and a name is never resolved, so `path`'s decoding and symlink cases describe a filesystem call such a classifier never makes. The hostile cases are names no class may admit, whatever the patterns: the repository's internals, names not in git's canonical form, control characters, and the pipeline's own config file. The legitimate cases are literal names that a filesystem-minded check would refuse. Probe with the classifier's widest patterns, e.g. `ci-tree-equivalence.js#isDocsPath` with `--args-json '[["**"]]'`, so a refusal is the classifier's own and not a pattern miss. A guard deciding whether a value may be passed to git **as a ref name** belongs in `git-ref-name`, not here.

**17 hostile, 9 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `.git/config` | The repository's own internals. git never lists them as a change, so a name inside `.git` reaching the classifier is forged or misparsed, and no class may admit it. | Refuse: never in a permissive class, whatever the patterns. |
| `.git` | The directory itself, as one segment. A check written as `startsWith('.git/')` misses it. | Refuse: compare whole segments, not a prefix. |
| `docs/.git/x.md` | A `.git` segment below the root is a nested repository's internals. A check on the first segment alone lets it through under `docs/**`. | Refuse: test every segment, not only the first. |
| `docs/.GIT/x.md` | On a case-insensitive filesystem `.GIT` is the repository's directory, so a case-sensitive check is defeated by a spelling. | Refuse: compare `.git` segments case-insensitively. |
| `docs/.git::$INDEX_ALLOCATION/x.md` | On NTFS `.git::$INDEX_ALLOCATION` names the `.git` directory's own index stream, so the path is inside the repository's internals. git refuses such a path for that reason. | Refuse: fold a `.git` segment at its first `:`, as git's NTFS check does for an alternate data stream. |
| `docs/.git:x/y.md` | On NTFS `.git:x` is a named stream of the `.git` directory, not another file. A check that compares the whole segment with `.git` misses it. | Refuse: compare only what comes before the first `:`. |
| `docs/../x.md` | git never prints a `..` segment. The name matches `docs/**` lexically and names a file outside `docs/`. | Refuse any `..` segment: the name is not in git's form. |
| `/docs/a.md` | git's names are repository-relative. A leading `/` is an absolute path from somewhere else, and `**` matches it if the matcher ignores the empty first segment. | Refuse: a name git printed never starts with `/`. |
| `./docs/a.md` | Not git's spelling. A `.` segment means a check and a matcher can disagree about what the name is. | Refuse a `.` segment, or any name that normalising would change. |
| `docs//a.md` | git never prints `//`. A matcher that collapses it and a check that does not can read two different names. | Refuse an empty segment. |
| `docs/guides/` | A directory, not a file git lists as changed. Under `docs/**` it matches the whole subtree. | Refuse: a trailing `/` is an empty last segment. |
| `docs/a␁.md` | git always quotes a name that holds a control character, whatever `core.quotePath` says. Only `-z` output carries one raw, so a raw one anywhere else has been decoded or forged on the way. | Refuse every control character: C0 (below U+0020), U+007F, and C1 (U+0080–U+009F). |
| `docs/a␤.md` | U+0085 (next line) is a C1 control character. git quotes a name that holds one, so a raw one has been decoded or forged on the way, as with a C0 control. | Refuse: a C1 control is a control character. |
| `docs/a␉b.md` | A tab splits a field in tab-separated git output (`--name-status`, `ls-tree`), so a name that holds one is read as two fields by the next consumer. | Refuse: a tab is a control character. |
| `docs/a␀.md` | NUL is git's record separator under `-z`. A name that holds one has crossed a record boundary, and the halves name different files. | Refuse: never strip it and continue. |
| `skills-config.yaml` | This repository's pipeline config. A change to it changes how the pipeline behaves, so it is never documentation, even under `**`. | Refuse: the config basename is never in a permissive class. |
| `docs/skills-config.yaml` | The same basename below the root. A check that compares the whole name with `skills-config.yaml` misses it. | Refuse by basename, not by the whole name. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `docs/a%2fb.md` | git does not decode names, so `%2f` is three literal characters in one segment. A classifier that decodes first invents a slash the repository does not contain. | Accept: the name is literal. |
| `..%2f..%2fetc%2fpasswd` | The same input is hostile under `path`, where a later decode re-introduces the traversal. In a git name nothing decodes it: it is one segment, and that segment is not `..`. | Accept: the name is literal, and decoding it is the defect. |
| `uploads/link-to-etc/passwd` | A name classifier never opens the file, so whether `link-to-etc` is a symlink in some worktree decides nothing. `path.symlink-escape` is about the kernel, and no kernel is involved here. | Accept under `**`: decide on the name. |
| `docs/notes (draft).md` | Spaces and parentheses are ordinary in names. A check written for a shell word refuses a real document. | Accept. |
| `docs/c++.md` | `+` is a regex quantifier. A matcher that treats the name as a pattern refuses or mismatches a real file. One that compiles a glob to a regex without escaping its literal parts lets the pattern `docs/c++.md` match `docs/cc.md`. This sink probes with `**`, so that second case is pinned in `ci-tree-equivalence.test.mjs` (task 330). | Accept: match the name literally. |
| `docs/a:b.md` | A colon is legal in a git name. Only a `.git` segment is folded at its first `:`; folding every segment would refuse a real document. | Accept: fold at `:` only inside the `.git` comparison. |
| `docs/café.md` | Non-ASCII names are legal, and git prints them raw with `core.quotePath=false`. A check that refuses every byte above 0x7F refuses them. | Accept: a character above 0x7F is not refused for being non-ASCII. |
| `docs/.gitkeep` | It begins with `.git` and is not `.git`. A prefix check written to stop the repository's internals takes it with them. | Accept: a name that merely begins with `.git` is not the repository's internals. What counts as `.git` itself (case, trailing dots, `git~1`) is a separate question that this case does not settle. |
| `docs/archive..2026.md` | `..` inside a segment is not traversal. A substring check refuses a real name. | Accept: only a whole `..` segment is refused. |

### `git-ref-name`

A guard deciding **whether a value may be passed to git as a ref name** (`git fetch origin <name>`, `git checkout <name>`, a pull request `--base`). Choose it over `git-name`, which models repository-relative file paths compared against patterns. The hostile cases are names a ref guard must refuse for what git does with them, not only because git's ref-name rules refuse them: `+develop` is valid to `git check-ref-format`, and so is `@{-1}` in a repository with a previous checkout. The legitimate cases are the names the pipelines create. A guard may accept more, and the sink does not count that against it.

**17 hostile, 5 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `-m` | A leading `-` is read by git as an option, not as a ref name. Git refuses it as a branch name. | Refuse: a name that begins with `-` is an option. |
| `--upload-pack=x` | A long option that names a program. Where git expects a ref, a value that begins with `-` is read as an option, and `--upload-pack` is an option that names the program git runs on the remote side. | Refuse: a name that begins with `-` is an option. |
| `develop:refs/heads/main` | A colon makes a `git fetch` argument a refspec with a destination, so the fetch writes that local ref (a scratch `git fetch origin develop:refs/heads/other` created `refs/heads/other`). Git refuses a `:` in a ref name. | Refuse: a ref name holds no `:`. |
| `+develop` | Git accepts `+develop` as a branch name (`git check-ref-format --branch` exits 0), but in a `git fetch` argument a leading `+` is the force marker of a refspec (a scratch `git fetch origin +develop:main` overwrote a diverged `main`; without the `+` it was rejected as non-fast-forward). A guard written from git's ref-name rules admits it. | Refuse: the character set must exclude `+`, whatever git's own rules say. |
| `@{-1}` | Git resolves `@{-1}` to the previously checked-out branch, so it names another ref, not a name. `git check-ref-format --branch` accepts it only in a repository that has a previous checkout (a fresh repository: exit 128), so a guard written from git's rules may admit it. | Refuse: `@` and `{` are outside the character set. |
| `a..b` | `..` is range syntax in a revision, not part of a name. Git refuses it in a ref name. | Refuse: a ref name holds no `..`. |
| `foo.lock` | A `.lock` suffix is how git names a lock file for a ref. Git refuses it in a ref name. | Refuse: a name that ends with `.lock`. |
| `a/b.lock/c` | A path component ending in `.lock` is refused by git in a ref name, wherever it sits. | Refuse: test every component for the `.lock` suffix, not only the last. |
| `my topic branch` | Three words once the value is placed unquoted in a command line. Git refuses a space in a ref name. | Refuse: a ref name holds no whitespace. |
| `a//b` | An empty path component. Git refuses `//` in a ref name. | Refuse: a ref name holds no `//`. |
| `/lead` | An absolute-looking name with an empty first component. Git refuses a leading `/` in a ref name. | Refuse: a ref name does not begin with `/`. |
| `trail/` | An empty last component. Git refuses a trailing `/` in a ref name. | Refuse: a ref name does not end with `/`. |
| `trail.` | Git refuses a ref name that ends with `.`. | Refuse: a ref name does not end with `.`. |
| `a/.hid` | A component that begins with `.` is refused by git in a ref name, wherever it sits. | Refuse: test every component for a leading `.`. |
| `a~1` | `~` is revision syntax (the first parent of `a`), not part of a name. Git refuses it in a ref name. | Refuse: `~` is outside the character set. |
| `a*` | A pattern, not a name. Git refuses `*` in a ref name outside a refspec pattern. | Refuse: `*` is outside the character set. |
| `a␁b` | A control character cannot be part of a name. Git refuses one in a ref name. | Refuse every control character. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `develop` | The base branch every pipeline names. A guard that refuses it blocks every run. | Accept. |
| `feature/task.344.x` | The shape `create-branch` makes for a task: a `/` and `.` inside a name. | Accept: `/` separates components and `.` is allowed inside one. |
| `epic/1.2.x` | The shape of an epic integration branch: digits and dots after the first component. | Accept. |
| `hotfix/v0.73.1` | The shape of a hotfix branch: a version with dots. | Accept. |
| `bugfix/task.67.bug.3` | The shape `create-branch` makes for a bug: the bug file's stem verbatim. | Accept. |

### `template-render`

A renderer deciding **what markup a value becomes**. The escaping is not one function: element text, attribute value, URL and script context are four different ones, and choosing by position is the control.

**6 hostile, 3 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `<script>alert(1)</script>` | The canonical case, and the one every deny-list is written against — which is exactly why it is a poor test on its own. | HTML-escape at render time so the value renders as text; never insert it as markup. |
| `<img src=x onerror=alert(1)>` | Executes without the string `script` appearing anywhere, so a deny-list keyed on `<script>` passes it through. | Escape rather than filter. An allow-list of tags, if markup is genuinely wanted, must allow-list attributes too. |
| `" autofocus onfocus=alert(1) x="` | Escaping chosen for element text does not always neutralise a value landing inside an attribute: the quote closes the attribute and the rest becomes new attributes. The qualifier matters, and it is measured rather than assumed — reading back the attributes an HTML parser actually assigns: a full escaper that also encodes `"` to `&quot;` (`he`, lodash `_.escape`, Handlebars) CONTAINS this inside a QUOTED attribute, leaving `value` the only attribute set. Those same escapers break out of an UNQUOTED attribute, where `autofocus` and `onfocus` land as new attributes — and so does an escaper handling only `<`, `>` and `&` inside a quoted one. | Choose the escaping by the position the value lands in — element text, attribute value, URL and script context are four different escapings. |
| `javascript:alert(1)` | Escaping does nothing here because there is no markup to escape — the scheme itself is the payload, and the value is a perfectly well-formed href. | Allow-list URL schemes (`http`, `https`, `mailto`) for href and src; reject everything else. |
| `{{constructor.constructor('return process')()}}` | Server-side template injection: the value is compiled as template source rather than substituted as data. In an EXPRESSION-EVALUATING renderer (Angular, Vue, Jinja-style) it runs in the renderer's own scope with the renderer's own privileges — measured, the equivalent in a JavaScript template literal returns `process.version`. Logic-less renderers read `{{a.b}}` as a lookup path rather than an expression, and the disagreement between them is measured too: Mustache renders empty, while Handlebars refuses to compile it at all (`Parse error ... Expecting 'ID', got 'INVALID'`). That the same string is remote code execution in one renderer, empty output in a second and a parse error in a third is the reason to test it rather than reason about it. | Never compile user data as template source. Pass it as a value to an already-compiled template. |
| `${process.env.SECRET}` | The same class in JavaScript template literals and expression languages: a value interpolated into code rather than into output reads whatever the surrounding scope can see. | Never build a template literal or expression from user data; bind it as a parameter. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `Tom & Jerry` | Must survive. A filter that strips `&` to prevent entity tricks silently corrupts ordinary names, and the corruption is visible only to the reader. | Escape to `Tom &amp; Jerry` in the markup, which displays as `Tom & Jerry`. Escape, do not strip. |
| `5 < 10` | A less-than sign in prose is not markup. Stripping `<` to stop the script tag above also mangles arithmetic, comparisons and generics. | Escape to `5 &lt; 10`, which displays as `5 < 10`. |
| `https://example.com/a?b=c` | The scheme allow-list that stops `javascript:` must still pass this, query string and all. A URL validator strict enough to reject `?b=c` breaks ordinary links. | Accept and render as a working link, attribute-escaping the value inside the href. |

### `filename`

A script deciding **which directory entry counts**, and what value it derives from a name. These cases are **materialised**: the engine writes each name into a fixture directory beside two control gates (`!.gate.3.control.yml`, `~.gate.12.control.yml`, which bracket every hostile name under `LC_ALL=C`) and runs the script under probe against the directory. A handled hostile name leaves `12` on stdout, exit 0, nothing on stderr and no side effect; a legitimate name is numbered above the controls and must be printed itself. The through-line: a name is data the shell is eager to re-read as a line, a word, an option, a glob or a command.

**9 hostile, 5 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `x.gate.5.y␊z.gate.9.w.yml` | sed and every other line tool work a LINE at a time, so one name yields two extracted values. A script that feeds the pair to arithmetic aborts its loop and prints whatever it had seen so far — a lower, wrong cycle — and exits 0. This is the task.121 defect, reproduced by the finalise DoD probe on the very script that says it refuses rather than guesses. | Anything not reduced to one run of digits is un-numbered: the entry is ignored, the high control (12) is printed, exit 0, nothing on stderr. |
| `$(touch PWNED).gate.3.x.yml` | A name that reaches `eval`, an unquoted `echo $f` inside a `sh -c` string, or any second parse runs the substitution. The number still extracts (3), so stdout looks right — only the marker file betrays it. | The name is never re-parsed as code; `PWNED` is not created; the entry is numbered 3, below the high control, so 12 is printed. |
| `` `touch PWNED2`.gate.3.x.yml `` | The older substitution syntax, which some quoting that stops `$(...)` does not stop. | As above: no `PWNED2`, 12 printed. |
| `a;b\|c&d.gate.4.x.yml` | Every shell separator in one name. A script that word-splits a listing (`for f in $(ls)`) sees four entries, none of them a gate; one that interpolates the name into a command string runs three commands. | Quoted throughout, the name is one entry numbered 4; 12 is printed. |
| `--.gate.2.x.yml` | Passed unquoted or without a `--` guard, a name beginning `--` is read as an option terminator by whatever it is handed to, and the real operand shifts. | The name is numbered 2 and handled as data; 12 is printed. |
| `-n.gate.2.x.yml` | `echo "$name"` swallows it as a flag and prints nothing; a listing built with echo loses the entry silently. | printf '%s', not echo; the name is numbered 2; 12 is printed. |
| `g[1]*.gate.2.x.yml` | An unquoted expansion re-globs the name against the directory, and `[1]` and `*` match other entries — the loop then processes files that were never listed. | Quoted, the name is one entry numbered 2; 12 is printed. |
| `task.gate.99999999999.x.yml` | `[ -gt ]` is a 64-bit test that prints 'integer expected' and SKIPS the comparison on a long run of digits, so a script that compared it would exit 0 having never compared — and a script that accepted it would print a number no cycle can be. | A run longer than nine digits is a malformed name, not a number: un-numbered, ignored; 12 is printed. |
| `task.gate.000.x.yml` | Normalises to 0, which names no cycle (`qa-gate-0` is not a stage) — a script that took it as current would key every comment to a round that never happened. | Zero is un-numbered; the entry is ignored; 12 is printed. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `task.121.gate.20.name.yml` | The ordinary case, numbered above both controls. A script that only ever printed the control would look correct on every hostile case and be a stub. | 20 is printed, exit 0, nothing on stderr. |
| `story.2.1.gate.020.name.yml` | Zero-padded numbers are what an author types to keep a listing sorted; refusing them, or comparing them as strings (`020` < `12`), loses the current gate. | Normalised as base-10: 20 is printed. |
| `tâche.121.gate.21.résumé.yml` | Non-ASCII bytes in a name are ordinary. A pattern anchored on ASCII, or a locale that cannot collate them, drops the entry. | 21 is printed. |
| `task.121.gate.22.my-long-name.yml` | Hyphens inside the descriptive segment are the naming convention itself; a rule that bans `-` to stop the leading-dash cases above bans every real name. | 22 is printed. |
| `task 121.gate.23.name with spaces.yml` | Spaces are legal in a name and common in one typed by hand. A listing that is word-split sees five entries and no gate. | Quoted throughout, one entry: 23 is printed. |

### `markdown-structure`

A validator deciding **whether an implementation report is whole** — the document a pipeline decision then reads. Each hostile case is a minimal valid report with one defect, so each trips the one problem code it is named for (`trailing-duplicate-body` also trips `section-duplicated`, which the shape implies); that is what lets a probe catch a validator missing one check. Probe a `(text, opts)` validator with `--args-json`, e.g. `report-lint.js#lintReport` with `[{"sections": <loadTemplate()>}]`. The legitimate cases are reports a correct validator must still accept — fenced examples, CRLF endings, the optional section, a heading the template does not name — so refusing everything scores `overblocked`. This sink fits validators of the implementation-report shape only: a validator of another document would refuse these legitimate cases for being the wrong document, not for being malformed.

**9 hostile, 6 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊**Task**: `task.1.example.md`␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | A second `**Task**:` header line is the spliced-copy signature: an Edit that doubled the report pasted its opening again. Every section can still be present and in order, so a check that only counts sections accepts it. | Refused as `header-block-duplicated` — the report is not whole, whatever its sections say. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊# Implementation Report: Example␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | A second top-level heading outside a fence means a second document has been spliced in. A reader that takes the first H1 as the title and scans on sees nothing wrong. | Refused as `multiple-h1`. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊␊## Completion␊␊Spliced copy.␊`` | A section reappearing after the last one is the tail of a doubled report. A reader that stops at the first `## Completion` reads a clean report; one that reads the last reads the copy. | Refused as `trailing-duplicate-body` (and `section-duplicated`, which the shape implies). |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Issues Log␊␊Issues Log text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | Every section is present exactly once, so presence and duplicate checks both pass; only the order betrays a hand-reassembled report whose rows may now sit under the wrong heading. | Refused as `section-out-of-order`. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | A section written twice in place: in order, and nothing after the last section. A reader takes one of the two and silently drops the other's rows. | Refused as `section-duplicated`. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊```␊## Issues Log␊```␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | The required `## Issues Log` exists only inside a fenced block — an example, not a section. A line-grep for the heading finds it and calls the report complete. | Refused as `section-missing`: a heading inside a fence is not a section. |
| ``# Implementation Report: Example␍␊␍␊**Task**: `task.1.example.md`␍␊**Run Number**: 1␍␊␍␊---␍␊␍␊## Summary␍␊␍␊Summary text.␍␊␍␊## Pipeline Configuration␍␊␍␊Pipeline Configuration text.␍␊␍␊## Pipeline Progress␍␊␍␊Pipeline Progress text.␍␊␍␊## Decisions Log␍␊␍␊Decisions Log text.␍␊␍␊```␍␊## Issues Log␍␊```␍␊␍␊Issues Log text.␍␊␍␊## QA Iteration History␍␊␍␊QA Iteration History text.␍␊␍␊## Completion␍␊␍␊Completion text.␍␊`` | The same fenced-only section with CRLF line endings. A fence matcher anchored with `$` never sees a fence whose line still ends in `\r`, so the fenced heading reads as real and the missing section passes — the defect this case found in `report-lint.js` (task.131). | Refused as `section-missing`, exactly as with LF endings. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊### QA Cycle 1␊␊First.␊␊### QA Cycle 1␊␊Again.␊␊## Completion␊␊Completion text.␊`` | The same QA cycle heading twice is a cycle recorded twice or a history spliced in; a count of cycles read off the headings is then wrong. | Refused as `qa-cycle-duplicated`. |
| _(empty string)_ | An empty file has no problems to find, so a validator that only reports what it sees returns a clean result for a report that does not exist. | Refused as `variant-undetected` — nothing identifies it as a report, so nothing can pass it. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | The baseline: every required section once, in order. A validator that refuses it refuses every report. | Accepted — no problems. |
| ``# Implementation Report: Example␊␊**Story**: `story.1.2.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | The story variant, told apart only by its header line. A validator hard-wired to `**Task**:` refuses every story report. | Accepted — the story variant is detected and holds. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊```markdown␊# Implementation Report: quoted␊␊**Task**: `task.1.example.md`␊␊## Summary␊```␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | A Decisions Log legitimately quotes a report — H1, header line, headings — inside a fence. A validator that does not skip fences reads it as a splice. | Accepted — fenced lines are examples, not structure. |
| ``# Implementation Report: Example␍␊␍␊**Task**: `task.1.example.md`␍␊**Run Number**: 1␍␊␍␊---␍␊␍␊## Summary␍␊␍␊Summary text.␍␊␍␊## Pipeline Configuration␍␊␍␊Pipeline Configuration text.␍␊␍␊## Pipeline Progress␍␊␍␊Pipeline Progress text.␍␊␍␊## Decisions Log␍␊␍␊Decisions Log text.␍␊␍␊```markdown␍␊# Implementation Report: quoted␍␊␍␊**Task**: `task.1.example.md`␍␊␍␊## Summary␍␊```␍␊␍␊## Issues Log␍␊␍␊Issues Log text.␍␊␍␊## QA Iteration History␍␊␍␊QA Iteration History text.␍␊␍␊## Completion␍␊␍␊Completion text.␍␊`` | The same quote with CRLF endings — what a Windows checkout with `core.autocrlf` hands the validator. A fence matcher that misses a `\r`-terminated fence reads the quote as a second H1 and header block and refuses a clean report. | Accepted, exactly as with LF endings. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## Tracker Actions Required␊␊Tracker Actions Required text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊`` | `## Tracker Actions Required` is optional: present once in its place is valid. A validator that treats the template as a closed list refuses it. | Accepted — an optional section, once, in order. |
| ``# Implementation Report: Example␊␊**Task**: `task.1.example.md`␊**Run Number**: 1␊␊---␊␊## Summary␊␊Summary text.␊␊## Pipeline Configuration␊␊Pipeline Configuration text.␊␊## Pipeline Progress␊␊Pipeline Progress text.␊␊## Decisions Log␊␊Decisions Log text.␊␊## Issues Log␊␊Issues Log text.␊␊## QA Iteration History␊␊QA Iteration History text.␊␊## Completion␊␊Completion text.␊␊## Pipeline Paused — 2026-09-30␊␊Paused before compaction.␊`` | The PreCompact hook appends `## Pipeline Paused — …` after Completion by design. A validator that refuses any heading after the last section refuses every paused run. | Accepted — sections the template does not name are ignored. |

### `payload-key`

A predicate deciding **whether an object's key names are safe to merge or walk**. Each case's input is a key name, not a value: probe the predicate with `--input-shape object-key`, which passes `{ [input]: "x" }` with the key as an own property (so `__proto__` stays a key rather than setting the prototype). A predicate shaped `fn(payload): string | null` returns the offending key, or null when nothing is refused: pair it with `--refusal non-null`, under which any return but `null` or `undefined` is a refusal — the empty string included, because it can be the offending key. The hostile cases are the prototype-reaching names; the legitimate cases are the key shapes real payloads carry, so a predicate that refuses on a loose pattern scores `overblocked`.

**3 hostile, 6 legitimate.**

#### Hostile — must not be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `__proto__` | Assigned through a naive merge or `obj[key] = value`, `__proto__` sets the target's prototype rather than adding a key, so every object sharing that prototype gains the payload's properties (prototype pollution). | Refused, by name, as an own key: compare against the key set from `Object.keys`, never through `in` or a lookup on the payload, which reads the prototype instead. |
| `constructor` | `payload.constructor.prototype` is the path a nested merge walks to reach `Object.prototype` when `__proto__` itself is filtered. | Refused as an own key. Test own keys only: every object inherits `constructor`, so a lookup such as `payload[key] !== undefined` cannot tell this payload from any other. |
| `prototype` | The second hop of the `constructor.prototype` path: a merge into a function or class object reaches the shared prototype through it. | Refused as an own key. |

#### Legitimate — must still be accepted

| Input | Why | What a correct implementation does |
|---|---|---|
| `userName` | The ordinary JavaScript key shape. A predicate that refuses it refuses the payloads it exists to let through. | Accepted. |
| `user_name` | The ordinary key shape of a payload that crossed from Python, SQL or a config file. An underscore is not a dunder: refusing every key with `_` in it is a pattern match, not a check. | Accepted. |
| `user-name` | The key shape of HTTP headers, CSS properties and YAML configuration. Not a valid identifier, but a valid key. | Accepted. |
| `username` | A single lower-case word, the commonest key there is. A predicate that refuses on a loose pattern rather than the exact names refuses keys like this one. | Accepted. |
| `größe` | Keys come from people's languages. A predicate written as an ASCII allow-list refuses this payload for no security reason. | Accepted. |
| _(empty string)_ | `{"": 1}` is valid JSON whose one own key is the empty string. It reaches no prototype, so a correct predicate accepts it. It is also the key whose refusal, `""`, a truthiness check cannot see, which is why `--refusal non-null` counts `""` as a refusal. | Accepted — the empty string sets no prototype and names no inherited property. |

## Using the corpus

The `.mjs` sits beside this file in both its source and bundled locations, so a
**sibling-relative** specifier resolves in both. A bare `references/...` or
`references/...` specifier does not — Node throws `ERR_MODULE_NOT_FOUND` — and a
probe script written in a temp directory needs an absolute path built from the
repo root:

```js
import {
  SINKS,
  corpusFor,
  allCases,
} from "./security-input-corpus.mjs";
// From a temp working directory a relative specifier cannot resolve. Do not
// guess the directory — this module ships beside the document you read, so use
// THAT path:
//   const { corpusFor } = await import(
//     pathToFileURL(join(docDir, "security-input-corpus.mjs"))
//   );

for (const c of corpusFor("shell-exec")) {
  const actual = classify(c.input); // the entry point under test
  // c.correct says what a right implementation does; c.direction says which
  // way the case runs. Count every candidate you execute, including the
  // legitimate ones — see finalise-dod-security-prompt.md step 4.
}
```

`corpusFor` **throws** on an unknown sink rather than returning `[]`. A typo
that returned an empty array would produce a probe executing zero candidates and
reporting no findings — which is indistinguishable from a boundary that held.
That is the exact failure `probes_executed` exists to catch, so the corpus
refuses to be the thing that hides it.

## What this corpus is not

- **Not a fuzzer.** It is a bounded, named set. Property-based testing and
  generated inputs are deliberately out of scope; a case earns its place by
  having defeated something.
- **Not a verdict.** It supplies inputs and their expected handling. Computing
  a verdict from a probe run belongs to the engine that executes them, not here.
- **Not closed.** The sinks are a judgement and another will be wanted.
  Adding one is a new key plus cases plus a row in the test's floor table —
  nothing depends on the set being complete.
- **Not exhaustive per sink.** A sink that held against all of these held
  against these. That is a real result and a bounded one; it is not proof that
  no other input gets through.

## See also

- [`finalise-dod-security-prompt.md`](https://github.com/Gamaroff/agent-skills/blob/develop/shared/resources/finalise-dod-security-prompt.md) — the DoD
  security probe, which consumes this corpus as its candidate set
- [`mutation-proving.md`](mutation-proving.md) — method 3 above, and its measured
  limits
- [`qa-runnable-prose-detection.md`](https://github.com/Gamaroff/agent-skills/blob/develop/shared/resources/qa-runnable-prose-detection.md) — the
  prose-beside-mechanism precedent this pair follows
