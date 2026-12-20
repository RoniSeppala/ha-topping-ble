# Release guide

[GitHub Releases](https://github.com/RoniSeppala/ha-topping-ble/releases) provide versioned downloads for HACS and manual installation. Follow the [release policy](../CONTRIBUTING.md#release-policy). The repository already has the [HACS integration layout](https://www.hacs.xyz/docs/publish/integration/), so GitHub's automatically generated source archives and tagged integration files are sufficient for distribution.

## Responsibilities

| Activity | Responsibility |
| --- | --- |
| Identify user-facing changes and verification limits | Contributors and development agents in each pull request |
| Decide release timing, version and preview or regular release | Maintainer, informed by the agent's recommendation |
| Prepare metadata, documentation, release notes, checks and preparation pull request | Release preparation agent |
| Review and merge the preparation pull request | Maintainer |
| Verify merged commit and CI, create and review draft | Release preparation agent |
| Review evidence and publish or promote the release | Maintainer |
| Verify public release, tag and available distribution checks | Release preparation agent |

Physical hardware testing requires explicit authorisation and follows the [supervised verification procedure](installation.md). Report physical and simulated verification separately.

## Prepare a release

1. Inspect the published releases, tags and current `main`. Review changes since the previous release, or all relevant changes for the first release. Recommend a version and release type, including the reasons for any compatibility change.
2. With the maintainer's agreement, create a focused release preparation branch from `main`. Set `custom_components/topping_ble/manifest.json` and `pyproject.toml` to the agreed numeric version, update `uv.lock` using `uv lock` with the pinned development environment and review the lockfile diff for unintended dependency changes. If the agreed version already matches all three files, retain it. Review HACS metadata and user documentation for compatibility with the actual candidate.
3. Prepare the user-facing release notes using the structure below. Base claims on the actual source, tests and documented hardware observations. Include relevant pull request links.
4. Run the applicable checks in the [development guide](development.md), including the repository metadata test and locked dependency verification. Review the complete diff, create the preparation pull request and monitor CI. Investigate failures and record the disposition of dependency audit findings.
5. After the maintainer merges the pull request, identify the full SHA of the candidate commit on `main`. Verify the mandatory `CI required` check passed for that exact commit (the push-to-main run) and review its advisory dependency audit. Recheck the release contents and version metadata at that commit. If additional changes are needed, prepare a new pull request and repeat verification.

### Release notes

- **Overview** with the version, release type and intended audience.
- **Changes** describing user-facing features and fixes, with relevant pull request links.
- **Compatibility and installation** covering the supported device evidence, Home Assistant requirements, HACS or manual installation, breaking changes and any migration or recovery requirements.
- **Verification** listing checks and results for the target commit, with the categories in [CONTRIBUTING.md](../CONTRIBUTING.md#testing-and-verification).
- **Known limitations** covering unsupported or unverified behaviour and outstanding hardware acceptance tests.

The first release, [`v0.1.0`](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.1.0), is a preview of read-only DX5 II monitoring. Its notes cover fresh and opt-in persistent connections, monitoring intervals, pause, recovery and standby/wake notifications. The candidate targets Home Assistant 2026.12.2. Earlier physical Home Assistant results cover PR 11 on DX5 II firmware V2.63, with the exact tested commit and active connection route unconfirmed. Configurable monitoring, persistence and standby/wake on the release candidate still require supervised physical Home Assistant verification unless subsequently verified and documented. See [Bluetooth verification](bluetooth.md#physical-home-assistant-verification) and [standby and wake evidence](persistent-ble.md#standby-and-wake-investigation-pr-15). The `v0.2.0` pre-release adds opt-in mute control using the verified outgoing command protocol. It retains the Home Assistant 2026.12.2 target and requires supervised physical validation of both monitoring and control. Follow the [mute acceptance procedure](installation.md#mute-control-acceptance-test-preview).

## Create the draft

Use the configured GitHub authentication and confirm the intended repository, version, and verified commit before creating a draft. Check for an existing tag or release with the same version on GitHub, including drafts. If one already exists, inspect it and resolve the discrepancy with the maintainer before continuing. Never reuse a published version for different code.

The [GitHub CLI](https://cli.github.com/manual/gh_release_create) can create a draft targeting the full verified SHA. The following PowerShell example uses the first preview version. Replace the commit and release notes path with the verified full SHA and a temporary Markdown file containing the prepared release notes.

```powershell
$releaseTag = 'v0.1.0'
$releaseCommit = '<verified full commit SHA>'
$releaseNotes = '<path to release notes Markdown file>'
gh release create $releaseTag --repo RoniSeppala/ha-topping-ble --target $releaseCommit --title "$releaseTag preview" --notes-file $releaseNotes --draft --prerelease
```

For a regular release, omit `--prerelease` and use the version as the title. Confirm the resulting release is a draft with the agreed version, target SHA, notes and pre-release status. Report the draft link, verification evidence and limitations to the maintainer. If the authenticated tool cannot create or inspect the draft, report the blocker.

## Maintainer publication

Review the draft and the reported verification evidence. Confirm the version, release type, exact target commit, compatibility statements and limitations. Publish the release from GitHub after approval. An unchanged preview can be promoted to a regular release after sufficient verification of the same commit, with updated notes and maintainer approval. If any source changes are necessary, prepare a new version instead.

## Verify publication and recovery

After publication, verify that the release is public and the tag resolves to the intended SHA, that the tag matches the manifest version, and that the downloadable source archive contains the full `custom_components/topping_ble` directory and HACS metadata. Confirm the release is selectable and downloadable in HACS in an authorised isolated environment, with beta versions enabled for a preview. Record any unavailable checks explicitly. See the [installation guide](installation.md#hacs-custom-repository) for the user procedure.

If the release is defective, document the affected version, limitations and recovery instructions. Preserve its published tag. The maintainer can decide whether to amend its notes or withdraw the release from distribution. Prepare fixes through the standard pull request and release process using a new version. Users can return to the last working release or restore their Home Assistant backup as described in [updates and rollback](installation.md#updates-and-rollback).
