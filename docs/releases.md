# Release guide

Policy: [CONTRIBUTING.md](../CONTRIBUTING.md#release-policy). [GitHub Releases](https://github.com/RoniSeppala/ha-topping-ble/releases) are the distribution channel for the Home Assistant Marketplace and manual installs, so GitHub's source archive of the tagged commit is the release. Agents prepare and verify. The maintainer decides, merges and publishes. Only one agent prepares a release at a time (see [parallel work](agents/parallel-work.md#3-respect-file-ownership)).

## Who does what

| Step | Who |
| --- | --- |
| Recommend version and release type, with reasons | Agent |
| Decide timing, version and type | Maintainer |
| Prepare the release PR (versions, lockfile, notes) | Agent |
| Review and merge the release PR | Maintainer |
| Verify the merged commit and create the draft | Agent |
| Review the evidence and publish or promote | Maintainer |
| Verify the public release | Agent |

Physical hardware testing needs the maintainer's supervision (see [hardware-testing.md](hardware-testing.md)). Report physical and simulated results separately.

## Choose the release type

| | Pre-release (preview) | Regular release |
| --- | --- | --- |
| Use when | Some features lack physical Home Assistant verification | Every feature claimed in the notes was physically verified in Home Assistant on the release commit |
| GitHub settings | `--prerelease`, title `vX.Y.Z preview` | No pre-release flag, title `vX.Y.Z` |
| Notes must | List the unverified behaviour and the acceptance tests still required | State the verified firmware, Home Assistant version and connection route |
| Extra checks | None | The maintainer confirms the hardware results for the exact commit. No open safety issues. Upgrade from the previous regular release works. The release installs through the Marketplace without **Include pre-releases**. |

An unchanged preview can be promoted to a regular release once those extra checks pass for the same commit, with updated notes and the maintainer's approval. If source changes are needed, make a new version.

## Prepare the release

1. Review published releases, tags and `main`. Recommend a version and release type ([Semantic Versioning](https://semver.org/), see the policy).
2. After the maintainer agrees, branch from `main`. Set the same numeric version in `custom_components/topping_ble/manifest.json` and `pyproject.toml`. Run `uv lock` and check the `uv.lock` diff changes only the project version. Check the Marketplace metadata and user documentation against the actual candidate.
3. Write the release notes from the actual source, tests and recorded hardware results.
4. Run the checks in [development.md](development.md), review the full diff, open the release PR and monitor CI.
5. After the maintainer merges, take the full SHA of the merge commit on `main`. Confirm `CI required` passed for that exact commit, and review its advisory dependency audit. If anything needs changing, make a new PR.

## Release notes

Use these headings. Keep them brief and factual.

1. **Overview**: version, release type, audience.
2. **Changes**: user-facing features and fixes, with PR links.
3. **Compatibility and installation**: tested device and firmware, Home Assistant version, Marketplace or manual install, breaking changes, migration or recovery steps.
4. **Verification**: checks and results for the exact commit, using the categories in [CONTRIBUTING.md](../CONTRIBUTING.md#testing-and-verification).
5. **Known limitations**: unsupported or unverified behaviour and outstanding acceptance tests.

## Create the draft

Use the configured GitHub authentication. First check that no tag or release (including drafts) already uses the version. If one does, stop and ask the maintainer. Never reuse a published version for different code.

```powershell
$tag = 'vX.Y.Z'
$sha = '<verified full commit SHA>'
$notes = '<path to release notes Markdown file>'
gh release create $tag --repo RoniSeppala/ha-topping-ble --target $sha --title "$tag preview" --notes-file $notes --draft --prerelease
```

For a regular release, drop `--prerelease` and use `--title "$tag"`. Then confirm the draft has the right version, target SHA, notes and pre-release status, and give the maintainer the draft link, verification evidence and limitations. If you cannot create or inspect the draft, report the blocker.

## Publish and verify

The maintainer reviews the draft and publishes it. Afterwards the agent checks that:

- the release is public and the tag points at the intended SHA,
- the tag matches the version in `manifest.json`,
- the source archive contains the whole `custom_components/topping_ble` directory and `hacs.json`,
- the Marketplace can select and download it in an authorised isolated environment (with **Include pre-releases** for a preview).

Record any check that could not be done.

## If a release is defective

Keep the published tag. Document the affected version, its limitations and how to recover. The maintainer decides whether to amend the notes or withdraw the release. Fix forward with a new version. Users can go back to the last working release or restore their Home Assistant backup ([updating and removing](../README.md#updating-and-removing)).
