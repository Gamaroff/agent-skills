"use strict";

/**
 * Does a test's source read this repository's own docs/ or CHANGELOG.md?
 *
 * The decision behind tests/docs-check-coverage.test.js, which fails when such a
 * test is missing from `npm run test:docs`. A `false` for a real reader drops
 * that test from the docs-only check.
 *
 * `readsDocsInSource` takes the test's source text. It answers true for each
 * form below. Any other spelling may answer false: list that test in the
 * guard's HAND map.
 *
 * "The document" is `docs`, a path under it, or `CHANGELOG.md`, written whole.
 * "The root" is REPO, ROOT, REPO_ROOT, repoRoot or `process.cwd()`, or a name
 * bound with `const`, `let` or `var` to `resolve`/`join` of the test's own
 * directory and `".."` arguments only, or to
 * `fileURLToPath(new URL("..", import.meta.url))`. "Its own directory" is
 * `__dirname`, HERE, here, `import.meta.dirname` or
 * `dirname(fileURLToPath(import.meta.url))`.
 *
 * - `join` or `resolve`: the root, then the quoted document. Only `"."` and
 *   `".."` arguments stand between.
 * - `${root}/docs/…` or `root + "/docs/…"`.
 * - From its own directory, stepping up at least once: `join`/`resolve` with
 *   `".."` arguments or a quoted `../` path, `${…}/../docs` or
 *   `… + "/../docs"`.
 * - A shell test: `$PWD`, `$(pwd)`, `$(git rev-parse --show-toplevel)` or a root
 *   variable, then `/docs`; `$(dirname "$0")`, `$(cd "$(dirname "$0")" && pwd)`
 *   or `${0%/*}`, then `/..` and the document.
 * - An `fs` call whose first argument is the quoted document, or a `join` that
 *   starts with it.
 * - `exec` or `execSync` on one command string where the document follows a
 *   space or `=`, with no other quote before it.
 * - An import, a `require` or `new URL(…, import.meta.url)` of a quoted path
 *   that climbs with `../` to the document.
 * - `"ls-files"` or `"grep"`, then in the same argument array a quoted path that
 *   starts with `docs`, is `CHANGELOG.md` or is a `*.md` glob.
 *
 * It is not looked for, among others: git pathspec magic (`:(glob)docs/**`), a
 * `]` in an argument array before the path, a quote in a command before the
 * path, a step up or a redirect inside the shell `cd`, a bare relative path in a
 * shell command, a read made by a script the test runs, and a path assembled in
 * more than one step (the bound root aside).
 */

/** Names that mean the repository root whatever the test binds them to. */
const ROOTISH = "(?:REPO|ROOT|REPO_ROOT|repoRoot)";
/** The working directory: the repository root when the suite runs. */
const CWD = "process\\.cwd\\(\\s*\\)";
/** The directory the test file is in. */
const HERE =
  "(?:__dirname|HERE|here|import\\.meta\\.dirname|(?:path\\.)?dirname\\(\\s*fileURLToPath\\(\\s*import\\.meta\\.url\\s*\\)\\s*\\))";
/** `$0` or `${BASH_SOURCE[0]}`: a shell test's own file. */
const SHELL_SELF = "\\$\\{?(?:0|BASH_SOURCE(?:\\[0\\])?)\\}?";
/** `$(dirname "$0")`, `$(cd "$(dirname "$0")" && pwd)` or `${0%/*}`, at its end. */
const SHELL_HERE = `(?:\\bdirname\\s+(?:--\\s+)?"?${SHELL_SELF}"?\\s*\\)(?:"?\\s*&&\\s*pwd(?:\\s+-P)?\\s*\\))?|\\$\\{(?:0|BASH_SOURCE(?:\\[0\\])?)%\\/\\*\\})`;
/** The repository root a shell test can ask for in place. */
const SHELL_ROOT =
  "(?:\\$\\{?PWD\\}?|\\$\\(\\s*(?:pwd(?:\\s+-P)?|git\\s+rev-parse\\s+--show-toplevel)\\s*\\))";
/** A path argument that only climbs: "..", "../..". */
const UP = "[\"'`]\\.\\.(?:\\/\\.\\.)*\\/?[\"'`]";
const DOCS_PATH = "(?:docs(?:\\/[^\"'`]*)?|CHANGELOG\\.md)";
const DOC = `["'\`](?:\\.\\/)?${DOCS_PATH}["'\`]`;
/** Climbs and names the document in one string: "../../CHANGELOG.md". */
const UP_DOC = `["'\`](?:\\.\\.\\/)+${DOCS_PATH}["'\`]`;

