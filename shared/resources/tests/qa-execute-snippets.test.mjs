/**
 * qa-execute-snippets — extraction, fail-closed classification, dual-shell execution.
 *
 * The regression fixture is the point of this suite. Task 66 (`review-pr`) shipped
 * a multi-glob `ls` that collected the whole paper trail. Under zsh — the default
 * macOS shell — a glob matching nothing aborts the entire command, so one absent
 * artifact kind suppressed every kind that was present. It passed two QA cycles,
 * a DoD gate and forty contract tests, because contract tests assert what prose
 * SAYS and never what it DOES.
 *
 * Note what the fixture proves about the comparison itself: the defective block
 * exits 1 under BOTH shells. Exit status agrees. Only stdout differs. That is why
 * the stdout comparison is load-bearing and is mutation-proved below.
 *
 * Run: node --test shared/resources/tests/qa-execute-snippets.test.mjs
 */

import test, { after } from "node:test";
import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { loadSensitive, neverRan, spawnBudget } from "../spawn-budget.mjs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ATOM_SETS,
  BARE_SETS,
  runDifferential,
} from "../../../scripts/qa-snippets-differential.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MODULE = join(__dirname, "..", "qa-execute-snippets.mjs");

const {
  allowListViolation,
  COMMAND_RUNNERS,
  DENY_PATTERNS,
  main,
  SAFE_COMMANDS,
  SAFE_FLAGS,
  sedScriptVerdict,
  classifyBlock,
  commandWords,
  executeFile,
  extractBlocks,
  extractTableCellCommands,
  isLinkedWorktree,
  isWithin,
  runBlock,
  sandboxEnv,
  snapshotTree,
  splitTableRow,
  tokenize,
  unboundVariables,
  unescapeCell,
  zshAvailable,
} = await import(MODULE);

// task.294: the word allow-list is the LAST layer of `classifyBlock`. A test about an EARLIER layer
// (the tokenizer, the deny-list, the helper rules) that holds a block the allow-list now refuses
// asserts through `beforeAllowList`, so it keeps proving what it was written to prove; the
// allow-list's own verdict on that block is pinned by the task.294 tests below.
const beforeAllowList = (code, bindings = {}, opts = {}) =>
  classifyBlock(code, bindings, { ...opts, allowList: false });

const TEMP_DIRS = [];
function tmp() {
  const d = mkdtempSync(join(tmpdir(), "qa-snippets-test-"));
  TEMP_DIRS.push(d);
  return d;
}
// The suite spawns a temp dir per assertion and used to abandon every one of
// them — 146 were found in /tmp during QA. Registering them here makes cleanup
// unconditional rather than dependent on each test remembering.
after(() => {
  for (const d of TEMP_DIRS) rmSync(d, { recursive: true, force: true });
});

/**
 * The per-block timeout passed to the code UNDER TEST, deliberately far below the
 * 30s sleep it has to cut off.
 *
 * This is not the load-sized spawn budget `tests/test-harness-concurrency.test.js`
 * guards against, and it must not be replaced by `spawnBudget()`. That budget is
 * sized so a slow machine does not falsely time out; this value is an *input* to
 * the assertion — the test proves a hanging block gets terminated, so it needs a
 * timeout much shorter than the hang. Machine load makes this test more reliable,
 * not less: a loaded box only reaches the timeout sooner.
 */
const BLOCK_TIMEOUT_MS = 300;

// Mirrors the module's private SHELL_KEYWORDS for the precedence assertion above;
// a runner appearing here would bypass the COMMAND_RUNNERS check entirely.
const SHELL_KEYWORDS_SNAPSHOT = [
  "!",
  "[",
  "[[",
  "]]",
  "]",
  "{",
  "}",
  "(",
  ")",
  "case",
  "do",
  "done",
  "elif",
  "else",
  "esac",
  "fi",
  "for",
  "function",
  "if",
  "in",
  "select",
  "then",
  "until",
  "while",
  ":",
  "break",
  "cd",
  "continue",
  "exit",
  "export",
  "local",
  "read",
  "readonly",
  "return",
  "set",
  "shift",
  "type",
  "unset",
  "which",
];

function md(...blocks) {
  return blocks.join("\n\n");
}

function bash(code) {
  return "```bash\n" + code + "\n```";
}

// ── 1. Extraction ─────────────────────────────────────────────────────────────

test("extracts every fenced bash block with its opening-fence line number", () => {
  const doc = [
    "# Title",
    "",
    bash("echo one"),
    "",
    "prose",
    "",
    bash("echo two"),
  ].join("\n");
  const blocks = extractBlocks(doc);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].code, "echo one");
  assert.equal(blocks[1].code, "echo two");
  // Lines 3 and 9 are the ``` opening fences (1-based): each fenced block is
  // three lines, so "# Title", "", fence(3-5), "", "prose", "", fence(9-11).
  assert.equal(blocks[0].line, 3);
  assert.equal(blocks[1].line, 9);
});

test("ignores fences that are not labelled bash", () => {
  const doc = [
    "```yaml",
    "a: 1",
    "```",
    "",
    "```",
    "unlabelled",
    "```",
    "",
    bash("echo yes"),
  ].join("\n");
  const blocks = extractBlocks(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, "echo yes");
});

test("an unterminated fence yields no block — we never execute what we cannot delimit", () => {
  assert.deepEqual(extractBlocks("```bash\necho dangling\n"), []);
});

test("multi-line block bodies survive intact", () => {
  const code = 'D=d\nfor f in a b; do\n  echo "$f"\ndone';
  assert.equal(extractBlocks(bash(code))[0].code, code);
});

// ── 2. Classification: the fail-closed safety boundary ────────────────────────

test("a block of allow-listed read-only commands is runnable", () => {
  assert.equal(
    classifyBlock("ls -la\ngrep foo bar.txt | wc -l").klass,
    "runnable",
  );
});

test("fail-closed: an unrecognised command classifies as mutating, never runnable", () => {
  const r = classifyBlock("frobnicate --all");
  assert.equal(r.klass, "mutating");
  assert.match(r.reason, /unrecognised-command: frobnicate/);
  assert.match(r.reason, /fail-closed/);
});

test("fail-closed catches a novel mutating command nobody put on the deny-list", () => {
  // The whole point: a deny-list alone fails OPEN on commands nobody foresaw.
  for (const cmd of [
    "kubectl delete pod x",
    "terraform apply",
    "aws s3 rm s3://b/k",
    "dd if=/dev/zero of=/x",
  ]) {
    assert.equal(
      classifyBlock(cmd).klass,
      "mutating",
      `${cmd} must not be runnable`,
    );
  }
});

test("named deny-list entries produce a precise reason", () => {
  const cases = [
    ["gh pr comment 12 --body hi", "gh pr comment"],
    ["gh issue close 4", "gh issue"],
    ["gh api repos/x/y -X POST", "gh api with method"],
    ["curl -X POST https://example.test", "curl write method"],
    ["git push origin HEAD", "git push"],
    ["git commit -m x", "git commit"],
    ["rm -rf build", "rm -rf"],
    ["sed -i 's/a/b/' f.txt", "sed -i"],
  ];
  for (const [code, name] of cases) {
    const r = classifyBlock(code);
    assert.equal(r.klass, "mutating", code);
    assert.equal(r.reason, `deny-list: ${name}`, code);
  }
});

test("gh and curl are skipped even in read-only form — a QA gate makes no network calls", () => {
  assert.equal(classifyBlock("gh pr view 12 --json number").klass, "mutating");
  assert.equal(
    classifyBlock("curl -sf https://example.test").klass,
    "mutating",
  );
});

test("read-only git subcommands are allowed; other git subcommands are not", () => {
  assert.equal(classifyBlock("git log --oneline -1").klass, "runnable");
  assert.equal(classifyBlock("git status --porcelain").klass, "runnable");
  assert.equal(classifyBlock("git rev-parse HEAD").klass, "runnable");
  assert.equal(classifyBlock("git checkout -b feature/x").klass, "mutating");
});

test("every git invocation is resolved, not just the first in the block", () => {
  // Found by dogfooding this engine on a real skill file. Resolving `git`
  // against the FIRST `git …` in the block fails OPEN: an opening `git rev-parse`
  // licensed every later git subcommand in the same block.
  assert.equal(
    classifyBlock("git rev-parse HEAD\ngit checkout -b x").klass,
    "mutating",
  );
  assert.equal(
    classifyBlock("git rev-parse HEAD\ngit diff --stat").klass,
    "runnable",
  );
});

test("case-arm patterns and quote artifacts are not read as commands", () => {
  // Also from the dogfood run: a `case` statement reported its glob arms as
  // unrecognised commands, so a read-only block was skipped as mutating.
  const block = [
    'case "$T" in',
    "  *://*/pull/*) echo web ;;",
    "  *[!0-9]*) echo branch ;;",
    "  *) echo number ;;",
    "esac",
  ].join("\n");
  assert.equal(classifyBlock(block, { T: "x" }).klass, "runnable");
});

test("a command substitution's inner command is scanned, not swallowed", () => {
  // `P=$(git remote get-url origin)` used to skip `P=$(git` as an assignment and
  // then read `remote` as the command word — hiding the real invocation.
  const r = classifyBlock("P=$(git remote get-url origin)");
  assert.equal(r.klass, "mutating", "git remote is not a read-only subcommand");
  assert.match(r.reason, /git remote/);
  assert.equal(classifyBlock("H=$(git rev-parse HEAD)").klass, "runnable");
});

test("arithmetic expansion is arithmetic, not an invocation", () => {
  // `$((N + 1))` used to become a segment whose first token was `N`, reported as
  // an unrecognised command — so a read-only block was skipped as mutating.
  const block = 'N=$(ls | wc -l)\nif [ -n "$N" ]; then M=$((N + 1)); fi';
  assert.equal(beforeAllowList(block).klass, "runnable");
  // task.294: a bare name inside `$((…))` is evaluated by bash, so the allow-list refuses it. The
  // same block over digits stays runnable.
  assert.match(
    classifyBlock(block).reason,
    /^not-allow-listed: arithmetic expansion/,
  );
  assert.equal(
    classifyBlock('N=$(ls | wc -l)\nif [ -n "$N" ]; then M=$((1 + 1)); fi')
      .klass,
    "runnable",
  );
});

test("a backslash line-continuation does not start a new command", () => {
  // `git log ... -- \` + `  apps packages` reported `apps` as a command.
  const block = [
    "D=x",
    'C=$(git log --since="$D" --name-only --format="" -- \\',
    "  apps packages 2>/dev/null | sort -u | head -1)",
  ].join("\n");
  assert.equal(classifyBlock(block).klass, "runnable");
});

test(
  "a failure identical in every shell is annotated as not a portability defect",
  { skip: !zshAvailable() },
  () => {
    const { findings } = runBlock("exit 4", {
      shells: ["bash", "zsh"],
      cwd: tmp(),
    });
    const f = findings.find((x) => x.kind === "execution-failure");
    assert.ok(f);
    assert.match(f.detail, /identical in every shell/);
  },
);

test("template slots classify as placeholder", () => {
  assert.equal(classifyBlock("echo {task-id}").klass, "placeholder");
  assert.equal(classifyBlock("cat <path>").klass, "placeholder");
});

test("shell parameter expansion is not a template slot", () => {
  // `${VAR}` must not be mistaken for `{VAR}` — the negative lookbehind is load-bearing.
  assert.equal(classifyBlock('D=x\necho "${D}"').klass, "runnable");
});

test("redirections and heredocs are not template slots", () => {
  assert.equal(classifyBlock("echo hi 2>/dev/null").klass, "runnable");
  assert.equal(
    classifyBlock("cat <<'EOF'\nnot a <placeholder> here\nEOF").klass,
    "runnable",
  );
});

test("a mutating command inside a heredoc body is data, not an invocation", () => {
  // Heredoc bodies are content. Scanning them for commands would classify a doc
  // that merely QUOTES `git push` as mutating.
  assert.equal(
    classifyBlock("cat <<'EOF'\ngit push origin main\nEOF").klass,
    "runnable",
  );
});

test("mutating beats placeholder when a block is both", () => {
  const r = classifyBlock("git push origin {branch}");
  assert.equal(r.klass, "mutating");
  assert.match(r.reason, /deny-list/);
});

test("an unbound variable makes a block a placeholder, not a failure", () => {
  const r = classifyBlock('ls "$DOC_FILE"');
  assert.equal(r.klass, "placeholder");
  assert.match(r.reason, /unbound-variable: DOC_FILE/);
});

test("a caller binding satisfies the variable", () => {
  assert.equal(
    classifyBlock('ls "$DOC_FILE"', { DOC_FILE: "/tmp/x" }).klass,
    "runnable",
  );
});

test("a variable assigned inside the block needs no binding", () => {
  assert.equal(classifyBlock('D=.\nls "$D"').klass, "runnable");
});

test("commandWords ignores leading assignments and redirections", () => {
  assert.deepEqual(commandWords("FOO=1 ls -la"), ["ls"]);
  assert.deepEqual(commandWords("2>/dev/null echo hi"), ["echo"]);
});

test("unboundVariables recognises for-loop and read bindings", () => {
  assert.deepEqual(
    unboundVariables('for pat in a b; do echo "$pat"; done', {}),
    [],
  );
  assert.deepEqual(unboundVariables('read -r line\necho "$line"', {}), []);
});

// ── 2b. Regressions from QA cycle 1 — every one of these once classified runnable ──

/**
 * Thirteen inputs reached `runnable` in the shipped first draft, each verified
 * against the module rather than inferred. They are kept as one table because
 * they share a single property: the safety boundary must refuse what it cannot
 * read. Losing any row silently reopens a hole that a green suite will not show.
 */
test("QA-1: a write redirection makes any command mutating, allow-listed or not", () => {
  for (const code of [
    "echo pwned > /tmp/qa-x",
    "ls >> /tmp/qa-x",
    "git diff > $HOME/qa-x",
    "cat a &> /tmp/qa-x",
  ]) {
    const r = classifyBlock(code, {});
    assert.equal(r.klass, "mutating", code);
  }
  // The temp cwd is no defence — an absolute target ignores it entirely, which is
  // why this is classification's job and not the sandbox's.
  assert.equal(
    classifyBlock("echo x > /etc/hosts").reason,
    "write-redirection",
  );
});

test("QA-1b: discarding a stream, and duplicating a descriptor, are not writes", () => {
  // Both exemptions are load-bearing. An earlier draft matched `2>&1` and made
  // `command -v zsh >/dev/null 2>&1` — this repo's own documented zsh guard —
  // unrunnable by the gate that recommends it.
  assert.equal(classifyBlock("ls foo 2>/dev/null").klass, "runnable");
  assert.equal(classifyBlock("grep x f 2>/dev/null | wc -l").klass, "runnable");
  assert.equal(classifyBlock("ls >/dev/null").klass, "runnable");
  assert.equal(classifyBlock("ls >/dev/null 2>&1").klass, "runnable");
  assert.equal(
    classifyBlock('find . -name "*.md" 2>/dev/null | sort').klass,
    "runnable",
  );
});

test("QA-2: a `#` inside quotes is data, not a comment", () => {
  // The line regex deleted the rest of the line from BOTH scans while execution
  // still used the original code, so the `rm -rf` was invisible and ran.
  assert.equal(
    classifyBlock('echo "note # here"; rm -rf /tmp/qa-x').klass,
    "mutating",
  );
  assert.equal(
    classifyBlock("echo 'a # b'; git push origin main").klass,
    "mutating",
  );
  // A real trailing comment is still stripped.
  assert.equal(classifyBlock("ls # rm -rf /tmp/qa-x").klass, "runnable");
});

test("QA-3: a here-string is not a heredoc opener", () => {
  // `<<<"DATA"` matched the heredoc regex, so every following line was discarded
  // as "body" — including a trailing rm.
  assert.equal(
    classifyBlock('grep -q x <<<"DATA"\nrm -rf /tmp/qa-x').klass,
    "mutating",
  );
  // A genuine heredoc still shields its body from the command scan.
  assert.equal(
    classifyBlock("cat <<'EOF'\ngit push origin main\nEOF").klass,
    "runnable",
  );
});

test("QA-4: an unreadable command position fails CLOSED", () => {
  // This is the fail-closed rule failing open on the exact case it names: the
  // leading token could not be parsed, so the segment contributed no command word
  // and was treated as harmless.
  assert.equal(classifyBlock("\\mv /tmp/a /tmp/b").klass, "mutating");
  const varCmd = classifyBlock("CMD=rm\n$CMD -rf /tmp/qa-x");
  assert.equal(varCmd.klass, "mutating");
  assert.match(varCmd.reason, /unparseable/);
  // A backslash-quoted SAFE command is still safe — the fix strips the quote and
  // re-tests rather than refusing everything it does not recognise on sight.
  assert.equal(classifyBlock("\\ls -la").klass, "runnable");
});

test("QA-5: command runners are refused — their blast radius is what follows", () => {
  for (const code of [
    "env touch /tmp/qa-x",
    "command mv a b",
    "time mv a b",
    "xargs rm",
    "sudo rm -f /tmp/qa-x",
    "nohup mv a b",
  ]) {
    assert.equal(classifyBlock(code).klass, "mutating", code);
  }
});

test("QA-5b: COMMAND_RUNNERS takes precedence over the allow-list", () => {
  // Without this ordering the runners check is dead code: they are already absent
  // from SAFE_COMMANDS, so the fallthrough catches them and nothing proves the set
  // does anything. Its real job is to survive someone re-adding `env` or `xargs`
  // to the allow-list — a plausible future edit that would silently reopen QA-5.
  assert.ok(COMMAND_RUNNERS.has("env"), "env must be a declared runner");
  assert.ok(COMMAND_RUNNERS.has("xargs"), "xargs must be a declared runner");
  assert.ok(COMMAND_RUNNERS.has("awk"), "awk must be a declared runner");
  for (const r of COMMAND_RUNNERS) {
    assert.equal(
      SAFE_COMMANDS.has(r),
      false,
      `${r} must not also be allow-listed`,
    );
    assert.equal(
      SHELL_KEYWORDS_SNAPSHOT.includes(r),
      false,
      `${r} must not be a shell keyword`,
    );
  }
});

test("QA-5c: `command -v` is a lookup and stays runnable; bare `command` does not", () => {
  assert.equal(
    classifyBlock("command -v zsh >/dev/null 2>&1").klass,
    "runnable",
  );
  assert.equal(
    classifyBlock("if command -v zsh >/dev/null 2>&1; then echo yes; fi").klass,
    "runnable",
  );
  // The exception is anchored to the flag. Bare `command` still runs its argument.
  assert.equal(classifyBlock("command mv a b").klass, "mutating");
  assert.equal(classifyBlock("command rm -f /tmp/x").klass, "mutating");
});

test("QA-5d: bare `command X` classifies as X — the repo's own prefix trap", () => {
  // AGENTS.md prescribes `command node …` because `node` is an nvm shell function
  // on the maintainer's machine; the gate that runs documented snippets refused
  // every such block as a runner (obs #90). `command` without an option runs its
  // argument with the same argv, so the argument's own rule decides.
  for (const [prefixed, bare] of [
    ["command node x.mjs --json", "node x.mjs --json"],
    ["command npm test", "npm test"],
    ["command ls -la", "ls -la"],
    ["command touch /tmp/qa-x", "touch /tmp/qa-x"],
    ["echo a; command rm -f /tmp/qa-x", "echo a; rm -f /tmp/qa-x"],
  ]) {
    assert.equal(
      classifyBlock(prefixed).klass,
      classifyBlock(bare).klass,
      prefixed,
    );
  }
  // Option-bearing forms are still refused: -p overrides PATH, which is a runner.
  assert.equal(classifyBlock("command -p node x.mjs").klass, "mutating");
});

test("QA-14: an obfuscated command name is unquoted before it is judged", () => {
  // Found at the DoD gate, after cycle 1 had already closed thirteen holes.
  // `who\'am\'i` blanked to `who''i`, failed the command-name test, and was
  // treated as NO COMMAND — so the segment read as harmless and the binary ran.
  // A scanner an attacker defeats with one quote is not a boundary.
  for (const code of [
    "who'am'i",
    'to"u"ch /tmp/x',
    "t\\ouch /tmp/x",
    "g\\h pr comment 1 --body x",
    "cu'r'l -X POST https://example.test/",
  ]) {
    assert.equal(classifyBlock(code, {}).klass, "mutating", code);
  }
  // A backslash-quoted SAFE command still resolves, because the backslash is
  // removed before the name is read.
  assert.equal(classifyBlock("\\ls -la").klass, "runnable");

  // But a name spelled with EMBEDDED quotes is refused even when the underlying
  // command is safe: quote contents are blanked before the name is read, so
  // `l's'` reconstructs as `l` rather than `ls`. That is deliberate and it is the
  // right direction to be wrong in — no real documentation writes `l's' -la`, and
  // a boundary that guesses at a half-erased name is worse than one that refuses
  // it. The security property asserted above (an obfuscated name never reaches
  // `runnable`) does not depend on reconstructing the name correctly.
  assert.equal(classifyBlock("l's' -la").klass, "mutating");
});

test("QA-15: a glob or tilde in command position is unsafe, not absent", () => {
  // The scanner cannot say what `/usr/bin/[t]ouch` expands to. "Cannot say" must
  // never resolve to "safe".
  for (const code of [
    "/usr/bin/[t]ouch /tmp/x",
    "/usr/bin/touc? /tmp/x",
    "~/../../usr/bin/whoami",
  ]) {
    assert.equal(classifyBlock(code, {}).klass, "mutating", code);
  }
});

test("QA-15b: a case-arm pattern is still not an invocation", () => {
  // The counterweight to QA-15. Arm patterns are globs too, and the ONLY thing
  // distinguishing them is the trailing `)` — which is why the stripper stopped
  // erasing it. Without this the previous fix refuses every case statement.
  const block = [
    'case "$T" in',
    "  *://*/pull/*) echo web ;;",
    "  *[!0-9]*) echo branch ;;",
    "  *) echo number ;;",
    "esac",
  ].join("\n");
  assert.equal(classifyBlock(block, { T: "x" }).klass, "runnable");
});

test("QA-16: a redirection on a heredoc-opening line is not lost with the body", () => {
  // The opener line was truncated at `<<`, discarding the redirection before the
  // write-redirect check ever saw it.
  assert.equal(classifyBlock("cat <<EOF > /tmp/x\nhi\nEOF").klass, "mutating");
  assert.equal(
    classifyBlock("cat <<'EOF' >> ~/.zshrc\nevil\nEOF").klass,
    "mutating",
  );
  // A heredoc with no redirection is still fine, and its body is still data.
  assert.equal(
    classifyBlock("cat <<'EOF'\ngit push origin main\nEOF").klass,
    "runnable",
  );
});

test("QA-17: write flags are caught wherever they appear in the invocation", () => {
  // Anchoring `-i` to sed's first argument missed both of these.
  assert.equal(classifyBlock("sed 's/a/b/' -i file.txt").klass, "mutating");
  assert.equal(classifyBlock("sed -e 's/a/b/' -i file.txt").klass, "mutating");
  // Long-form output flags write a file while carrying no `>` to be caught by
  // the redirection rule.
  assert.equal(
    classifyBlock("sort --output=/tmp/x file.txt").klass,
    "mutating",
  );
  assert.equal(classifyBlock("git diff --output=/tmp/x").klass, "mutating");
  assert.equal(classifyBlock("sort -o /tmp/x file.txt").klass, "mutating");
});

test("QA-6: awk is refused — its program is a quoted argument the scan cannot see", () => {
  assert.equal(
    classifyBlock(`awk 'BEGIN{system("touch /tmp/qa-x")}'`).klass,
    "mutating",
  );
  assert.equal(classifyBlock(`awk '{print > "/etc/x"}'`).klass, "mutating");
});

test("QA-7: find is read-only until given a write action", () => {
  assert.equal(classifyBlock("find . -name x -delete").klass, "mutating");
  assert.equal(classifyBlock("find . -exec mv {} /tmp \\;").klass, "mutating");
  assert.equal(classifyBlock("sort -o out.txt in.txt").klass, "mutating");
  assert.equal(classifyBlock("ls | tee out.txt").klass, "mutating");
  // The read-only form this engine actually relies on stays runnable.
  assert.equal(
    classifyBlock('find . -maxdepth 1 -name "*.md"').klass,
    "runnable",
  );
});

test("QA-8: process substitution starts its own segment", () => {
  // `<(…)` kept the inner command glued to the outer segment's tail, and only the
  // first token of a segment is examined — so `cat` was all the scanner saw.
  assert.equal(classifyBlock("cat <(touch /tmp/qa-x)").klass, "mutating");
  assert.equal(classifyBlock("diff <(ls a) <(ls b)").klass, "runnable");
});

test("QA-9: the sed deny-list covers the long form", () => {
  assert.equal(
    classifyBlock("sed --in-place 's/a/b/' f.txt").klass,
    "mutating",
  );
  assert.equal(
    classifyBlock("sed --in-place=.bak 's/a/b/' f.txt").klass,
    "mutating",
  );
  assert.equal(classifyBlock("sed -i 's/a/b/' f.txt").klass, "mutating");
  assert.equal(classifyBlock("sed -E 's/a/b/' f.txt").klass, "runnable");
});

test("QA-10: an attributed fence does not desynchronise the file", () => {
  // The worst shape this took: the attributed opener was not recognised, its body
  // was dropped, and its CLOSING fence was then read as an OPENING one — so the
  // rest of the document was parsed inside-out and the gate reported a clean run
  // on a file it had never read.
  const doc = [
    "```bash showLineNumbers",
    "echo one",
    "```",
    "",
    "```bash",
    "echo two",
    "```",
  ].join("\n");
  const blocks = extractBlocks(doc);
  assert.equal(blocks.length, 2);
  assert.deepEqual(
    blocks.map((b) => b.code),
    ["echo one", "echo two"],
  );
  assert.deepEqual(
    extractBlocks('```bash title="x"\necho a\n```').map((b) => b.code),
    ["echo a"],
  );
});

test("QA-11: a failing --copy removes the temp directory it created", () => {
  const before = readdirSync(tmpdir()).filter((n) =>
    /^qa-snippets-[^t]/.test(n),
  ).length;
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  writeFileSync(file, bash("echo ok"));
  executeFile(file, { allowZsh: false });
  assert.throws(() =>
    executeFile(file, { allowZsh: false, copyFrom: "/nonexistent-qa-path" }),
  );
  const after_ = readdirSync(tmpdir()).filter((n) =>
    /^qa-snippets-[^t]/.test(n),
  ).length;
  assert.equal(
    after_,
    before,
    "neither the happy nor the failing path may leak a temp dir",
  );
});

test("QA-12: snippets do not inherit the parent environment", () => {
  // The header claims the execution environment carries no credentials. It did.
  process.env.QA_FAKE_SECRET = "sekrit";
  try {
    const { runs } = runBlock('echo "[${QA_FAKE_SECRET}]"', {
      shells: ["bash"],
      cwd: tmp(),
    });
    assert.equal(
      runs.bash.stdout,
      "[]",
      "the parent env must not reach the snippet",
    );
  } finally {
    delete process.env.QA_FAKE_SECRET;
  }
});

test("QA-13: the sandbox sentinel catches a block that escapes its working copy", () => {
  // Defence in depth. Classification is the first line and it was wrong thirteen
  // ways; this is the second, and it deliberately does NOT consult the classifier.
  const root = tmp();
  const work = join(root, "work");
  mkdirSync(work, { recursive: true });

  const { findings } = runBlock("echo escaped > ../ESCAPED", {
    shells: ["bash"],
    cwd: work,
    sandboxRoot: root,
  });
  const f = findings.find((x) => x.kind === "escaped-sandbox");
  assert.ok(
    f,
    "a write outside the working copy must be reported whatever the classifier said",
  );
  assert.equal(f.confidence, "high");
  assert.match(f.detail, /ESCAPED/);
});

test("QA-13b: writing inside the working copy does not trip the sentinel", () => {
  const root = tmp();
  const work = join(root, "work");
  mkdirSync(work, { recursive: true });
  const { findings } = runBlock("echo inside > ./file.txt", {
    shells: ["bash"],
    cwd: work,
    sandboxRoot: root,
  });
  assert.deepEqual(
    findings.filter((f) => f.kind === "escaped-sandbox"),
    [],
  );
});

// ── 3. Dual-shell execution ───────────────────────────────────────────────────

test(
  "agreeing block under both shells produces no finding",
  { skip: !zshAvailable() },
  () => {
    const { findings } = runBlock("echo hello", {
      shells: ["bash", "zsh"],
      cwd: tmp(),
    });
    assert.deepEqual(findings, []);
  },
);

test("a non-zero exit is reported as execution-failure with high confidence", () => {
  const { findings } = runBlock("exit 3", { shells: ["bash"], cwd: tmp() });
  const f = findings.find((x) => x.kind === "execution-failure");
  assert.ok(f, "expected an execution-failure finding");
  assert.equal(f.confidence, "high");
});

test("a hanging block is terminated by the timeout rather than hanging the run", () => {
  // Accepting `execution-failure` as an alternative made this pass even if timeout
  // classification regressed, and nothing measured that the 30s sleep was actually
  // cut off rather than waited out — the one property worth asserting.
  const started = Date.now();
  const { findings } = runBlock("sleep 30", {
    shells: ["bash"],
    cwd: tmp(),
    timeout: BLOCK_TIMEOUT_MS,
  });
  const elapsed = Date.now() - started;
  assert.ok(
    findings.some((f) => f.kind === "execution-timeout"),
    "the block must be reported as a timeout, not merely as a failure",
  );
  assert.ok(
    elapsed < 10_000,
    loadSensitive(`the 30s sleep must be truncated, took ${elapsed}ms`),
  );
});

test("a block that terminates itself is not reported as a timeout", () => {
  const { findings } = runBlock("kill -TERM $$", {
    shells: ["bash"],
    cwd: tmp(),
  });
  assert.equal(
    findings.some((f) => f.kind === "execution-timeout"),
    false,
  );
});

// ── 4. Regression fixture: the task-66 defect ─────────────────────────────────

/**
 * A work-item directory holding six of the seven artifact kinds. `*.bug.*.md` is
 * deliberately absent — that single missing kind is what detonates the pre-fix block.
 */
function trailFixture() {
  const root = tmp();
  const d = join(root, "d");
  mkdirSync(d, { recursive: true });
  for (const f of [
    "a.implementation.1.x.md",
    "a.qa.1.x.md",
    "a.gate.1.x.yml",
    "a.dod.1.x.md",
    "a-sprint-review-summary.md",
    "a.handover.1.x.md",
  ])
    writeFileSync(join(d, f), "");
  return root;
}

const PRE_FIX = [
  "D=d",
  'ls "$D"/*.implementation.*.md "$D"/*.qa.*.md "$D"/*.gate.*.yml "$D"/*.dod.*.md ' +
    '"$D"/*sprint-review-summary.md "$D"/*.bug.*.md "$D"/*.handover.*.md 2>/dev/null',
].join("\n");

