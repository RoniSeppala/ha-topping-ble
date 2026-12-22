# Documentation index

Read only what your task needs. Always start with [AGENTS.md](../AGENTS.md), then [README.md](../README.md) and [CONTRIBUTING.md](../CONTRIBUTING.md) (written for people, and they bind agents too).

| File | Read it for |
| --- | --- |
| [agents/parallel-work.md](agents/parallel-work.md) | Any change: worktrees, claiming issues, file ownership, supervised hardware testing |
| [development.md](development.md) | Any change: environment, check commands, CI, dependency updates |
| [roadmap.md](roadmap.md) | Choosing, planning or finishing a task: phases, status, discovered tasks |
| [protocol.md](protocol.md) | Parsing, framing or fixtures: the status protocol and its evidence |
| [control-protocol.md](control-protocol.md) | Anything that changes the device: verified commands and values, safety constraints, evidence |
| [persistent-ble.md](persistent-ble.md) | Polling, reconnection, standby and wake: evidence for persistent connections |
| [bluetooth.md](bluetooth.md) | Entities, config flow, connection lifecycle, control behaviour, troubleshooting, verification results |
| [installation.md](installation.md) | Installing, updating, and supervised testing on hardware |
| [releases.md](releases.md) | Release preparation, drafts, publication checks |

## Conventions

- Evidence labels: **verified (hardware)**, **verified (simulated)**, **recorded**, **inferred**, **unknown**. Each fact has one home. Link instead of repeating.
- Keep the quick-reference tables at the top of each file current when evidence changes. Record narrative evidence below them.
- Add every new `docs/**/*.md` file to the table above. A repository test enforces it.