/** A document named after a `/`, with more path or nothing following. */
const IN_DOCS = "(?:docs(?![\\w-])|CHANGELOG\\.md)";
/** `fs` calls (and the tests' own readers) whose first argument is a path. */
const FS_CALL =
  "\\b(?:read(?:Outside|Doc|FileSync|File|dirSync|dir|linkSync|link)?|(?:exists|stat|lstat|access|open|opendir|realpath|copyFile|cp|glob)(?:Sync)?|createReadStream)";

/**
 * A document reached from `root` in one step. Every root name goes through all
 * of these, so no spelling is known for one name and missed for another.
 */
const fromRoot = (root) => [
  // Only "." or a step up may stand between: a folder there makes it another `docs`.
  `(?:join|resolve)\\(\\s*${root}\\s*(?:,\\s*(?:${UP}|["'\`]\\.["'\`])\\s*)*,\\s*${DOC}`,
  `\\$\\{?${root}\\}?"?(?:\\/\\.\\.)*\\/${IN_DOCS}`,
  `(?<![\\w$.])${root}\\s*\\+\\s*["'\`](?:\\/\\.\\.)*\\/${IN_DOCS}`,
];

/** How test source usually names the repository's own documents. */
const DETECTORS = [
  ...fromRoot(`(?:${ROOTISH}|${CWD})`),
  // From the test's own directory: it takes a step up to leave it.
  `(?:join|resolve)\\(\\s*${HERE}\\s*,(?:(?:\\s*${UP}\\s*,)+\\s*${DOC}|(?:\\s*${UP}\\s*,)*\\s*${UP_DOC})`,
  `\\$\\{?${HERE}\\}?"?(?:\\/\\.\\.)+\\/${IN_DOCS}`,
  `(?<![\\w$.])${HERE}\\s*\\+\\s*["'\`](?:\\/\\.\\.)+\\/${IN_DOCS}`,
  // The same two places as a shell test spells them.
  `${SHELL_HERE}"?(?:\\/\\.\\.)+\\/${IN_DOCS}`,
  `${SHELL_ROOT}"?(?:\\/\\.\\.)*\\/${IN_DOCS}`,
  // Relative to the working directory, with no root written.
  `${FS_CALL}\\(\\s*${DOC}`,
  `${FS_CALL}\\(\\s*(?:path\\.)?(?:join|resolve)\\(\\s*${DOC}`,
  `\\bexec(?:Sync)?\\(\\s*["'\`][^"'\`\\n]*[\\s=](?:\\.\\/)?${IN_DOCS}`,
  // Relative to the test file.
  `(?:\\bfrom|\\bimport|\\b(?:require(?:\\.resolve)?|import)\\s*\\()\\s*${UP_DOC}`,
  `new URL\\(\\s*${UP_DOC}\\s*,\\s*import\\.meta\\.url`,
  // Listed or searched by git.
  `["'](?:ls-files|grep)["'][^\\]]{0,200}?["'](?:docs(?:\\/[^"']*)?|CHANGELOG\\.md|(?:\\*\\*?\\/)?\\*[\\w.-]*\\.md)["']`,
].map((source) => new RegExp(source));

/**
 * Any other name, `root` above all, is usually a fixture tree in these tests. It
 * counts only in a file that binds it to the test's own location and nothing but
 * steps up from there.
 */
const BOUND_ROOT = new RegExp(
  `\\b(?:const|let|var)\\s+([A-Za-z_]\\w*)\\s*=\\s*(?:(?:path\\.)?(?:resolve|join)\\(\\s*${HERE}\\s*(?:,\\s*${UP}\\s*)+(?:,\\s*)?\\)|fileURLToPath\\(\\s*new URL\\(\\s*${UP}\\s*,\\s*import\\.meta\\.url\\s*\\)\\s*(?:,\\s*)?\\))`,
  "g",
);

const readsThrough = (source, name) =>
  fromRoot(name).some((pattern) => new RegExp(pattern).test(source));

const readsDocsInSource = (source) =>
  DETECTORS.some((re) => re.test(source)) ||
  [...source.matchAll(BOUND_ROOT)].some(([, name]) =>
    readsThrough(source, name),
  );

module.exports = { readsDocsInSource };