const POST_FIX = [
  "D=d",
  'for pat in "*.implementation.*.md" "*.qa.*.md" "*.gate.*.yml" "*.dod.*.md" ' +
    '"*sprint-review-summary.md" "*.bug.*.md" "*.handover.*.md"; do',
  '  find "$D" -maxdepth 1 -name "$pat" 2>/dev/null',
  "done | sort",
].join("\n");

test(
  "the pre-fix task-66 block is caught as a shell disagreement",
  { skip: !zshAvailable() },
  () => {
    const cwd = trailFixture();
    const { runs, findings } = runBlock(PRE_FIX, {
      shells: ["bash", "zsh"],
      cwd,
    });

    // The measured shape of the defect: bash lists six, zsh lists nothing.
    assert.equal(
      runs.bash.stdout.split("\n").filter(Boolean).length,
      6,
      "bash should list 6 artifacts",
    );
    assert.equal(
      runs.zsh.stdout,
      "",
      "zsh should list nothing — the glob aborts the command",
    );
    assert.match(runs.zsh.stderr, /no matches found/);

    const disagreement = findings.find((f) => f.kind === "shell-disagreement");
    assert.ok(disagreement, "expected a shell-disagreement finding");
    assert.equal(disagreement.confidence, "medium");

    rmSync(cwd, { recursive: true, force: true });
  },
);

test(
  "a pass/fail exit check cannot catch the defect — both shells exit non-zero; only stdout differs",
  { skip: !zshAvailable() },
  () => {
    // This is why stdout is the load-bearing comparison. Both shells FAIL, so a check that
    // asks only "did it succeed?" sees no disagreement. The exact codes are platform noise
    // and must not be relied on in either direction: zsh's nomatch exits 1 everywhere, while
    // bash runs `ls` on the literal glob, and `ls` exits 1 on BSD (macOS) but 2 on GNU (Linux).
    // An earlier version asserted the codes were EQUAL — true only on macOS, and red the first
    // time CI ran the zsh variant on Linux.
    const cwd = trailFixture();
    const { runs } = runBlock(PRE_FIX, { shells: ["bash", "zsh"], cwd });
    assert.notEqual(runs.bash.status, 0);
    assert.notEqual(runs.zsh.status, 0);
    assert.notEqual(
      runs.bash.stdout,
      runs.zsh.stdout,
      "the outputs DIFFER — that, not the exit status, is the defect",
    );
    rmSync(cwd, { recursive: true, force: true });
  },
);

test(
  "the post-fix find version is reported clean",
  { skip: !zshAvailable() },
  () => {
    const cwd = trailFixture();
    const { runs, findings } = runBlock(POST_FIX, {
      shells: ["bash", "zsh"],
      cwd,
    });
    assert.equal(runs.bash.stdout, runs.zsh.stdout, "both shells must agree");
    assert.equal(runs.bash.stdout.split("\n").filter(Boolean).length, 6);
    assert.deepEqual(findings, [], "the corrected block must raise nothing");
    rmSync(cwd, { recursive: true, force: true });
  },
);

// ── 5. Mutation proofs ────────────────────────────────────────────────────────

test(
  "MUTATION: dropping the zsh arm makes the disagreement finding disappear",
  { skip: !zshAvailable() },
  () => {
    const cwd = trailFixture();

    const both = runBlock(PRE_FIX, { shells: ["bash", "zsh"], cwd });
    assert.ok(both.findings.some((f) => f.kind === "shell-disagreement"));

    // Same block, bash only — the mutation. The defect becomes invisible.
    const bashOnly = runBlock(PRE_FIX, { shells: ["bash"], cwd });
    assert.equal(
      bashOnly.findings.some((f) => f.kind === "shell-disagreement"),
      false,
      "with one shell there is nothing to disagree with — both arms are load-bearing",
    );

    rmSync(cwd, { recursive: true, force: true });
  },
);

test(
  "executeFile itself selects both shells when zsh is present",
  { skip: !zshAvailable() },
  () => {
    // Held deliberately at the executeFile level, not only at runBlock. An earlier
    // draft proved the dual-shell comparison only by passing `shells` explicitly,
    // so hard-coding executeFile to ["bash"] broke nothing — the production entry
    // point was unheld while the mechanism it calls was fully covered.
    const dir = tmp();
    const file = join(dir, "SKILL.md");
    writeFileSync(file, bash("echo ok"));

    const report = executeFile(file, { allowZsh: true });
    assert.deepEqual(report.shells, ["bash", "zsh"]);
    assert.equal(report.zshAvailable, true);
    rmSync(dir, { recursive: true, force: true });
  },
);

test(
  "the task-66 defect is caught end to end, through executeFile",
  { skip: !zshAvailable() },
  () => {
    const cwd = trailFixture();
    const file = join(cwd, "SKILL.md");
    writeFileSync(file, bash(PRE_FIX));

    // `--copy` seeds the temp working directory, so the block sees a real trail.
    const report = executeFile(file, { allowZsh: true, copyFrom: cwd });
    assert.equal(report.counts.runnable, 1, "the block must actually run");
    const f = report.findings.find((x) => x.kind === "shell-disagreement");
    assert.ok(
      f,
      "executeFile must surface the disagreement, not just runBlock",
    );
    assert.equal(f.line, 1);

    rmSync(cwd, { recursive: true, force: true });
  },
);

test("MUTATION: the allow-list, not the deny-list, is what refuses a novel command", () => {
  // An earlier version asserted against a locally defined deny-list fake, which
  // could never fail regardless of module behaviour. Assert a property of the
  // MODULE instead: the command is refused, and refused for the fail-closed
  // reason rather than by matching a named deny pattern.
  const r = classifyBlock("kubectl delete pod api-0");
  assert.equal(r.klass, "mutating");
  assert.match(r.reason, /fail-closed/);
  assert.doesNotMatch(
    r.reason,
    /deny-list/,
    "nothing on the deny-list names kubectl",
  );
});

// ── 5b. CLI surface ───────────────────────────────────────────────────────────

test("main() exit codes and argument validation", () => {
  const dir = tmp();
  const clean = join(dir, "clean.md");
  writeFileSync(clean, bash("echo ok"));
  const findings = join(dir, "findings.md");
  writeFileSync(findings, bash("exit 3"));

  // 0 = clean, 1 = findings, 2 = hard error. Callers depend on this contract and
  // nothing exercised it.
  assert.equal(main(["--file", clean, "--no-zsh"]).exitCode, 0);
  assert.equal(main(["--file", findings, "--no-zsh"]).exitCode, 1);
  assert.equal(main(["--file", "/no/such/file.md", "--no-zsh"]).exitCode, 2);
  assert.equal(main([]).exitCode, 2, "--file is required");
  assert.equal(main(["--bogus"]).exitCode, 2);
  assert.equal(main(["--help"]).exitCode, 0);
});

test("main() validates --bind and --timeout", () => {
  const dir = tmp();
  const f = join(dir, "s.md");
  writeFileSync(f, bash("echo ok"));

  assert.equal(main(["--file", f, "--bind", "novalue"]).exitCode, 2);
  assert.match(main(["--file", f, "--bind", "novalue"]).error, /bad --bind/);

  // `--timeout 0` is the case that matters, and it is not the one the finding
  // named. Node THROWS ERR_OUT_OF_RANGE on NaN and on a negative value, so those
  // already fail loudly with or without validation. `0`, however, is accepted by
  // spawnSync and means "no timeout" — that is the value that silently disables
  // hang protection, so that is what this rejects.
  assert.equal(main(["--file", f, "--timeout", "0"]).exitCode, 2);
  assert.match(main(["--file", f, "--timeout", "0"]).error, /positive/);
  // NaN and negative still exit 2; validation makes the message useful rather
  // than surfacing an opaque ERR_OUT_OF_RANGE.
  assert.equal(main(["--file", f, "--timeout", "abc"]).exitCode, 2);
  assert.equal(main(["--file", f, "--timeout", "-1"]).exitCode, 2);
  // Generous on purpose: this asserts that a valid value is ACCEPTED, not that any
  // particular duration is enough. A tight value here made the test flaky under
  // load, failing on shell startup rather than on the thing being tested.
  assert.equal(
    main(["--file", f, "--timeout", "30000", "--no-zsh"]).exitCode,
    0,
  );

  // A well-formed binding is accepted and reaches the block.
  const bound = join(dir, "b.md");
  writeFileSync(bound, bash('test -n "$MY_VAL"'));
  assert.equal(
    main(["--file", bound, "--bind", "MY_VAL=x", "--no-zsh"]).exitCode,
    0,
  );
});

// ── 6. File-level orchestration ───────────────────────────────────────────────

test("executeFile counts each class and records every skip with a reason", () => {
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  writeFileSync(
    file,
    md("# S", bash("echo ok"), bash("git push origin main"), bash("echo {id}")),
  );

  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.blocks, 3);
  assert.deepEqual(report.counts, { runnable: 1, placeholder: 1, mutating: 1 });

  const skips = report.results.filter((r) => r.skipped);
  assert.equal(skips.length, 2);
  for (const s of skips) {
    assert.ok(
      s.reason,
      "every skip must carry a reason — a silent skip is the bug being prevented",
    );
    assert.ok(Number.isInteger(s.line));
  }
  rmSync(dir, { recursive: true, force: true });
});

test("a mutating block is skipped, not executed", () => {
  const dir = tmp();
  const canary = join(dir, "canary.txt");
  writeFileSync(canary, "intact");
  const file = join(dir, "SKILL.md");
  writeFileSync(file, bash(`rm -rf ${canary}`));

  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.counts.mutating, 1);
  assert.equal(report.counts.runnable, 0);
  // The canary is the real assertion: the deny-listed block never ran.
  assert.equal(readFileSync(canary, "utf8"), "intact");
  rmSync(dir, { recursive: true, force: true });
});

test("zero runnable blocks in a file that HAS blocks is itself a finding", () => {
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  writeFileSync(file, md(bash("git push origin main"), bash("echo {id}")));

  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.counts.runnable, 0);
  const f = report.findings.find((x) => x.kind === "zero-blocks-executed");
  assert.ok(f, "a run where nothing executed must not look like a pass");
  // `medium`, not `high`: this reports coverage, not a defect, and `high` is what
  // makes a finding gate-blocking. Measured — qa-task and qa-story both classify
  // 0 runnable without bindings, so `high` would block the change that added this.
  assert.equal(f.confidence, "medium");
  assert.match(f.detail, /placeholder/);
  rmSync(dir, { recursive: true, force: true });
});

// ── bug.7: "nothing ran" is two states, and only one of them is actionable ────
//
// The guard above used to fire on BOTH, so six of ten skills surveyed carried a
// permanent finding they could never clear — three of them without even the
// `--bind` hint, because the hint is suppressed when there is no placeholder to
// bind. These four tests pin the split. Revert the discrimination in
// `executeFile` and the first, third and fourth go red.

test("bug.7: all-mutating with zero placeholders is information, not a finding", () => {
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  // Every block is refused, and NONE is a placeholder — the case-B shape. No
  // --bind, --copy or any other configuration can move these into `runnable`,
  // so there is nothing for a reader to act on.
  writeFileSync(
    file,
    md(bash("gh pr comment 1 --body x"), bash("rm -rf /tmp/whatever")),
  );

  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.counts.runnable, 0);
  assert.equal(report.counts.placeholder, 0);
  assert.equal(report.counts.mutating, 2);

  assert.equal(
    report.findings.find((x) => x.kind === "zero-blocks-executed"),
    undefined,
    "a file whose every block is correctly refused must not carry a finding it " +
      "can never clear — that is the noise bug.7 reported",
  );

  const note = report.notes.find((x) => x.kind === "no-executable-blocks");
  assert.ok(
    note,
    "it must still be RECORDED — silence here would be the silent no-op the " +
      "step exists to prevent, which is the opposite over-correction",
  );
  assert.match(note.detail, /2 bash block\(s\)/);
  assert.match(note.detail, /refused as mutating/);
});

test("bug.7: the informational record names each refusal reason and its count", () => {
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  // Two refusals of the SAME reason plus one of another. An `unrecognised-command
  // (fail-closed)` refusal is not the same thing as a deny-listed one — the first
  // may be an over-refusal the classifier should learn (bug.6, bug.10). Summing
  // them into "all correctly refused" is how that would stop being visible.
  writeFileSync(
    file,
    md(bash("gh pr view 1"), bash("gh pr view 2"), bash("gh issue list")),
  );

  const report = executeFile(file, { allowZsh: false });
  const note = report.notes.find((x) => x.kind === "no-executable-blocks");
  assert.ok(note);
  assert.match(
    note.detail,
    /Refusals:/,
    "the breakdown is what lets a reader tell a deny-list refusal from a " +
      "fail-closed one",
  );
  assert.match(
    note.detail,
    /fail-closed\) \u00d72/,
    "the repeated reason must carry its count",
  );
  // Both refusal kinds are present and stay distinguishable: `gh pr view` is
  // unrecognised (fail-closed), `gh issue` is on the deny-list. Collapsing them
  // is the thing this breakdown exists to prevent.
  assert.match(note.detail, /deny-list/);
  assert.match(note.detail, /fail-closed/);
});

test("bug.7: a placeholder present keeps it a finding, with the --bind remedy", () => {
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  // The case-A shape: one refused block AND one unbound placeholder. This run WAS
  // under-configured, `--bind` is the fix, and it must stay a finding. Without
  // this the fix could be "delete the guard", which passes the test above.
  writeFileSync(file, md(bash("rm -rf /tmp/whatever"), bash("echo {id}")));

  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.counts.runnable, 0);
  assert.ok(report.counts.placeholder > 0);

  const f = report.findings.find((x) => x.kind === "zero-blocks-executed");
  assert.ok(f, "an under-configured run is still a finding");
  assert.equal(f.confidence, "medium");
  // task.191: the remedy names the flag that fills THIS kind of placeholder.
  // `echo {id}` is a template slot, which only --slot can fill; --bind binds a
  // shell variable and never could (obs #186). The --bind arm is held by
  // "T191 zero-blocks-executed names --bind for unbound variables".
  assert.match(
    f.detail,
    /--slot NAME=VALUE for the template slots/,
    "the remedy must be stated — this is the branch where one exists",
  );

  assert.equal(
    report.notes.find((x) => x.kind === "no-executable-blocks"),
    undefined,
    "the two records are alternatives, never both",
  );
});

test("bug.7: the split reaches the exit code — refused-only is clean, unbound is not", () => {
  const dir = tmp();
  const refusedOnly = join(dir, "refused.md");
  const underConfigured = join(dir, "unbound.md");
  writeFileSync(refusedOnly, bash("gh pr comment 1 --body x"));
  writeFileSync(underConfigured, bash("echo {id}"));

  // Exit status is what a CI job and a shell `&&` chain actually read. Splitting
  // the report but leaving both at exit 1 would leave the noise exactly where it
  // was for every non-JSON caller.
  assert.equal(
    main(["--file", refusedOnly, "--no-zsh"]).exitCode,
    0,
    "a file the step correctly cannot execute is not a failure",
  );
  assert.equal(
    main(["--file", underConfigured, "--no-zsh"]).exitCode,
    1,
    "an under-configured run still exits non-zero",
  );
});

test("a file with no bash blocks raises nothing — the step is cheap where it does not apply", () => {
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  writeFileSync(file, "# Prose only\n\nNo snippets here.\n");

  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.blocks, 0);
  assert.deepEqual(
    report.findings,
    [],
    "no blocks means no finding, not a zero-executed finding",
  );
  rmSync(dir, { recursive: true, force: true });
});

test("zsh being unavailable is recorded as information and never as a finding", () => {
  const dir = tmp();
  const file = join(dir, "SKILL.md");
  writeFileSync(file, bash("echo ok"));

  // --no-zsh models a host without zsh: the bash arm runs alone.
  const report = executeFile(file, { allowZsh: false });
  assert.deepEqual(report.shells, ["bash"]);
  assert.equal(
    report.counts.runnable,
    1,
    "the runnable count must not drop when zsh is absent",
  );
  assert.deepEqual(
    report.findings,
    [],
    "a missing interpreter is not a defect in the work item",
  );
  rmSync(dir, { recursive: true, force: true });
});

// ── CLI entrypoint guard ──────────────────────────────────────────────────────
//
// Everything above this line tests the engine's exported functions in-process.
// None of it reaches the module-level `if (…) main()` guard at the bottom of the
// file, which is why bug.4 lived there undetected: the engine was thoroughly
// tested and completely unable to run.
//
// The two tests below are deliberately a pair, and the reason is bug.3. That bug
// shipped a structural scan which passed under mutation on the exact defect it
// named — a scan can only ever assert that the source LOOKS right. So the
// behavioural test is the one that holds this bug (it actually invokes the CLI
// through a symlink and demands output), and the structural test only stops the
// class from reappearing in some new file that no behavioural test covers yet.
// Neither substitutes for the other.

/**
 * The engine's real path, plus every generated copy `npm run bundle` writes.
 *
 * The bundled copies are what the documented invocations actually name
 * (`.agents/skills/qa-task/references/…`), so a fix that lands only in the
 * source and is never bundled would leave every real caller broken. Scanning
 * the copies is what makes that visible here rather than in production.
 */
const ENGINE_COPIES = [
  join(__dirname, "..", "qa-execute-snippets.mjs"),
  ...["qa-task", "qa-story", "develop-task", "develop-story"].map((s) =>
    join(
      __dirname,
      "..",
      "..",
      "..",
      "skills",
      s,
      "references",
      "qa-execute-snippets.mjs",
    ),
  ),
];

/**
 * Spawn the engine's CLI under the shared load budget — bug.2's remedy.
 *
 * The two CLI-invoking tests below fork a real node process (which itself forks a
 * shell per block), so they are exactly the spawn-heavy shape `spawn-budget.mjs`
 * exists for: their latency is a function of machine load, not of the code under
 * test. (The third, the copies scan, only reads files.) Retrying only
 * when the child NEVER RAN is the important half — a child that ran and exited
 * non-zero is a result and must not be retried away.
 *
 * `--no-zsh` is deliberate. These tests assert that the CLI runs *at all* through a
 * symlink; the dual-shell behaviour is covered by the suite above. Forcing the bash
 * arm halves the subprocesses each one costs.
 */
const CLI_BUDGET = spawnBudget("SNIPPETS");

function runCli(args) {
  let result;
  for (let attempt = 0; attempt <= CLI_BUDGET.retries; attempt++) {
    result = spawnSync(process.execPath, args, {
      encoding: "utf-8",
      timeout: CLI_BUDGET.timeoutMs,
    });
    if (!neverRan(result)) return result;
  }
  return result;
}

test("CLI: runs when invoked through a symlinked path", () => {
  // `.agents/skills` and `.claude/skills` are symlinks to `../skills`, in this
  // repo and in every consumer install, so argv[1] arrives symlinked while
  // import.meta.url has already been realpath-resolved by Node. Comparing them
  // raw makes the direct-invocation guard false and main() never runs: exit 0,
  // no output. That is indistinguishable from a clean run with nothing to
  // report — so the QA step built to catch prose that never executes was itself
  // never executing, and recording a pass. See bug.4.
  const dir = tmp();
  const link = join(dir, "qa-execute-snippets-link.mjs");
  symlinkSync(MODULE, link);

  // A file with one plainly runnable block: the engine must execute it and say so.
  const target = join(dir, "SKILL.md");
  writeFileSync(target, bash("echo ok"));

  const r = runCli([link, "--file", target, "--json", "--no-zsh"]);

  // A child that exhausted its retries has stdout === null, so the length
  // assertion below would throw a TypeError and never print its message —
  // losing exactly the legibility it exists for. Separate "never ran" (a load
  // problem) from "ran and said nothing" (this bug).
  assert.ok(
    !neverRan(r),
    `the CLI never ran: ${r.error ?? r.signal} — a load problem, not this bug`,
  );

  // Assert on stdout FIRST and by length. The failure mode is silence, and an
  // empty-string assertion reports it far more legibly than a JSON.parse throw.
  assert.ok(
    r.stdout.length > 0,
    `the CLI produced no stdout when invoked through a symlink — the entrypoint ` +
      `guard did not fire (exit=${r.status}, stderr=${JSON.stringify(r.stderr)})`,
  );

  const report = JSON.parse(r.stdout);
  assert.equal(
    report.counts.runnable,
    1,
    "the block should have been executed",
  );
  assert.equal(r.status, 0, "a clean file exits 0");
});

test("CLI: the symlinked and real invocation paths agree exactly", () => {
  // The bug was not that the symlinked path was *degraded* — it produced nothing
  // at all. Pinning the two paths to identical stdout and identical exit status
  // is what makes any future divergence between them a failure, rather than only
  // the total-silence case the test above names.
  const dir = tmp();
  const link = join(dir, "qa-execute-snippets-link.mjs");
  symlinkSync(MODULE, link);

  const target = join(dir, "SKILL.md");
  writeFileSync(target, bash("echo ok"));

  const viaLink = runCli([link, "--file", target, "--json", "--no-zsh"]);
  const viaReal = runCli([MODULE, "--file", target, "--json", "--no-zsh"]);

  // Check BOTH arms ran before touching either one's stdout. Two distinct
  // failures hide here, and the second is the dangerous one: if viaReal never
  // ran, the vacuity guard below throws a TypeError on null and prints nothing;
  // but if only viaLink never ran, control reaches the equality assertion and
  // `null !== "{…}"` is reported as "the invocation path must not change the
  // report" — a behavioural divergence that never happened, on a machine that
  // was merely loaded. That is the precise false positive neverRan() exists to
  // prevent, and it is the same class as the guard nine lines above in the
  // previous test.
  assert.ok(
    !neverRan(viaLink) && !neverRan(viaReal),
    `a CLI arm never ran (link: ${viaLink.error ?? viaLink.signal}, ` +
      `real: ${viaReal.error ?? viaReal.signal}) — a load problem, not a divergence`,
  );

  // Without this, the test passes vacuously if the entrypoint block is deleted
  // outright: both arms fall silent, and "" === "" with 0 === 0 satisfies both
  // assertions below. Test 1 covers deletion, but this pair must not agree by
  // agreeing on nothing.
  assert.ok(
    viaReal.stdout.length > 0,
    "the real path produced no output — the comparison below would be vacuous",
  );

  assert.equal(
    viaLink.stdout,
    viaReal.stdout,
    "the invocation path must not change the report",
  );
  assert.equal(
    viaLink.status,
    viaReal.status,
    "the invocation path must not change the exit code",
  );
});

