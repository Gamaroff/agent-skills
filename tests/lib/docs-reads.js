"use strict";

/**
 * Does a test's source read this repository's own docs/ or CHANGELOG.md?
 *
 * The decision behind tests/docs-check-coverage.test.js, which fails when such a
 * test is missing from `npm run test:docs`. A `false` for a real reader drops
 * that test from the docs-only check.
 *
 * `readsDocsInSource` takes the test's source text. It answers direct spellings
 * only, a path written in the test. A read made by a script the test runs is not
 * visible here, nor is a path assembled in more than one step: list that test in
 * the guard's HAND map.
 */

/** Names that mean the repository root whatever the test binds them to. */
const ROOTISH = "(?:REPO|ROOT|REPO_ROOT|repoRoot)";
/** The directory the test file is in. */
const HERE =
  "(?:__dirname|HERE|here|import\\.meta\\.dirname|(?:path\\.)?dirname\\(\\s*fileURLToPath\\(\\s*import\\.meta\\.url\\s*\\)\\s*\\))";
/** A path argument that only climbs: "..", "../..". */
const UP = "[\"'`]\\.\\.(?:\\/\\.\\.)*\\/?[\"'`]";
const DOCS_PATH = "(?:docs(?:\\/[^\"'`]*)?|CHANGELOG\\.md)";
const DOC = `["'\`](?:\\.\\/)?${DOCS_PATH}["'\`]`;
/** Climbs and names the document in one string: "../../CHANGELOG.md". */
const UP_DOC = `["'\`](?:\\.\\.\\/)+${DOCS_PATH}["'\`]`;

/** How test source usually names the repository's own documents. */
const DETECTORS = [
  new RegExp(`(?:join|resolve)\\(\\s*${ROOTISH}\\s*,[^()]*?${DOC}`),
  new RegExp(
    `(?:join|resolve)\\(\\s*${HERE}\\s*,(?:(?:\\s*${UP}\\s*,)+\\s*${DOC}|(?:\\s*${UP}\\s*,)*\\s*${UP_DOC})`,
  ),
  new RegExp(`\\bread(?:Outside|Doc|FileSync|File|dirSync|dir)?\\(\\s*${DOC}`),
  new RegExp(`new URL\\(\\s*${UP_DOC}\\s*,\\s*import\\.meta\\.url`),
  /["'](?:ls-files|grep)["'][^\]]{0,200}?["'](?:docs(?:\/[^"']*)?|(?:\*\*?\/)?\*[\w.-]*\.md)["']/,
  /\$\{?(?:HERE|ROOT|REPO_ROOT)\}?(?:\/\.\.)*\/(?:docs\/|CHANGELOG\.md)/,
];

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
  new RegExp(`(?:join|resolve)\\(\\s*${name}\\s*,[^()]*?${DOC}`).test(source) ||
  new RegExp(`\\$\\{${name}\\}\\/${DOCS_PATH}`).test(source);

const readsDocsInSource = (source) =>
  DETECTORS.some((re) => re.test(source)) ||
  [...source.matchAll(BOUND_ROOT)].some(([, name]) =>
    readsThrough(source, name),
  );

module.exports = { readsDocsInSource };
