# Contributing

> **Audience:** contributors authoring or maintaining skills in this repo.

How to author, package, validate, and release skills for this library.

## Contents

- [Authoring skills](./authoring-skills.md) — file structure, SKILL.md frontmatter, best practices
- [Doc style guide](./doc-style.md) — voice, structure, callouts, link conventions
- [Packaging](./packaging.md) — distribution, validation, shared resources
- [Evals](./evals/README.md) — four-layer test suite, drivers, live tracker scenarios
- [Releases](./releases.md) — versioning, release checklist, publishing
- [Running tests on the LAN server](./testing-remote.md) — `npm run test:remote`: run the suite on the shared server instead of the laptop
- [Running tests on Google Colab](./testing-colab.md) — `npm run test:colab`: the same, on a throwaway cloud VM, when the LAN server is not available
- [Working on a Colab VM](./colab-remote-dev.md) — `npm run colab:up` / `colab:down`: an IDE over Remote-SSH and terminal agents in a Colab VM, with a teardown that refuses to lose unpushed work
- [Traps](./traps.md) — repo-specific things that cost time: shell functions, symlinks, generated trees, CI quirks

## See also

- [`CONTRIBUTING.md`](../../CONTRIBUTING.md) — repo-level contributing guide
- [`AGENTS.md`](../../AGENTS.md) — AI-agent guidance
- [Standards](../standards/README.md) — document conventions you must follow