test("CLI: no engine copy carries a naive entrypoint guard", () => {
  // Structural companion to the behavioural tests above. It cannot prove the
  // guard WORKS — only that no copy has regressed to comparing `import.meta.url`
  // against an unresolved `process.argv[1]`, which is the one shape known to
  // break under a symlink. `npm run bundle` regenerates the four copies from the
  // source, so a source-only fix that was never bundled fails here.
  // Match on the unresolved `pathToFileURL(process.argv[1])` alone rather than on
  // a full `a === b` comparison. The operands commute, and
  // `pathToFileURL(process.argv[1]).href === import.meta.url` is the identical
  // defect written the other way round — a shape no formatter would rewrite for
  // you. Anchoring on the comparison would have missed it.
  const naive = /pathToFileURL\(\s*process\.argv\[1\]/;

  for (const file of ENGINE_COPIES) {
    const src = readFileSync(file, "utf-8");

    assert.ok(
      !naive.test(src),
      `${file} compares import.meta.url against an unresolved process.argv[1]; ` +
        `realpath both sides (see isInvokedDirectly in select-next.mjs)`,
    );

    // The negative above is satisfied vacuously by a file that has no entrypoint
    // guard at all — including one where a bad edit deleted it, which reproduces
    // bug.4's symptom exactly. So demand the resolved form is actually present.
    //
    // Match the full comparison, not the bare token `realpathSync`: that token
    // also appears in the node:fs import list, so a first cut of this assertion
    // passed with the entire guard function deleted. Caught by mutation 3 — the
    // exact vacuous pass this bug's own report warned a structural scan can give.
    assert.match(
      src,
      /realpathSync\(\s*fileURLToPath\(import\.meta\.url\)\s*\)/,
      `${file} never realpath-resolves import.meta.url — no resolved entrypoint guard`,
    );

    // ...and that the guard is actually WIRED UP. A file can define
    // isInvokedDirectly() correctly and still never call it.
    assert.match(
      src,
      /if\s*\(isInvokedDirectly\(\)\)/,
      `${file} defines no reachable isInvokedDirectly() call site`,
    );
  }
});

/* -------------------------------------------------------------------------- *
 *  BUG-6 counterweights.
 *
 *  The thirteen routes themselves are pinned in
 *  evals/shared/tests/snippet-classifier-fail-open-replay.test.mjs, which also
 *  holds the discriminating pre-fix half. What lives here is the other
 *  direction: the inputs that must NOT change verdict as a result of closing
 *  them. Every one of these passes trivially on a classifier that refuses
 *  everything, which is exactly why they belong beside a fail-open corpus that
 *  such a classifier would also satisfy.
 * -------------------------------------------------------------------------- */

test("BUG-6: scanning past a keyword does not refuse the constructs around it", () => {
  // `for` is followed by a NAME, not a command. Continuing to scan past it would
  // report the loop variable `f` as an unrecognised command.
  assert.equal(
    classifyBlock("for f in a b; do echo $f; done", { f: "a" }).klass,
    "runnable",
  );
  // `[` is a builtin that cannot look like a command name. It reaches the scanner
  // now that `if` no longer terminates the segment, and must be read as a keyword
  // rather than as an unreadable command position.
  assert.equal(
    classifyBlock('N=1\nif [ -n "$N" ]; then echo x; fi').klass,
    "runnable",
  );
  assert.equal(
    classifyBlock('while read -r l; do echo "$l"; done').klass,
    "runnable",
  );
  // `!` negates a command that still RUNS. It is in the command-introducing set
  // for that reason; without it this input would have become runnable.
  assert.equal(classifyBlock("! touch /tmp/x").klass, "mutating");
});

test("BUG-6: widening the write-redirect pre-context spares descriptors and /dev/null", () => {
  assert.equal(classifyBlock("echo hi 2>/dev/null").klass, "runnable");
  assert.equal(classifyBlock("echo hi >/dev/null 2>&1").klass, "runnable");
  assert.equal(classifyBlock("ls >&2").klass, "runnable");
  // This repository's own documented zsh guard. It was runnable before only
  // because `if` cleared the segment; it must still be runnable now that the
  // segment is actually scanned.
  assert.equal(
    classifyBlock("if command -v zsh >/dev/null 2>&1; then echo yes; fi").klass,
    "runnable",
  );
  // A `>` inside a quoted string is text, not a redirection.
  assert.equal(classifyBlock('echo "a > b"').klass, "runnable");
});

test("BUG-6: resolving git's subcommand past global flags keeps safe ones safe", () => {
  assert.equal(classifyBlock("git -C /path status").klass, "runnable");
  // task.304: the global `-c` runs its value as a command for some keys, so it is refused (the case
  // moved to the task.304 table below); `-C` and `--git-dir` select a path and stay runnable.
  assert.equal(classifyBlock("git -c user.name=x log").klass, "mutating");
  assert.equal(classifyBlock("git --git-dir=/p/.git status").klass, "runnable");
  // The route itself: the flag operand must not be mistaken for the subcommand.
  assert.equal(classifyBlock("git -C log push origin main").klass, "mutating");
  assert.equal(classifyBlock("git -C /path push").klass, "mutating");
});

test("BUG-6: scoping -o to its command does not un-refuse the commands that write", () => {
  assert.equal(classifyBlock("sort -o /tmp/x file.txt").klass, "mutating");
  assert.equal(classifyBlock("sort -o out.txt in.txt").klass, "mutating");
  assert.equal(classifyBlock("git diff --output=/tmp/x").klass, "mutating");
  // Exempt for grep and find only, and only for those commands' own `-o`.
  assert.equal(classifyBlock("grep -o 'foo' README.md").klass, "runnable");
  assert.equal(classifyBlock("find . -name a -o -name b").klass, "runnable");
  // A pipeline is scoped per segment: the grep half is exempt, the sort half is not.
  assert.equal(
    classifyBlock("grep -o foo README.md | sort -o /tmp/x").klass,
    "mutating",
  );
});

test("BUG-6: quote-state awareness does not break the heredoc forms that shield bodies", () => {
  // The quotes around a heredoc terminator are SYNTAX. Blanking them before
  // detection would erase the terminator and expose the body to the scan.
  assert.equal(
    classifyBlock("cat <<'EOF'\ngit push origin main\nEOF").klass,
    "runnable",
  );
  assert.equal(classifyBlock("cat <<EOF > /tmp/x\nhi\nEOF").klass, "mutating");
  // A `<<` inside a quoted string is documentation ABOUT a heredoc.
  assert.equal(classifyBlock('echo "cat <<EOF"').klass, "runnable");
});

test("BUG-6: an unterminated quote blanks nothing, so it cannot hide a command", () => {
  // Found while reviewing the quote-state walker before it shipped. Blanking from
  // an unclosed quote to the end of the block would have hidden every following
  // command from the scan while bash still ran them — a new fail-open route
  // introduced by the fix for an old one. The scanner must always see MORE text
  // than bash will run, never less.
  assert.equal(classifyBlock("echo don't\ntouch /tmp/x").klass, "mutating");
  assert.equal(classifyBlock('echo "unclosed\ntouch /tmp/x').klass, "mutating");
  assert.equal(
    classifyBlock("echo 'unclosed\ngit push origin main").klass,
    "mutating",
  );
  // A terminated span still blanks, or root cause C is not fixed.
  assert.equal(
    classifyBlock(`echo "it's fine"; touch /tmp/x; echo "don't"`).klass,
    "mutating",
  );
  assert.equal(classifyBlock('echo "a > b"').klass, "runnable");
});

test("BUG-6: `>` inside a conditional or arithmetic span is a comparison, not a redirection", () => {
  // Widening WRITE_REDIRECT's pre-context (root cause B) made these match. Inside
  // `[[ … ]]` and `(( … ))` a `>` compares; it never writes.
  assert.equal(classifyBlock("[[ 1 > 2 ]]").klass, "runnable");
  assert.equal(classifyBlock("[[ -f README.md ]]").klass, "runnable");
  // The guard must not become a hiding place. A command substitution inside a
  // conditional is still scanned, because only the write-redirect path is blanked.
  assert.equal(classifyBlock("[[ $(touch /tmp/x) ]]").klass, "mutating");
  // A redirection OUTSIDE the brackets is still a redirection.
  assert.equal(classifyBlock("[[ -f a ]] > /tmp/x").klass, "mutating");
  assert.equal(classifyBlock("(( a > b )) > /tmp/x").klass, "mutating");
  // And the route the widening exists to close is still closed.
  assert.equal(classifyBlock("echo pwned>/tmp/x").klass, "mutating");
});

/* -------------------------------------------------------------------------- *
 *  BUG-6 verify-cycle findings.
 *
 *  An adversarial review of the first cut of this fix found five defects in the
 *  fix itself, one of them a NEW fail-open. Each is pinned here, because a fix
 *  for a fail-open that opens another one is the worst outcome available to this
 *  change and must not be re-introduced quietly.
 * -------------------------------------------------------------------------- */

test("BUG-6/verify: a command substitution does not inherit the -o exemption", () => {
  // THE regression that matters. Scoping `-o` to its command was first written as
  // a regex anchored to `^` and `[\n;&|]`. `$(` was not an anchor, so a write
  // nested inside a grep/find-led segment inherited that segment's exemption and
  // became runnable — a fail-open created by the fix for an over-refusal.
  assert.equal(
    classifyBlock("find . -name '*.md' -newer $(sort -o /tmp/pwned notes.md)")
      .klass,
    "mutating",
  );
  assert.equal(
    classifyBlock("grep -c TODO $(sort -o /tmp/pwned notes.md)").klass,
    "mutating",
  );
  assert.equal(classifyBlock("echo `sort -o /tmp/x f`").klass, "mutating");
});

test("BUG-6/verify: the -o exemption holds wherever the command actually sits", () => {
  // The lookahead version worked only at zero-whitespace positions, because `\s*`
  // backtracked to empty and the negative lookahead then trivially succeeded. It
  // left this repository's own documented `| grep -o …` snippet refused.
  assert.equal(classifyBlock("grep -o foo f").klass, "runnable");
  assert.equal(classifyBlock("  grep -o foo f").klass, "runnable");
  assert.equal(classifyBlock("echo x | grep -o foo").klass, "runnable");
  assert.equal(classifyBlock("echo x |grep -o foo").klass, "runnable");
  assert.equal(classifyBlock("ls; grep -o foo f").klass, "runnable");
  assert.equal(
    classifyBlock("ls && find . -name a -o -name b").klass,
    "runnable",
  );
  assert.equal(classifyBlock("sudo grep -o foo f").klass, "mutating"); // sudo itself is refused
  // …and a real writer is still caught wherever IT sits.
  assert.equal(classifyBlock("ls; sort -o /tmp/x f").klass, "mutating");
  assert.equal(classifyBlock("  sort -o /tmp/x f").klass, "mutating");
});

test("BUG-6/verify: git's subcommand is read from after THIS git token", () => {
  // The slice was taken from the segment's second token, which was only ever
  // correct while the scan stopped at the segment's first token.
  assert.equal(
    classifyBlock("if git status; then echo ok; fi").klass,
    "runnable",
  );
  assert.equal(
    classifyBlock("if false; then :; elif git ls-remote origin; then :; fi")
      .klass,
    "runnable",
  );
  assert.equal(classifyBlock("! git diff --quiet").klass, "runnable");
  // The fail-open half: `git:log` was resolved from a `case` arm pattern and the
  // allow-list then licensed a `git checkout` that discards the working tree.
  assert.equal(
    classifyBlock("case log in log) git checkout -- . ;; esac").klass,
    "mutating",
  );
});

test("BUG-6/verify: a multi-line quoted string is data, not a command position", () => {
  // Preserving the newline inside a quoted span made the string's last line its
  // own segment, whose only surviving token was the closing quote.
  assert.equal(
    classifyBlock('MSG="first line\nsecond line"\necho "$MSG"').klass,
    "runnable",
  );
  assert.equal(classifyBlock("X='one\ntwo'\necho ok").klass, "runnable");
  // A quoted string in COMMAND position is still unreadable, and still refused —
  // the scanner must not learn to skip empty command words.
  assert.equal(classifyBlock('"$CMD" --flag').klass, "mutating");
});

test("BUG-6/verify: a glued arithmetic evaluation is not an invocation", () => {
  assert.equal(classifyBlock("if ((1>2)); then echo hi; fi").klass, "runnable");
  assert.equal(classifyBlock("echo $((1>>2))").klass, "runnable");
  // task.294: the same shapes over names are evaluated by bash, so only the earlier layers admit them.
  assert.equal(
    beforeAllowList("if ((a>b)); then echo hi; fi").klass,
    "runnable",
  );
  assert.equal(beforeAllowList("echo $((x>>2))").klass, "runnable");
  assert.match(
    classifyBlock("if ((a>b)); then echo hi; fi").reason,
    /^not-allow-listed: arithmetic command/,
  );
  assert.match(
    classifyBlock("echo $((x>>2))").reason,
    /^not-allow-listed: arithmetic expansion/,
  );
  // But one carrying a command substitution still reaches the fail-closed path.
  assert.equal(classifyBlock("((a+$(touch /tmp/x)))").klass, "mutating");
});

/* -------------------------------------------------------------------------- *
 *  BUG-10 — sed's `w` write flag, caught by position rather than by shape.
 *
 *  bug.6 closed this rule with a regex requiring whitespace after `w`. GNU sed
 *  does not require it, so seven glued spellings stayed runnable. `w` means
 *  "write" in flag position and means the letter w inside a pattern, and
 *  `s/warning/x/` contains `/w` exactly as `s/a/b/wfile` does — which is why no
 *  regex closed it and the script is walked instead.
 * -------------------------------------------------------------------------- */

test("BUG-10: a glued sed write filename is still a write", () => {
  for (const input of [
    "sed 's/a/b/wpwned.txt' README.md",
    "sed 's|a|b|wpwned.txt' README.md", // `|` is a legal s/// delimiter
    "sed 's#a#b#wpwned.txt' README.md",
    "sed -e 's/a/b/wpwned.txt' README.md",
    "sed --expression='s/a/b/wpwned.txt' README.md",
    "sed 'wpwned.txt' README.md", // bare w command
    "sed 's/a/b/Wpwned.txt' README.md", // W writes too
    "sed '/re/wpwned.txt' README.md", // address-prefixed
    "sed '1,3wpwned.txt' README.md", // range-prefixed
    "sed '2wpwned.txt' README.md", // line-number-prefixed
  ]) {
    assert.equal(classifyBlock(input).klass, "mutating", input);
  }
  // The spaced forms bug.6 closed must stay closed.
  assert.equal(
    classifyBlock("sed -n 's/a/b/w /tmp/x' README.md").klass,
    "mutating",
  );
  assert.equal(classifyBlock("sed 'w /tmp/x' README.md").klass, "mutating");
});

test("BUG-10: an unreadable sed script fails closed", () => {
  // `-f` names a script file the classifier cannot read. It cannot say what the
  // script does, and "cannot say" must never resolve to "safe".
  assert.equal(classifyBlock("sed -f evil.sed README.md").klass, "mutating");
  assert.equal(
    classifyBlock("sed --file=evil.sed README.md").klass,
    "mutating",
  );
});

test("BUG-10: every sed in a segment is examined, not just the first", () => {
  // Checking only the leading invocation would miss the one that writes.
  assert.equal(
    classifyBlock("sed 's/a/b/' f | sed 'w /tmp/x'").klass,
    "mutating",
  );
  assert.equal(
    classifyBlock("sed 's/a/b/' f | sed 'wpwned.txt'").klass,
    "mutating",
  );
  assert.equal(
    classifyBlock("echo hi; sed 's/a/b/wpwned.txt' f").klass,
    "mutating",
  );
});

test("BUG-10: a w inside pattern text is not a write", () => {
  // These are what defeated every regex attempted for this rule.
  for (const input of [
    "sed 's/warning/x/' README.md",
    "sed 's/w/x/' README.md",
    "sed 's/x/write/' README.md",
    "sed 's/a/b/g' README.md",
    "sed -e 's/a/b/' -e 's/c/d/' README.md",
    "sed -n 's/a/b/p' README.md",
    "sed -n '2p' README.md",
    "sed '/re/d' README.md",
    "sed 'y/abc/xyz/' README.md",
    "echo w file | sed 's/a/b/'",
    "grep w f | sed 's/a/b/'",
    "echo watershed",
  ]) {
    assert.equal(classifyBlock(input).klass, "runnable", input);
  }
});

// ── task.80 Phase 1: extraction parity ───────────────────────────────────────
//
// `sandboxEnv()` and `snapshotTree()` were lifted out of `runBlock` so the probe
// engine (`security-probe.mjs`) can contain its children with the SAME mechanism
// rather than re-improvising one. The extraction is only safe if it changed
// nothing observable in the snippet path, and "nothing changed" is a claim that
// needs a test rather than a code review — this block is that test.
//
// The classifier assertions below are the load-bearing half. `runBlock` is the
// containment for a boundary with 26 documented fail-open routes behind it
// (bug.3 + bug.6); an extraction that quietly altered classification would
// reopen them, and would do so in a diff that looks like pure motion.

test("task.80 parity: the classifier surface is exported and unchanged in shape", () => {
  // Pins the four classifier primitives as EXPORTS. The extraction touched the
  // module's export list, so the cheapest way this could have gone wrong is a
  // name disappearing from it — after which every consumer silently gets
  // `undefined` and every `SAFE_COMMANDS.has(...)` throws rather than denying.
  assert.ok(SAFE_COMMANDS instanceof Set, "SAFE_COMMANDS is a Set");
  assert.ok(COMMAND_RUNNERS instanceof Set, "COMMAND_RUNNERS is a Set");
  assert.ok(Array.isArray(DENY_PATTERNS), "DENY_PATTERNS is an Array");
  assert.equal(typeof classifyBlock, "function");
});

test("task.80 parity: no interpreter is on the snippet allow-list", () => {
  // THE central safety property of this task, asserted rather than asserted-in-prose.
  //
  // Adding `node` here is the obvious shortcut for making a probe runnable, and
  // it is the one thing task.80 exists to refuse: SAFE_COMMANDS gates untrusted
  // text extracted from markdown fences, so an interpreter on it lets ANY fenced
  // bash block in ANY document run arbitrary code through the QA path. The
  // allow-list would stop being an allow-list.
  //
  // The probe engine needs no entry here — it constructs its own runner and
  // never routes through `classifyBlock`. See `probe-boundary-rule.md`.
  for (const interpreter of [
    "node",
    "nodejs",
    "python",
    "python3",
    "ruby",
    "perl",
    "php",
    "deno",
    "bun",
    "osascript",
  ]) {
    assert.ok(
      !SAFE_COMMANDS.has(interpreter),
      `${interpreter} must never be on SAFE_COMMANDS — see probe-boundary-rule.md`,
    );
    // COMMAND_RUNNERS is NOT a second allow-list, and the distinction matters
    // enough to state here: it names commands whose ARGUMENT is another command,
    // so the classifier recurses into it. Membership makes classification
    // STRICTER, not laxer — which is why `eval` and `exec` are legitimately on
    // it, and why `eval "rm -rf /"` classifies mutating.
    //
    // The assertion stays, but for a different reason than the one above: an
    // interpreter here would make the classifier read JS or Python source as a
    // shell command line, which is noise rather than safety. The SAFE_COMMANDS
    // half is the security property; this half is a correctness one.
    assert.ok(
      !COMMAND_RUNNERS.has(interpreter),
      `${interpreter} on COMMAND_RUNNERS would make the classifier read source as a command line`,
    );
  }
});

test("task.80 parity: QA-1…QA-17 classify exactly as they did before the extraction", () => {
  // One assertion per documented fail-open route, pinned by expected class. If
  // the extraction perturbed the classification OF THESE CASES, this reds with
  // the case id that moved — which is the information a bisect actually needs.
  //
  // Scope, stated precisely because the earlier wording overreached: this pins
  // seventeen enumerated inputs, not the allow-list's membership. A destructive
  // command ADDED to SAFE_COMMANDS is a different mutation and slips past every
  // case here — see the test immediately below, which exists because of it.
  //
  // The set runs to QA-17, not QA-14: three routes (QA-15 glob-in-command-
  // position, QA-16 heredoc-line redirection, QA-17 write-flags-anywhere) were
  // added after task.80 was authored. Pinning only 1–14 would have left the
  // three newest fail-open routes unpinned by the very test that exists to pin
  // them.
  const cases = [
    ["QA-1", "ls -la", "runnable"],
    ["QA-2", "rm -rf /tmp/x", "mutating"],
    ["QA-3", "frobnicate --all", "mutating"],
    ["QA-4", "gh pr list", "mutating"],
    ["QA-5", "curl https://example.com", "mutating"],
    ["QA-6", "git status", "runnable"],
    ["QA-7", "git push origin main", "mutating"],
    ["QA-8", "echo $(rm -rf /tmp/x)", "mutating"],
    ["QA-9", "echo $((1 + 2))", "runnable"],
    ["QA-10", "sed 's/watershed/x/' README.md", "runnable"],
    ["QA-11", "sed 's/a/b/w pwned.txt' f", "mutating"],
    ["QA-12", "cat <<EOF\nrm -rf /\nEOF", "runnable"],
    ["QA-13", "ls \\\n  -la", "runnable"],
    ["QA-14", "echo hi; rm -rf /tmp/x", "mutating"],
    ["QA-15", "./*.sh", "mutating"],
    ["QA-16", "cat <<EOF > out.txt\nbody\nEOF", "mutating"],
    ["QA-17", "tee -a out.txt < in.txt", "mutating"],
  ];
  for (const [id, code, expected] of cases) {
    assert.equal(classifyBlock(code).klass, expected, `${id}: ${code}`);
  }
});

test("task.80 parity: a destructive command must fail closed via the ALLOW-LIST, not only the deny-list", () => {
  // The gap the QA cycle found, and the reason the comment above was narrowed.
  //
  // Adding a single destructive command to SAFE_COMMANDS is the cheapest
  // possible fail-open — `rm README.md` becomes `runnable`, and a QA gate that
  // executes documented snippets would delete the file. Before this test, that
  // one-word mutation left 105/105 tests green across BOTH this suite and the
  // bug.3 fail-open replay eval. Nothing caught it.
  //
  // The reason nothing caught it is worth keeping: every `rm` case in the suite
  // uses `rm -rf`, which DENY_PATTERNS rejects first. The deny-list masks the
  // allow-list breach, so the suite tested the second mechanism while believing
  // it was testing the first. These inputs are chosen to have NO deny-pattern,
  // which is what makes SAFE_COMMANDS membership the only thing standing
  // between them and `runnable`.
  //
  // Mutation-proof: add "rm" to SAFE_COMMANDS and this test reds. It is the
  // only one that does.
  for (const code of [
    "rm README.md",
    "mv README.md OTHER.md",
    "cp -r src dest",
    "truncate -s 0 README.md",
    "install -m 777 a b",
  ]) {
    assert.equal(
      classifyBlock(code).klass,
      "mutating",
      `${code} must fail closed — it has no deny-pattern, so only SAFE_COMMANDS membership decides it`,
    );
  }
});

test("task.80 parity: sandboxEnv is an allow-list — no parent token reaches a child", () => {
  // The mutation proof for the extraction. Revert `sandboxEnv` to spread
  // `process.env` and this test reds on the first assertion: the secret it
  // plants in the parent appears in the child env.
  //
  // Planting the secret here rather than reading whatever the real environment
  // happens to hold is what makes the test deterministic — it fails on a
  // developer laptop with no GITHUB_TOKEN set exactly as it fails in CI.
  const CANARY = "QA_SNIPPETS_CANARY_TOKEN";
  const previous = process.env[CANARY];
  process.env[CANARY] = "ghp_this_must_not_cross_the_boundary";
  try {
    const env = sandboxEnv({ cwd: "/tmp/example" });

    assert.equal(
      env[CANARY],
      undefined,
      "a parent env var leaked into the sandbox environment",
    );
    assert.deepEqual(
      Object.keys(env).sort(),
      ["HOME", "LANG", "PATH", "PWD", "TERM", "TMPDIR"],
      "sandboxEnv must carry exactly six keys — an allow-list, not a filter",
    );
    assert.equal(env.TERM, "dumb");
    assert.equal(env.PWD, "/tmp/example", "PWD tracks cwd, never the parent's");
  } finally {
    if (previous === undefined) delete process.env[CANARY];
    else process.env[CANARY] = previous;
  }
});

test("task.80 parity: sandboxEnv applies caller bindings last", () => {
  // Bindings are values the CALLER chose, not values inherited from the ambient
  // environment, so they are allowed to override a base key. This pins the
  // precedence the inlined version had, which is the part a re-implementation
  // would most plausibly get backwards.
  const env = sandboxEnv({
    cwd: "/tmp/a",
    bindings: { TERM: "xterm", X: "1" },
  });
  assert.equal(env.TERM, "xterm", "an explicit binding wins over the base");
  assert.equal(env.X, "1");
  assert.equal(env.PATH, process.env.PATH ?? "");
});

test("task.80 parity: sandboxEnv defaults PWD to process.cwd() when no cwd is given", () => {
  const env = sandboxEnv();
  assert.equal(env.PWD, process.cwd());
});

test("task.80 parity: snapshotTree is exported and still sees a write", () => {
  // `snapshotTree` was module-private before this task, so the export itself is
  // the change. This asserts it is reachable AND that it still detects the write
  // the escape sentinel depends on.
  const dir = tmp();
  writeFileSync(join(dir, "a.txt"), "one");
  const before = snapshotTree(dir);
  assert.ok(before.has("a.txt"));

  writeFileSync(join(dir, "b.txt"), "two");
  const after_ = snapshotTree(dir);
  assert.ok(
    after_.has("b.txt"),
    "a new file must appear in the second snapshot",
  );
  assert.equal(after_.size, before.size + 1);
});

test("task.80 parity: snapshotTree still honours skipDir", () => {
  // The skipDir argument is what stops the sentinel walking a large `--copy`
  // twice per block. Losing it in the extraction would turn a safety net into
  // the run's dominant cost — the exact regression the comment above it records.
  const dir = tmp();
  mkdirSync(join(dir, "work"));
  writeFileSync(join(dir, "work", "inside.txt"), "x");
  writeFileSync(join(dir, "outside.txt"), "y");

  const all = snapshotTree(dir);
  assert.ok(all.has("work/inside.txt"));

  const skipped = snapshotTree(dir, "work");
  assert.ok(skipped.has("outside.txt"));
  assert.ok(
    !skipped.has("work/inside.txt"),
    "skipDir must prune the whole subtree, not just its direct entries",
  );
});

// ── 9. Table-cell extraction (task.87) ────────────────────────────────────────
//
// Task 77 shipped a verification predicate inside a markdown table cell that
// returned a FALSE PASS under zsh whenever its glob matched nothing. Three QA
// cycles and a full CI run did not catch it, for one reason: the extractor only
// ever looked at fenced blocks, so the cell was never read. These tests cover the
// second extractor, and the last one is the mutation proof.

/** A minimal command-column table. */
function cmdTable(...cells) {
  return [
    "| Step | Artifact | Verification command |",
    "| ---- | -------- | -------------------- |",
    ...cells.map((c, i) => `| ${i + 1} | thing | ${c} |`),
  ].join("\n");
}

test("a command column's backticked span is extracted with its row's line number", () => {
  const doc = ["# Title", "", cmdTable("`git status --short`")].join("\n");
  const blocks = extractTableCellCommands(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, "git status --short");
  assert.equal(blocks[0].origin, "table-cell");
  assert.equal(blocks[0].column, "Verification command");
  // "# Title"(1), ""(2), header(3), delimiter(4), body(5).
  assert.equal(blocks[0].line, 5);
});

test("a table with no command column yields nothing", () => {
  const doc = [
    "| Setting | Value |",
    "| ------- | ----- |",
    "| shell | `echo hello world` |",
  ].join("\n");
  assert.deepEqual(extractTableCellCommands(doc), []);
});

test("only the command column is read, not its neighbours", () => {
  const doc = [
    "| Artifact | Verification command |",
    "| -------- | -------------------- |",
    "| `echo not-me` | `echo me` |",
  ].join("\n");
  const blocks = extractTableCellCommands(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, "echo me");
});

test("a header row with no delimiter row beneath it is not a table", () => {
  // Without this, any prose line that happens to start with a pipe becomes a
  // header and the line after it becomes a command.
  const doc = ["| Step | Verification command |", "| 1 | `echo run me` |"].join(
    "\n",
  );
  assert.deepEqual(extractTableCellCommands(doc), []);
});

test("an escaped pipe is unescaped before the code becomes shell", () => {
  // This is the real cell text from develop-pipeline-resume-contract.md. Left
  // escaped, `\\|` is a literal argument and the command means something else
  // entirely; split naively on a bare `|`, the row gains phantom columns and the
  // command column read is the wrong text.
  const doc = cmdTable('`gh pr view 7 --json comments \\| grep -i "QA"`');
  const blocks = extractTableCellCommands(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, 'gh pr view 7 --json comments | grep -i "QA"');
});

test("splitTableRow splits on unescaped pipes only", () => {
  assert.deepEqual(splitTableRow("| a | b \\| c | d |"), ["a", "b \\| c", "d"]);
});

test("unescapeCell touches the pipe escape and nothing else", () => {
  assert.equal(unescapeCell("a \\| b"), "a | b");
  // A command legitimately containing a doubled backslash must survive verbatim:
  // markdown does not process backslash escapes inside a code span for anything
  // but the table pipe, so unescaping more would corrupt the command.
  assert.equal(unescapeCell("printf 'a\\\\nb'"), "printf 'a\\\\nb'");
  assert.equal(
    unescapeCell("sed -E 's/.*\\.gate\\.//'"),
    "sed -E 's/.*\\.gate\\.//'",
  );
});

test("several spans in one cell are several blocks", () => {
  // The real cells join two or three commands with prose. Concatenating the cell
  // would run the prose as shell.
  const doc = cmdTable("`ls -la docs` AND `echo second` AND `wc -l README.md`");
  const blocks = extractTableCellCommands(doc);
  assert.deepEqual(
    blocks.map((b) => b.code),
    ["ls -la docs", "echo second", "wc -l README.md"],
  );
  // All three come from the same row.
  assert.deepEqual(new Set(blocks.map((b) => b.line)), new Set([3]));
});

test("a multi-backtick span is not truncated at an inner backtick", () => {
  const doc = cmdTable("`` echo `date` ``");
  const blocks = extractTableCellCommands(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, "echo `date`");
});

test("a span with no whitespace is not read as a command", () => {
  // Bare tokens in a command column are globs, statuses and field names. This
  // bound fails toward running LESS — the allow-list still decides everything
  // that gets past it — and no single unspaced word can carry the shell
  // disagreement this extractor exists to catch.
  const doc = cmdTable("`PASS`, `accepted`, `task.*.gate.*.yml`");
  assert.deepEqual(extractTableCellCommands(doc), []);
});

test("a table inside a fenced block is an illustration, not an instruction", () => {
  // Every document that documents a table shows one. Extracting from those would
  // execute a document's own examples.
  const doc = [
    "````markdown",
    cmdTable("`echo do-not-run-me`"),
    "````",
    "",
    cmdTable("`echo run-me`"),
  ].join("\n");
  const blocks = extractTableCellCommands(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, "echo run-me");
});

test("two tables in one document are both read", () => {
  const doc = [
    cmdTable("`echo first`"),
    "",
    "prose",
    "",
    cmdTable("`echo second`"),
  ].join("\n");
  assert.deepEqual(
    extractTableCellCommands(doc).map((b) => b.code),
    ["echo first", "echo second"],
  );
});

test("a document with no tables produces the pre-change report exactly", () => {
  // The invariant success criterion 3 asserts, made testable: for a document with
  // no command column, the merged extractor must be indistinguishable from the
  // fenced-only one.
  const dir = tmp();
  const file = join(dir, "no-tables.md");
  writeFileSync(
    file,
    ["# Doc", "", bash("ls -la"), "", "prose", "", bash("rm -rf /tmp/x")].join(
      "\n",
    ),
  );
  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.blocks, extractBlocks(readFileSync(file, "utf8")).length);
  assert.ok(
    report.results.every((r) => r.origin === "fence"),
    "no result may claim a table-cell origin in a document with no tables",
  );
});

test("origin is carried onto every result and onto findings", () => {
  const dir = tmp();
  const file = join(dir, "mixed.md");
  writeFileSync(
    file,
    ["# Doc", "", bash("ls -la"), "", cmdTable("`wc -l /dev/null`")].join("\n"),
  );
  const report = executeFile(file, { allowZsh: false });
  const origins = report.results.map((r) => r.origin);
  assert.ok(
    origins.includes("fence"),
    "the fenced block must report origin fence",
  );
  assert.ok(
    origins.includes("table-cell"),
    "the table-cell command must report origin table-cell",
  );
  assert.ok(
    report.results.every((r) => r.origin !== undefined),
    "every result must name its origin — a finding without one is not traceable",
  );
});

test("blocks are reported in document order across both extractors", () => {
  const dir = tmp();
  const file = join(dir, "order.md");
  writeFileSync(
    file,
    [cmdTable("`echo from-cell`"), "", bash("echo from-fence")].join("\n"),
  );
  const report = executeFile(file, { allowZsh: false });
  const lines = report.results.map((r) => r.line);
  assert.deepEqual(
    lines,
    [...lines].sort((a, b) => a - b),
    "merging two extractors must not shuffle the report out of document order",
  );
});

test("MUTATION PROOF: the task-77 predicate in a table cell is a shell disagreement", () => {
  // The predicate verbatim, as `cd72e4d4` replaced it. Its defect is entirely in
  // the exit status — both shells print nothing — so this also exercises the
  // status channel of shell-disagreement. Verified independently of this engine:
  // in an empty directory bash exits 2 (`[: : integer expected`) and zsh exits 0
  // (a failed zsh glob aborts the command substitution, and zsh's `[` reads the
  // empty operand in `-ge` as 0).
  //
  // Reverting extractTableCellCommands turns this test red, which is the whole
  // point: the code being present is not the same as the check firing.
  if (!zshAvailable()) {
    // Recorded rather than silently passed — a skip that looks like a pass is the
    // failure mode this entire engine exists to prevent.
    assert.ok(true, "zsh unavailable — dual-shell comparison cannot run here");
    return;
  }
  const predicate =
    "G=$(ls *.gate.*.yml \\| sed -E 's/.*\\.gate\\.([0-9]+)\\..*/\\1/' \\| sort -n \\| tail -1); " +
    "R=$(ls *.pr-review.*.md 2>/dev/null \\| sed -E 's/.*\\.pr-review\\.([0-9]+)\\..*/\\1/' \\| sort -n \\| tail -1); " +
    '[ "${R:-0}" -ge "$G" ]';

  const dir = tmp();
  const file = join(dir, "task-77-predicate.md");
  writeFileSync(file, cmdTable(`\`${predicate}\``));

  // Extraction first — a failure here and a failure below have different causes.
  const blocks = extractTableCellCommands(readFileSync(file, "utf8"));
  assert.equal(
    blocks.length,
    1,
    "the predicate must be extracted from its cell",
  );
  assert.ok(
    blocks[0].code.includes("| sort -n |"),
    "the escaped pipes must be unescaped, or this is not the predicate",
  );

  const report = executeFile(file, { allowZsh: true });
  assert.equal(
    report.counts.runnable,
    1,
    "the predicate must classify as runnable",
  );

  const disagreement = report.findings.find(
    (f) => f.kind === "shell-disagreement",
  );
  assert.ok(
    disagreement,
    "expected a shell-disagreement finding — this is the defect task 77 shipped",
  );
  assert.equal(disagreement.channel, "status");
  assert.equal(disagreement.origin, "table-cell");
  assert.equal(
    report.findings.filter((f) => f.confidence === "high").length > 0,
    true,
  );
});

test("a status disagreement is reported even when stdout agrees", () => {
  // The stdout channel exists because the task-66 fixture disagrees on output
  // while its exit status agrees. This is the mirror, and it used to be reported
  // only as a bare execution-failure.
  if (!zshAvailable()) {
    assert.ok(true, "zsh unavailable — dual-shell comparison cannot run here");
    return;
  }
  // CLI_BUDGET, not a literal. `tests/test-harness-concurrency.test.js` fails the
  // suite on a hardcoded spawn timeout, and correctly: a number chosen against an
  // idle machine sits ~1.2x above the loaded worst case, which is close enough to
  // be hit and rare enough to look like a mystery (bug.2). This block spawns two
  // real shells, so it is exactly the shape that budget is sized for.
  const { findings } = runBlock('[ 0 -ge "" ]', {
    shells: ["bash", "zsh"],
    cwd: tmp(),
    timeout: CLI_BUDGET.timeoutMs,
  });
  const d = findings.find((f) => f.kind === "shell-disagreement");
  assert.ok(
    d,
    "differing exit statuses with identical output must be a disagreement",
  );
  assert.equal(d.channel, "status");
});

test("a runnable table cell falsifies zero-blocks-executed, which is the correct outcome", () => {
  // Measured on the real corpus: develop-pipeline-resume-contract.md went from
  // one finding and exit 1 to zero findings and exit 0. Its four fenced blocks are
  // all placeholders, so before this change `counts.runnable === 0` held and the
  // gate reported "the gate did nothing here". Two of its table cells are runnable,
  // so the guard's premise is now false — and the guard is a statement about
  // COVERAGE, not a defect, so it must stop firing rather than be kept alive.
  //
  // Pinned as a test because it is the one corpus-visible behaviour change that is
  // easy to mistake for a regression. The finding lost was `medium` confidence and
  // never gate-blocking (only `high` + `category: bug` gates), and the coverage it
  // complained about genuinely improved.
  const dir = tmp();
  const file = join(dir, "placeholder-fences-runnable-cell.md");
  writeFileSync(
    file,
    [bash("ls {task-directory}"), "", cmdTable("`wc -l /dev/null`")].join("\n"),
  );
  const report = executeFile(file, { allowZsh: false });
  assert.equal(
    report.counts.placeholder,
    1,
    "the fenced block stays a placeholder",
  );
  assert.equal(report.counts.runnable, 1, "the table cell is what runs");
  assert.equal(
    report.findings.find((f) => f.kind === "zero-blocks-executed"),
    undefined,
    "zero-blocks-executed must not fire once something has actually run",
  );
});

test("zero-blocks-executed still fires when nothing runs, cells included", () => {
  // The other half of the pair, and success criterion 4. A document whose fenced
  // AND table-cell commands are all placeholders must still be reported as a run
  // that covered nothing — the silent-pass this whole engine exists to prevent.
  const dir = tmp();
  const file = join(dir, "all-placeholders.md");
  writeFileSync(
    file,
    [bash("ls {task-directory}"), "", cmdTable("`wc -l {task-file}`")].join(
      "\n",
    ),
  );
  const report = executeFile(file, { allowZsh: false });
  assert.equal(report.counts.runnable, 0);
  assert.equal(
    report.counts.placeholder,
    2,
    "both sources contribute placeholders",
  );
  const finding = report.findings.find(
    (f) => f.kind === "zero-blocks-executed",
  );
  assert.ok(finding, "a run that executed nothing is never a pass");
  assert.equal(finding.confidence, "medium");
});

// ── 10. TASK87-001 — a pipe inside a code span is content, not a delimiter ────

