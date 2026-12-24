Closes #0
Agent/tool: human
Hardware: no
Depends on: none
Files: path/to/file
Interfaces touched: none

<!-- Keep the 6 metadata lines above intact from draft claim to merge; see docs/agents/parallel-work.md -->

## Changes

Describe the purpose and scope. For minor human changes without an issue, set `Closes #none`. If this finishes only a part of an issue, set it too and add `Part of #<N>` here.

## Release notes and compatibility

- Summarise user-facing changes for the next release, or state that there are none.
- Describe compatibility changes, breaking changes, required migration steps and known limitations where applicable.

## Verification

- List local checks and results, including the verification categories in [CONTRIBUTING.md](../CONTRIBUTING.md).
- Record CI results and the disposition of dependency or security findings.
- Describe remaining limitations and unverified behaviour. Name everything that was not tested in a real Home Assistant: the release pull request copies it to [untested.md](../docs/untested.md).

## Review

- [ ] Relevant tests, metadata, documentation and dependency pins are consistent.
- [ ] Changed texts are updated in all languages, and a new meaning has a new key ([translation guide](../docs/translations.md)).
- [ ] Changes to CI, test requirements and security controls are explained.
- [ ] The diff contains no private information, credentials or temporary artefacts.
- [ ] Rebased on current `main`, [no conflict with another ready PR](../docs/agents/parallel-work.md#ready-means-that-it-can-be-merged-now), overlap check re-run, `Files:` and `Interfaces touched:` match the actual diff, and file ownership rules are respected ([file ownership](../docs/agents/parallel-work.md#3-respect-file-ownership)).

## AI assistance

Disclose substantial AI assistance, if applicable. If an agent made this change, name the agent or tool.
