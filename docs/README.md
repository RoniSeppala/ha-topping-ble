# Documentation index

Read only what your task needs. Always start with [AGENTS.md](../AGENTS.md), then [README.md](../README.md) and [CONTRIBUTING.md](../CONTRIBUTING.md) (written for people; CONTRIBUTING.md binds agents too).

| File | Read it for |
| --- | --- |
| [agents/parallel-work.md](agents/parallel-work.md) | Any change: worktrees, claiming issues, file ownership, supervised hardware testing |
| [development.md](development.md) | Any change: environment, check commands, CI, dependency updates |
| [roadmap.md](roadmap.md) | Choosing or planning a task, or preparing a release: goals, order, decisions, finished work. The state of each release is in its [milestone](https://github.com/RoniSeppala/ha-topping-control/milestones) |
| [protocol.md](protocol.md) | Parsing, framing or fixtures: the status protocol and its evidence |
| [control-protocol.md](control-protocol.md) | Anything that changes the device: verified commands and values, safety constraints, evidence |
| [persistent-ble.md](persistent-ble.md) | Polling, reconnection, standby and wake: evidence for persistent connections |
| [usage.md](usage.md) | Entities, options, volume limits, control rules and user troubleshooting. Written for users, and the reference for this behaviour |
| [cards.md](cards.md) | Pictures of the dashboard cards in two themes. Written for users |
| [translations.md](translations.md) | Adding or changing a text, or translating it: rules, glossary, languages, how users correct a text |
| [bluetooth.md](bluetooth.md) | Discovery, config flow, connection lifecycle, how control requests are checked and sent, debug messages |
| [verification.md](verification.md) | What has been tested, how and with which revision |
| [untested.md](untested.md) | What has not been tested in a real Home Assistant, and who allowed its release |
| [hardware-testing.md](hardware-testing.md) | Supervised testing on hardware: preparation, acceptance tests, stop conditions |
| [quality-scale.md](quality-scale.md) | Adding a platform, an option or a dependency: the rules of Home Assistant and the Marketplace, and which ones do not apply |
| [SECURITY.md](SECURITY.md) | How users report a security problem in private |
| [releases.md](releases.md) | Release preparation, drafts, publication checks |
| [release-notes-template.md](release-notes-template.md) | Writing release notes, together with the rules in releases.md |

## Conventions

- Evidence labels: **verified (hardware)**, **verified (simulated)**, **recorded**, **inferred**, **unknown**. Each fact has one home. Link instead of repeating.
- Keep the quick-reference tables at the top of each file current when evidence changes. Record narrative evidence below them.
- Add every new `docs/**/*.md` file to the table above. A repository test enforces it.