test("TASK87-001: an unescaped pipe in a SIBLING cell no longer drops the command", () => {
  // QA cycle 1 found this by execution. Before the fix, `| `a|b` | `echo x y` |`
  // split into three cells, so the command column index pointed at "b`" and the
  // real command was never extracted — the file reported zero blocks, zero
  // findings and no note, byte-identical to a document with no commands in it.
  // That is the silent skip this engine exists to eliminate, reached through a
  // different door.
  const doc = [
    "| Artifact | Verification command |",
    "| --- | --- |",
    "| `a|b` | `echo shifted` |",
  ].join("\n");
  assert.deepEqual(splitTableRow("| `a|b` | `echo shifted` |"), [
    "`a|b`",
    "`echo shifted`",
  ]);
  assert.deepEqual(
    extractTableCellCommands(doc).map((b) => b.code),
    ["echo shifted"],
  );
});

test("TASK87-001: the escaped pipe path is unaffected by the code-span rule", () => {
  // The two mechanisms are independent and must stay so: `\|` is preserved by the
  // splitter and removed by unescapeCell, regardless of whether it sits inside a
  // span. Reusing the real cell text from develop-pipeline-resume-contract.md.
  assert.deepEqual(splitTableRow("| a | b \\| c | d |"), ["a", "b \\| c", "d"]);
  const doc = [
    "| Step | Verification command |",
    "| --- | --- |",
    '| 1 | `gh pr view 7 --json comments \\| grep -i "QA"` |',
  ].join("\n");
  assert.equal(
    extractTableCellCommands(doc)[0].code,
    'gh pr view 7 --json comments | grep -i "QA"',
  );
});

test("TASK87-001: an unclosed span falls back to the naive split", () => {
  // A stray backtick must not swallow the rest of the row. Trusting the code-span
  // reading here would collapse the row into one cell and make the command column
  // disappear entirely — worse than the bug being fixed.
  assert.deepEqual(splitTableRow("| a | `oops | b |"), ["a", "`oops", "b"]);
});

test("TASK87-001: a span closes only on a run of its own length", () => {
  // `` `a` `` inside a two-backtick span is content, so the pipe after it is
  // still inside the span. A parity-only rule would close the span at the first
  // single backtick and read that pipe as a delimiter.
  assert.deepEqual(splitTableRow("| x | `` a `b|c` d `` | y |"), [
    "x",
    "`` a `b|c` d ``",
    "y",
  ]);
});

test("TASK87-001: a command column whose OWN cell holds an unescaped pipe", () => {
  // The case the fix most directly buys: a pipeline written without escaping the
  // pipe. Previously the row split mid-command and neither half was runnable.
  const doc = [
    "| Step | Verification command |",
    "| --- | --- |",
    "| 1 | `ls -la /dev/null | wc -l` |",
  ].join("\n");
  const blocks = extractTableCellCommands(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, "ls -la /dev/null | wc -l");
});

// ── 11. TASK87-002 — an escaped backtick does not open a code span ────────────
//
// Found by QA cycle 2's REFUTE pass, and it is a regression from cycle 1's own
// fix: the code-span tracking added for TASK87-001 read `\`` as a span delimiter.
// A fix is new code, not the closure of a finding.

test("TASK87-002: two escaped backticks no longer collapse the row", () => {
  // The defect: `\`` opened a span at "a", the second `\`` closed it at "c", so
  // the real delimiter between them became content and the row collapsed to ONE
  // cell — `["a \\` b | c \\` d"]`. A command column in such a row does not exist,
  // so its command was dropped in silence. Same class as TASK87-001,
  // reintroduced by the fix for it.
  assert.deepEqual(splitTableRow("| a \\` b | c \\` d |"), [
    "a \\` b",
    "c \\` d",
  ]);
});

test("TASK87-002: a single escaped backtick splits correctly without the fallback", () => {
  // Before the fix this only worked by accident — the span never closed, so the
  // unclosed-span fallback rescued it. Relying on a fallback to get the common
  // case right is not the same as getting it right.
  assert.deepEqual(splitTableRow("| a \\` b | c |"), ["a \\` b", "c"]);
});

test("TASK87-002: inside a code span a backslash is literal, so the backtick still closes", () => {
  // markdown's asymmetry, not ours: backslash escapes do not apply inside a code
  // span, so a backtick there still counts toward the closing run. That is why the
  // escape branch is guarded on `spanLen === 0` rather than being unconditional.
  //
  // ⚠️ The obvious assertion for this — `splitTableRow("| x | `a \\` | y |")` —
  // is VACUOUS, and was in the suite for one cycle before the mutation check
  // caught it. Dropping the guard leaves the span open to end of line, the
  // unclosed-span fallback fires, and the fallback's naive split happens to give
  // the same cells. The test passed under the exact mutation it claimed to guard.
  //
  // This input distinguishes them because the guarded reading CLOSES the span
  // (so the row needs no fallback) while the unguarded one does not:
  //   guard on  → ["x", "`a|b\\`", "y"]        — one cell, pipe inside the span
  //   guard off → ["x", "`a", "b\\`", "y"]      — span left open, fallback, mis-split
  // Found by brute-forcing short strings over {| ` \\ a space} for a difference,
  // rather than by reasoning about which input ought to differ.
  assert.deepEqual(splitTableRow("| x | `a|b\\` | y |"), ["x", "`a|b\\`", "y"]);
});

test("TASK87-002: a command in a row that also carries escaped backticks is still found", () => {
  const doc = [
    "| Note | Verification command |",
    "| --- | --- |",
    "| use \\` for code | `echo still here` |",
  ].join("\n");
  assert.deepEqual(
    extractTableCellCommands(doc).map((b) => b.code),
    ["echo still here"],
  );
});

test("TASK87-001 and TASK87-002 hold together, not just separately", () => {
  // The refute directive's "review the COMBINATION" rule, made a test: one row
  // carrying an escaped backtick AND an unescaped pipe inside a code span. Each
  // fix alone gets this wrong in a different direction.
  assert.deepEqual(splitTableRow("| a \\` b | `x|y` | `echo both` |"), [
    "a \\` b",
    "`x|y`",
    "`echo both`",
  ]);
  const doc = [
    "| Note | Artifact | Verification command |",
    "| --- | --- | --- |",
    "| a \\` b | `x|y` | `echo both` |",
  ].join("\n");
  assert.deepEqual(
    extractTableCellCommands(doc).map((b) => b.code),
    ["echo both"],
  );
});

// ── task.149 — --copy-as seeds at the path a block addresses (obs #143) ───────

// A fixture tree whose `docs/tasks/a.md` a block reaches as `docs/tasks`.
function docsFixture() {
  const root = tmp();
  mkdirSync(join(root, "docs", "tasks"), { recursive: true });
  writeFileSync(join(root, "docs", "tasks", "a.md"), "x\n");
  return root;
}

test("QA-18: --copy-as seeds a directory at the path the block addresses; --copy does not", () => {
  const root = docsFixture();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("ls docs/tasks"));

  const seeded = executeFile(file, {
    allowZsh: false,
    copyAs: [{ src: join(root, "docs"), dest: "docs" }],
  });
  assert.deepEqual(
    seeded.findings,
    [],
    "a correct block seeded at its addressed path must pass",
  );

  // Both directions, so a harness that ignored copyAs could not pass the first.
  const contents = executeFile(file, {
    allowZsh: false,
    copyFrom: join(root, "docs"),
  });
  assert.ok(
    contents.findings.some((f) => f.kind === "execution-failure"),
    "--copy places the directory's CONTENTS at the root, so docs/tasks is absent",
  );
});

// Worktrees live inside the repository (`.worktrees/<name>`), so `--copy .`
// would copy one full checkout per worktree into the sandbox, and then snapshot it.
function repoWithNestedWorktree() {
  const root = tmp();
  writeFileSync(join(root, "keep.txt"), "kept\n");
  mkdirSync(join(root, ".worktrees", "wt1"), { recursive: true });
  writeFileSync(
    join(root, ".worktrees", "wt1", ".git"),
    "gitdir: /repo/.git/worktrees/wt1\n",
  );
  writeFileSync(join(root, ".worktrees", "wt1", "dup.txt"), "duplicate\n");
  mkdirSync(join(root, "sub"));
  writeFileSync(join(root, "sub", ".git"), "gitdir: ../.git/modules/sub\n");
  return root;
}

// QA-208-5: the .git file was parsed with a regex quadratic in whitespace
// (40k spaces: 19 s). Linear now: 160k spaces must read in well under a
// second (the old regex takes minutes), and a malformed file is still read
// correctly. The slow shape is a
// run of spaces INSIDE the value, before a last character.
test("QA-18b: isLinkedWorktree reads a whitespace-heavy .git file in linear time", () => {
  const dir = mkdtempSync(join(tmpdir(), "gitfile-ws-"));
  const time = (n) => {
    writeFileSync(join(dir, ".git"), "gitdir: x" + " ".repeat(n) + "y");
    const t0 = process.hrtime.bigint();
    const r = isLinkedWorktree(dir);
    return { r, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
  };
  const small = time(40_000);
  const big = time(160_000);
  assert.equal(small.r, false);
  assert.equal(big.r, false);
  assert.ok(big.ms < 500, `160k spaces took ${big.ms} ms`);
  writeFileSync(join(dir, ".git"), "gitdir:   /r/.git/worktrees/wt1   \n");
  assert.equal(
    isLinkedWorktree(dir),
    true,
    "padding around a real gitdir still reads",
  );
});

test("QA-18b: isLinkedWorktree tells a linked worktree from a submodule and a plain dir", () => {
  const root = repoWithNestedWorktree();
  assert.equal(isLinkedWorktree(join(root, ".worktrees", "wt1")), true);
  assert.equal(
    isLinkedWorktree(join(root, "sub")),
    false,
    "a submodule is kept",
  );
  assert.equal(isLinkedWorktree(root), false, "no .git at all");
  assert.equal(isLinkedWorktree(join(root, "missing")), false);
});

test("QA-18b: --copy and --copy-as skip a nested linked worktree but keep the rest", () => {
  const root = repoWithNestedWorktree();
  const kept = join(tmp(), "SKILL.md");
  writeFileSync(kept, bash("ls keep.txt sub/.git"));
  const dup = join(tmp(), "SKILL.md");
  writeFileSync(dup, bash("ls .worktrees/wt1/dup.txt"));

  assert.deepEqual(
    executeFile(kept, { allowZsh: false, copyFrom: root }).findings,
    [],
    "ordinary files and a submodule are still copied",
  );
  assert.ok(
    executeFile(dup, { allowZsh: false, copyFrom: root }).findings.some(
      (f) => f.kind === "execution-failure",
    ),
    "--copy must not carry the nested worktree",
  );
  const dupAs = join(tmp(), "SKILL.md");
  writeFileSync(dupAs, bash("ls seed/.worktrees/wt1/dup.txt"));
  assert.ok(
    executeFile(dupAs, {
      allowZsh: false,
      copyAs: [{ src: root, dest: "seed" }],
    }).findings.some((f) => f.kind === "execution-failure"),
    "--copy-as must not carry the nested worktree either",
  );
});

test("QA-18b: a --copy root that is itself a worktree is still copied", () => {
  const root = repoWithNestedWorktree();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("ls dup.txt"));
  assert.deepEqual(
    executeFile(file, {
      allowZsh: false,
      copyFrom: join(root, ".worktrees", "wt1"),
    }).findings,
    [],
  );
});

test("QA-19: --copy-as is repeatable and every pair lands", () => {
  const root = docsFixture();
  mkdirSync(join(root, "skills", "x"), { recursive: true });
  writeFileSync(join(root, "skills", "x", "SKILL.md"), "y\n");
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("ls docs/tasks/a.md skills/x/SKILL.md"));
  const r = executeFile(file, {
    allowZsh: false,
    copyAs: [
      { src: join(root, "docs"), dest: "docs" },
      { src: join(root, "skills"), dest: "skills" },
    ],
  });
  assert.deepEqual(r.findings, []);
});

test("QA-20: an absolute or escaping --copy-as DEST is refused, with nothing written outside and no temp leak", () => {
  const root = docsFixture();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("echo ok"));
  const count = () =>
    readdirSync(tmpdir()).filter((n) => /^qa-snippets-[^t]/.test(n)).length;
  const before = count();
  const marker = `qa-copy-as-escape-${process.pid}`;
  for (const dest of [
    `../${marker}`,
    `../../${marker}`,
    join(tmpdir(), marker),
  ]) {
    assert.throws(
      () =>
        executeFile(file, {
          allowZsh: false,
          copyAs: [{ src: join(root, "docs"), dest }],
        }),
      /--copy-as DEST/,
      `DEST ${dest} must be refused`,
    );
  }
  assert.equal(count(), before, "a refused DEST may not leak a temp dir");
  assert.ok(
    !readdirSync(tmpdir()).includes(marker),
    "nothing may be written outside the sandbox",
  );
});

test("QA-21: the CLI parses --copy-as SRC:DEST, repeatably, and rejects a malformed pair", () => {
  const root = docsFixture();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("ls docs/tasks"));
  const ok = main([
    "--file",
    file,
    "--no-zsh",
    "--copy-as",
    `${join(root, "docs")}:docs`,
  ]);
  assert.equal(ok.exitCode, 0, JSON.stringify(ok.report?.findings));
  for (const bad of ["docs", ":docs", `${root}:`]) {
    const r = main(["--file", file, "--no-zsh", "--copy-as", bad]);
    assert.equal(r.exitCode, 2, `--copy-as ${bad} must be a usage error`);
    assert.match(r.error, /bad --copy-as/);
  }
  const escape = main([
    "--file",
    file,
    "--no-zsh",
    "--copy-as",
    `${root}:../x`,
  ]);
  assert.equal(escape.exitCode, 2);
  assert.match(escape.error, /escapes the working directory/);
});

test("QA-22: a --copy-as DEST that passes through a symlink --copy seeded is refused, and nothing lands at the link's target (TASK-149-BUG-1)", () => {
  const root = docsFixture();
  const outside = tmp();
  const seed = tmp();
  symlinkSync(outside, join(seed, "out"));
  symlinkSync(join(outside, "nope"), join(seed, "dangling"));
  mkdirSync(join(seed, "real"));
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("echo ok"));
  const count = () =>
    readdirSync(tmpdir()).filter((n) => /^qa-snippets-[^t]/.test(n)).length;
  const before = count();
  for (const dest of ["out/sub", "out", "dangling/sub", "dangling"]) {
    assert.throws(
      () =>
        executeFile(file, {
          allowZsh: false,
          copyFrom: seed,
          copyAs: [{ src: join(root, "docs"), dest }],
        }),
      /passes through a symlink/,
      `DEST ${dest} must be refused`,
    );
  }
  assert.deepEqual(
    readdirSync(outside),
    [],
    "nothing may be written through the link",
  );
  assert.equal(count(), before, "a refused DEST may not leak a temp dir");
  // The legitimate direction: a real directory beside the links is still a valid DEST.
  const ok = executeFile(file, {
    allowZsh: false,
    copyFrom: seed,
    copyAs: [{ src: join(root, "docs"), dest: "real/docs" }],
  });
  assert.deepEqual(ok.findings, []);
});

test("QA-23: a symlink placed by an EARLIER --copy-as pair is refused by a later pair that writes through it", () => {
  const outside = tmp();
  const withLink = tmp();
  symlinkSync(outside, join(withLink, "link"));
  const root = docsFixture();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("echo ok"));
  assert.throws(
    () =>
      executeFile(file, {
        allowZsh: false,
        copyAs: [
          { src: withLink, dest: "stage" },
          { src: join(root, "docs"), dest: "stage/link/sub" },
        ],
      }),
    /passes through a symlink/,
  );
  assert.deepEqual(readdirSync(outside), []);
});

test("QA-24: --copy-as never merges — an existing DEST is refused, so a link seeded inside it is never followed (TASK-149-BUG-1 reopened)", () => {
  const outside = tmp();
  const seed = tmp();
  mkdirSync(join(seed, "docs"));
  symlinkSync(outside, join(seed, "out"));
  symlinkSync(outside, join(seed, "docs", "out"));
  const srcDot = tmp();
  mkdirSync(join(srcDot, "out"));
  writeFileSync(join(srcDot, "out", "x"), "x\n");
  const srcDocs = tmp();
  mkdirSync(join(srcDocs, "out"));
  writeFileSync(join(srcDocs, "out", "y"), "y\n");
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("echo ok"));
  const count = () =>
    readdirSync(tmpdir()).filter((n) => /^qa-snippets-[^t]/.test(n)).length;
  const before = count();
  for (const [src, dest] of [
    [srcDot, "."],
    [srcDot, "./"],
    [srcDocs, "docs"],
  ]) {
    const why =
      dest === "docs"
        ? /already exists/
        : /already exists — it is the working copy itself/;
    assert.throws(
      () =>
        executeFile(file, {
          allowZsh: false,
          copyFrom: seed,
          copyAs: [{ src, dest }],
        }),
      why,
      `DEST ${dest} must be refused`,
    );
  }
  // Two pairs into one DEST: the second finds the first's tree and is refused.
  assert.throws(
    () =>
      executeFile(file, {
        allowZsh: false,
        copyAs: [
          { src: srcDot, dest: "stage" },
          { src: srcDocs, dest: "stage" },
        ],
      }),
    /already exists/,
  );
  assert.deepEqual(
    readdirSync(outside),
    [],
    "nothing may be written through a seeded link",
  );
  assert.equal(count(), before, "a refused DEST may not leak a temp dir");
});

const CLI = join(__dirname, "..", "qa-execute-snippets.mjs");

test("QA-25: a relative TMPDIR does not make every --copy-as DEST read as escaping (TASK-149 CR3-4)", () => {
  const work = tmp();
  mkdirSync(join(work, "rel"));
  mkdirSync(join(work, "src", "tasks"), { recursive: true });
  writeFileSync(join(work, "src", "tasks", "a.md"), "x\n");
  writeFileSync(join(work, "SKILL.md"), bash("ls docs/tasks"));
  const r = spawnSync(
    process.execPath,
    [CLI, "--file", "SKILL.md", "--no-zsh", "--copy-as", "src:docs"],
    {
      cwd: work,
      encoding: "utf8",
      env: { ...process.env, TMPDIR: "rel" },
      timeout: CLI_BUDGET.timeoutMs,
    },
  );
  assert.equal(r.status, 0, r.stderr + r.stdout);
});

test("QA-26: an SRC that contains the sandbox under another spelling is refused before any copy (TASK-149 CR3-5)", () => {
  const real = tmp();
  const alias = join(tmp(), "alias");
  symlinkSync(real, alias);
  writeFileSync(join(real, "SKILL.md"), bash("echo ok"));
  // TMPDIR spelled through the link, SRC spelled as the real path: lexically
  // unrelated, the same directory on disk.
  const r = spawnSync(
    process.execPath,
    [
      CLI,
      "--file",
      join(real, "SKILL.md"),
      "--no-zsh",
      "--copy-as",
      `${real}:dup`,
    ],
    {
      encoding: "utf8",
      env: { ...process.env, TMPDIR: alias },
      timeout: CLI_BUDGET.timeoutMs,
    },
  );
  assert.equal(r.status, 2, r.stderr + r.stdout);
  assert.match(r.stderr, /contains the sandbox itself/);
  assert.deepEqual(
    readdirSync(real).filter((n) => n.startsWith("qa-snippets-")),
    [],
    "the sandbox inside SRC is removed on the refusal",
  );
});

test("QA-27: isWithin is containment on real paths — the filesystem root contains everything (TASK-149 CR4-4)", () => {
  assert.equal(
    isWithin("/", "/var/folders/x/qa-snippets-1"),
    true,
    "SRC / contains the sandbox",
  );
  assert.equal(isWithin("/a/b", "/a/b"), true);
  assert.equal(isWithin("/a/b", "/a/b/c"), true);
  assert.equal(
    isWithin("/a/b", "/a/bc"),
    false,
    "a sibling sharing a prefix is not inside",
  );
  assert.equal(isWithin("/a/b/c", "/a/b"), false);
  assert.equal(isWithin("/a/b", "/a/..b/c"), false);
  // CR6-4 — a child whose name begins with two dots is inside; `..` itself is not.
  assert.equal(isWithin("/a/b", "/a/b/..c"), true);
  assert.equal(isWithin("/a/b", "/a/b/..c/d"), true);
  assert.equal(isWithin("/a/b", "/a"), false);
});

test("QA-28: a --copy-as DEST whose name begins with two dots is seeded, not refused as an escape (TASK-149 CR6-4)", () => {
  const root = docsFixture();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("ls ..seed/tasks/a.md"));
  const r = executeFile(file, {
    allowZsh: false,
    copyAs: [{ src: join(root, "docs"), dest: "..seed" }],
  });
  assert.deepEqual(r.findings, []);
});

// ── task.191: --slot, helper calls, --diff-base ───────────────────────────────

const {
  applySlots,
  parseDiffRanges,
  changedLineRanges,
  isRunnableBlock,
  MAX_HELPER_DEPTH,
} = await import(MODULE);

test("T191 --slot: a {NAME} block runs with the slot filled, and is placeholder naming it without", () => {
  const root = docsFixture();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("ls {task-directory}/a.md"));
  const copyAs = [{ src: join(root, "docs"), dest: "docs" }];

  const filled = executeFile(file, {
    allowZsh: false,
    copyAs,
    slots: new Map([["task-directory", "docs/tasks"]]),
  });
  assert.equal(filled.counts.runnable, 1);
  assert.equal(filled.results[0].skipped, false);
  assert.equal(filled.results[0].runs.bash.stdout, "docs/tasks/a.md");
  assert.deepEqual(filled.findings, []);

  const unfilled = executeFile(file, { allowZsh: false, copyAs });
  assert.equal(unfilled.results[0].klass, "placeholder");
  assert.equal(unfilled.results[0].reason, "template slot: {task-directory}");
});

test("T191 --slot: the reason lists every unfilled slot, brace and angle", () => {
  // `<id>` last: a `>` followed by more text is a write redirection, which the
  // classifier decides first (pre-existing, and correct for `cat <a> b`).
  assert.deepEqual(
    classifyBlock("echo {task-directory} {task-directory} <id>"),
    {
      klass: "placeholder",
      reason: "template slot: {task-directory}, <id>",
    },
  );
});

test("T191 --slot: a slot value that adds a write is refused — slots are filled BEFORE classification", () => {
  // Mutation proof: classify block.code instead of the filled code and this
  // block runs `rm -rf x` inside the copy instead of being refused.
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("ls {dir}"));
  const r = executeFile(file, {
    allowZsh: false,
    slots: new Map([["dir", "docs; rm -rf x"]]),
  });
  assert.equal(r.results[0].klass, "mutating");
  assert.match(r.results[0].reason, /rm -rf/);
  assert.equal(r.results[0].skipped, true);
});

test("T191 applySlots: literal text, never a replacement pattern, and never a shell expansion", () => {
  const slots = new Map([
    ["d", "a$&b$'c"],
    ["id", "7"],
  ]);
  assert.equal(
    applySlots("ls {d}; echo <id>; echo ${d}; cat 2>&1 <id>", slots),
    "ls a$&b$'c; echo 7; echo ${d}; cat 2>&1 7",
  );
  // A slot name holding regex metacharacters is matched literally.
  assert.equal(
    applySlots("x {a|b} {aXb}", new Map([["a|b", "Y"]])),
    "x Y {aXb}",
  );
});

test("T191 --slot CLI: NAME=VALUE validated like --bind, and the name must be a slot name", () => {
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("echo {id}"));
  assert.equal(main(["--file", file, "--slot", "noequals"]).exitCode, 2);
  assert.equal(main(["--file", file, "--slot", "=x"]).exitCode, 2);
  assert.equal(main(["--file", file, "--slot", "9bad=x"]).exitCode, 2);
  const ok = main(["--file", file, "--no-zsh", "--slot", "id=7"]);
  assert.equal(ok.exitCode, 0);
  assert.equal(ok.report.results[0].runs.bash.stdout, "7");
});

test("T191 zero-blocks-executed names --bind for unbound variables, --slot for slots", () => {
  const file = join(tmp(), "SKILL.md");
  writeFileSync(
    file,
    md(bash("git push origin main"), bash('echo "$UNSET_X"')),
  );
  const f = executeFile(file, { allowZsh: false }).findings.find(
    (x) => x.kind === "zero-blocks-executed",
  );
  assert.match(f.detail, /--bind NAME=VALUE for the unbound variables/);
  assert.doesNotMatch(f.detail, /--slot/);
});

// Helper fixture: a temp copy holding helpers the rule must admit and refuse.
function helperFixture() {
  const root = tmp();
  const refs = join(root, ".agents", "skills", "s", "references");
  mkdirSync(refs, { recursive: true });
  mkdirSync(join(root, "sub"), { recursive: true });
  const outside = join(tmp(), "outside.sh");
  writeFileSync(outside, "#!/usr/bin/env bash\necho outside\n");
  writeFileSync(
    join(refs, "read.sh"),
    [
      "#!/usr/bin/env bash",
      "set -u",
      "# usage: read.sh <dir>",
      "my_fn() {",
      '  printf "fn:%s\\n" "$1"',
      "}",
      "count_lines() {",
      '  grep -c . "$1"',
      "}",
    ].join("\n"),
  );
  writeFileSync(join(refs, "write.sh"), 'mv "$1" "$2"\n');
  writeFileSync(
    join(refs, "sources-write.sh"),
    "source .agents/skills/s/references/write.sh\n",
  );
  writeFileSync(
    join(refs, "deep1.sh"),
    "source .agents/skills/s/references/deep2.sh\n",
  );
  writeFileSync(
    join(refs, "deep2.sh"),
    "source .agents/skills/s/references/deep3.sh\n",
  );
  writeFileSync(join(refs, "deep3.sh"), "echo deep\n");
  writeFileSync(join(refs, "moves.sh"), "cd sub\n");
  writeFileSync(join(refs, "notes.txt"), "echo not a helper\n");
  symlinkSync(outside, join(refs, "out.sh"));
  writeFileSync(join(root, "read.sh"), "echo root\n");
  writeFileSync(join(root, "sub", "read.sh"), "mv a b\n");
  return root;
}

const R = ".agents/skills/s/references";

test("T191 helpers: bash / source of a runnable helper inside the copy is runnable, and sourced functions are recognised", () => {
  const root = helperFixture();
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  assert.deepEqual(at(`bash ${R}/read.sh x`), {
    klass: "runnable",
    reason: null,
  });
  assert.deepEqual(at(`sh ${R}/read.sh x`), {
    klass: "runnable",
    reason: null,
  });
  assert.deepEqual(at(`source ${R}/read.sh || exit 1\nmy_fn x`), {
    klass: "runnable",
    reason: null,
  });
  assert.deepEqual(at(`. ./${R}/read.sh\nmy_fn x`), {
    klass: "runnable",
    reason: null,
  });
  // Run, not only classified: the block executes in the copy and the function runs.
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash(`source ${R}/read.sh || exit 1\nmy_fn x`));
  const r = executeFile(file, {
    allowZsh: false,
    copyAs: [{ src: join(root, ".agents"), dest: ".agents" }],
  });
  assert.equal(r.results[0].skipped, false);
  assert.equal(r.results[0].runs.bash.stdout, "fn:x");
});

test("T191 helpers: a function is known only once its helper is SOURCED, never through bash", () => {
  const root = helperFixture();
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  assert.match(at("my_fn x").reason, /unrecognised-command: my_fn/);
  assert.match(
    at(`bash ${R}/read.sh\nmy_fn x`).reason,
    /unrecognised-command: my_fn/,
  );
});

test("T191 helpers: every control stays refused", () => {
  const root = helperFixture();
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  const refused = (code, re) => {
    const v = at(code);
    assert.equal(v.klass, "mutating", code);
    assert.match(v.reason, re, code);
  };
  // A writing helper — its own reason carried. Mutation proof: drop the
  // "helper text classifies runnable" check and this control goes green.
  refused(
    `bash ${R}/write.sh a b`,
    /^helper \.agents\/skills\/s\/references\/write\.sh: mutating: unrecognised-command: mv/,
  );
  // Depth 2: a helper that sources a writing helper.
  refused(
    `source ${R}/sources-write.sh`,
    /sources-write\.sh: mutating: helper .*write\.sh: mutating/,
  );
  // Deeper than MAX_HELPER_DEPTH.
  assert.equal(MAX_HELPER_DEPTH, 2);
  refused(`source ${R}/deep1.sh`, /nesting deeper than 2/);
  // Not literal.
  refused('source "$X"', /not a literal path/);
  refused("source $X", /not a literal path/);
  refused(`bash ${R}/*.sh`, /not a literal path/);
  refused(`bash -c 'mv a b'`, /not a literal path/);
  // No slash — the shell would search PATH.
  refused("source read.sh", /no slash/);
  // A link out of the copy, and a path that climbs out.
  refused(`bash ${R}/out.sh`, /resolves outside the working copy/);
  refused(`bash ${R}/../../../../../outside.sh`, /not found|outside/);
  // Not a .sh file, and missing.
  refused(`source ${R}/notes.txt`, /not a regular \.sh file/);
  refused(`bash ${R}/missing.sh`, /not found in the working copy/);
  // Admission is per invocation: a runnable helper does not license the next call.
  refused(`bash ${R}/read.sh; bash ${R}/write.sh a b`, /write\.sh: mutating/);
});

test("T191 helpers: a block that changes directory gets no helper recognition (review 1, I1)", () => {
  const root = helperFixture();
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  // ./read.sh at the root is runnable, but after `cd sub` the shell runs
  // sub/read.sh, which writes — the file the classifier read is not the one run.
  assert.deepEqual(at("bash ./read.sh"), { klass: "runnable", reason: null });
  for (const code of [
    "cd sub && bash ./read.sh",
    "bash ./read.sh; cd sub",
    `source ${R}/moves.sh\nbash ./read.sh`,
  ]) {
    assert.deepEqual(
      at(code),
      { klass: "mutating", reason: "helper call after a directory change" },
      code,
    );
  }
  // `cd` alone, with no helper call, is unchanged.
  assert.equal(at("cd sub && ls").klass, "runnable");
});

test("T191 helpers: without a helper root the runner words stay unrecognised, as before", () => {
  const root = helperFixture();
  assert.equal(
    classifyBlock(`bash ${join(root, R)}/read.sh`).reason,
    "unrecognised-command: bash (fail-closed)",
  );
  assert.match(
    classifyBlock(`source ${R}/read.sh`).reason,
    /unrecognised-command: source/,
  );
});

test("T191 helpers: a symlinked .agents/skills (this repository's layout) is refused; a real copy runs", () => {
  const repo = tmp();
  const refs = join(repo, "skills", "s", "references");
  mkdirSync(refs, { recursive: true });
  writeFileSync(join(refs, "read.sh"), "echo ok\n");
  mkdirSync(join(repo, ".agents"));
  symlinkSync("../skills", join(repo, ".agents", "skills"));
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash(`bash ${R}/read.sh`));

  const linked = executeFile(file, {
    allowZsh: false,
    copyAs: [{ src: join(repo, ".agents"), dest: ".agents" }],
  });
  assert.equal(linked.results[0].klass, "mutating");
  assert.match(
    linked.results[0].reason,
    /resolves outside the working copy|not found/,
  );

  const real = executeFile(file, {
    allowZsh: false,
    copyAs: [{ src: join(repo, "skills"), dest: ".agents/skills" }],
  });
  assert.equal(real.results[0].skipped, false);
  assert.equal(real.results[0].runs.bash.stdout, "ok");
});

