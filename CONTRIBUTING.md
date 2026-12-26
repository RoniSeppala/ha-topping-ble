# Contributing

Thank you for your interest in HA TOPPING Control. Bug reports, feature requests, documentation, tests and code contributions are all welcome.

## Reporting bugs and requesting features

Open an issue with the [form that fits](https://github.com/RoniSeppala/ha-topping-control/issues/new/choose), for example for a bug, a feature request or a mistake in a language. The forms ask for the versions, connection details and evidence that a report needs.

Before sharing logs, Bluetooth captures or other diagnostic material, remove credentials, personal identifiers and any sensitive information about your infrastructure.

## Development workflow and pull requests

All development must take place on dedicated Git branches, with each branch representing one small, focused and independently verifiable task, or several related ones. Name issue-linked branches using `<type>/issue-<N>-<description>`, with the first issue number if there are several, and the appropriate prefix:

- `feat/` for new functionality.
- `fix/` for bug fixes.
- `docs/` for documentation.
- `test/` for testing improvements.
- `refactor/` for internal restructuring.
- `ci/` for continuous integration.
- `chore/` for repository maintenance.

Discuss substantial changes with the project maintainers before implementation. Minor corrections by human contributors may omit the issue number.

Submit focused pull requests that explain the changes and their purpose. Avoid combining unrelated changes or including unrelated improvements. Update relevant documentation and include appropriate tests where applicable.

Every pull request that changes a text of the integration or the cards updates it in all languages, no matter who or what makes the change. Machine translation is fine. Give a text with a new meaning a new key where possible, because the tests find a missing translation, but not an outdated one. The [translation guide](docs/translations.md) has the rules and the glossary. Corrections of a single language are welcome from everybody.

Follow the [development guide](docs/development.md) for environment setup, dependency management and local quality checks. Keep evolving technical documentation in `docs/`.

Several contributors, including AI coding agents, may work at the same time. The [milestones](https://github.com/RoniSeppala/ha-topping-control/milestones) show what is planned for each release and how far it is, and the [roadmap](docs/roadmap.md) explains the goals and the order. Each agent implementation task has its own GitHub issue. Related tasks of one agent share a branch and a pull request, so that CI runs less often. The maintainer assigns tasks, and a draft pull request that links the issue (`Closes #N`) makes the assignment visible. Check for existing work before you start. Agents follow the [parallel work rules](docs/agents/parallel-work.md) for assignment, worktrees, publication authority and cleanup.

Run the relevant local checks before submitting a pull request. Require the mandatory `CI required` check to pass on the final revision before merging, including documentation-only changes. Investigate and document the disposition of dependency audit findings. Review dependency updates for compatibility and security, and keep metadata, documentation and the lockfile consistent.

Explain and review changes to CI workflows, test requirements and security controls. Include meaningful tests for behavioural changes, covering applicable failure and recovery cases. Use the pull request template to report verification evidence and limitations.

## Release policy

[GitHub Releases](https://github.com/RoniSeppala/ha-topping-control/releases) are the public release history and primary distribution mechanism for the Home Assistant Marketplace and manual installations. Releases are cut from reviewed, verified commits on `main` when meaningful user-facing changes or important fixes warrant a new version.

Use [Semantic Versioning](https://semver.org/) with `vMAJOR.MINOR.PATCH` Git tags and matching numeric `MAJOR.MINOR.PATCH` versions in `manifest.json`, `pyproject.toml` and `uv.lock`. Increment PATCH for bug fixes, MINOR for new functionality, and MAJOR for breaking changes: entities, options, attributes, actions, and the types and options of the cards that others may rely on ([what dashboards can rely on](docs/usage.md#what-dashboards-can-rely-on)). This commitment starts with the first regular release from v1.0.0 on. Its pre-releases can still change these names. Clearly describe every compatibility change. Use GitHub's pre-release flag for previews: releases where some behaviour has not yet been verified on physical hardware in a real Home Assistant, with the limits stated in the notes. A regular release (no pre-release flag) is made once every feature it claims has been physically verified in a real Home Assistant on the release commit.

Avoid releasing features that have not been tested in a real Home Assistant. Only the maintainer can allow it, explicitly and for each feature and release, including as part of a regular release. The release notes mark such features clearly, and [one list](docs/untested.md) collects them. See the [rules](docs/releases.md#features-that-were-not-tested).

Contributors describe user-facing changes and compatibility impacts in their pull requests. Agents prepare release changes, verify the release candidate and create the draft release when authorised. The maintainer decides release timing, version and release type, merges preparation pull requests and publishes or promotes releases. Preserve existing published tags and releases. Correct a faulty release with a new version.

The [release guide](docs/releases.md) has the steps for preparation, publication checks and recovery.

## Testing and verification

Verify your changes and provide relevant testing evidence in your pull request. Clearly distinguish between the following types of verification:

- Automated tests using synthetic data.
- Tests using previously captured and sanitised device responses.
- Simulated Bluetooth communication.
- Home Assistant integration tests.
- Physical hardware verification.

Passing automated or simulated tests cannot establish physical hardware compatibility. State what has been tested, what remains unverified and any known limitations.

## AI-assisted development

Conventional and AI-assisted development are equally welcome. You are responsible for reviewing, understanding and verifying your contributions regardless of how they were produced.

Disclose substantial AI assistance in your pull request. Routine autocomplete and minor language corrections do not require disclosure.

AI-generated code, documentation and tests must meet the same quality and review expectations as manually produced contributions. Verify generated claims about device behaviour, protocol functionality and hardware compatibility using appropriate evidence.

Avoid sharing credentials, private infrastructure information, personal identifiers or other sensitive material with AI systems.

## Hardware safety

This integration interacts with audio equipment, including headphone amplifiers. Treat the following behaviours as significant safety concerns:

- Unexpected volume increases.
- Unrequested gain increases.
- Unexpected unmuting.
- Unrequested output switching.
- Unintended device state changes during discovery, initialisation or reconnection.
- Sending speculative or unverified control commands to physical hardware.

Use safe defaults and deliberately verify changes that affect physical device behaviour. Plan hardware testing to minimise the risk of sudden loud output or unintended device state changes.

## Licensing

This project is distributed under the [MIT License](LICENSE).

By submitting a contribution, you agree to license it under the MIT License and confirm that you have the right to do so.

Contributors retain any copyright they hold in their contributions.

Any third-party code, documentation or other material included in a contribution must have compatible licensing terms. Contributors must preserve applicable copyright and license notices and identify the original source where required.

These requirements apply equally to AI-assisted contributions.
