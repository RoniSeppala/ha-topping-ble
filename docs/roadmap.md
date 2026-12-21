# Development roadmap

Use this when: choosing what to work on next, planning a task, or finishing one. This is the shared plan from the current state of the repository to the end goal. It is a plan, not an evidence record: protocol facts, verification results and safety rules live in the documents it links to.

## End goal

A TOPPING DX5 II Home Assistant integration over BLE where:

- Every setting that the official TOPPING Home app exposes over BLE is monitored, and controllable where control is verified on hardware ([capability inventory](control-protocol.md#capability-inventory-for-maintainer-review)).
- Every feature has simulated Home Assistant tests and supervised physical Home Assistant verification, recorded in the [README](../README.md) verification table.
- A custom Lovelace card ships with the integration and works with its entities.
- Installation and updates work through HACS, and the documentation matches the behaviour.

Other TOPPING models are out of scope until this goal is met.

## How to update this file

Agents and people both maintain this file. It is exempt from the overlap checks in [parallel work](agents/parallel-work.md#3-respect-file-ownership), so any PR may edit it.

- In the PR that starts a task, set its status to `in progress (#PR)`. In the PR that completes it, set `done (#PR)` and move it to [Done](#done).
- Add tasks you discover to the right phase in the same PR, with a one-line goal and a link to the issue if one exists. Note dependencies between tasks.
- Detail grows as a task approaches: Phase 1 items carry goal, acceptance, hardware need and dependencies; later phases stay short and are expected to change. Promote items into Phase 1 when their prerequisites are done, and add detail then.
- Link evidence instead of restating it. Do not record protocol facts, commands, values or verification results here.
- Keep per-PR progress, commands run and blockers in the PR description, not here.
- On a rebase conflict in this file, keep both sides and re-check that statuses are still correct.

Task numbers are stable identifiers: do not renumber when tasks move or finish. Status values: `planned`, `in progress (#PR)`, `blocked (reason)`, `done (#PR)`. Hardware: `yes` means a supervised DX5 II session ([hardware testing](agents/parallel-work.md#5-hardware-testing)).

## Phase 1: near term

| # | Task | Status | Hardware | Depends on |
| --- | --- | --- | --- | --- |
| 1.1 | Deferred v0.3.x control findings | planned ([#56](https://github.com/RoniSeppala/ha-topping-ble/issues/56)) | yes | none |
| 1.2 | orjson dependency advisories | planned ([#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22)) | no | none |
| 1.3 | Outstanding physical Home Assistant verification | planned | yes | 1.1 or after it (one hardware slot) |
| 1.5 | Capability inventory confirmation | planned | no BLE writes | none |
| 1.6 | Read-only exposure of remaining status fields | planned | no | none |
| 1.7 | Custom card architecture decision | planned | no | none |
| 1.8 | Rename the device control section in bluetooth.md | planned | no | none |

### 1.1 Deferred v0.3.x control findings

Goal: diagnose and fix the findings in [#56](https://github.com/RoniSeppala/ha-topping-ble/issues/56): wake shortly after an integration power-off fails verification in persistent mode, fresh-mode entities became unavailable during rapid volume changes, and wake while muted is rejected. Physically retest the v0.3.1 fixes listed there. Acceptance: each finding fixed with logged evidence and a regression test, or documented as a known limitation with the maintainer's agreement; test device restored and confirmed by fresh full status. Background: [PR 53 observations](control-protocol.md#home-assistant-acceptance-observations-pr-53).

### 1.2 orjson dependency advisories

Goal: resolve [#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22) as a dedicated dependency PR, or document the Home Assistant compatibility constraint and the maintainer's decision. Acceptance as in the issue.

### 1.3 Outstanding physical Home Assistant verification

Goal: close the "Pending" cells in the [README](../README.md) verification table: configurable polling and pause, persistent monitoring, standby and wake notifications. Record the connection route (local adapter or ESPHome proxy) and firmware. Acceptance: results recorded in [Bluetooth verification](bluetooth.md#verification-status) and the README table, following [installation](installation.md#supervised-acceptance-test). Can share a supervised session with 1.1 only if a single PR holds the hardware slot.

### 1.5 Capability inventory confirmation

Goal: the maintainer compares the official app with the [capability inventory](control-protocol.md#capability-inventory-for-maintainer-review) and records labels, option lists, editability and firmware differences. No BLE writes. Acceptance: inventory updated; Phase 2 setter order reviewed against it. Phase 2 setters depend on this.

### 1.6 Read-only exposure of remaining status fields

Goal: surface the status fields that have no entity yet. Fields with recorded read semantics (for example `step`, `volume_memory_mode` and `mode`, see [additional status observations](control-protocol.md#additional-supervised-status-observations)) get labelled entities; all others get diagnostic raw sensors, disabled by default, without inferred meanings. Firmware fields stay raw. Acceptance: simulated Home Assistant tests with the recorded 49-field status; no new protocol claims; [bluetooth.md](bluetooth.md#entities) updated. Touches shared files (`const.py`, `translations/`, `sensor.py`), so split into small PRs if other entity work is in flight.

### 1.7 Custom card architecture decision

Goal: agree with the maintainer how the custom Lovelace card is built, shipped and tested before any frontend code lands. It adds a Node toolchain and a new release surface, so it needs explicit maintainer approval. Proposed starting point, to be checked against current Home Assistant frontend documentation:

- A TypeScript card bundled inside the integration (for example under `custom_components/topping_ble/frontend/`), served and registered by the integration, so one repository, one HACS install and one release cover both.
- Decide whether the built bundle is committed or built in release CI.
- Card unit tests, a smoke test in a real Home Assistant frontend, and a CI job.
- Ownership-map rows in [parallel work](agents/parallel-work.md#ownership-map) for the new paths.

Acceptance: a written decision (issue or PR) covering the points above; the card MVP in Phase 2 is then planned in detail.

### 1.8 Rename the device control section in bluetooth.md

Goal: the [`Mute control`](bluetooth.md#mute-control) section of bluetooth.md describes all five control entities. Rename it (for example to "Device control") and update every link to its anchor, including the README and [installation](installation.md). Acceptance: no broken anchors (the repository link test passes); no change to claims.

## Phase 2: medium term

- **Evidence-gated setters**, one issue each. Pipeline: supervised capture with the official app, then document schema and values in [control-protocol.md](control-protocol.md), then protocol encoding and validation with tests, then the entity, then simulated Home Assistant tests, then supervised Home Assistant acceptance, then the README row. Suggested order, by safety and value, to be revised after 1.5: headphone gain (treat a gain increase like a volume increase, with limits), volume step, balance, PCM filter, polarity, PEQ enable and preset, crossfeed enable and type, display mode, brightness and theme.
- **Sampling rate and signal sensors**: decode `sampling` (command 298 events) once the codes are evidenced.
- **Custom card MVP**: power, mute, volume in dB respecting limits and step, input and output selection, availability and status, with a card editor and installation documentation. Uses existing entities only.
- **Preview releases** per [releases](releases.md) as features land.

## Phase 3: later

Coarse and expected to change.

- Remaining settings: remote control, trigger, auto standby, knob and remote key assignments, Bluetooth audio and aptX, USB mode, language, screen dimming, DC protection.
- PEQ band editing and crossfeed presets (commands unknown).
- Card v2: PEQ and crossfeed panels; VU or FFT display if a BLE source exists (unknown).
- Home Assistant diagnostics download with redaction, repair issues, reconfigure flow, integration quality-scale review.
- Firmware compatibility beyond V2.63; characterisation of the ESPHome proxy route.
- 1.0 readiness: all features physically verified, card stable, decision on HACS default-repository submission (maintainer).

## Done

- Discovery and read-only status, physically verified in Home Assistant ([Bluetooth verification](bluetooth.md#physical-home-assistant-verification)).
- Configurable polling and pause; persistent monitoring; standby and wake notifications (simulated; physical verification is 1.3).
- Power, mute, volume, input and output control previews ([PR 31](https://github.com/RoniSeppala/ha-topping-ble/pull/31), physical acceptance [PR 53](https://github.com/RoniSeppala/ha-topping-ble/pull/53), fixes [PR 55](https://github.com/RoniSeppala/ha-topping-ble/pull/55)).
- Documentation drift sweep (former 1.4): the control quick reference records v0.3.0 Home Assistant mute verification, and bluetooth.md describes the control entities (done, [PR 60](https://github.com/RoniSeppala/ha-topping-ble/pull/60)).
- Preview releases up to v0.3.1 ([releases](https://github.com/RoniSeppala/ha-topping-ble/releases)).