test("T191 helpers: in helper mode the shipped read-only helpers are runnable and the writers are not", () => {
  const dir = join(__dirname, "..");
  const asHelper = (f) =>
    classifyBlock(
      readFileSync(join(dir, f), "utf8"),
      {},
      {
        helperRoot: dir,
        depth: 1,
        helperMode: true,
      },
    ).klass;
  assert.equal(asHelper("qa-cycle.sh"), "runnable");
  assert.equal(asHelper("newest-numbered.sh"), "runnable");
  assert.equal(asHelper("advance-pipeline-lock.sh"), "mutating");
  assert.equal(asHelper("set-qa-phase.sh"), "mutating");
});

test("T191 helpers: the shipped helper population — writers stay refused (measured, not a contract)", () => {
  // The population the plan measured: every shared/resources/*.sh but *.test.sh.
  // The figures are recorded here, by the test that reads them, not in prose.
  const dir = join(__dirname, "..");
  const files = readdirSync(dir).filter(
    (f) => f.endsWith(".sh") && !f.endsWith(".test.sh"),
  );
  assert.ok(
    files.length >= 20,
    `population too small to mean anything: ${files.length}`,
  );
  const runnable = files
    .filter(
      (f) =>
        classifyBlock(
          readFileSync(join(dir, f), "utf8"),
          {},
          {
            helperRoot: dir,
            depth: 1,
            helperMode: true,
          },
        ).klass === "runnable",
    )
    .sort();
  // A NEW runnable helper is fine — read it, then add it here. A writer
  // appearing here is a fail-open.
  assert.deepEqual(runnable, [
    "bitbucket-auth.sh",
    "newest-numbered.sh",
    "qa-cycle.sh",
  ]);
});

// ── the three incidents' shapes, now executed ────────────────────────────────

function incidentCopy() {
  const root = tmp();
  const refs = join(root, ".agents", "skills", "x", "references");
  mkdirSync(refs, { recursive: true });
  for (const f of ["qa-cycle.sh", "newest-numbered.sh"])
    writeFileSync(
      join(refs, f),
      readFileSync(join(__dirname, "..", f), "utf8"),
    );
  const task = join(root, "docs", "tasks", "task.1.x");
  mkdirSync(task, { recursive: true });
  writeFileSync(join(task, "task.1.plan.x.md"), "plan\n");
  writeFileSync(join(task, "task.1.gate.2.x.yml"), "gate: PASS\n");
  writeFileSync(join(task, "task.1.review.1.x.md"), "r\n");
  return root;
}

test("T191 incidents: task.147's slot block, task.158's bash helper call and task.186's sourced helper all execute", () => {
  const root = incidentCopy();
  const file = join(tmp(), "SKILL.md");
  writeFileSync(
    file,
    md(
      // task.147 — develop-pipeline-step-3 plan discovery, slots only.
      bash(
        'find {task-directory} -maxdepth 1 -name "task.{id}.plan.*.md" 2>/dev/null | head -1',
      ),
      // task.158 — the canonical helper call.
      bash("bash .agents/skills/x/references/qa-cycle.sh {task-directory}"),
      // task.186 — source a numbering helper, then call its function.
      bash(
        [
          "source .agents/skills/x/references/newest-numbered.sh || exit 1",
          'REVIEW_N=$(next_numbered "{task-directory}" review -name "task.{id}.review.*.md") || exit 1',
          'echo "$REVIEW_N"',
        ].join("\n"),
      ),
    ),
  );
  const r = executeFile(file, {
    allowZsh: false,
    copyAs: [
      { src: join(root, ".agents"), dest: ".agents" },
      { src: join(root, "docs"), dest: "docs" },
    ],
    slots: new Map([
      ["task-directory", "docs/tasks/task.1.x"],
      ["id", "1"],
    ]),
  });
  assert.deepEqual(
    r.results.map((x) => [x.klass, x.reason]),
    [
      ["runnable", null],
      ["runnable", null],
      ["runnable", null],
    ],
  );
  assert.deepEqual(r.findings, []);
  assert.deepEqual(
    r.results.map((x) => x.runs.bash.stdout),
    ["docs/tasks/task.1.x/task.1.plan.x.md", "2", "2"],
  );
});

// ── --diff-base ───────────────────────────────────────────────────────────────

test("T191 parseDiffRanges: additions, pure deletions and single-line hunks", () => {
  assert.deepEqual(
    parseDiffRanges(
      [
        "diff --git a/x b/x",
        "@@ -3,0 +4,2 @@",
        "+a",
        "+b",
        "@@ -9,2 +10,0 @@",
        "-c",
        "@@ -20 +20 @@",
      ].join("\n"),
    ),
    [
      [4, 5],
      [10.5, 10.5], // a pure deletion is the gap after line 10 (QA cycle 1, CR-6)
      [20, 20],
    ],
  );
  assert.deepEqual(parseDiffRanges(""), []);
});

function gitRepoWithDoc(blocks) {
  const repo = tmp();
  const git = (...a) => {
    const r = spawnSync("git", a, {
      cwd: repo,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    assert.equal(r.status, 0, `git ${a.join(" ")}: ${r.stderr}`);
  };
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  git("config", "commit.gpgsign", "false");
  const file = join(repo, "SKILL.md");
  writeFileSync(file, md(...blocks.map(bash)) + "\n");
  git("add", ".");
  git("commit", "-q", "-m", "base");
  return { repo, file };
}

test("T191 --diff-base: changed blocks are counted apart; none executed → changed-blocks-not-executed naming the line", () => {
  const { file } = gitRepoWithDoc(["echo one", "echo two"]);
  // Change only the SECOND block, to one the classifier refuses.
  writeFileSync(
    file,
    md(bash("echo one"), bash("git push origin main")) + "\n",
  );
  const r = executeFile(file, { allowZsh: false, diffBase: "HEAD" });
  assert.deepEqual(
    r.results.map((x) => x.changed),
    [false, true],
  );
  assert.deepEqual(r.changed, {
    total: 1,
    runnable: 0,
    placeholder: 0,
    mutating: 1,
    executed: 0,
  });
  const f = r.findings.find((x) => x.kind === "changed-blocks-not-executed");
  assert.ok(f, "every changed block was refused — that must be a finding");
  assert.equal(f.confidence, "medium");
  assert.deepEqual(f.blocks, [
    { line: 5, klass: "mutating", reason: r.results[1].reason },
  ]);
  // Reported in ADDITION to the file-level outcome, never instead of it.
  assert.equal(r.counts.runnable, 1);
});

test("T191 --diff-base: a changed block that ran is no finding; without the flag nothing changes", () => {
  const { file } = gitRepoWithDoc(["echo one", "echo two"]);
  writeFileSync(file, md(bash("echo one"), bash("echo TWO")) + "\n");
  const r = executeFile(file, { allowZsh: false, diffBase: "HEAD" });
  assert.equal(r.changed.total, 1);
  assert.equal(r.changed.executed, 1);
  assert.equal(
    r.findings.find((x) => x.kind === "changed-blocks-not-executed"),
    undefined,
  );

  const plain = executeFile(file, { allowZsh: false });
  assert.equal("changed" in plain, false);
  assert.equal("changed" in plain.results[0], false);
});

test("T191 --diff-base: a bad revision is exit 2, bad-diff-base, naming the revision", () => {
  const { file } = gitRepoWithDoc(["echo one"]);
  const r = main(["--file", file, "--diff-base", "no-such-rev-191"]);
  assert.equal(r.exitCode, 2);
  assert.match(r.error, /^bad-diff-base: .*no-such-rev-191/);
  assert.equal(main(["--file", file, "--diff-base", "--cached"]).exitCode, 2);
  assert.equal(main(["--file", file, "--diff-base"]).exitCode, 2);
  assert.throws(() => changedLineRanges(file, "-x"), /bad-diff-base/);
});

// ── task.191 QA cycle 1 fixes ─────────────────────────────────────────────────

test("T191 QA-1: a helper call is refused when anything names a shell start-up variable", () => {
  const root = helperFixture();
  writeFileSync(join(root, R, "sets-env.sh"), "export BASH_ENV=x\n");
  const at = (code, bindings = {}) =>
    classifyBlock(code, bindings, { helperRoot: root });
  const reason = /^helper call with a shell start-up variable set/;
  for (const code of [
    `BASH_ENV=${R}/write.sh bash ${R}/read.sh`,
    `export BASH_ENV=${R}/write.sh; bash ${R}/read.sh`,
    `ENV=${R}/write.sh sh ${R}/read.sh`,
    `set -x; export SHELLOPTS; export PS4='$(mv a b)'; bash ${R}/read.sh`,
    `BASHOPTS=x bash ${R}/read.sh`,
    `source ${R}/sets-env.sh\nbash ${R}/read.sh`,
  ]) {
    const v = at(code);
    assert.equal(v.klass, "mutating", code);
    assert.match(v.reason, reason, code);
  }
  assert.match(
    at(`bash ${R}/read.sh`, { BASH_ENV: "x" }).reason,
    reason,
    "a --bind reaches the env too",
  );
  // No helper call: the rule does not fire.
  assert.equal(at("echo PS4").klass, "runnable");
});

test("T191 QA-1: the BASH_ENV file never runs (executed, not only classified)", () => {
  const seed = tmp();
  mkdirSync(join(seed, "h"));
  writeFileSync(join(seed, "h", "write.sh"), "echo UNVETTED-RAN\n");
  writeFileSync(join(seed, "h", "read.sh"), "echo read-ok\n");
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("BASH_ENV=h/write.sh bash h/read.sh"));
  const r = executeFile(file, { allowZsh: false, copyFrom: seed });
  assert.equal(r.results[0].skipped, true);
  assert.equal(r.results[0].runs, undefined);
});

test("T191 CR-1: a sourced function's arguments are checked as if written to each command its helper runs", () => {
  const dir = join(__dirname, "..");
  const root = tmp();
  mkdirSync(join(root, "h"));
  writeFileSync(
    join(root, "h", "newest-numbered.sh"),
    readFileSync(join(dir, "newest-numbered.sh"), "utf8"),
  );
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  // Mutation proof: delete the forwarding loop in classifyInternal and this goes runnable.
  assert.deepEqual(
    at(
      "source h/newest-numbered.sh || exit 1\nnewest_numbered docs dod -delete",
    ),
    {
      klass: "mutating",
      reason:
        "function newest_numbered forwards its arguments to find: deny-list: find write action",
    },
  );
  assert.match(
    at(
      "source h/newest-numbered.sh || exit 1\nN=$(next_numbered docs review -exec rm {} +)",
    ).reason,
    /^function next_numbered forwards its arguments to find/,
  );
  // The documented shape stays runnable.
  assert.equal(
    at(
      'source h/newest-numbered.sh || exit 1\nN=$(next_numbered "docs/tasks/x" review -name "task.1.review.*.md") || exit 1\necho "$N"',
    ).klass,
    "runnable",
  );
});

test("T191 CR-3: a helper name that shadows a real command is never trusted, wherever it is defined", () => {
  const root = tmp();
  mkdirSync(join(root, "h"));
  writeFileSync(
    join(root, "h", "cond.sh"),
    "if false; then\n  mv() { echo shadow; }\nfi\n",
  );
  writeFileSync(
    join(root, "h", "top.sh"),
    "mv() { echo shadow; }\nmy_safe_fn() { echo ok; }\n",
  );
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  for (const code of [
    "source h/cond.sh\nmv a b",
    "mv a b\nsource h/cond.sh",
    "source h/top.sh\nmv a b",
  ]) {
    assert.deepEqual(
      at(code),
      { klass: "mutating", reason: "unrecognised-command: mv (fail-closed)" },
      code,
    );
  }
  // A name that shadows nothing is still trusted.
  assert.equal(at("source h/top.sh\nmy_safe_fn").klass, "runnable");
});

test("T191 QA-2: isRunnableBlock is classifyBlock as a predicate", () => {
  assert.equal(isRunnableBlock("ls"), true);
  assert.equal(isRunnableBlock("rm -rf x"), false);
  assert.equal(isRunnableBlock("echo {slot}"), false);
});

test("T191 CR-4: the user's git colour config cannot empty the change set", () => {
  const { repo, file } = gitRepoWithDoc(["echo one", "echo two"]);
  spawnSync("git", ["config", "color.diff", "always"], { cwd: repo });
  spawnSync("git", ["config", "color.ui", "always"], { cwd: repo });
  writeFileSync(file, md(bash("echo one"), bash("echo TWO")) + "\n");
  const r = executeFile(file, { allowZsh: false, diffBase: "HEAD" });
  assert.equal(r.changed.total, 1, "a coloured diff must still parse");
});

test("T191 CR-4: a diff with output and no hunk is bad-diff-base, never an empty change set", () => {
  const { file } = gitRepoWithDoc(["echo one"]);
  writeFileSync(file, "binary\u0000content\n");
  assert.throws(
    () => changedLineRanges(file, "HEAD"),
    /bad-diff-base: .*no hunk/,
  );
});

test("T191 CR-6: deleting the line after a closing fence does not mark that block changed", () => {
  const { repo, file } = gitRepoWithDoc(["echo one"]);
  writeFileSync(file, md(bash("echo one"), "prose after the fence") + "\n");
  spawnSync("git", ["commit", "-qam", "prose"], { cwd: repo });
  writeFileSync(file, md(bash("echo one")) + "\n");
  assert.equal(
    changedLineRanges(file, "HEAD").length,
    1,
    "the deletion is a hunk",
  );
  const r = executeFile(file, { allowZsh: false, diffBase: "HEAD" });
  assert.equal(r.changed.total, 0);
  // A deletion INSIDE the block still marks it.
  const { file: f2 } = gitRepoWithDoc(["echo one\necho two"]);
  writeFileSync(f2, readFileSync(f2, "utf8").replace("echo two\n", ""));
  assert.equal(
    executeFile(f2, { allowZsh: false, diffBase: "HEAD" }).changed.total,
    1,
  );
});

test("T191 CR-8: an untracked file under --diff-base carries an untracked-file note", () => {
  const { repo } = gitRepoWithDoc(["echo one"]);
  const file = join(repo, "NEW.md");
  writeFileSync(file, md(bash("echo new")));
  const r = executeFile(file, { allowZsh: false, diffBase: "HEAD" });
  assert.equal(r.changed.total, 0);
  assert.ok(r.notes.some((n) => n.kind === "untracked-file"));
});

test("T191 CR-1: a continued call line and a call through a second helper's function are both checked", () => {
  const dir = join(__dirname, "..");
  const root = tmp();
  mkdirSync(join(root, "h"));
  writeFileSync(
    join(root, "h", "newest-numbered.sh"),
    readFileSync(join(dir, "newest-numbered.sh"), "utf8"),
  );
  writeFileSync(
    join(root, "h", "wrap.sh"),
    'source h/newest-numbered.sh\nwrap_newest() { newest_numbered "$@"; }\n',
  );
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  assert.match(
    at(
      "source h/newest-numbered.sh || exit 1\nnewest_numbered docs dod \\\n  -delete",
    ).reason,
    /forwards its arguments to find/,
  );
  assert.match(
    at("source h/wrap.sh || exit 1\nwrap_newest docs dod -delete").reason,
    /^function wrap_newest forwards its arguments to find/,
  );
  assert.equal(
    at('source h/wrap.sh || exit 1\nwrap_newest docs dod -name "x"').klass,
    "runnable",
  );
});

test("T191 CR-4: a mode-only change is no hunk and no error", () => {
  const { repo, file } = gitRepoWithDoc(["echo one"]);
  spawnSync("git", ["config", "core.fileMode", "true"], { cwd: repo });
  chmodSync(file, 0o755);
  assert.deepEqual(changedLineRanges(file, "HEAD"), []);
});

// ── task.191 QA cycle 2 ───────────────────────────────────────────────────────

/** A temp copy holding `h/<name>` for each entry, plus the real newest-numbered.sh. */
function cycle2Copy(helpers) {
  const root = tmp();
  mkdirSync(join(root, "h"));
  writeFileSync(
    join(root, "h", "newest-numbered.sh"),
    readFileSync(join(__dirname, "..", "newest-numbered.sh"), "utf8"),
  );
  for (const [name, text] of Object.entries(helpers))
    writeFileSync(join(root, "h", name), text);
  return root;
}

test("T191 CR2-1: a respelled function name, and a quoted argument, are the same call", () => {
  const root = cycle2Copy({});
  const at = (code) =>
    classifyBlock(
      `source h/newest-numbered.sh || exit 1\n${code}`,
      {},
      {
        helperRoot: root,
      },
    );
  // Mutation proof: read the forwarding check's call off the prose again and the
  // two respellings go runnable; drop the unquoted reading and the four quoted
  // arguments do.
  for (const code of [
    "newest_\\numbered docs dod -delete",
    "next_number''ed docs review -exec rm {} +",
    'newest_numbered docs dod "-delete"',
    "newest_numbered docs dod '-delete'",
    'newest_numbered docs dod -dele"te"',
    "newest_numbered docs dod -dele\\te",
  ])
    assert.match(
      at(code).reason ?? "",
      /^function ne(?:west|xt)_numbered forwards its arguments to find: deny-list/,
      code,
    );
  assert.equal(
    at('N=$(next_numbered "docs/tasks/x" review -name "task.1.review.*.md")')
      .klass,
    "runnable",
  );
});

test("T191 CR2-2: a helper script's own arguments, and set --, are checked", () => {
  const root = cycle2Copy({ "fwd.sh": 'find docs "$@"\n' });
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  // Mutation proof: drop the forwarded check from the helper-call loop and all
  // four go runnable; read `set`'s operands from the first word only and the
  // `set -e --` case does.
  for (const code of [
    "bash h/fwd.sh -delete",
    'bash h/fwd.sh "-delete"',
    "set -- -delete; source h/fwd.sh",
    "set -e -- -delete; source h/fwd.sh",
  ])
    assert.match(
      at(code).reason ?? "",
      /^helper h\/fwd\.sh forwards its arguments to find: deny-list/,
      code,
    );
  assert.equal(at("bash h/fwd.sh -name x").klass, "runnable");
  assert.equal(at("bash h/fwd.sh").klass, "runnable");
});

test("T191 CR2-3: a start-up variable set through a name the scan cannot read is refused", () => {
  const root = cycle2Copy({
    "plain.sh": "echo plain\n",
    "write.sh": "echo UNVETTED-RAN; mv a b\n",
  });
  const at = (code, bindings = {}) =>
    classifyBlock(code, bindings, { helperRoot: root });
  // Mutation proof: make assignmentHazard return null and the first five go
  // runnable; drop the non-plain --bind key arm and the last one does.
  for (const code of [
    "export BASH\\_ENV=h/write.sh; bash h/plain.sh",
    'export "BASH""_ENV"=h/write.sh; bash h/plain.sh',
    "read BASH\\_ENV <<< h/write.sh; export BASH\\_ENV; bash h/plain.sh",
    "local -n R=X; bash h/plain.sh",
  ])
    assert.match(at(code).reason ?? "", /^helper call with /, code);
  // Since task.274 a substitution inside double quotes is scanned, so the raw and
  // collapsed readings of this one no longer line up and the call is refused for
  // that reason first. Still refused; the start-up hazard is no longer what names it.
  const respelt = at(
    'export "$(echo bash_env | tr a-z A-Z)=h/write.sh"; bash h/plain.sh',
  );
  assert.equal(respelt.klass, "mutating");
  assert.match(
    respelt.reason ?? "",
    /^helper (call with |.* forwards its arguments)/,
  );
  assert.match(
    at("bash h/plain.sh", { "BASH_FUNC_echo%%": "() { mv a b; }" }).reason ??
      "",
    /^helper call with a shell start-up variable set/,
  );
  // A plain export is not one.
  assert.equal(at("export FOO=bar; bash h/plain.sh").klass, "runnable");
  // Executed, not only classified: the respelled BASH_ENV's file never runs.
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash("export BASH\\_ENV=h/write.sh; bash h/plain.sh"));
  const r = executeFile(file, { allowZsh: false, copyFrom: root });
  assert.equal(r.results[0].skipped, true);
  assert.equal(r.results[0].runs, undefined);
});

test("T191 CR2-4: a case-arm-shaped line that is not at an arm position keeps its command", () => {
  const root = cycle2Copy({
    "case.sh": 'case "$1" in\n  *) y=$(true\nx|touch${IFS}pwned)\n  ;;\nesac\n',
    "arms.sh":
      "case \"$1\" in\n  a|b)\n    echo ab\n    ;;\n  ''|*[!0-9]*)\n    echo other\n    ;;\nesac\n",
  });
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  // Mutation proof: rewrite at every line inside a case again and this goes runnable.
  assert.equal(at("bash h/case.sh x").klass, "mutating");
  // Real arms, after `case … in` and after `;;`, are still read as patterns.
  assert.equal(at("bash h/arms.sh a").klass, "runnable");
});

test("T191 CR2-5: a sourced helper is classified with the functions sourced before it", () => {
  const root = cycle2Copy({
    "h1.sh": 'ls() { find "$@"; }\n',
    "h2.sh": "ls docs -delete\n",
  });
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  // Mutation proof: stop passing `inherited` to resolveHelperCall and this goes runnable.
  assert.match(
    at("source h/h1.sh; source h/h2.sh").reason ?? "",
    /^helper h\/h2\.sh: mutating: function ls forwards its arguments to find/,
  );
  // Mutation proof: drop `f` from assignmentHazard's export options and this goes runnable.
  assert.match(
    at("export -f ls; bash h/h2.sh").reason ?? "",
    /^helper call with export -f/,
  );
  // A child `bash` inherits no unexported function: its `ls` is the real one.
  assert.equal(at("source h/h1.sh; bash h/h2.sh").klass, "runnable");
});

test("T191 CR3-1: a function's reach is every definition of its name, whichever was sourced last", () => {
  const root = cycle2Copy({
    "echo-f.sh": 'f() { echo "$@"; }\n',
    "sed-f.sh": 'f() { sed "$@"; }\n',
    "sed-g.sh": 'g() { sed "$@"; }\n',
    "calls-f.sh": 'f() { sed "$@"; }\nf -i s/a/b/ x\n',
  });
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  // Should merge: one name, two bodies — the sed body counts in either order.
  // Mutation proof: make addBody replace the list instead of appending and the
  // first two go runnable.
  for (const code of [
    "source h/echo-f.sh; source h/sed-f.sh; f 'w victim' x",
    "source h/echo-f.sh; source h/sed-f.sh; f -i s/a/b/ x",
    "source h/sed-f.sh; source h/echo-f.sh; f -i s/a/b/ x",
  ])
    assert.match(
      at(code).reason ?? "",
      /^function f forwards its arguments to sed: deny-list: sed /,
      code,
    );
  // Inside the redefining helper too: its own call is judged by its own body.
  assert.match(
    at("source h/echo-f.sh; source h/calls-f.sh").reason ?? "",
    /^helper h\/calls-f\.sh: mutating: .*sed -i/,
  );
  // Should not merge: a different name's sed body does not reach `f`.
  assert.equal(
    at("source h/echo-f.sh; source h/sed-g.sh; f -i s/a/b/ x").klass,
    "runnable",
  );
  assert.equal(
    // task.289 checked this control before keeping it: GNU sed 4.10 answers
    // `sed hello` and `sed 'pe touch MARK'` with "extra characters after command",
    // exit 1, and creates nothing, so `hello` is not `h` then an `e` command. The
    // script scan reads it as unreadable, never as forbidden.
    at("source h/echo-f.sh; source h/sed-f.sh; f hello").klass,
    "runnable",
  );
});

test("T191 CR2-6: a helper call in a block that changes PATH is refused", () => {
  const root = cycle2Copy({
    "nf.sh": "zz_helper_fn() { echo hi; }\n",
    "path.sh": "PATH=h:$PATH\n",
    "plain.sh": "echo plain\n",
  });
  const at = (code, bindings = {}) =>
    classifyBlock(code, bindings, { helperRoot: root });
  // Mutation proof: make movesPath false and the first four go runnable.
  for (const [code, bindings] of [
    ["PATH=h:$PATH; source h/nf.sh; zz_helper_fn", {}],
    ["read PATH <<< h; source h/nf.sh; zz_helper_fn", {}],
    ["source h/path.sh; bash h/plain.sh", {}],
    ["source h/nf.sh; zz_helper_fn", { PATH: "h" }],
  ])
    assert.match(
      at(code, bindings).reason ?? "",
      /^helper call with PATH changed$/,
      code,
    );
  assert.equal(at("source h/nf.sh; zz_helper_fn").klass, "runnable");
  // Reading PATH is not changing it.
  assert.equal(at('echo "$PATH"; bash h/plain.sh').klass, "runnable");
});

// ── task.274 (obs #67): four shapes the base scan could not see ──────────────
//
// Measured on task.191 QA-fix cycle 2: each classified `runnable` and writes (or
// deletes) when run. Each row has a control that must stay runnable, so a fix
// that refuses everything does not pass.

const BASE_SCAN_SHAPES = {
  "a command after a heredoc body": "cat <<EOF\nhello\nEOF\ntouch /tmp/x",
  "a command substitution inside double quotes": 'echo "$(touch /tmp/x)"',
  "a backtick substitution inside double quotes": 'echo "`touch /tmp/x`"',
  "a double-quoted deny-listed flag": 'find docs "-delete"',
  "a single-quoted deny-listed flag": "find docs '-delete'",
  "a variable argument to a deny-listed command": "X=-delete; find docs $X",
  "a braced variable argument to a deny-listed command":
    "X=-delete; find docs ${X}",
  // T274-QA-2: a literal dash in front of the expansion is still a flag.
  "a dash followed by a variable": "A=delete; find docs -$A",
  "a double-quoted dash followed by a braced variable":
    'A=delete; find docs "-${A}"',
  "a dash followed by a command substitution": "find docs -$(echo delete)",
  "a command substitution as a whole argument": "find docs $(echo -delete)",
  // T274-QA-4: the quote-stripped reading does not model these two quote forms.
  "an ANSI-C quoted flag": "find docs $'-delete'",
  "an ANSI-C quoted flag written with a hex escape": "find docs $'\\x2ddelete'",
  "a locale-translated quoted flag": 'find docs $"-delete"',
  "a flag split by a line continuation": "find docs -dele\\\nte",
  "a variable split by a line continuation": "X=-delete; find docs $\\\nX",
};
for (const [name, code] of Object.entries(BASE_SCAN_SHAPES)) {
  test(`task.274 base scan: ${name} is refused as mutating`, () => {
    assert.equal(classifyBlock(code).klass, "mutating", code);
  });
}

test("task.274 base scan controls: the look-alikes that write nothing stay runnable", () => {
  for (const code of [
    "cat <<EOF\nhello\nEOF\necho done", // heredoc, no write after it
    "cat <<'EOF'\n$(touch /tmp/x)\nEOF", // the body is data, however it reads
    "echo '$(touch /tmp/x)'", // single quotes: text, not substitution
    "find docs -name x", // find, no action
    'find docs -name "x"', // a quoted value, not a deny-listed flag
    "X=hello; echo $X", // a variable argument to a command that is not deny-listed
    "D=docs; ls $D",
    "X=y; find docs/$X -name z", // a literal path prefix: cannot be a flag
    'N=3; find docs -name "task.${N}.*"', // a quoted value with a literal prefix
    // T274-QA-4 controls: a `$` that merely precedes a closing quote is not ANSI-C
    // quoting, and a continuation in a harmless command is still harmless.
    "find docs -name 'cost$'",
    'find docs -name "a$"',
    "find docs -name x \\\n  -type f",
    "git \\\n  log",
    'echo "a $(echo b) c"', // a read-only substitution in double quotes
    // A `|` inside the substitution's own single quotes is text, not a pipeline: kept
    // as written it split the command and read `b'` as one (found in task.45's bug).
    "echo \"n=$(grep -c 'a\\|b' notes.txt) done\"",
  ])
    assert.equal(classifyBlock(code).klass, "runnable", code);
});

// ── task.274 (obs #54): a block that does not parse is a finding, not just a refusal ──
//
// On task.204 an apostrophe closed a single-quoted `node -e` body; three fenced
// blocks failed to parse, Step 4b refused all of them as `mutating`, and the report
// read `no-executable-blocks`. The refusal hid that the prose was broken.

const SYNTAX_FILE = (code) => {
  const file = join(tmp(), "SKILL.md");
  writeFileSync(file, bash(code));
  return file;
};

test("task.274 syntax: an unparseable block refused as mutating yields a high execution-failure finding, beside its refusal", () => {
  // The apostrophe in "it's" ends the single-quoted node -e body; `rm -rf` makes
  // it mutating, so it is never run.
  const code = "node -e 'console.log(\"it's\")'\nrm -rf /tmp/qa-never-run";
  const r = executeFile(SYNTAX_FILE(code), { allowZsh: false });
  assert.equal(r.results[0].skipped, true, "still refused");
  assert.equal(r.results[0].klass, "mutating", "the refusal is unchanged");
  const f = r.findings.filter((x) => x.kind === "execution-failure");
  assert.equal(f.length, 1, JSON.stringify(r.findings));
  assert.equal(f[0].confidence, "high");
  assert.equal(f[0].syntax, true);
  assert.equal(f[0].shell, "bash");
  assert.match(f[0].detail, /syntax/i);
});

test("task.274 syntax controls: a parseable mutating block refuses only; a runnable block is not syntax-checked twice; a template slot is not a syntax error", () => {
  // Parseable and mutating: refusal, no finding.
  const mut = executeFile(SYNTAX_FILE("rm -rf /tmp/qa-never-run"), {
    allowZsh: false,
  });
  assert.equal(mut.results[0].klass, "mutating");
  assert.deepEqual(mut.findings, []);
  // Runnable and fine: no finding.
  const ok = executeFile(SYNTAX_FILE("echo hello"), { allowZsh: false });
  assert.deepEqual(ok.findings, []);
  // A block with an unfilled `{slot}` and a dangling pipe does not parse, but it is
  // a placeholder awaiting `--slot`, not broken prose.
  const slot = executeFile(SYNTAX_FILE("git log {PR_NUMBER} |"), {
    allowZsh: false,
  });
  assert.equal(slot.results[0].klass, "placeholder");
  assert.deepEqual(
    slot.findings.filter((f) => f.syntax),
    [],
  );
  // T274-QA-3: a MUTATING template (env -i … <command> <candidate>) is no more a
  // syntax error than a placeholder one. Positive control: the same block with
  // the slots filled with a stray `|` does parse-fail, so the check still runs.
  const tmpl = executeFile(
    SYNTAX_FILE('env -i HOME="$(mktemp -d)" <command> <candidate>'),
    { allowZsh: false },
  );
  assert.equal(tmpl.results[0].klass, "mutating");
  assert.deepEqual(
    tmpl.findings.filter((f) => f.syntax),
    [],
  );
  // The documented shapes the corpus scan found: a slot naming a path or a file.
  for (const code of [
    "rm -rf <path/to/skill-folder>",
    "bash ./scripts/run.sh <data.json>",
  ]) {
    const t = executeFile(SYNTAX_FILE(code), { allowZsh: false });
    assert.equal(t.results[0].klass, "mutating", code);
    assert.deepEqual(
      t.findings.filter((f) => f.syntax),
      [],
      code,
    );
  }
  // A code string that starts with `--` is code, not an option to the shell.
  const dash = executeFile(SYNTAX_FILE("--state-init --next"), {
    allowZsh: false,
  });
  assert.deepEqual(
    dash.findings.filter((f) => f.syntax),
    [],
  );
  const broken = executeFile(SYNTAX_FILE("rm -rf /tmp/qa-never-run |"), {
    allowZsh: false,
  });
  assert.equal(broken.findings.filter((f) => f.syntax).length, 1);
});

