# Release guide

Policy: [CONTRIBUTING.md](../CONTRIBUTING.md#release-policy). [GitHub Releases](https://github.com/RoniSeppala/ha-topping-control/releases) are the distribution channel for the Home Assistant Marketplace and manual installs, so GitHub's source archive of the tagged commit is the release. Agents prepare and verify. The maintainer decides, merges and publishes. Only one agent prepares a release at a time (see [parallel work](agents/parallel-work.md#3-respect-file-ownership)).

## Who does what

| Step | Who |
| --- | --- |
| Recommend version and release type, with reasons, and name everything that was [not tested](#features-that-were-not-tested) | Agent |
| Decide content, timing, version and type, and allow or refuse each untested feature | Maintainer |
| Prepare the release PR (versions, lockfile, notes) | Agent |
| Review and merge the release PR | Maintainer |
| Verify the merged commit and create the draft | Agent |
| Review the evidence and publish or promote | Maintainer |
| Verify the public release, close its milestone and prepare the next one | Agent |

Physical hardware testing needs the maintainer's supervision (see [hardware-testing.md](hardware-testing.md)). Report physical and simulated results separately.

## Choose the release type

| | Pre-release (preview) | Regular release |
| --- | --- | --- |
| Use when | Something in it was not tested in a real Home Assistant, and the maintainer allowed it | Every feature claimed in the notes was physically verified in a real Home Assistant on the release commit, or the maintainer allowed an [exception](#features-that-were-not-tested) for it |
| GitHub settings | `--prerelease`, title `vX.Y.Z preview` | No pre-release flag, title `vX.Y.Z` |
| Notes must | Mark each untested feature, and list the acceptance tests still required | State the verified firmware, Home Assistant version and connection route. Mark each untested feature |
| Extra checks | None | The maintainer confirms the hardware results for the exact commit, apart from the exceptions. No open safety issues. Upgrade from the previous regular release works. The release installs through the Marketplace without **Include pre-releases**. |

An unchanged preview can be promoted to a regular release once those extra checks pass for the same commit, with updated notes and the maintainer's approval. If source changes are needed, make a new version.

## Features that were not tested

**Avoid releasing anything that was not tested in a real Home Assistant.** It is allowed only with the explicit permission of the maintainer. This applies to both release types. "Real" means an installation in normal use, with its own Bluetooth connection to the device. Simulations, the Windows bridge and installations made for one test do not count, even with the real device.

1. **Say it early.** If the maintainer cannot test a planned feature, say so before the work starts, and in the issue.
2. **Look for another way first:** a test in the maintainer's own Home Assistant, a report from a user, or leaving the feature for a later release. If it has to be released to be tested, prefer a pre-release.
3. **Test what is possible.** Simulated tests are always required, and a supervised test with the real device wherever it can be done. A missing test in a real Home Assistant is no reason to skip the others.
4. **Ask for permission.** Name each feature, what was tested instead, what could go wrong and the release type. Permission is valid only for the features, version and release type that it names. Merging a pull request, or an earlier exception, is not permission.
5. **Record it** in the pull request of the feature. The release pull request adds it to [untested.md](untested.md#keeping-the-list), the one list of everything that was not tested there.
6. **Tell the users** in the [release notes](#release-notes), and in the README if they would run into it. Ask for reports.

Without permission, leave the feature out of the release. An exception never changes the safety rules in [AGENTS.md](../AGENTS.md#hard-rules-never-break) and [CONTRIBUTING.md](../CONTRIBUTING.md#hardware-safety): a command that was never verified on the device is not released, and hardware tests stay supervised.

## Prepare the release

1. Check the [milestone](agents/parallel-work.md#milestones) of the release. Create it if it is missing, for example for a patch release. The maintainer decides about each issue that is still open, apart from the one for the release itself: finish it first, or move it to another milestone. Add closed issues that are missing.
2. Review published releases, tags and `main`. Go through the descriptions of all pull requests since the last release, and add everything that was not tested to [untested.md](untested.md). Recommend a version and release type ([Semantic Versioning](https://semver.org/), see the policy), and ask for the permissions that are still missing.
3. After the maintainer agrees, branch from `main`. Set the same numeric version in `custom_components/topping_control/manifest.json` and `pyproject.toml`. Run `uv lock` and check the `uv.lock` diff changes only the project version. Check the Marketplace metadata and user documentation against the actual candidate.
4. Write the release notes from the actual source, tests and recorded hardware results.
5. Bring the [roadmap](roadmap.md#how-to-update-this-file) up to date with the milestone. Task pull requests do not edit it.
6. Run the checks in [development.md](development.md), review the full diff, open the release PR and monitor CI.
7. After the maintainer merges, take the full SHA of the merge commit on `main`. Confirm `CI required` passed for that exact commit, and review its advisory dependency audit. If anything needs changing, make a new PR.

## Release notes

Start from the [template](release-notes-template.md) and keep its order: what users notice comes first, and the evidence is folded away at the end. Home Assistant shows the notes in the update dialog, where many people read only the first lines.

Writing rules:

- **One change, one line.** Start with the name in bold, say what it means for the user, and end with the PR link. Group small related changes in one line.
- **Keep the visible part under about 250 words.** If it gets longer, move detail to the documentation and link it. For a patch release, a few lines are enough.
- **Use the words from Home Assistant**, such as entity and option names. Leave out internal names, commands and test methods.
- **Say it once.** The introduction does not repeat the list.
- **At most one warning box**, only for louder sound or a broken setup.
- **Leave out empty sections**, except **Before you update** and **Tested with**, which every release has.

These parts must not get lost for the sake of brevity:

| Information | Where |
| --- | --- |
| Breaking changes, and what users have to do | **Before you update**, and the warning box if it breaks a setup |
| Features that were not tested in a real Home Assistant | At the feature itself, in the visible part: "**Not tested in a real Home Assistant yet.**" Also in the introduction if it is the main feature. What was tested instead goes under **Not verified**, with a link to the list of the tag |
| Tested device, firmware, Home Assistant version and connection | **Tested with** |
| Results by [category](../CONTRIBUTING.md#testing-and-verification) for the exact commit | Folded section |
| Remaining limitations and acceptance tests | Folded section |

Link to the documentation of the tag, not of `main`. Look at the rendered draft before you hand it over: no paragraph should be longer than three lines.

## Create the draft

Use the configured GitHub authentication. First check that no tag or release (including drafts) already uses the version. If one does, stop and ask the maintainer. Never reuse a published version for different code.

```powershell
$tag = 'vX.Y.Z'
$sha = '<verified full commit SHA>'
$notes = '<path to release notes Markdown file>'
gh release create $tag --repo RoniSeppala/ha-topping-control --target $sha --title "$tag preview" --notes-file $notes --draft --prerelease
```

For a regular release, drop `--prerelease` and use `--title "$tag"`. Then confirm the draft has the right version, target SHA, notes and pre-release status, and give the maintainer the draft link, verification evidence and limitations. If you cannot create or inspect the draft, report the blocker.

## Publish and verify

The maintainer reviews the draft and publishes it. Afterwards the agent checks that:

- the release is public and the tag points at the intended SHA,
- the tag matches the version in `manifest.json`,
- the source archive contains the whole `custom_components/topping_control` directory and `hacs.json`,
- the Marketplace can select and download it in an authorised isolated environment (with **Include pre-releases** for a preview).

Record any check that could not be done.

Then close the milestone, and make sure that the next release has one with a description, no due date and the issues from the roadmap:

```shell
gh api repos/RoniSeppala/ha-topping-control/milestones --jq '.[] | [.number, .title, .open_issues, .closed_issues] | @tsv'
gh api --method PATCH repos/RoniSeppala/ha-topping-control/milestones/<number> -f state=closed
gh api repos/RoniSeppala/ha-topping-control/milestones -f title=vX.Y.Z -f description="<goal in one or two sentences>"
```

A milestone with open issues stays open until the maintainer has decided where they go. If the release becomes a regular one later, its milestone stays closed.

## If a release is defective

Keep the published tag. Document the affected version, its limitations and how to recover. The maintainer decides whether to amend the notes or withdraw the release. Fix forward with a new version. Users can go back to the last working release or restore their Home Assistant backup ([updating and removing](../README.md#updating-and-removing)).
