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
| 1.2 | orjson dependency advisories | blocked (no fixed upstream release, [#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22)) | no | none |
| 1.3 | Outstanding physical Home Assistant verification | planned | yes | 1.1 or after it (one hardware slot) |
| 1.5 | Capability inventory confirmation | planned | no BLE writes | none |
| 1.10 | Card toolchain, skeleton and CI | planned | no | none |
| 1.11 | Serve and register the card from the integration | planned | no | 1.10 |
| 1.12 | Card MVP and visual editor | planned | no | 1.10 |
| 1.13 | Card smoke test in a real Home Assistant frontend | planned | no | 1.11, 1.12 |
| 1.14 | Card documentation and supervised physical acceptance | planned | yes | 1.13; the hardware slot |

### 1.1 Deferred v0.3.x control findings

Goal: diagnose and fix the findings in [#56](https://github.com/RoniSeppala/ha-topping-ble/issues/56): wake shortly after an integration power-off fails verification in persistent mode, fresh-mode entities became unavailable during rapid volume changes, and wake while muted is rejected. Physically retest the v0.3.1 fixes listed there, and fresh polling, which now shares its read path with persistent mode ([#71](https://github.com/RoniSeppala/ha-topping-ble/issues/71)), before releasing that change. Acceptance: each finding fixed with logged evidence and a regression test, or documented as a known limitation with the maintainer's agreement; test device restored and confirmed by fresh full status. Background: [PR 53 observations](control-protocol.md#home-assistant-acceptance-observations-pr-53).

### 1.2 orjson dependency advisories

Goal: resolve [#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22) as a dedicated dependency PR once a compatible fixed release exists. The assessment in the issue found none and confirmed that Home Assistant already imports a patched fork instead. Support for that fork currently ends on 31 May 2027, so check the issue again before then and with each Home Assistant update.

### 1.3 Outstanding physical Home Assistant verification

Goal: close the "Pending" and "Partial" monitoring cells in the [README](../README.md) verification table: configurable polling and pause, the rest of persistent monitoring (long sessions and Reconnect), standby and wake notifications, and the remaining status fields. Record the connection route (local adapter or ESPHome proxy) and firmware. Acceptance: results recorded in [Bluetooth verification](bluetooth.md#verification-status) and the README table, following [installation](installation.md#supervised-acceptance-test). Can share a supervised session with 1.1 only if a single PR holds the hardware slot.

### 1.5 Capability inventory confirmation

Goal: the maintainer compares the official app with the [capability inventory](control-protocol.md#capability-inventory-for-maintainer-review) and records labels, option lists, editability and firmware differences. No BLE writes. Acceptance: inventory updated; Phase 2 setter order reviewed against it. Phase 2 setters depend on this.

### Custom card MVP (1.10 to 1.14)

The architecture follows the maintainer's decision in [#67](https://github.com/RoniSeppala/ha-topping-ble/issues/67): a TypeScript and Lit card bundled in this repository, with its source in `frontend/` and one committed, reproducible ES module bundle at `custom_components/topping_ble/frontend/topping-ble-card.js`. The integration serves and registers the bundle, so one HACS `integration` install and one release cover both. Where the proposal left a choice open, the plan uses the simpler option. The maintainer can still change it in review of 1.10:

- npm with a committed lockfile and `npm ci`, because npm needs no tool beyond Node itself.
- esbuild as the only bundler, because it adds the fewest dependencies.
- Configuration by device, with optional entity overrides and the native form editor (`getConfigForm`).
- The cache-busting version comes from `manifest.json` at registration (`?v=<version>`), so release preparation never needs a Node rebuild.

Every tool version is checked against its upstream source when 1.10 lands, not taken from the proposal.

Safety invariants for every card task:

- The card calls only the standard services of the existing entities (switch, number, select, button). Firmware, ceiling, step and freshness checks stay in the integration, never in the card.
- Controls follow the entity state. An unavailable or unknown entity is shown as such and offers no action. The volume range, step and maximum come from the entity's `min`, `max`, `step` and `effective_maximum_db`, never from card configuration.
- Volume is sent on release or an explicit step press, not while dragging.

### 1.10 Card toolchain, skeleton and CI

Goal: a minimal card that registers its custom element and card-picker metadata and renders a placeholder, plus the Node toolchain and the CI to keep it reproducible. This is a reserved-area PR with maintainer approval: it adds the Node version file, `frontend/package.json`, the lockfile and TypeScript configuration, a `frontend` CI job required by `CI required` (locked install, strict type check, unit tests, clean rebuild with `git diff --exit-code` on the committed bundle), npm audit in the advisory dependency job, `linguist-generated` for the bundle, and the setup and check commands in [development](development.md). It also adds the [ownership-map](agents/parallel-work.md#ownership-map) rows for the new paths in the same PR, because the repository test rejects rows that match no tracked file. Acceptance: CI passes on Windows, Linux and macOS for the Python checks and on Linux for the frontend job; a rebuild from a clean checkout reproduces the committed bundle byte for byte; no runtime network imports.

### 1.11 Serve and register the card from the integration

Goal: the integration serves the bundle once per Home Assistant process and adds it as an extra frontend module, without making `frontend` a hard dependency. Use `async_setup` with `StaticPathConfig` and `async_register_static_paths`, a guard against duplicate registration, `after_dependencies` for `frontend` and `http` in `manifest.json`, and `async_when_setup` for `frontend.add_extra_js_url`. Touches `__init__.py` (shared) and `manifest.json` (reserved), so no other PR may hold either. Acceptance: simulated Home Assistant tests show the bundle is served with a JavaScript content type, the versioned module URL is registered when `frontend` is set up, reloads and multiple entries register once, the headless BLE tests still pass without the frontend package, and the distribution test confirms the bundle ships in the source archive. Can run in parallel with 1.12, because it does not edit the bundle.

### 1.12 Card MVP and visual editor

Goal: power, mute, volume in decibels, input and output selection, and availability and status for one configured DX5 II, using existing entities only. Entities are resolved from the selected device by integration and translation key, with optional explicit entity overrides. Includes the configuration form, the card-picker stub configuration and `setConfig` validation. Acceptance: unit tests with synthetic `hass` objects cover awake, standby, muted, fixed DAC mode (volume unavailable), control disabled, unavailable and unknown states, 0.5 and 1 dB steps, the ceiling taken from the entity, no service call during a drag, step buttons that respect the bounds, and the editor's `config-changed` flow; the rebuilt bundle is committed.

### 1.13 Card smoke test in a real Home Assistant frontend

Goal: a CI job that starts the Home Assistant container at the version pinned for the `ha-test` group in `pyproject.toml` (the minimum in `hacs.json`), referenced by image digest, with the integration mounted read-only, a disposable configuration and a paused entry, so no Bluetooth is needed. A Playwright Chromium test then checks that the module loads, the card renders on a dashboard without console errors and the editor opens. Acceptance: the job passes in CI and runs locally on Linux or WSL with Docker; it follows the CI pinning and permission rules in [development](development.md#continuous-integration).

### 1.14 Card documentation and supervised physical acceptance

Goal: installation and usage documentation for the card in [installation](installation.md) and the README, and a supervised session in which every card control is checked against the device under the existing [acceptance procedure](installation.md#supervised-acceptance-test) and stop conditions. Acceptance: README verification row and [Bluetooth verification](bluetooth.md#verification-status) results recorded; the device is restored and confirmed by a fresh full status.

## Phase 2: medium term

- **Evidence-gated setters**, one issue each. Pipeline: supervised capture with the official app, then document schema and values in [control-protocol.md](control-protocol.md), then protocol encoding and validation with tests, then the entity, then simulated Home Assistant tests, then supervised Home Assistant acceptance, then the README row. Suggested order, by safety and value, to be revised after 1.5: headphone gain (treat a gain increase like a volume increase, with limits), volume step, balance, PCM filter, polarity, PEQ enable and preset, crossfeed enable and type, display mode, brightness and theme.
- **Sampling rate and signal sensors**: decode `sampling` (command 298 events) once the codes are evidenced.
- **Say why control is unavailable**: control is tied to exact firmware codes and settings, so a device firmware update would disable every control entity with no explanation in Home Assistant. Show the reason, for example as a repair issue or an entity attribute.
- **Recover from an unexpected internal error in persistent mode**: an unhandled exception ends the monitoring task, and the entities stay unavailable and Reconnect does nothing until the integration is reloaded. No trigger is known.
- **Preview releases** per [releases](releases.md) as features land.

## Phase 3: later

Coarse and expected to change.

- Remaining settings: remote control, trigger, auto standby, knob and remote key assignments, Bluetooth audio and aptX, USB mode, language, screen dimming, DC protection.
- PEQ band editing and crossfeed presets (commands unknown).
- Card v2: PEQ and crossfeed panels; VU or FFT display if a BLE source exists (unknown).
- Translatable text: connection modes, sensor states and error messages are hard-coded in English.
- Repair issues, reconfigure flow, integration quality-scale review.
- Firmware compatibility beyond V2.63; characterisation of the ESPHome proxy route.
- Settle overlapping entities before 1.0: the power and mute sensors duplicate the control switches, and some raw sensors duplicate labelled ones. Removing entities after 1.0 would break automations.
- 1.0 readiness: all features physically verified, card stable, decision on HACS default-repository submission (maintainer).

## Done

- Discovery and read-only status, physically verified in Home Assistant ([Bluetooth verification](bluetooth.md#physical-home-assistant-verification)).
- Configurable polling and pause; persistent monitoring; standby and wake notifications (simulated; physical verification is 1.3).
- Power, mute, volume, input and output control previews ([PR 31](https://github.com/RoniSeppala/ha-topping-ble/pull/31), physical acceptance [PR 53](https://github.com/RoniSeppala/ha-topping-ble/pull/53), fixes [PR 55](https://github.com/RoniSeppala/ha-topping-ble/pull/55)).
- Documentation drift sweep (former 1.4): the control quick reference records v0.3.0 Home Assistant mute verification, and bluetooth.md describes the control entities (done, [PR 60](https://github.com/RoniSeppala/ha-topping-ble/pull/60)).
- Read-only exposure of remaining status fields (former 1.6): labelled volume step, volume memory and output mode sensors, and disabled-by-default diagnostic raw sensors (done, [PR 64](https://github.com/RoniSeppala/ha-topping-ble/pull/64)).
- Device control section renamed in bluetooth.md (former 1.8, done, [PR 63](https://github.com/RoniSeppala/ha-topping-ble/pull/63)).
- Home Assistant diagnostics download with identifier redaction (former 1.9, done, [PR 66](https://github.com/RoniSeppala/ha-topping-ble/pull/66)).
- Custom card architecture decision (former 1.7): the card is bundled in the integration, as recorded in [#67](https://github.com/RoniSeppala/ha-topping-ble/issues/67); the MVP is planned as 1.10 to 1.14 (done, [PR 68](https://github.com/RoniSeppala/ha-topping-ble/pull/68)).
- Repository review: agent rules trimmed to what is used, outdated documentation corrected and issue forms added ([PR 72](https://github.com/RoniSeppala/ha-topping-ble/pull/72)), control safety tests strengthened and the integration simplified ([PR 73](https://github.com/RoniSeppala/ha-topping-ble/pull/73)), and one status-read path for both connection modes ([PR 74](https://github.com/RoniSeppala/ha-topping-ble/pull/74)).
- Preview releases up to v0.3.1 ([releases](https://github.com/RoniSeppala/ha-topping-ble/releases)).