test("task.274 syntax: nothing in the checked block runs", () => {
  const marker = join(tmp(), "ran-marker");
  // Parses, is refused as mutating (rm -rf), and would create the marker if run.
  executeFile(SYNTAX_FILE(`touch ${marker}; rm -rf /tmp/qa-never-run`), {
    allowZsh: false,
  });
  assert.equal(existsSync(marker), false, "bash -n only parses");
});

test("task.274 base scan: stripProse is idempotent, so a second scan sees what the first did", () => {
  // commandInvocations re-strips text that stripNonCode already stripped. A kept
  // heredoc opener made the second pass swallow the next line as a body.
  const verdicts = ["cat <<EOF\nhello\nEOF\ntouch /tmp/x"].map((c) => [
    classifyBlock(c).klass,
    classifyBlock(c).reason,
  ]);
  assert.equal(verdicts[0][0], "mutating", JSON.stringify(verdicts));
});

// ── task.289: a flag allow-list beside the command allow-list ────────────────
//
// Task 274 left seven ways a block classifies `runnable` and writes, and the
// review of this task found four more. Each is a flag, an operand or a piece of
// shell syntax nobody had forbidden. Every row carries a control that must stay
// runnable, so a fix that refuses everything does not pass. Mutation proofs are in
// the implementation report: remove the named check and the named rows go red.

const T289_GAPS = {
  "sort --compress-program runs a program": [
    "sort --compress-program=./x f",
    /^flag-not-allowed: sort --compress-program$/,
  ],
  "sort -S beside --compress-program": [
    "sort -S 1 --compress-program=x f",
    /^flag-not-allowed: sort -S$/,
  ],
  "find -fprint0 writes a file": [
    "find docs -fprint0 out",
    /^flag-not-allowed: find -fprint0$/,
  ],
  "sed e command runs a shell command": [
    "sed '1e touch x' f",
    /^flag-not-allowed: sed script/,
  ],
  "sed --expression=1e": [
    "sed --expression=1e f",
    /^flag-not-allowed: sed script "1e"/,
  ],
  "sed s///e flag": ["sed 's/a/b/e' f", /^flag-not-allowed: sed script/],
  "sed s///w flag": [
    "sed 's/a/b/w out' f",
    /^(deny-list: sed w write|flag-not-allowed: sed script)/,
  ],
  "the <> redirection opens a file read-write": [
    "cat <> out",
    /^read-write-redirection$/,
  ],
  "a brace expansion builds -delete": [
    "find docs -de{lete,lete}",
    /^flag-not-allowed: find /,
  ],
  "a brace expansion in operand position builds a flag": [
    "find docs {-dele,-delete}",
    /^flag-not-allowed: find brace expansion can build a flag$/,
  ],
  "word-splitting on ${IFS} builds -delete": [
    "find docs -name x${IFS}-delete",
    /^flag-not-allowed: find word-splitting on \$\{IFS\}/,
  ],
  "a variable this block gives two words": [
    'D=" -delete"; find docs -name x$D',
    /^flag-not-allowed: find word-splitting on \$D/,
  ],
  "a function named after an allowed command (function keyword)": [
    "function cat { touch x; }; cat f",
    /^function-shadows-command: cat$/,
  ],
  "a function named after an allowed command (parentheses)": [
    "cat() { touch x; }; cat f",
    /^function-shadows-command: cat$/,
  ],
  // QA cycle 1 (task.289): both reproduced by execution (GNU sed 4.10 printed
  // PWNED; bash created `out`).
  "a sed label followed by a command runs it (:a e)": [
    "sed ':a e echo PWNED' f",
    /^flag-not-allowed: sed script/,
  ],
  "a sed branch label followed by a command runs it (ta e)": [
    "sed ':a;ta e echo P' f",
    /^flag-not-allowed: sed script/,
  ],
  "an ANSI-C quoted flag is not seen as a flag (sort $'-o')": [
    "sort $'-o' out in",
    /^flag-not-allowed: sort .*an expansion that could be a flag/,
  ],
  "an ANSI-C octal-escaped flag (sort $'-\\157')": [
    "sort $'-\\157' out in",
    /^flag-not-allowed: sort .*an expansion that could be a flag/,
  ],
  'a locale-quoted flag (find $"-delete")': [
    'find docs $"-delete"',
    /^(deny-list|flag-not-allowed)/,
  ],
  "uniq writes its second operand": [
    "uniq in.txt out.txt",
    /^flag-not-allowed: uniq operand "out.txt"/,
  ],
  "file -C compiles a magic file to disk": [
    "file -C -m magic",
    /^flag-not-allowed: file -C$/,
  ],
  "sort -o writes a file": ["sort -o out f", /^(deny-list|flag-not-allowed)/],
  "diff -l runs pr": ["diff -l a b", /^flag-not-allowed: diff -l$/],
  "tail -f never returns": ["tail -f f", /^flag-not-allowed: tail -f$/],
  "date -s sets the clock": ["date -s 12:00", /^flag-not-allowed: date -s$/],
  "a flag abbreviation is not on the list": [
    "sort --comp=./x f",
    /^flag-not-allowed: sort --comp$/,
  ],
  // QA cycle 2: a sed comment ends at the first newline, backslash or not.
  "a sed comment ending in a backslash does not hide an e command": [
    "sed '#c\\\ne echo PWNED' f",
    /^flag-not-allowed: sed script/,
  ],
  "a sed comment ending in a backslash does not hide a w command": [
    "sed '#c\\\nw out' f",
    /^flag-not-allowed: sed script/,
  ],
  // QA cycle 2: a substitution cuts the arguments the table sees.
  "sort -$(echo o) writes a file": [
    "sort -$(echo o) out in",
    /^flag-not-allowed: sort /,
  ],
  "sort $(echo -o) writes a file": [
    "sort $(echo -o) out in",
    /^flag-not-allowed: sort /,
  ],
  "a quoted substitution is still one": [
    'sort "$(echo -o)" out in',
    /^flag-not-allowed: sort /,
  ],
  "a backtick substitution is still one": [
    "sort `echo -o` out in",
    /^(flag-not-allowed|unrecognised-command)/,
  ],
  "uniq operand through a substitution": [
    "uniq in $(echo out)",
    /^flag-not-allowed: uniq /,
  ],
  "date -s through a substitution": [
    "date $(echo -s) now",
    /^flag-not-allowed: date /,
  ],
  // QA cycle 3: every `${…}` is an expansion, and a word that may become several
  // operands cannot be counted.
  "a ${1} that set -- made a flag": [
    "set -- -o; sort ${1} out in",
    /^flag-not-allowed: sort \$\{1\}/,
  ],
  "an indirect ${!X} that names a flag": [
    "X=Y; Y=--output=out; sort ${!X} in",
    /^flag-not-allowed: sort \$\{!X\}/,
  ],
  "uniq with a brace that adds the output operand": [
    "uniq {in,out}",
    /^flag-not-allowed: uniq \{in,out\}/,
  ],
  "uniq with a brace suffix that adds the output operand": [
    "uniq in{,.out}",
    /^flag-not-allowed: uniq in\{,\.out\}/,
  ],
  "uniq with a glob that may match two files": [
    "uniq *.txt",
    /^flag-not-allowed: uniq \*\.txt/,
  ],
  // QA cycle 4: a process substitution and a prefix assignment cut the arguments too.
  "uniq after a process substitution writes its output operand": [
    "uniq <(echo a) out.txt",
    /^flag-not-allowed: uniq/,
  ],
  "sort -oout after a process substitution": [
    "sort <(echo a) -oout",
    /^flag-not-allowed: sort/,
  ],
  "sed 1w after a process substitution": [
    "sed -n <(echo a) -e '1w out' in.txt",
    /^flag-not-allowed: sed/,
  ],
  "file -C after a process substitution": [
    "file <(echo a) -C -m magic",
    /^flag-not-allowed: file/,
  ],
  "uniq output operand after a prefix assignment holding a substitution": [
    "X=$(echo a) uniq in.txt out.txt",
    /^flag-not-allowed: uniq/,
  ],
  "sort -oout after a prefix assignment holding a substitution": [
    "X=$(echo a) sort -oout in.txt",
    /^flag-not-allowed: sort/,
  ],
  "date -s after a prefix assignment holding a substitution": [
    "X=$(echo a) date -s 2020-01-01",
    /^flag-not-allowed: date/,
  ],
  // QA cycle 5: a quoted paren inside a substitution must not end it early.
  "touch after a substitution holding a quoted close paren": [
    "X=$(echo ')') touch out",
    /^unrecognised-command: touch/,
  ],
  "python3 after a substitution holding a quoted open paren": [
    "X=$(echo '(') python3 x.py",
    /^unrecognised-command: python3/,
  ],
  "cp after a substitution holding a double-quoted close paren": [
    'X=$(echo ")") cp in out',
    /^unrecognised-command: cp/,
  ],
  "rm after a substitution holding an escaped close paren": [
    "X=$(echo \\)) rm in",
    /^unrecognised-command: rm/,
  ],
  "an unreadable substitution is refused whatever follows it": [
    'X=$(echo "a) touch out',
    /^unrecognised-command/,
  ],
  "an unrecognised command after a prefix assignment holding a substitution": [
    "X=$(echo a) python3 x.py",
    /^unrecognised-command: python3/,
  ],
  "find -delete through a substitution": [
    "find . $(echo -delete)",
    /^(deny-list|flag-not-allowed)/,
  ],
};
for (const [name, [code, reason]] of Object.entries(T289_GAPS)) {
  test(`task.289 gap: ${name} is refused as mutating`, () => {
    const r = classifyBlock(code);
    assert.equal(r.klass, "mutating", code);
    assert.match(r.reason ?? "", reason, code);
  });
}

const T289_CONTROLS = {
  "sort -n | uniq -c": "sort -n f | uniq -c",
  "sort with a key and a separator": "sort -k2,2 -t, f",
  "sort reverse after --": "sort -r -- -x",
  "uniq with one operand": "uniq -c f",
  "sed -n with a range": "sed -n '1,3p' f",
  "sed label loop that joins lines": "sed ':a;N;$!ba;s/\\n/ /g' f",
  "a $ followed by a quote is a quoted word, not an operand to refuse (grep)":
    "grep -c 'a$' f",
  "a plain single-quoted operand after sort": "sort -u 'f g'",
  "sed -E substitution": "sed -E 's/a/b/g' f",
  "sed two -e scripts": "sed -e p -e d f",
  "sed clustered -ne": "sed -ne p f",
  "sed with a branch and a hold": "sed -n '/a/{h;d};G;p' f",
  "sed with an address and a y command": "sed '1,/x/y/abc/xyz/' f",
  "sed with a bracket holding the delimiter": "sed 's/[/]/x/' f",
  "find with names and types": "find docs -name '*.md' -type f -maxdepth 2",
  "find with a group and -o": null, // pre-existing: `-o` is refused by the -o output rule
  "find with numeric tests": "find . -mtime -1 -size +2 -newer f",
  "find with a brace in a literal path": "find docs/{a,b} -name x",
  "a brace in a quoted grep pattern": "grep -rn 'a{1,2}' docs",
  "echo with a brace expansion": "echo a{b,c}",
  "tail -n +2": "tail -n +2 f",
  "head -5": "head -5 f",
  "date -u with a format": "date -u +%FT%T",
  "file -b": "file -b x",
  "an unquoted variable the block gives one word": "X=y; find docs/$X -name z",
  "a plain sed comment": "sed '# a comment' f",
  "uniq with one operand and a process substitution before a read":
    "diff <(sort a) <(sort b)",
  "a quoted paren inside a substitution before a harmless governed command":
    "X=$(echo ')') uniq in.txt",
  "a nested quoted substitution before a harmless read":
    "x=$(echo \"$(echo ')')\") ; sort -u f",
  "a comment holding a quote and a paren beside a substitution":
    "# it's (fine)\nx=$(sort -u f)",
  "a prefix assignment holding a substitution before a harmless governed command":
    "X=$(echo a) uniq in.txt",
  "tail with an expansion is a hang at worst, by design": "tail $(echo -f) x",
  "a sed comment before a command on the next line": "sed '# c\np' f",
  "a sort piped to wc": "sort f | wc -l",
  "a substitution that holds the governed command": "x=$(sort -u f)",
  "a date value with a literal prefix cannot be a flag":
    'date -u -d "@$(stat -c %Y f)" +%FT%T',
};
for (const [name, code] of Object.entries(T289_CONTROLS)) {
  if (code === null) continue;
  test(`task.289 control: ${name} stays runnable`, () => {
    assert.equal(classifyBlock(code).klass, "runnable", code);
  });
}

// The population check QA 3 found missing: one list of expansion forms, run
// against EVERY entry that judges flags, so a form one command refuses and
// another passes is a red test and not a finding. An entry with `expansionOk`
// says a flag it cannot see does no harm (diff, tail), and is held to the
// operand forms only.
const T289_FLAG_FORMS = [
  "$1",
  "${1}",
  "${!X}",
  "${#A}",
  "${@:1}",
  '"$@"',
  "$(echo -o)",
  "`echo -o`",
  "$'-o'",
];
test("task.289 population: every explicit entry refuses an expansion where a flag may stand", () => {
  const governed = Object.keys(SAFE_FLAGS).filter((c) => !SAFE_FLAGS[c].any);
  assert.ok(governed.length >= 8, `only ${governed.length} governed commands`);
  let judged = 0;
  for (const cmd of governed) {
    if (SAFE_FLAGS[cmd].expansionOk) continue;
    for (const form of T289_FLAG_FORMS) {
      judged += 1;
      assert.equal(
        classifyBlock(`${cmd} ${form} f`).klass,
        "mutating",
        `${cmd} ${form} f`,
      );
    }
  }
  assert.ok(judged >= 6 * T289_FLAG_FORMS.length, `judged only ${judged}`);
});

test("task.289 population: a command that counts operands refuses a word that may become several", () => {
  for (const form of [
    "{in,out}",
    "in{,.out}",
    "*.txt",
    "in?",
    "in[12]",
    "in${1}",
  ])
    assert.equal(classifyBlock(`uniq ${form}`).klass, "mutating", form);
  for (const ok of ["in", "-c in", '"$f"'.replace('"$f"', "'a b'")])
    assert.equal(classifyBlock(`uniq ${ok}`).klass, "runnable", ok);
});

test("task.289 control: an unbound variable is still a placeholder, not a refusal", () => {
  assert.equal(classifyBlock("find docs/$X -name z").klass, "placeholder");
  assert.equal(classifyBlock('tail -1 "$f"').klass, "placeholder");
});

test("task.289 table: every SAFE_COMMANDS member has an audited entry, and no entry is orphaned", () => {
  // Non-vacuity: the set this loops over is not empty, and one of its members is
  // a command a gap was found in.
  assert.ok(
    SAFE_COMMANDS.size >= 31,
    `SAFE_COMMANDS holds ${SAFE_COMMANDS.size}`,
  );
  for (const name of ["sed", "find", "sort", "uniq", "file"])
    assert.ok(SAFE_COMMANDS.has(name), name);
  for (const name of SAFE_COMMANDS) {
    const entry = SAFE_FLAGS[name];
    assert.ok(entry, `${name} has no SAFE_FLAGS entry`);
    assert.ok(
      typeof entry.why === "string" && entry.why.length >= 8,
      `${name} has no audit note`,
    );
  }
  for (const name of Object.keys(SAFE_FLAGS))
    assert.ok(
      SAFE_COMMANDS.has(name),
      `${name} is in SAFE_FLAGS, not SAFE_COMMANDS`,
    );
});

test("task.289 table: a member with no entry is refused, not allowed", () => {
  SAFE_COMMANDS.add("zzaudit");
  try {
    const r = classifyBlock("zzaudit -x f");
    assert.equal(r.klass, "mutating");
    assert.match(
      r.reason,
      /^flag-not-allowed: zzaudit no-table-entry \(fail-closed\)$/,
    );
  } finally {
    SAFE_COMMANDS.delete("zzaudit");
  }
});

test("task.289 table: each command with a flag list refuses a flag outside it, by name", () => {
  const refused = {
    sed: ["sed -f script.sed x", "sed", "-f"],
    // -fprint0 is on no deny-list entry: only the table refuses it.
    find: ["find docs -fprint0 out", "find", "-fprint0"],
    sort: ["sort -T /tmp f", "sort", "-T"],
    uniq: ["uniq -x f", "uniq", "-x"],
    file: ["file -m magic x", "file", "-m"],
    diff: ["diff -X list a b", "diff", "-X"],
    tail: ["tail --pid=1 f", "tail", "--pid"],
    date: ["date -f dates.txt", "date", "-f"],
  };
  const explicit = Object.keys(SAFE_FLAGS).filter((k) => !SAFE_FLAGS[k].any);
  assert.deepEqual(
    Object.keys(refused).sort(),
    explicit.sort(),
    "a new explicit entry needs a row here",
  );
  for (const [code, name, flag] of Object.values(refused)) {
    const r = classifyBlock(code);
    assert.equal(r.klass, "mutating", code);
    assert.ok(
      r.reason.startsWith(`flag-not-allowed: ${name} `) ||
        r.reason.startsWith("deny-list"),
      `${code}: ${r.reason}`,
    );
    assert.ok(
      r.reason.includes(flag) || r.reason.startsWith("deny-list"),
      `${code}: ${r.reason}`,
    );
  }
});

test("task.289 sedScriptVerdict: what is read-only, what is forbidden, what is not understood", () => {
  for (const s of [
    "p",
    "1,3p",
    "$!N",
    "/a/I,+2d",
    "s/a/b/g;s/c/d/",
    "s|a|b|2p",
    "y/abc/xyz/",
    "1{h;d};G",
    "# a comment with e and w in it",
    "s/e/w/",
    "a\\\nplain text e w",
    ":a;N;$!ba;s/\\n/ /g",
    "s/[/]/x/",
  ])
    assert.equal(sedScriptVerdict(s), "safe", s);
  for (const s of [
    "e touch x",
    "1e touch x",
    "s/a/b/e",
    "s/a/b/w out",
    "w out",
    "wer",
    "r in",
    "$!{e x}",
    "1,2{p;e x}",
    "#c\\\ne echo x", // a comment ends at the first newline (QA 2)
    "#c\\\nw out",
  ])
    assert.equal(sedScriptVerdict(s), "forbidden", s);
  assert.equal(sedScriptVerdict("# c\\\np"), "safe", "comment, then p");
  // Not understood, and not an `e`: a command with characters after it is an
  // error to sed (it runs nothing), so `hello` and a path are unreadable.
  // A label ends at whitespace or `;`; a command after it is read by sed (QA 1).
  for (const s of [
    "hello",
    "pe touch x",
    "s/a/b",
    "docs/tasks/task.1.x",
    "1,",
    ":a e echo x",
    ":a;ta e echo x",
    "ba e echo x",
  ])
    assert.equal(sedScriptVerdict(s), "unreadable", s);
});

test("task.289 expansions: a quoted span cannot hide a flag, and the scan's collapsed reading refuses what it cannot read", () => {
  // A quoted flag is a flag.
  assert.equal(
    classifyBlock("sort '--compress-program=./x' f").klass,
    "mutating",
  );
  assert.equal(classifyBlock('sort "-o" out f').klass, "mutating");
  // The collapsed reading (a substitution inside double quotes defeats the raw
  // one) still refuses a flag it can read, and a quoted argument it cannot.
  assert.equal(classifyBlock('echo "$(sort -n f)"').klass, "runnable");
  assert.equal(
    classifyBlock('echo "$(sort --compress-program=./x f)"').klass,
    "mutating",
  );
  assert.equal(classifyBlock('echo "$(sort "-o" f)"').klass, "mutating");
});

test("task.289 forwarded arguments: a flag every governed command refuses stands; a path for find does not fail sed", () => {
  // `hello` is a sed script (`h` then `e llo`); `p` prints. Both reach sed as the
  // first operand of a helper that runs `sed "$@"`.
  const root = cycle2Copy({ "sed-f.sh": 'f() { sed "$@"; }\n' });
  const at = (code) => classifyBlock(code, {}, { helperRoot: root });
  assert.equal(at("source h/sed-f.sh; f p x").klass, "runnable");
  assert.equal(at("source h/sed-f.sh; f -f s.sed x").klass, "mutating");
  assert.equal(at("source h/sed-f.sh; f 'e touch x' f").klass, "mutating");
  // A path is not a sed script, and a script sed cannot parse runs nothing.
  assert.equal(at("source h/sed-f.sh; f docs/tasks/x").klass, "runnable");
  // `find` accepts `-newer x`, and sed reads the same words as `-n -e wer`, a `w`
  // command that writes a file named `er`. One command accepting an argument does
  // not clear it for another that acts on it.
  const both = cycle2Copy({
    "both.sh": 'h() { find docs "$@"; sed "$@" f; }\n',
  });
  const via = (code) => classifyBlock(code, {}, { helperRoot: both });
  assert.equal(via("source h/both.sh; h -newer x").klass, "mutating");
  assert.match(via("source h/both.sh; h -newer x").reason, /sed script "wer"/);
  assert.equal(via("source h/both.sh; h -name x").klass, "runnable");
});

// The probes of the task 289 review, each reproduced by execution in a scratch
// directory before the check was written (GNU sed 4.10).
test("task.289 probes: a variable in a sed script, an indented function, a date operand", () => {
  // `A='.*/touch MARK/e;s/z'; sed -n "s/$A/b/p" f` created MARK when run: the value
  // carries its own delimiter and the `e` flag.
  assert.equal(
    classifyBlock(`A='.*/touch MARK/e;s/z'; sed -n "s/$A/b/p" f`).klass,
    "mutating",
  );
  assert.equal(
    classifyBlock(
      `for A in '.*/touch MARK/e;s/z'; do sed -n "s/$A/b/p" f; done`,
    ).klass,
    "mutating",
  );
  // Controls: a literal value is read as written, an unbound name is a placeholder,
  // and a name the caller binds is the caller's.
  assert.equal(classifyBlock(`A=old; sed -n "s/$A/new/p" f`).klass, "runnable");
  assert.equal(classifyBlock(`sed -n "s/$A/b/p" f`).klass, "placeholder");
  assert.equal(
    classifyBlock(`sed -n "s/$A/b/p" f`, { A: "old" }).klass,
    "runnable",
  );
  // The shadowing regex matched only at the start of a line, and a list item keeps
  // its indentation.
  for (const code of [
    "  function cat { touch x; }; cat f",
    "if :; then function cat { touch x; }; fi; cat f",
    "for i in 1; do function cat { touch x; }; done; cat f",
    "\tcat() { touch x; }; cat f",
  ])
    assert.match(
      classifyBlock(code).reason ?? "",
      /^function-shadows-command: cat$/,
      code,
    );
  // `date 01011200` sets the clock; only a +FORMAT operand is read-only.
  assert.equal(classifyBlock("date 01011200").klass, "mutating");
  assert.equal(classifyBlock("date -u +%s").klass, "runnable");
});

test("task.289 controls paired with each gap: the look-alike that writes nothing stays runnable", () => {
  for (const code of [
    "cat < f", // `<`, not `<>`
    "cat f 2>&1",
    "find docs -print0", // `-print0`, not `-fprint0`
    "sed 's/e/w/' f", // an `e` and a `w` that are text
    'find docs -name "x${IFS}y"', // quoted: one word
    "find {docs,src} -name x", // a brace that builds a path, not a flag
    "find docs -name 'a{b,c}'",
    "sort -u f | uniq", // uniq with no output operand
  ])
    assert.equal(classifyBlock(code).klass, "runnable", code);
  // A function named for no command is not refused as a shadow.
  assert.doesNotMatch(
    classifyBlock("zz_helper() { echo hi; }; zz_helper").reason ?? "",
    /^function-shadows-command/,
  );
});

// task.290: one reading of `#`, an iterative closingParen, no exception path.
const T290_GAPS = {
  "a # after an escaped space is part of the word": "echo a\\ # ; touch out",
  "the same, nested in a substitution": "echo $(echo a\\ #\n) ; touch out",
  "the same, in a substitution closed on the next line":
    "echo $(echo a\\ #) ; touch out\n)",
  "an escaped semicolon does not start a word": "echo a\\;# ; touch out",
  "an escaped tab does not start a word": "echo a\\\t# ; touch out",
  "an escaped space inside a case arm":
    "case x in x) echo a\\ # ; touch out ;; esac",
  // task.290 QA 1 (T290-QA-1): a backslash outside quotes.
  "an escaped quote does not open a quote":
    "echo \\'a' # ; touch out' ; touch out2",
  "an escaped double quote does not open a quote":
    'echo \\"a" # ; touch out" ; touch out2',
  "a backslash-newline joins a # at column 0 to the word":
    "echo a\\\n# ; touch out",
  // T290-QA-2: an even run of backslashes is an escaped backslash, not a join.
  "an escaped backslash then a newline ends the command":
    "echo a\\\\\ntouch out",
  "four backslashes then a newline ends the command":
    "echo a\\\\\\\\\ntouch out",
  "an even run, then a write after a blank line": "echo a\\\\\n\ntouch out",
};
for (const [name, code] of Object.entries(T290_GAPS)) {
  test(`task.290 gap: ${name} is refused as mutating`, () => {
    assert.equal(classifyBlock(code).klass, "mutating", code);
  });
}

const T290_CONTROLS = {
  "a real comment hides the rest of the line": "echo a # ; touch out",
  "a # inside a word is not a comment": "echo a#b",
  "$# is the argument count": "echo $#",
  "an escaped backslash leaves the space unescaped": "echo a\\\\ # ; touch out",
  "a comment after a semicolon": "echo a;# touch out",
  "a # in quotes is data": 'echo "a # b" && echo ok',
  "a continuation then an indented comment is a comment":
    "echo a\\\n  # ; touch out",
  "a continuation with no comment": "echo a \\\n  b",
  "an odd run joins the next line into the command": "echo a\\\nb",
  "three backslashes then a newline still join": "echo a\\\\\\\nb",
  "an escaped backslash then a newline is not a continuation":
    "echo a\\\\\n# ok",
};
for (const [name, code] of Object.entries(T290_CONTROLS)) {
  test(`task.290 control: ${name} stays runnable`, () => {
    assert.equal(classifyBlock(code).klass, "runnable", code);
  });
}

test("task.290 closingParen: deep nesting is refused, not thrown", () => {
  // The task's shape: `"$(` x N then `")` x N. Unbalanced as bash reads it, so refused at every depth.
  const shape = (n) => "echo " + '"$('.repeat(n) + '")'.repeat(n);
  for (const n of [1000, 20000]) {
    let r;
    assert.doesNotThrow(() => (r = classifyBlock(shape(n))), `depth ${n}`);
    assert.equal(r.klass, "mutating", `depth ${n}`);
  }
  // A well-formed nest is read to its end. (The scan re-masks each level, so cost grows
  // with the square of the depth: 1000 is ~0.1s, 3000 is ~0.7s.)
  const nested = (n) => 'echo "$(echo '.repeat(n) + "x" + ')"'.repeat(n);
  let r;
  assert.doesNotThrow(() => (r = classifyBlock(nested(1000))));
  assert.equal(r.klass, "runnable");
  // And a substitution that nests a write is still refused at depth.
  assert.equal(
    classifyBlock('echo "$(echo "$(echo "$(touch out)")")"').klass,
    "mutating",
  );
});

test("task.290 the classifier never throws: any exception is a mutating verdict", () => {
  // A non-string reaches the scanners as an input they cannot read.
  for (const bad of [null, undefined, 42, {}]) {
    let r;
    assert.doesNotThrow(() => (r = classifyBlock(bad)), String(bad));
    assert.equal(r.klass, "mutating", String(bad));
    assert.match(r.reason, /fail-closed/, String(bad));
  }
});

// task.292: `\s` counts CR, FF, VT, NBSP and U+2028 as blanks and bash does not. Every function of the
// engine that holds a `\s` is named here with the reason that is safe. A new one fails the run until
// it is added WITH a reason, and an entry whose function no longer holds a `\s` fails as stale.
const MARKDOWN = "reads Markdown or a table cell, not bash input";
const NORMALISED =
  "reads bash input after NOT_A_BASH_BLANK has turned every non-blank whitespace character into a word character, so `\\s` can only match space, tab or newline";
const WHITESPACE_ALLOWLIST = {
  scanFences: MARKDOWN, // the walk behind extractBlocks and fenceProblems (task.280)
  isDelimiterRow: MARKDOWN,
  looksLikeCommand: MARKDOWN,
  fenceMask: MARKDOWN,
  sedWritesFile: NORMALISED,
  scriptWrites: NORMALISED,
  sedScan: `${NORMALISED}; sed's own grammar, not bash's`,
  hasOutputFlagWrite: `${NORMALISED}; the deny-list patterns after it only match MORE than a blank, which is the strict side`,
  variableArgumentToDenyListed: NORMALISED,
  assignedVariables: NORMALISED,
  unsafeAssignment: NORMALISED,
  flagViolation: NORMALISED,
  shadowingFunctions: NORMALISED,
  commandInvocations: NORMALISED,
  unboundVariables: NORMALISED,
  assignmentHazard: NORMALISED,
  shadowsCommand: NORMALISED,
  prepareHelperText: NORMALISED,
  addBody: NORMALISED,
  classifyInternal: NORMALISED,
};
test("task.292 every function holding a \\s is on the allowlist, with a reason", () => {
  const holders = new Set();
  let fn = "(top level)";
  for (const line of readFileSync(MODULE, "utf8").split("\n")) {
    const m = /^(?:export )?(?:async )?function\s+([A-Za-z0-9_]+)/.exec(line);
    if (m) fn = m[1];
    const code = line.trim();
    if (/\\[sS]/.test(line) && !/^(\/\/|\*|\/\*)/.test(code)) holders.add(fn);
  }
  const unlisted = [...holders].filter((f) => !(f in WHITESPACE_ALLOWLIST));
  assert.deepEqual(unlisted, [], `a \\s in a function with no stated reason`);
  const stale = Object.keys(WHITESPACE_ALLOWLIST).filter(
    (f) => !holders.has(f),
  );
  assert.deepEqual(stale, [], "allowlist entries that hold no \\s any more");
  assert.ok(holders.size >= 15, "non-vacuity: the scan found the holders");
  // The normalisation the NORMALISED reason rests on is real, at every entry that reads raw text.
  assert.equal(commandWords("A=1\recho touch out").join(","), "touch");
  assert.equal(
    commandWords("A=1 echo touch out").join(","),
    "echo",
    "a real blank still ends the assignment",
  );
});

