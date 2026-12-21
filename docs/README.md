# Documentation index

Read only what your task needs. Always start with [AGENTS.md](../AGENTS.md), then [README.md](../README.md) and [CONTRIBUTING.md](../CONTRIBUTING.md) (written for people, and they bind agents too).

| Task | Read |
| --- | --- |
| Any change | [agents/parallel-work.md](agents/parallel-work.md), [development.md](development.md) |
| Protocol parsing or framing | [protocol.md](protocol.md) |
| Control commands or anything that changes the device | [control-protocol.md](control-protocol.md), then [installation.md](installation.md) for supervised testing |
| Connection lifecycle, polling, reconnection | [persistent-ble.md](persistent-ble.md), [bluetooth.md](bluetooth.md) |
| Entities, config flow, user troubleshooting | [bluetooth.md](bluetooth.md) |
| Installing or testing on hardware | [installation.md](installation.md) |
| Releases | [releases.md](releases.md) |
| Choosing or planning the next task | [roadmap.md](roadmap.md) |

## Files

| File | Purpose |
| --- | --- |
| [agents/parallel-work.md](agents/parallel-work.md) | Worktrees, claiming issues, file ownership, supervised hardware testing |
| [development.md](development.md) | Environment, check commands, CI, dependency updates |
| [protocol.md](protocol.md) | Status protocol: quick reference, evidence, fixtures |
| [control-protocol.md](control-protocol.md) | Outgoing commands: verified values, safety constraints, evidence |
| [persistent-ble.md](persistent-ble.md) | Persistent connection and standby/wake evidence |
| [bluetooth.md](bluetooth.md) | Operation, entities, troubleshooting, verification status |
| [installation.md](installation.md) | Installation, updates and supervised acceptance tests |
| [releases.md](releases.md) | Release preparation, drafts, publication checks |
| [roadmap.md](roadmap.md) | Shared plan to the end goal: phases, task status, discovered tasks |

## Conventions

- Evidence labels: **verified (hardware)**, **verified (simulated)**, **recorded**, **inferred**, **unknown**. Each fact has one home. Link instead of repeating.
- Keep the quick-reference tables at the top of each file current when evidence changes. Record narrative evidence below them.
- Add every new `docs/**/*.md` file to the Files table above. A repository test enforces it.