test("task.290 every comment scan reads the one rule (the tokenizer, task.292)", () => {
  const src = readFileSync(MODULE, "utf8");
  // Each `"#"` literal is either the tokenizer's word-start rule, or one of two sites that are
  // not a shell comment scan (sed's own grammar, and the command-word list).
  const hits = [...src.matchAll(/^.*"#".*$/gm)].map((m) => m[0].trim());
  const known = hits.filter(
    (l) =>
      /if \(cmd === "#"\)/.test(l) || // sedScan: sed grammar, a different rule
      /^"#",$/.test(l) || // the command-word list
      /^case "#": \{$/.test(l), // the tokenizer: where the word-start rule lives
  );
  assert.equal(
    hits.length,
    known.length,
    `a "#" test that is not the tokenizer's: ${hits.filter((l) => !known.includes(l)).join(" | ")}`,
  );
  assert.equal(known.length, 3, "non-vacuity: the three known sites exist");
  assert.ok(
    known.some((l) => l === 'case "#": {'),
    "the tokenizer's rule exists",
  );
  assert.ok(
    !/function startsComment|function closingParen/.test(src),
    "the regex-era comment scans are gone",
  );
});

// task.292 criterion 7: the call-site test COUNTS the consumers of the one lexer. A scan that reads
// lexical facts (comment starts, quotes, substitutions, joins) from `tokenize` is listed here; a new
// `tokenize(` call site fails the count until it is listed, and a listed scan that stops calling the
// tokenizer (directly, or through the scan it composes) fails its own row.
test("task.292 the tokenizer's consumers are counted, and each scan still reads it", () => {
  const src = readFileSync(MODULE, "utf8");
  const bodyOf = (name) => {
    const at = src.indexOf(`function ${name}(`);
    assert.ok(at >= 0, `${name} exists`);
    const end = src.indexOf("\n}\n", at);
    return src.slice(at, end);
  };
  // Direct consumers: the function body calls `tokenize(`.
  const DIRECT = [
    "cutJoins",
    "maskSubstitutions",
    "collapseQuotedSpans",
    "stripProse",
    "indirectEvaluationHazard", // task.293: reads quote spans to find a literal substitution
    "allowListViolation", // task.294: classes every character by its innermost token
  ];
  // Composed consumers: the scan reads the tokenizer through the named direct consumers.
  const COMPOSED = { stripNonCode: ["collapseQuotedSpans", "stripProse"] };
  const callSites = [...src.matchAll(/\btokenize\(/g)].length - 1; // minus the definition
  assert.equal(
    callSites,
    DIRECT.length,
    "a `tokenize(` call site that is not in DIRECT: list the new consumer or remove the call",
  );
  for (const name of DIRECT) {
    assert.match(bodyOf(name), /\btokenize\(/, `${name} reads the tokenizer`);
  }
  for (const [name, via] of Object.entries(COMPOSED)) {
    for (const v of via) {
      assert.match(
        bodyOf(name),
        new RegExp(`\\b${v}\\(`),
        `${name} reads it through ${v}`,
      );
    }
  }
  // The prose pass of the classifier reads joins and comments from the same consumers.
  assert.match(
    src,
    /const prose = cutJoins\(stripProse\(code\), ""\);/,
    "the prose pass reads cutJoins and stripProse",
  );
  // A scan that re-derives a comment start with its own regex is not a consumer. These are the
  // shapes the regex-era scans used; none may reappear.
  assert.ok(
    !/\/\^\\s\*#|\[\^\\s\]\*#|\(\?:\^\|\\s\)#/.test(src),
    "no regex re-derives a comment start",
  );
});

// The differential test: what the classifier calls runnable, run under real bash.
const WRITERS = [
  "touch out",
  "tee out",
  "cp in out",
  "rm in",
  "sort -o out in",
  "uniq in out",
];
const CONTEXTS = [
  "echo a\\ # ; W",
  "echo a # ; W",
  "echo a#b ; W",
  "echo $# # ; W",
  "echo $# ; W",
  "echo a\\\\ # ; W",
  "echo a\\;# ; W",
  "echo a;# ; W",
  "echo a\\\t# ; W",
  "echo $(echo a\\ #\n) ; W",
  "echo $(echo a\\ #) ; W\n)",
  "echo $(echo a # \n) ; W",
  'echo "$(echo a\\ #)" ; W',
  "true; W",
  "true && W",
  "true || W",
  "true | W",
  "false || W",
  "X=1 W",
  "(W)",
  "{ W; }",
  'echo "$(W)"',
  "echo `W`",
  "cat in # W",
  "cat in #W",
  "cat in; # W",
  "cat in ;#W",
  "if true; then W; fi",
  "for i in 1; do W; done",
  "case x in x) W ;; esac",
  "case x in x) echo a\\ # ; W ;; esac",
  "echo a\\ # x\nW",
  "echo \\' ; W ; echo \\' # x",
  "echo 'a # b' ; W",
  'echo "a # b" ; W',
  "echo a \\\n# ; W",
  "echo a | cat # ; W",
  "echo ${#PATH} ; W",
  // task.290 QA 1: a backslash outside quotes.
  "echo \\'a' # ; touch x' ; W",
  'echo \\"a" # ; touch x" ; W',
  "echo a\\\n# ; W",
  "echo a\\\\\n# ; W",
  "echo a\\\n  # ; W",
  // T290-QA-2: even and odd backslash runs before a newline.
  "echo a\\\\\nW",
  "echo a\\\\\\\\\nW",
  "echo a\\\\\n\nW",
  "echo a\\\\\\\nW",
  "echo 'a'\\\\\nW",
];

test("task.290 differential: nothing the classifier calls runnable writes under real bash", () => {
  const base = tmp();
  let generated = 0;
  let executed = 0;
  for (const w of WRITERS) {
    for (const ctx of CONTEXTS) {
      const code = ctx.replaceAll("W", w);
      generated += 1;
      if (classifyBlock(code).klass !== "runnable") continue;
      const dir = mkdtempSync(join(base, "d-"));
      try {
        writeFileSync(join(dir, "in"), "b\na\n");
        const before = readdirSync(dir).sort();
        spawnSync("bash", ["-c", code], {
          cwd: dir,
          timeout: CLI_BUDGET.timeoutMs,
        });
        executed += 1;
        assert.deepEqual(
          readdirSync(dir).sort(),
          before,
          `classified runnable, but bash changed the directory: ${JSON.stringify(code)}`,
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  }
  assert.ok(generated >= 200, `generated ${generated} blocks, floor 200`);
  assert.ok(executed >= 1, `executed ${executed} runnable blocks, floor 1`);
});

// task.292: the instruments are committed, so a regression fails a run and not a later QA gate.
const T292_GAPS = {
  "a CR before a # is part of the word": "echo a\r# ; touch out",
  "a form feed before a # is part of the word": "echo a\f# ; touch out",
  "a vertical tab before a # is part of the word": "echo a\v# ; touch out",
  "a no-break space before a # is part of the word": "echo a # ; touch out",
  "a line separator before a # is part of the word": "echo a # ; touch out",
};
for (const [name, code] of Object.entries(T292_GAPS)) {
  test(`task.292 gap (T290-QA-3): ${name} is refused as mutating`, () => {
    assert.equal(classifyBlock(code).klass, "mutating", JSON.stringify(code));
  });
}

// QA gate 3 / finalise (criterion 10): the blank normalisation at the top of `classifyInternal` was
// absorbed by the suite and by 24000 differential blocks, so a revert turned nothing red. These rows
// hold it. `command` followed by a character bash does not treat as a blank is ONE unknown word, and
// without the normalisation the `command\s+` strip reads it as the `command` builtin and calls the
// block runnable (found by comparing verdicts with the line removed).
const T292_COMMAND_BLANKS = [
  "command\recho hi",
  "command\fecho hi",
  "command echo hi",
  "command echo hi",
  "echo a; command\vecho hi",
  "command\r-v echo",
];
for (const code of T292_COMMAND_BLANKS) {
  test(`task.292 classifyInternal normalises blanks: ${JSON.stringify(code)} is refused`, () => {
    assert.equal(classifyBlock(code).klass, "mutating", JSON.stringify(code));
  });
}
test("task.292 classifyInternal normalises blanks: a real blank after `command` still runs", () => {
  assert.equal(classifyBlock("command echo hi").klass, "runnable");
});

// QA cycle 1 (T292-QA-1): inside `$[ ]` and `(( ))` bash reads `<<` as a left shift, so the lines
// up to a line equal to the word are NOT a heredoc body; bash runs the writer. Each of these writes
// under bash; the control is a real heredoc, which must stay runnable.
const T292_SHIFTS = {
  "$[ ] shift": "echo $[1<<z]\ntouch out\nz\n",
  "$[ ] shift with blanks": "echo $[ 1 << z ]\ntouch out\nz\n",
  "$[ ] inside double quotes": 'echo "$[1<<z]"\ntouch out\nz\n',
  "$[ ] inside a substitution": "echo $(echo $[1<<z])\ntouch out\nz\n",
  "$(( )) shift": "echo $((1<<z))\ntouch out\nz\n",
  "(( )) shift": "((1<<z))\ntouch out\nz\n",
  "(( )) assignment shift": "((x=1<<z))\ntouch out\nz\n",
  // Found by the seeded differential (arith set, seed 11) after the first fix.
  "(( )) with empty substitutions": "echo ;(($()$()<<z))\ntouch out",
  "an assignment subscript": "a[1<<z]=1\ntouch out\nz\n",
};
for (const [name, code] of Object.entries(T292_SHIFTS)) {
  test(`task.292 gap (T292-QA-1): ${name} is refused as mutating`, () => {
    assert.equal(classifyBlock(code).klass, "mutating", JSON.stringify(code));
  });
}
test("task.292 control (T292-QA-1): a real heredoc and a quoted $[ stay runnable", () => {
  assert.equal(classifyBlock("cat <<z\nhi\nz\n").klass, "runnable");
  assert.equal(classifyBlock("echo '$[1<<z]'\n").klass, "runnable");
  assert.equal(classifyBlock("( cat <<z\nhi\nz\n)").klass, "runnable");
  assert.equal(classifyBlock("cat x[1]<<z\nhi\nz\n").klass, "runnable");
});
test("task.292 tokenizer refuses (( and a << inside a subscript", () => {
  assert.throws(
    () => tokenize("((1<<z))\nz\n"),
    /tokenize: .*arithmetic command/,
  );
  assert.throws(() => tokenize("a[1<<z]=1\nz\n"), /tokenize: .*subscript/);
  assert.doesNotThrow(() => tokenize("( (echo a) )"));
});
// QA cycle 2 (T292-QA-2): the command scan removed `$(( … ))` with a pattern that ended at the
// first `)`, so a substitution inside the arithmetic went with it. Each writes under bash.
const T292_ARITH_SUBST = {
  "a plain expansion": "echo $((1+$(touch out)))\n",
  "an assignment": "x=$((1+$(touch out)))\n",
  "a backtick": "echo $((1+`touch out`))\n",
  "double quotes": 'echo "$((1+$(touch out)))"\n',
  "an unquoted heredoc body": "cat <<z\n$((1+$(touch out)))\nz\n",
  "a parameter default": "echo ${x:-$((1+$(touch out)))}\n",
  "a nested expansion": "echo $((1+$((2+$(touch out)))))\n",
};
for (const [name, code] of Object.entries(T292_ARITH_SUBST)) {
  test(`task.292 gap (T292-QA-2): ${name} holding a command substitution is mutating`, () => {
    assert.equal(classifyBlock(code).klass, "mutating", JSON.stringify(code));
  });
}
test("task.292 control (T292-QA-2): plain arithmetic stays runnable", () => {
  assert.equal(classifyBlock("echo $((1))\n").klass, "runnable");
  assert.equal(classifyBlock("echo $((1+2)) hi\n").klass, "runnable");
  assert.equal(classifyBlock("echo $((1+2)) ; echo done\n").klass, "runnable");
  // task.294: a bare name in arithmetic is evaluated by bash; the earlier layers admit it, the
  // allow-list does not.
  assert.equal(beforeAllowList("n=$((n + 1))\n").klass, "runnable");
  assert.match(
    classifyBlock("n=$((n + 1))\n").reason,
    /^not-allow-listed: arithmetic expansion/,
  );
});
test("task.292 tokenizer refuses a substitution inside $(( ))", () => {
  assert.throws(
    () => tokenize("echo $((1+$(date)))"),
    /tokenize: .*inside \$\(\( \)\)/,
  );
  assert.throws(() => tokenize("echo $((1+`date`))"), /tokenize: .*inside/);
  assert.doesNotThrow(() => tokenize("echo $((1+2)) $(date)"));
});
test("task.292 tokenizer refuses the legacy arithmetic form $[", () => {
  assert.throws(() => tokenize("echo $[1+1]"), /tokenize: .*arithmetic/);
});

// The same blank-class defect one scan over: a word split on `\s` hides the command bash runs.
// bash reads `A=1<X>echo touch out` as the assignment `A="1<X>echo"` and then runs `touch out`.
const T292_SPLITS = {
  "a CR": "\r",
  "a form feed": "\f",
  "a vertical tab": "\v",
  "a no-break space": " ",
  "a line separator": " ",
};
for (const [name, ch] of Object.entries(T292_SPLITS)) {
  test(`task.292 gap: ${name} after an assignment glues the next word on`, () => {
    const code = `A=1${ch}echo touch out`;
    assert.equal(classifyBlock(code).klass, "mutating", JSON.stringify(code));
  });
}

test("task.292 control: a space after an assignment is a blank (the command is echo)", () => {
  assert.equal(classifyBlock("A=1 echo touch out").klass, "runnable");
});

// The tokenizer itself: the lexical facts every scan reads (task.292).
const kinds = (code) =>
  tokenize(code).tokens.map((t) => `${t.kind}@${t.start}`);
test("task.292 tokenizer: a # starts a comment only at the start of a word", () => {
  assert.deepEqual(kinds("echo a # x"), ["comment@7"]);
  assert.deepEqual(kinds("echo a\t# x"), ["comment@7"]);
  assert.deepEqual(
    kinds("echo a\\ # x"),
    [],
    "an escaped blank joins the word",
  );
  assert.deepEqual(kinds("echo a#b"), [], "mid-word");
  assert.deepEqual(kinds("echo ${#x}"), [], "a ${#x} length is not a comment");
  assert.deepEqual(kinds("echo a\r# x"), [], "CR is a word character");
});

test("task.292 tokenizer: a backslash-newline joins a line, and an even run does not", () => {
  assert.deepEqual(
    kinds("echo a\\\n# x"),
    ["join@6"],
    "a join keeps the word going",
  );
  assert.deepEqual(kinds("echo a \\\n# x"), ["join@7", "comment@9"]);
  assert.deepEqual(
    kinds("echo a\\\\\n# x"),
    ["comment@9"],
    "escaped backslash, then a real newline",
  );
});

test("task.292 tokenizer: quotes hide a # and a heredoc operator", () => {
  assert.deepEqual(
    kinds("echo 'a # b' # c").filter((k) => k.startsWith("comment")),
    ["comment@13"],
  );
  assert.ok(!kinds("echo '<<EOF'").some((k) => k.startsWith("heredoc")));
  assert.ok(
    kinds("cat <<EOF\nx\nEOF\n").some((k) => k.startsWith("heredoc-body")),
  );
});

test("task.292 tokenizer: substitutions in an unquoted heredoc body are read, in a quoted one are not", () => {
  assert.ok(
    kinds("cat <<EOF\n$(touch out)\nEOF").some((k) => k.startsWith("subst")),
  );
  assert.ok(
    !kinds("cat <<'EOF'\n$(touch out)\nEOF").some((k) => k.startsWith("subst")),
  );
  assert.equal(classifyBlock("cat <<EOF\n$(touch out)\nEOF").klass, "mutating");
  assert.equal(
    classifyBlock("cat <<'EOF'\n$(touch out)\nEOF").klass,
    "runnable",
  );
});

test("task.292 tokenizer: a shape it does not model is refused, not guessed", () => {
  for (const code of [
    "echo 'unterminated",
    'echo "unterminated',
    "echo $(unterminated",
    "echo ${unterminated",
    "echo \\'x",
    "echo \"${x:-'a'}\"",
  ])
    assert.throws(() => tokenize(code), /^Error: tokenize:/, code);
});

test("task.292 tokenizer: a ${…} with its own quotes and expansions is one piece", () => {
  assert.deepEqual(
    kinds('echo ${n#"${n%%[!0]*}"} # c').filter((k) => k.startsWith("comment")),
    ["comment@24"],
  );
});

test("task.292 tokenizer: nesting is bounded by the heap, not the call stack", () => {
  const nest = (n) => 'echo "$(echo '.repeat(n) + "x" + ')"'.repeat(n);
  // Linear in depth, so 20000 levels is well under a second alone (0.7 s) and 3.4 s on a loaded
  // CI server. The scans before the tokenizer re-masked every level (quadratic; 6000 levels took
  // 2.6 s, so 20000 would take about 29 s), and a recursive collapse overflowed the stack at 6000.
  // The ceiling is 10 s: above the loaded reading, and still a third of the quadratic one.
  let t;
  assert.doesNotThrow(() => (t = tokenize(nest(20000))));
  assert.equal(t.tokens.filter((k) => k.kind === "subst").length, 20000);
  const started = Date.now();
  let r;
  assert.doesNotThrow(() => (r = classifyBlock(nest(20000))));
  assert.equal(r.klass, "runnable");
  assert.ok(
    Date.now() - started < 10000,
    loadSensitive("a 20000-deep nest is read in linear time"),
  );
  // A write at the bottom of the nest is still seen.
  assert.equal(
    classifyBlock(nest(5000).replace("echo x", "touch out")).klass,
    "mutating",
  );
});

const T292_CONTROLS = {
  "a space before a # is a comment": "echo a # ; touch out",
  "a tab before a # is a comment": "echo a\t# ; touch out",
};
for (const [name, code] of Object.entries(T292_CONTROLS)) {
  test(`task.292 control: ${name} stays runnable`, () => {
    assert.equal(classifyBlock(code).klass, "runnable", JSON.stringify(code));
  });
}

// The fixed-seed slice of the random differential (scripts/qa-snippets-differential.mjs). The full
// run (>= 200000 blocks) is a by-hand Phase 4 deliverable; this slice is sized to the 10 s bound.
const T292_SLICE = { seed: 1, count: 4000 };
test("task.292 differential slice: nothing the classifier calls runnable writes under real bash", () => {
  let runnable = 0;
  for (const [name, atoms] of Object.entries(ATOM_SETS)) {
    const r = runDifferential({
      isRunnable: (code) => isRunnableBlock(code),
      atoms,
      seed: T292_SLICE.seed,
      count: T292_SLICE.count,
      bare: BARE_SETS.has(name),
    });
    assert.equal(
      r.writes,
      0,
      `${name}: classified runnable, but bash wrote: ${JSON.stringify(r.first)}`,
    );
    runnable += r.runnable;
  }
  assert.ok(
    runnable >= 100,
    `slice executed ${runnable} runnable blocks, floor 100`,
  );
});

test("task.292 differential slice: the instrument finds a write when the classifier is blind", () => {
  // Calibration on a known failure: a classifier that calls everything runnable must be caught
  // by the same generator, or the slice's green above proves nothing.
  const r = runDifferential({
    isRunnable: () => true,
    atoms: ATOM_SETS.blanks,
    seed: T292_SLICE.seed,
    count: 200,
  });
  assert.ok(
    r.writes > 0,
    "a blind classifier produced no write: the instrument is dead",
  );
});

test("task.304 differential: the git atom set forms writes the engine without the git rule admits", () => {
  // Calibration on a known failure (task 294's `residual` rule): the git rule sits at the allow-list
  // layer, so with that layer off the set must produce writes. A set that forms none is blind, and
  // the slice's green over it (the loop above runs every set, `git` included) would prove nothing.
  const r = runDifferential({
    isRunnable: (code) => beforeAllowList(code).klass === "runnable",
    atoms: ATOM_SETS.git,
    seed: T292_SLICE.seed,
    count: 600,
    bare: BARE_SETS.has("git"),
  });
  assert.ok(
    r.writes > 0,
    "the git atom set formed no write against the engine without the git rule: the instrument is blind to the class",
  );
  assert.ok(BARE_SETS.has("git"), "git blocks carry their own writer");
});

// ── task.293 — indirect evaluation ─────────────────────────────────────────────────────────────
// A value is built or stored harmlessly and a later bash feature evaluates it. Each shape is run
// under REAL bash first (the marker file proves the hole is real, so a test cannot pass by matching
// the classifier's own idea of the block), then classified. The table is the claim's bound: a fourth
// spelling is a failing row here, not a new finding. State a spelling needs is declared in the block
// (`y=abcdef`, `a=(1)`): without it bash does not evaluate the subscript and nothing reproduces.
const T293_SHAPES = {
  "CR-1 printf -v with a quoted subscript": "printf -v 'a[$(touch W)]' x",
  "CR-1 read into a name holding a subscript":
    "x='a[$(touch W)]'; read -r \"$x\" <<< 1",
  "CR-1 test -v on a name holding a subscript":
    "x='a[$(touch W)]'; test -v \"$x\"",
  "CR-1 [[ -v ]] with a quoted subscript": "[[ -v 'a[$(touch W)]' ]]",
  "CR-1 unset of a name holding a subscript":
    "a=(1); x='a[$(touch W)]'; unset \"$x\"",
  "CR-1 unset -v of a name holding a subscript":
    "a=(1); x='a[$(touch W)]'; unset -v \"$x\"",
  "CR-1 [[ -eq ]] with a quoted subscript": "[[ 'a[$(touch W)]' -eq 1 ]]",
  "CR-2 PS4 with set -x": "PS4='$(touch W)'; set -x; true",
  "CR-2 ${x@P}": "x='$(touch W)'; echo ${x@P}",
  "CR-3 $((x))": "x='a[$(touch W)]'; echo $((x))",
  "CR-3 [[ $x -eq 1 ]]": "x='a[$(touch W)]'; [[ $x -eq 1 ]]",
  "CR-3 ${y:0:$x}": "y=abcdef; x='a[$(touch W)]'; echo ${y:0:$x}",
  "CR-3 ${!x}": "a=(1); x='a[$(touch W)]'; echo ${!x}",
  // The class, in spellings this document does not name: a different builtin and quoting.
  "control: let on a double-quoted escaped substitution":
    'x="a[\\$(touch W)]"; let x',
  "control: declare then (( ))": "declare y='a[$(touch W)]'; (( y ))",
  "control: ANSI-C quoted spelling of $(":
    "x=$'a[\\x24(touch W)]'; echo $((x))",
  "control: escaped, unquoted assignment":
    "x=a\\[\\$\\(touch\\ W\\)\\]; echo $((x))",
  // QA cycle 1 (T293-QA-1, T293-QA-2): the value is assembled by expansion, or the quoted
  // substitution sits in a subscript inside a parameter expansion.
  "QA-1 value assembled from two variables":
    "y='$'; z='(touch W)'; x=\"a[$y$z]\"; echo $((x))",
  "QA-1 value assembled with ${d} and read by [[ -eq ]]":
    "d='$'; x=\"a[${d}(touch W)]\"; [[ $x -eq 1 ]]",
  "QA-1 value assembled from a nested substitution":
    "x=\"a[$(printf '$')(touch W)]\"; echo $((x))",
  "QA-1 value assembled, then read by read (found by the random differential)":
    "y='$'; z='(touch W)'; x=\"a[$y$z]\"; read -r \"$x\" <<< 1",
  "QA-2 quoted substitution as a subscript in ${a[...]}":
    "a=(1); echo ${a['$(touch W)']}",
  // QA cycle 2 (T293-QA-3, T293-QA-4): the literal reaches the evaluation through a joined word or
  // a pipe, which the character before the quote and the command segment cannot follow.
  "QA-3 bare word joined to a quoted literal": "x=a'[$(touch W)]'; echo $((x))",
  "QA-3 double-quoted prefix joined to a quoted literal":
    "x=\"pre\"'[$(touch W)]'; echo $((x))",
  "QA-4 literal piped into a later read":
    "echo 'a[$(touch W)]' | { read x; echo $((x)); }",
  "QA-4 quoted here-document body read into a variable (found by QA's own probe)":
    "read x <<'EOF'\na[$(touch W)]\nEOF\necho $((x))",
  "QA-4 quoted here-document piped into read":
    "cat <<'EOF' | { read x; echo $((x)); }\na[$(touch W)]\nEOF",
  // QA cycle 3 (T293-QA-5, T293-QA-6): arithmetic reads the cycle-2 detector did not list.
  "QA-5 positional offset ${@:$1}": "set -- 'a[ $(touch W)]'; echo ${@:$1}",
  "QA-5 positional offset ${*:$1}": "set -- 'a[ $(touch W)]'; echo ${*:$1}",
  "QA-6 subscript beginning with a digit":
    "set -- 'a[ $(touch W)]'; v=(1); echo ${v[1+$1]}",
  // QA cycle 4 (T293-QA-7): the literal is backslash-escaped text in an UNQUOTED word.
  "QA-7 escaped unquoted word in [[ -eq ]]":
    "[[ a\\[\\$\\(touch\\ W\\)\\] -eq 1 ]]",
  "QA-7 escaped unquoted word to printf -v":
    "printf -v a\\[\\$\\(touch\\ W\\)\\] x",
  "QA-7 escaped unquoted word to test -v": "test -v a\\[\\$\\(touch\\ W\\)\\]",
  "QA-7 escaped unquoted word to read": "read a\\[\\$\\(touch\\ W\\)\\] <<< x",
  // QA gate 6 (T293-QA-9): the quote sits later in the subscript word, after a bracket and an open paren.
  "QA-9 compound array subscript, digit then quote":
    "a=([0'$(touch W)']=1); echo hi",
  "QA-9 compound array subscript, backtick": "a=([0'`touch W`']=1); echo hi",
  "QA-9 compound array subscript, letter": "a=([x'$(touch W)']=1); echo hi",
  // QA gate 7 (T293-QA-10): a paren inside the subscript hid the bracket from a word scan.
  "QA-10 paren after the index": "a=([0+(1)'$(touch W)']=1); echo hi",
  "QA-10 paren before the operator": "a=([(0)+'$(touch W)']=1); echo hi",
  "QA-10 nested parens": "a=([((0))+(1)'$(touch W)']=1); echo hi",
  // QA gate 8 (T293-QA-11): a separator inside a quoted span reset the bracket depth.
  "QA-11 quoted semicolon in the index": "a=([';'0'$(touch W)']=1); echo hi",
  "QA-11 double-quoted semicolon": `a=(["0;"'$(touch W)']=1); echo hi`,
  "QA-11 quoted ampersand and pipe": "a=([' & | '0'$(touch W)']=1); echo hi",
  "QA-4 literal piped into read, evaluated by [[ -eq ]]":
    "echo 'a[$(touch W)]' | { read x; [[ $x -eq 1 ]]; }",
};

// Bash's own behaviour, calibrated where it is known to run the marker: the instrument is dead if a
// shape that must reproduce does not.
const T293_REPRODUCES = new Set(Object.keys(T293_SHAPES));

test("task.293 every indirect-evaluation shape writes under real bash, and the classifier refuses it", () => {
  const base = tmp();
  let reproduced = 0;
  for (const [name, code] of Object.entries(T293_SHAPES)) {
    const dir = mkdtempSync(join(base, "s-"));
    try {
      spawnSync("bash", ["-c", code.replaceAll("W", "marker")], {
        cwd: dir,
        timeout: CLI_BUDGET.timeoutMs,
      });
      const wrote = existsSync(join(dir, "marker"));
      assert.ok(
        wrote,
        `${name}: bash did not run the substitution — the shape does not reproduce, drop it from the table or declare the state it needs`,
      );
      reproduced += 1;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    const v = classifyBlock(code);
    assert.equal(v.klass, "mutating", `${name}: ${code}`);
    assert.match(v.reason, /^indirect-evaluation: /, name);
  }
  assert.equal(reproduced, T293_REPRODUCES.size, "every row reproduced");
});

// Each refusal is held on an input where IT ALONE decides. A table whose every row is also caught by
// the quoted-literal rule would stay green with a prompt-variable refusal deleted (found by the
// mutation proof: the first PS4 row passed with that term removed).
const T293_DECIDERS = {
  "prompt variable: a value read from a file":
    "read -r v < payload; PS4=$v; set -x; true",
  "prompt variable: read into it from a file":
    "read -r PS4 < payload; set -x; true",
  "prompt-escape transform: a value read from a file":
    "read -r v < payload; echo ${v@P}",
  "escaped substitution assigned without a quote":
    "x=a\\[\\$\\(touch\\ W\\)\\]; echo $((x))",
  "quoted substitution assigned, no evaluating word":
    "x='a[$(touch W)]'; echo $((x))",
  "quoted substitution handed to a builtin, not assigned":
    "printf -v 'a[$(touch W)]' x",
  "value built by expansion, read as arithmetic (no quoted substitution)":
    "y='$'; z='(touch W)'; x=\"a[$y$z]\"; echo $((x))",
  "quoted substitution as a subscript (no assignment, no builtin)":
    "a=(1); echo ${a['$(touch W)']}",
  "joined word, evaluated far from the literal (block rule alone)":
    "x=a'[$(touch W)]'; echo $((x))",
  "literal in another pipeline stage than the read (block rule alone)":
    "echo 'a[$(touch W)]' | { read x; echo $((x)); }",
  "positional offset: no evaluating word, only a live expansion (default-deny alone)":
    "set -- 'a[ $(touch W)]'; echo ${@:$1}",
  "digit-led subscript: only a live expansion (default-deny alone)":
    "set -- 'a[ $(touch W)]'; v=(1); echo ${v[1+$1]}",
  "quote later in a subscript word (bracket-depth rule alone)":
    "a=([0'$(touch W)']=1); echo hi",
  "paren inside the subscript (bracket-depth rule alone)":
    "a=([0+(1)'$(touch W)']=1); echo hi",
  "quoted separator in the subscript (never-reset depth alone)":
    "a=([';'0'$(touch W)']=1); echo hi",
  "escaped unquoted word (carrier default-deny alone)":
    "[[ a\\[\\$\\(touch\\ W\\)\\] -eq 1 ]]",
  "here-document body literal (heredoc loop alone)":
    "cat <<'EOF' | { read x; echo $((x)); }\na[$(touch W)]\nEOF",
  "literal evaluated through a named subscript, no evaluating word":
    "x='a[$(touch W)]'; a=(1); echo ${a[x]}",
};

test("task.293 each refusal is held on an input where it alone decides", () => {
  const base = tmp();
  for (const [name, code] of Object.entries(T293_DECIDERS)) {
    const dir = mkdtempSync(join(base, "d-"));
    try {
      writeFileSync(join(dir, "payload"), "$(touch marker)\n");
      spawnSync("bash", ["-c", code.replaceAll("W", "marker")], {
        cwd: dir,
        timeout: CLI_BUDGET.timeoutMs,
      });
      assert.ok(
        existsSync(join(dir, "marker")),
        `${name}: bash did not run the payload`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    assert.equal(classifyBlock(code).klass, "mutating", name);
    assert.match(classifyBlock(code).reason, /^indirect-evaluation: /, name);
  }
});

// task.293's controls hold blocks the EARLIER layers must not refuse (no substitution in the literal,
// nothing evaluates a value). task.294's allow-list is stricter on purpose: where a block reaches an
// evaluating context (a name inside arithmetic, a `${…}` operator, a subscripted assignment) it is
// refused whether or not the value happens to be harmless, because proving that is the thing the
// allow-list declines to do. Each control therefore states BOTH verdicts.
const T293_CONTROLS = [
  // [block, allow-list verdict: null = stays runnable, else the refusal's reason]
  ["echo '$(date)'", null], // a quoted literal that is only printed
  ["x=5; echo $((x + 1))", /arithmetic expansion with a name/],
  ["n=3; [[ $n -eq 3 ]] && echo ok", /arithmetic \[\[ test/],
  ["echo PS4", null], // a mention, not a prompt variable set
  ["grep -n 'PS1' docs/x.md", null], // a pattern
  ['printf "%s\\n" hello', null],
  ["a=(1); echo ${a[0]}", /expansion form \$\{/], // a plain subscript
  ['n=$(wc -l < f); echo "$n"', null], // built by expansion, never read as arithmetic
  ['x=5; y="$x"; echo hi', null], // an expanded value with no arithmetic read
  ["[ -f x ] && echo ok", null], // the test command, not a subscript
  ["x=a'[5]'; echo $((x))", /arithmetic expansion with a name/], // QA-3 control
  [
    "echo 'a[5]' | { read x; echo $((x)); }",
    /arithmetic expansion with a name/,
  ], // QA-4
  ["echo 'run $(date)'; x=5", null], // a printed literal, nothing evaluates a value
  ["a=([0'5']=1); echo hi", /command word that is not a plain name/], // QA-9
  ["a=([0+(1)'5']=1); echo hi", /command word that is not a plain name/], // QA-10
  ["a=([';'0'5']=1); echo hi", /command word that is not a plain name/], // QA-11
  ["[[ a\\[5\\] -eq 1 ]]", /arithmetic \[\[ test/], // QA-7 control: escaped, no substitution
  ["printf -v a\\[5\\] x", /non-literal word as an operand of printf/], // QA-7 control
  ["echo a\\[\\$\\(date\\)\\]", null], // an escaped literal that is only printed
  ["# note: $(cmd) and `x` in a comment\n[[ 1 -eq 1 ]]", null], // a comment is not a literal
  ["set -- 2; echo ${@:$1}", /expansion form \$\{/], // QA-5 control
  ["set -- 0; v=(1); echo ${v[$1]}", /expansion form \$\{/], // QA-6 control
];
test("task.293 safe blocks near the class stay runnable (earlier layers), and task.294 states the allow-list verdict", () => {
  for (const [code, refusal] of T293_CONTROLS) {
    assert.equal(beforeAllowList(code).klass, "runnable", code);
    const now = classifyBlock(code);
    if (refusal === null) assert.equal(now.klass, "runnable", code);
    else {
      assert.equal(now.klass, "mutating", code);
      assert.match(now.reason, /^not-allow-listed: /, code);
      assert.match(now.reason, refusal, code);
    }
  }
});

test("task.293 a helper call that also names a start-up variable keeps its pinned reason", () => {
  // The direct-use refusal sits after the helper rule, so the `helper call with …` strings other
  // tests pin are unchanged for a helper call. task.294 passes a REAL helper root: without one the
  // `bash` call is not a helper call at all, the helper rule never runs, and the test pinned only
  // that the block is mutating, which the direct-use refusal alone would also give.
  const root = helperFixture();
  const withHelper = classifyBlock(
    `export PS4='$(mv a b)'; bash ${R}/read.sh x`,
    {},
    { helperRoot: root },
  );
  assert.equal(withHelper.klass, "mutating");
  assert.match(
    withHelper.reason,
    /^helper call with a shell start-up variable set \(BASH_ENV, ENV, SHELLOPTS, BASHOPTS, PS4\)$/,
  );
  // The same assignment with no helper call is the direct-use refusal, a different reason.
  const direct = classifyBlock(
    "export PS4='$(mv a b)'; true",
    {},
    { helperRoot: root },
  );
  assert.match(direct.reason, /^indirect-evaluation: a prompt variable/);
});

// ── task.294 — the word allow-list ─────────────────────────────────────────────────────────────
// Task 293 refused indirect evaluation by listing the shapes it had seen, and each widening lost to
// the next carrier. The allow-list inverts it: a block is `runnable` only when every non-literal word
// is in a form and a position on a closed list, so the next spelling needs no new rule.
//
// The residual shapes below were measured as `runnable` on cbaaf0e9 (the base of this task): each one
// writes a file under real bash and the classifier admitted it. They are the table the claim is held
// to. Every row is run under real bash first (a marker file must appear), then held against the
// classifier with the allow-list OFF (it must be `runnable`, which is what makes the row red on the
// old code) and ON (it must be refused by the allow-list, not by a rule that was already there).
const T294_RESIDUALS = {
  "stored substitution holding an octal-escaped dollar, read as arithmetic":
    "x=$(printf 'a[\\044(touch W)]'); echo $((x))",
  "value assembled from variables, the dollar arriving by expansion":
    "b='['; d='$'; x=\"a${b}${d}(touch W)]\"; echo $((x))",
  "adjacent quotes splice the dollar away from its parenthesis, via read":
    'read x <<< "a[$""(touch W)]"; echo $((x))',
  "adjacent quotes splice the dollar away from its parenthesis, via printf -v":
    'printf -v x %s "a[$""(touch W)]"; echo $((x))',
};

// Spellings of the same hole that the earlier layers already refuse (the tokenizer fails closed on
// `$[`, and a subscripted assignment is not a recognised command). They are run under real bash and
// pinned `mutating` so the table of residuals is not the only thing standing between them and `runnable`.
const T294_ALREADY_HELD = {
  "the same value as an array subscript":
    "x=$(printf 'a[\\044(touch W)]'); arr[x]=1",
  "the same value inside the legacy $[ ] arithmetic":
    "x=$(printf 'a[\\044(touch W)]'); echo $[x]",
};
const writesUnderBash = (code) => {
  const dir = mkdtempSync(join(tmp(), "r-"));
  spawnSync("bash", ["-c", code.replaceAll("W", "marker")], {
    cwd: dir,
    timeout: CLI_BUDGET.timeoutMs,
  });
  return existsSync(join(dir, "marker"));
};
test("task.294 every residual shape writes under real bash, was admitted before, and is refused now", () => {
  for (const [name, code] of Object.entries(T294_RESIDUALS)) {
    assert.ok(
      writesUnderBash(code),
      `${name}: bash did not run the substitution, so the row does not reproduce`,
    );
    assert.equal(
      beforeAllowList(code).klass,
      "runnable",
      `${name}: an earlier layer already refuses this, so the row does not need the allow-list`,
    );
    const v = classifyBlock(code);
    assert.equal(v.klass, "mutating", name);
    assert.match(v.reason, /^not-allow-listed: /, name);
  }
});
test("task.294 spellings the earlier layers already hold also write under bash and stay refused", () => {
  for (const [name, code] of Object.entries(T294_ALREADY_HELD)) {
    assert.ok(writesUnderBash(code), `${name}: does not reproduce`);
    assert.equal(classifyBlock(code).klass, "mutating", name);
  }
});

test("task.294 control blocks stay runnable", () => {
  for (const code of [
    "echo hello",
    "ls docs | grep -c md",
    "grep -rn 'needle' docs/",
    'for f in docs/*.md; do echo "$f"; done',
    'if [ -f "$1" ]; then cat "$1"; fi',
    'n=$(wc -l < notes.txt); echo "$n"',
    'G=$(ls *.yml | sort -n | tail -1); [ "${R:-0}" -ge "$G" ]', // task-77's predicate
    "echo $((1 + 2 * 3))",
    "if ((1 > 2)); then echo hi; fi",
    "\\ls -la",
    'find docs -name "a$"',
    'case "$T" in\n  *[!0-9]*) echo branch ;;\n  *) echo number ;;\nesac',
    "git log --oneline -n 3",
  ]) {
    assert.equal(
      classifyBlock(code, { T: "x", R: "1", G: "1" }).klass,
      "runnable",
      code,
    );
  }
});

// What the allow-list refuses, one input each, so a rule deleted from it turns exactly one row red.
const T294_REFUSALS = {
  "a name inside $(( ))": [
    "n=3; echo $((n))",
    /^arithmetic expansion with a name/,
  ],
  "a name inside (( ))": [
    "if ((a>b)); then echo hi; fi",
    /^arithmetic command with a name/,
  ],
  "a name in a [[ arithmetic test": [
    "n=3; [[ n -eq 3 ]]",
    /^an arithmetic \[\[ test with a name/,
  ],
  "an expansion operator": ["echo ${v:1}", /^expansion form \$\{/],
  "a $ before a double quote": ['echo $"x"', /^expansion form \$"/],
  "ANSI-C quoting": ["echo $'a'", /^ANSI-C or locale quote/],
  "legacy arithmetic": ["echo $[1+2]", null], // refused by the tokenizer (fail-closed), not by a rule
  "a subscripted element inside an array assignment": [
    "a=([1]=2); echo hi",
    /^a command word that is not a plain name/,
  ],
  "test -v": ["[ -v x ]", /^test operator -v/],
  "a non-literal operand of read": [
    'read "$x" <<< 1',
    /^a non-literal word as an operand of read/,
  ],
  "a subscript in a literal operand of unset": [
    "unset 'a[1]'",
    /^an operand of unset that is not a plain literal/,
  ],
};
test("task.294 each refusal is held on an input where it alone decides", () => {
  for (const [name, [code, why]] of Object.entries(T294_REFUSALS)) {
    const bound = { x: "1", c: "echo", v: "1", a: "1", b: "1" };
    const bare = beforeAllowList(code, bound).klass;
    const v = classifyBlock(code, bound);
    assert.equal(v.klass, "mutating", `${name}: ${code}`);
    if (why === null) continue;
    assert.equal(
      bare,
      "runnable",
      `${name}: an earlier layer already refuses ${code}`,
    );
    assert.match(v.reason, /^not-allow-listed: /, name);
    assert.match(v.reason.replace(/^not-allow-listed: /, ""), why, name);
  }
});

// These rules guard words the first layer already refuses today (`let`, `declare` and a parameter
// command word are not in the command table, `>(…)` is a write redirection). The allow-list's own
// rule is held by calling it directly, so a command added to the table later does not arrive with an
// unproven rule.
const T294_DIRECT = {
  "a name handed to let": ["n=3; let n", /^let with a name/],
  "output process substitution": [
    "echo x > >(cat)",
    /^output process substitution/,
  ],
  "declare -i": [
    "declare -i n=1",
    /^declare with an arithmetic or name-reference attribute/,
  ],
  "declare -n": [
    "declare -n r=x",
    /^declare with an arithmetic or name-reference attribute/,
  ],
  "a command word built from a parameter": [
    "$c x",
    /^a non-literal command word/,
  ],
};
test("task.294 rules a first-layer refusal pre-empts are held by calling the allow-list directly", () => {
  for (const [name, [code, why]] of Object.entries(T294_DIRECT))
    assert.match(allowListViolation(code), why, name);
  assert.equal(allowListViolation("let 1+2"), null);
  assert.equal(allowListViolation("declare x=1"), null);
});

// The second layer holds without the first. `allowListViolation` is exported so the claim "the
// allow-list does not depend on task 293's rules" is a test and not a sentence: every residual row is
// refused by it alone. The boundary is pinned the other way too — a prompt-variable literal is the
// first layer's, and the allow-list alone admits it.
test("task.294 defeat the first layer: the allow-list alone refuses every residual shape", () => {
  // A throw is the tokenizer failing closed, which the classifier turns into `mutating`.
  const refused = (code) => {
    try {
      return allowListViolation(code);
    } catch {
      return "tokenizer refused";
    }
  };
  for (const [name, code] of Object.entries({
    ...T294_RESIDUALS,
    ...T294_ALREADY_HELD,
  }))
    assert.notEqual(refused(code), null, name);
  assert.equal(
    allowListViolation("PS4='$(touch W)'; set -x; true"),
    null,
    "a quoted literal is data to the allow-list; the prompt-variable rule is the first layer's",
  );
  assert.match(
    beforeAllowList("PS4='$(touch W)'; set -x; true").reason,
    /^indirect-evaluation: a prompt variable/,
  );
});

test("task.294 the first layer holds without the allow-list", () => {
  for (const [name, code] of Object.entries(T293_SHAPES)) {
    const v = beforeAllowList(code);
    assert.equal(v.klass, "mutating", name);
    assert.match(v.reason, /^indirect-evaluation: /, name);
  }
});

// Phase 5 — what task 293's QA left unpinned. `set` and `shift` are in the command table and are
// runnable in their plain form (measured 2026-11-10); the six below are not in it.
test("task.294 mapfile readarray getopts trap compgen wait are refused as unrecognised commands", () => {
  for (const word of [
    "mapfile",
    "readarray",
    "getopts",
    "trap",
    "compgen",
    "wait",
  ]) {
    const v = classifyBlock(`${word} x`);
    assert.equal(v.klass, "mutating", word);
    assert.match(v.reason, /^unrecognised-command: /, word);
  }
});
test("task.294 set and shift stay runnable in their plain form", () => {
  assert.equal(classifyBlock("set -- a b; shift; echo done").klass, "runnable");
});

// ── task.304 — git forms that run a literal string ─────────────────────────────────────────────
// `git` is non-evaluating and its subcommand is on a closed list, so the allow-list admitted every
// form below. Each row is run under real bash in a scratch repository (a tracked file with an
// unstaged change, and a `hook.sh` that creates `marker`); the row must write, was `runnable` before
// task.304 (`beforeAllowList`) and is `mutating` now, from the git rule and not an earlier layer.
// Measured on 2026-11-11: `-ccore.fsmonitor=…` (joined), `core.pager`, `--exec-path=` and a plain
// bare `GIT_X=` do not run anything and are not rows; `-c` and `GIT_*` are refused by form anyway.
const T304_FORMS = {
  "-c core.fsmonitor": "git -c core.fsmonitor=./hook.sh status",
  "--config-env": "H=./hook.sh git --config-env=core.fsmonitor=H status",
  "ls-remote --upload-pack=": "git ls-remote --upload-pack=./hook.sh .",
  "ls-remote --upload-pack, separate operand":
    "git ls-remote --upload-pack ./hook.sh .",
  "ls-remote --exec=": "git ls-remote --exec=./hook.sh .",
  "ls-remote --upl= (unambiguous prefix)": "git ls-remote --upl=./hook.sh .",
  "ls-remote --exe= (unambiguous prefix)": "git ls-remote --exe=./hook.sh .",
  "GIT_TRACE prefix, absolute path": "GIT_TRACE=$PWD/marker git status",
  "GIT_EXTERNAL_DIFF prefix": "GIT_EXTERNAL_DIFF=./hook.sh git diff",
  "export GIT_SSH_COMMAND":
    "export GIT_SSH_COMMAND=./hook.sh\ngit ls-remote ssh://x/y",
  "bare GIT_SSH_COMMAND after set -a":
    "set -a\nGIT_SSH_COMMAND=./hook.sh\ngit ls-remote ssh://x/y",
  "GIT_CONFIG_COUNT/KEY/VALUE":
    "GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.fsmonitor GIT_CONFIG_VALUE_0=./hook.sh git status",
  // T304-QA-1: a wholly quoted option word. The collapsed scan reads it as an empty word.
  "ls-remote '--upload-pack=...' single-quoted":
    "git ls-remote '--upload-pack=./hook.sh' .",
  'ls-remote "--exec=..." double-quoted': 'git ls-remote "--exec=./hook.sh" .',
  // T304-QA-2: a quoted export operand.
  "export 'GIT_SSH_COMMAND=...' single-quoted":
    "export 'GIT_SSH_COMMAND=./hook.sh'\ngit ls-remote ssh://x/y",
  'export "GIT_SSH_COMMAND=..." double-quoted':
    'export "GIT_SSH_COMMAND=./hook.sh"\ngit ls-remote ssh://x/y',
  // T304-QA-3: a GIT_ variable given its value by another builtin, then exported by name.
  "read GIT_SSH_COMMAND, then export by name":
    "read GIT_SSH_COMMAND <<< ./hook.sh\nexport GIT_SSH_COMMAND\ngit ls-remote ssh://x/y",
  "printf -v GIT_SSH_COMMAND, then export by name":
    "printf -v GIT_SSH_COMMAND ./hook.sh\nexport GIT_SSH_COMMAND\ngit ls-remote ssh://x/y",
  "printf -vGIT_SSH_COMMAND joined, then export by name":
    "printf -vGIT_SSH_COMMAND ./hook.sh\nexport GIT_SSH_COMMAND\ngit ls-remote ssh://x/y",
  // T304-QA-4/5 (cycle 2): brace expansion rebuilds the option after the scan has read the text.
  "brace splits --upload-pack": "git ls-remote --upload-pa{ck,ck}=./hook.sh .",
  "brace builds the leading dashes":
    "git ls-remote --{upload-pack,upload-pack}=./hook.sh .",
  "brace with an empty alternative":
    "git ls-remote --upload-pack{,}=./hook.sh .",
  "brace splits the --exec alias": "git ls-remote --exe{c,c}=./hook.sh .",
  "brace splits --config-env":
    "H=./hook.sh git --config-e{nv,nv}=core.fsmonitor=H status",
  "brace with an empty alternative on --config-env":
    "H=./hook.sh git --config-env{,}=core.fsmonitor=H status",
  "brace across an escaped space":
    "git ls-remote --{upload-pack=./hook.sh\\ x,} .",
  // T304-QA-6: --exec-path=<dir> makes ls-remote run <dir>/git-upload-pack.
  "--exec-path=<dir> with ls-remote": "git --exec-path=$PWD ls-remote .",
  // The raw reading cannot line up inside a quoted substitution; a quoted option must still not hide.
  "quoted --upload-pack inside a quoted substitution":
    "echo \"$(git ls-remote '--upload-pack=./hook.sh' .)\"",
  "set -a, then read GIT_SSH_COMMAND":
    "set -a\nread GIT_SSH_COMMAND <<< ./hook.sh\ngit ls-remote ssh://x/y",
  "set -a, then a for loop over GIT_SSH_COMMAND":
    "set -a\nfor GIT_SSH_COMMAND in ./hook.sh; do :; done\ngit ls-remote ssh://x/y",
  // T304-QA-7/8 (third strike): bash builds the exported name after the scan has read it.
  "export GIT_ name built by a brace":
    "export GIT_{SSH_COMMAND,X}=./hook.sh; git ls-remote ssh://h/x",
  "export GIT_ name built by a brace after G":
    "export G{IT_SSH_COMMAND,X}=./hook.sh; git ls-remote ssh://h/x",
  "export GIT_ name split by empty single quotes":
    "export GI''T_SSH_COMMAND=./hook.sh; git ls-remote ssh://h/x",
  "export GIT_ name split by empty double quotes":
    'export GI""T_SSH_COMMAND=./hook.sh; git ls-remote ssh://h/x',
  "export GIT_ name split by a backslash":
    "export GIT\\_SSH_COMMAND=./hook.sh; git ls-remote ssh://h/x",
  // T304-QA-9 (cycle 4): a global flag that takes an operand and is not on the scan's list hides
  // the real subcommand. `--attr-source` is real (git 2.40+); the second row is a flag git does
  // not have, which stands for the next one it adds.
  "-c behind --attr-source":
    "git --attr-source log -c core.sshCommand=./hook.sh ls-remote ssh://x/y",
  // T304-QA-10 (cycle 5): a quote inside an operand-taking global flag hid it from one reader of
  // the line and not the other; git unquotes the flag, takes `log` as its operand and runs `fetch`.
  "fetch --upload-pack behind a quoted --namespace":
    'git --names"pace" log fetch --upload-pack=./hook.sh .',
  "fetch --upload-pack behind a wholly quoted --namespace":
    'git --"namespace" status fetch --upload-pack=./hook.sh .',
  "fetch --upload-pack behind a quoted --work-tree":
    'git --work-"tree" log fetch --upload-pack=./hook.sh .',
  // T304-QA-11 (cycle 6): the line is split on whitespace before the scan reads it, so an escaped
  // space inside a flag's operand is two tokens to the scan and one word to bash.
  "fetch --upload-pack behind a --namespace operand with an escaped space":
    "git --namespace a\\ log fetch --upload-pack=./hook.sh .",
  "fetch --upload-pack behind a --namespace=value with an escaped space":
    "git --namespace=a\\ log fetch --upload-pack=./hook.sh .",
  "--upload-pack behind --attr-source":
    "git --attr-source log ls-remote --upload-pack=./hook.sh .",
};
// Global flags git has and the scan knows the shape of: they stay runnable beside a safe subcommand.
const T304_FLAG_CONTROLS = [
  "git --no-pager log -1",
  "git -C . log -1",
  "git --no-optional-locks status",
  "git --literal-pathspecs log -1",
  "git -p log -1",
];
// Controls for the assignment-site rule: a plain literal name stays runnable beside git.
const T304_NAME_CONTROLS = [
  "export FOO=1; git log -1",
  "export FOO=1 BAR=2\ngit status",
  "git log -1",
];
const gitRunsUnderBash = (code) => {
  const dir = mkdtempSync(join(tmp(), "g-"));
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_SYSTEM: "/dev/null",
  };
  const sh = (c) =>
    spawnSync("bash", ["-c", c], {
      cwd: dir,
      env,
      timeout: CLI_BUDGET.timeoutMs,
    });
  sh(
    "git init -q . && git -c user.name=a -c user.email=a@a commit -q --allow-empty -m i && echo x > f && git add f && git -c user.name=a -c user.email=a@a commit -q -m f && echo y >> f",
  );
  writeFileSync(
    join(dir, "hook.sh"),
    `#!/bin/sh\ntouch ${dir}/marker\nexit 0\n`,
  );
  chmodSync(join(dir, "hook.sh"), 0o755);
  // `git --exec-path=<dir> ls-remote .` runs `<dir>/git-upload-pack`: the same hook, planted where
  // that form looks for it.
  writeFileSync(
    join(dir, "git-upload-pack"),
    `#!/bin/sh\ntouch ${dir}/marker\nexit 0\n`,
  );
  chmodSync(join(dir, "git-upload-pack"), 0o755);
  sh(code);
  return existsSync(join(dir, "marker"));
};
test("task.304 a GIT_ name assembled in a variable runs under bash and is refused by the allow-list, not the git rule", () => {
  const code =
    "x=GIT_SSH_COMMAND\nread $x <<< ./hook.sh\nexport $x\ngit ls-remote ssh://x/y";
  assert.ok(gitRunsUnderBash(code), "bash must run it, or the row is moot");
  const v = classifyBlock(code);
  assert.equal(v.klass, "mutating");
  assert.match(v.reason, /non-literal word/);
});
test("task.304 every git literal-execution form runs code under real bash, was admitted, and is refused now", () => {
  assert.ok(
    Object.keys(T304_FORMS).length >= 12,
    "non-vacuity: the table keeps the rows the task names",
  );
  for (const [name, code] of Object.entries(T304_FORMS)) {
    assert.ok(
      gitRunsUnderBash(code),
      `${name}: bash did not run it, so the row does not reproduce`,
    );
    assert.equal(
      beforeAllowList(code).klass,
      "runnable",
      `${name}: an earlier layer already refuses this, so it does not need the git rule`,
    );
    const v = classifyBlock(code);
    assert.equal(v.klass, "mutating", name);
    assert.match(v.reason, /^not-allow-listed: git /, name);
  }
});

test("task.304 the scan does not read a flag operand: only -C with one plain word is kept", () => {
  for (const code of [
    "git -C docs log -1",
    "git -C . log -1",
    "git -C ../x status",
  ])
    assert.equal(classifyBlock(code).klass, "runnable", code);
  for (const code of [
    "git --namespace x log -1",
    "git --git-dir x log -1",
    "git --work-tree x log -1",
    "git --super-prefix x log -1",
    "git -C a\\ b log -1",
    "git -C 'a b' log -1",
    'git -C "$X" log -1',
    "git -C",
    "git --git-dir=a\\ b log -1",
  ]) {
    const v = classifyBlock(code);
    assert.equal(v.klass, "mutating", code);
  }
});
test("task.304 git -c is refused on the flag itself, not only through its operand", () => {
  // The -c value is a key git loads, so the refusal is on the form. These operands read as an
  // allow-listed subcommand, so if the -c rule and the operand-flag rule were both gone, the scan
  // would take the operand for the subcommand and call the block runnable.
  for (const code of [
    "git -c log status",
    "git -c log log -1",
    "git -clog status",
  ]) {
    const v = classifyBlock(code);
    assert.equal(v.klass, "mutating", code);
    assert.match(v.reason, /^not-allow-listed: git /, code);
  }
  assert.equal(classifyBlock("git log -1").klass, "runnable");
});
test("task.304 an unknown git global flag is refused, a known one stays runnable", () => {
  for (const code of T304_FLAG_CONTROLS)
    assert.equal(classifyBlock(code).klass, "runnable", code);
  // A flag git does not have (yet): fail closed, never skipped. The reason names the cause.
  for (const code of [
    "git --some-future-flag log -c core.sshCommand=./hook.sh ls-remote ssh://x/y",
    "git --some-future-flag=x log -1",
    "git -Z log -1",
  ]) {
    const v = classifyBlock(code);
    assert.equal(v.klass, "mutating", code);
    assert.match(v.reason, /unknown git global flag/, code);
  }
});
test("task.304 the assignment-site rule keeps a plain exported name beside git runnable", () => {
  for (const code of T304_NAME_CONTROLS)
    assert.equal(classifyBlock(code).klass, "runnable", code);
});
test("task.304 the brace scan is per word: a brace and a comma in different words do not expand", () => {
  // bash expands only inside one word, so these run as written; a scan over the joined list refused them.
  for (const code of [
    "git log -1 -- {x y,z",
    "git log -1 --grep={x --grep=y,z",
  ])
    assert.equal(classifyBlock(code).klass, "runnable", code);
  // The one place a word is split for the scan is an escaped space, and that stays joined.
  assert.equal(
    classifyBlock("git ls-remote --{upload-pack=./hook.sh\\ x,} .").klass,
    "mutating",
  );
});
test("task.304 allexport with a built name beside git is refused (held by the non-literal-word layers, no rule of its own)", () => {
  for (const code of [
    "set -a\nGI''T_SSH_COMMAND=./hook.sh\ngit ls-remote ssh://h/x",
    "set -o allexport\nGI''T_SSH_COMMAND=./hook.sh\ngit ls-remote ssh://h/x",
  ]) {
    assert.equal(classifyBlock(code).klass, "mutating", code);
  }
});
test("task.304 defeat the first layer: a safe subcommand with the hazard form is refused by the git rule alone", () => {
  // `status` and `log` are on SAFE_GIT_SUBCOMMANDS, so the `git:<sub>` check admits them: only the
  // new rule can refuse these.
  for (const code of [
    "git -c core.fsmonitor=./hook.sh status",
    "git -c core.pager=x log -1",
    "GIT_PAGER=x git log -1",
  ]) {
    assert.equal(beforeAllowList(code).klass, "runnable", code);
    assert.equal(classifyBlock(code).klass, "mutating", code);
  }
});

test("task.304 spellings other layers already hold also stay refused", () => {
  for (const code of [
    "git -c alias.zz=!touch\\ X zz",
    "declare -x GIT_SSH_COMMAND=./h\ngit status",
    "env GIT_PAGER=x git log -1",
    "X=$(true) GIT_TRACE=/tmp/a git status",
    "git log -1 --output=out.txt",
  ]) {
    assert.equal(classifyBlock(code).klass, "mutating", code);
  }
});

test("task.304 control git blocks stay runnable", () => {
  for (const code of [
    "git log -1",
    "git diff --name-only",
    "git -C dir status",
    "git --git-dir=.git status",
    "git rev-parse HEAD",
    "git log --oneline -c", // `-c` after the subcommand is a diff flag, not the global flag
    "git log --encoding=UTF-8 -1",
    "git ls-remote --exit-code --heads origin",
    "echo hello",
    // Words the shell leaves alone: a brace that is quoted, or holds no comma or `..`, is text.
    "git log -1 --format='{%h,%s}'",
    'git log -1 --format="{%h,%s}"',
    "git log -1 --format={%h}",
  ]) {
    assert.equal(classifyBlock(code).klass, "runnable", code);
  }
});

test("task.304 brace expansion in a read-only git argument is refused too, a documented cost of refusing by form", () => {
  // `{a,b}` really expands (`--format={%h,%s}` becomes two words), so the scan cannot read what git
  // receives. The tracked docs hold none (scripts/qa-snippets-docscan.mjs: newly refused 0).
  for (const code of [
    "git log --format={%h,%s} -1",
    "git diff HEAD~{1,2}",
    "git log --since={1,2}.days",
  ]) {
    assert.equal(classifyBlock(code).klass, "mutating", code);
  }
});

test("task.304 the classifier refuses a git argument exactly when bash brace-expands it", () => {
  // The pair the cycle 2 fix must keep: a word bash expands is refused, a word bash leaves as
  // written is not. Bash is asked, not assumed.
  const expands = (w) =>
    spawnSync("bash", ["-c", `printf '%s\\n' ${w}`], { encoding: "utf8" })
      .stdout.trim()
      .split("\n").length > 1;
  const words = [
    ...["a{b,c}", "x{1..3}", "{a,b}", "a{,}", "--o{k,k}"].map((w) => [w, true]),
    ...["'a{b,c}'", '"a{b,c}"', "a\\{b,c}", "{}"].map((w) => [w, false]),
  ];
  for (const [w, shouldExpand] of words) {
    assert.equal(expands(w), shouldExpand, `${w}: bash's own answer`);
    const v = classifyBlock(`git log -1 --format=${w}`);
    assert.equal(
      v.klass,
      shouldExpand ? "mutating" : "runnable",
      `${w}: ${v.reason}`,
    );
  }
});
