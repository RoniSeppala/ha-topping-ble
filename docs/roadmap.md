# Development roadmap

Use this when: choosing what to work on next, planning a task, or finishing one. This is the shared plan from the current state of the repository to the end goal. It is a plan, not an evidence record: protocol facts, verification results and safety rules live in the documents it links to.

## End goal

A TOPPING DX5 II Home Assistant integration over BLE where:

- Every setting that the official TOPPING Home app exposes over BLE is monitored, and controllable where control is verified on hardware ([capability inventory](control-protocol.md#capability-inventory-for-maintainer-review)). Firmware update, factory reset, clearing Bluetooth pairings and changing DC protection are [excluded by decision](control-protocol.md#excluded-by-decision).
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
| 1.2 | orjson dependency advisories | blocked (no fixed upstream release, [#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22)) | no | none |
| 1.3 | Outstanding physical Home Assistant verification | planned, in the 1.16 session | yes | the hardware slot |
| 1.16 | Evidence for the remaining settings, PEQ filters and meter stream | in progress ([PR 96](https://github.com/RoniSeppala/ha-topping-ble/pull/96)) | yes | the hardware slot |
| 1.17 | Labels in the raw status sensors, fixed entity list | in progress ([PR 97](https://github.com/RoniSeppala/ha-topping-ble/pull/97)) | no | none |
| 1.18 | Controls for the remaining plain settings | planned | yes | 1.16 |
| 1.19 | Enabled inputs, outputs and switching ranges | planned | yes | 1.16, 1.18 |
| 1.20 | Loud settings and scenes | planned | yes | 1.16, 1.19 |
| 1.21 | PEQ state, filters and boost in the volume limits | planned | yes | 1.16, 1.20 |
| 1.22 | Card readiness: pending values and the reason control is unavailable | planned | yes | 1.21 |
| 1.23 | v0.5.0 acceptance | planned | yes | 1.17 to 1.22; the hardware slot |
| 1.24 | v0.5.0 preview release | planned | no | 1.23 |
| 1.10 | Card toolchain, skeleton and CI | planned | no | 1.24 |
| 1.11 | Serve and register the card from the integration | planned | no | 1.10 |
| 1.12 | Card MVP and visual editor | planned | no | 1.10 |
| 1.13 | Card smoke test in a real Home Assistant frontend | planned | no | 1.11, 1.12 |
| 1.14 | Card documentation and supervised physical acceptance | planned | yes | 1.13; the hardware slot |

### 1.2 orjson dependency advisories

Goal: resolve [#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22) as a dedicated dependency PR once a compatible fixed release exists. The assessment in the issue found none and confirmed that Home Assistant already imports a patched fork instead. Support for that fork currently ends on 31 May 2027, so check the issue again before then and with each Home Assistant update.

### 1.3 Outstanding physical Home Assistant verification

Goal: close the last "Partial" monitoring cell in the [README](../README.md) verification table by comparing the remaining status fields with the device menus. The [Windows bridge session](bluetooth.md#windows-bridge-session-pr-75) and the [ESPHome proxy session](bluetooth.md#esphome-proxy-session-v040) covered the rest. Acceptance: results recorded in [Bluetooth verification](bluetooth.md#verification-status) and the README table, following [installation](installation.md#supervised-acceptance-test).

### v0.5.0: complete sensors and controls (1.16 to 1.24)

Goal: every setting that the official app offers over BLE is readable in Home Assistant, and controllable where the evidence allows it, so that the card starts on a complete and stable set of entities. The [app parity](#app-parity) table lists the settings. Not included, by maintainer decision: PEQ band editing and profile import and export (moved to [Phase 3](#phase-3-later)), cloud presets and Auto EQ.

- **1.16 Evidence**: capture what has no recorded setter yet, send the captured setters directly, and record for each change that can recall a level whether it cancels mute. Also decode the PEQ filters, look for a way to read PEQ on/off after connecting, and decide whether the live level and spectrum are feasible.
- **1.17 Labelled sensors**: sensors with documented codes show the app's label and keep the number as an attribute. Entity identifiers stay.
- **1.18 Plain settings**: language, S/PDIF input, input switching mode, remote control, remote mute, key assignments, triggers, Bluetooth audio, aptX and USB mode. Includes confirming a change that drops the connection.
- **1.19 Ranges**: switches for the enabled inputs, outputs and switching ranges. The active route and the last remaining choice cannot be turned off.
- **1.20 Loud settings**: volume memory, line out mode, scenes, custom buttons, and input or output changes that recall a stored level. A new option decides when they are allowed: only while muted (default), at any time within the limits, or at any time. If a change turns out to cancel mute, it stays read-only until the maintainer decides. PEQ and crossfeed memory are included.
- **1.21 PEQ**: read the slot, gain and filters after connecting, and include the largest possible boost in the limit checks. Preset names are never logged or stored.
- **1.22 Card readiness**: show the requested value while a change is pending and keep the newest request, which removes the [known limitation](bluetooth.md#command-execution-and-recovery) on quick repeated changes. Say why control is unavailable. Document the entities and attributes that the card may rely on.
- **1.23 Acceptance**: every new control in both connection modes, plus a short check through an ESPHome proxy.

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

- **Recover from an unexpected internal error in persistent mode**: an unhandled exception ends the monitoring task, and the entities stay unavailable and Reconnect does nothing until the integration is reloaded. No trigger is known.
- **Preview releases** per [releases](releases.md) as features land.

### App parity

Everything the official app offers that the integration does not control yet. The v0.5.0 task is given for each group. "Captured" means the app's setter is [recorded](control-protocol.md#setters-for-the-remaining-settings-pr-77); it still needs a direct test before implementation.

| Group | Evidence | Needed before a control | Task |
| --- | --- | --- | --- |
| Language, S/PDIF input choice, input switching mode | Captured | Direct test | 1.18 |
| Remote control on or off, remote mute behaviour | Captured | Direct test. The integration currently requires one remote mute setting, so review that check | 1.18 |
| Knob and remote key assignments | Captured in part | Capture the choices with unknown codes, then a direct test | 1.18 |
| Power trigger, trigger output | Captured | Direct test with nothing connected to the triggers. Both can switch other equipment, and the integration currently requires one setting of each | 1.18 |
| Bluetooth audio, aptX | Captured | Direct test, including recovery, because aptX drops the connection | 1.18 |
| USB mode (UAC 1.0 or 2.0) | Not captured | Capture, and accept that USB audio is interrupted | 1.18 |
| Enabled inputs and outputs, switching ranges | Recorded without a fixture | Capture again, then rules for disabling the active route | 1.19 |
| Volume, PEQ and crossfeed memory modes | Captured | Safety rules first: a change can recall a much louder level | 1.20 |
| Line out mode (PRE or fixed DAC) | Reported by the device only | Capture the setter. Safety rules first: fixed DAC is full level | 1.20 |
| Scene recall C1 and C2, custom buttons A and B | Not captured | Capture what is sent and what changes. Safety rules first: a scene may change volume, gain or output | 1.20 |
| PEQ filter read-out | Recorded, units inferred | Confirm units and filter types against the app | 1.21 |
| PEQ band editing, profile import and export | Not captured | After 1.21 | Phase 3 |
| Cloud presets, Auto EQ | Not captured | Decide whether they fit a local integration, because they may need TOPPING's online service | none |

## Phase 3: later

Coarse and expected to change.

- PEQ band editing, and profile import and export, after the filter read-out in 1.21.
- Card v2: PEQ and crossfeed panels; VU or FFT display from the [live meter stream](protocol.md#live-meter-stream), if a way to start it is found.
- Translatable text: connection modes, sensor states and error messages are hard-coded in English.
- Repair issues, reconfigure flow, integration quality-scale review.
- Firmware compatibility beyond V2.63; the controls, fresh mode and recovery not yet tested through an ESPHome proxy, and a local adapter.
- Settle overlapping entities before 1.0: the power and mute sensors duplicate the control switches, and four raw sensors duplicate readable ones. Removing entities after 1.0 would break automations.
- 1.0 readiness: all features physically verified, card stable, decision on HACS default-repository submission (maintainer).

## Done

- Discovery and read-only status, physically verified in Home Assistant ([Bluetooth verification](bluetooth.md#physical-home-assistant-verification)).
- Configurable polling and pause; persistent monitoring; standby and wake notifications (simulated, and physically through a Windows bridge in [PR 75](https://github.com/RoniSeppala/ha-topping-ble/pull/75)).
- Deferred v0.3.x control findings (former 1.1): early wake, rapid volume changes in fresh mode and wake while muted ([PR 75](https://github.com/RoniSeppala/ha-topping-ble/pull/75)).
- Power, mute, volume, input and output control previews ([PR 31](https://github.com/RoniSeppala/ha-topping-ble/pull/31), physical acceptance [PR 53](https://github.com/RoniSeppala/ha-topping-ble/pull/53), fixes [PR 55](https://github.com/RoniSeppala/ha-topping-ble/pull/55)).
- Documentation drift sweep (former 1.4): the control quick reference records v0.3.0 Home Assistant mute verification, and bluetooth.md describes the control entities (done, [PR 60](https://github.com/RoniSeppala/ha-topping-ble/pull/60)).
- Read-only exposure of remaining status fields (former 1.6): labelled volume step, volume memory and output mode sensors, and disabled-by-default diagnostic raw sensors (done, [PR 64](https://github.com/RoniSeppala/ha-topping-ble/pull/64)).
- Device control section renamed in bluetooth.md (former 1.8, done, [PR 63](https://github.com/RoniSeppala/ha-topping-ble/pull/63)).
- Home Assistant diagnostics download with identifier redaction (former 1.9, done, [PR 66](https://github.com/RoniSeppala/ha-topping-ble/pull/66)).
- Custom card architecture decision (former 1.7): the card is bundled in the integration, as recorded in [#67](https://github.com/RoniSeppala/ha-topping-ble/issues/67); the MVP is planned as 1.10 to 1.14 (done, [PR 68](https://github.com/RoniSeppala/ha-topping-ble/pull/68)).
- Capability inventory confirmed against the official app, with captured setters for the remaining settings (former 1.5, [PR 77](https://github.com/RoniSeppala/ha-topping-ble/pull/77)).
- Live meter stream tolerated in both connection modes (former 1.15, simulated, [PR 79](https://github.com/RoniSeppala/ha-topping-ble/pull/79)).
- Sampling rate sensor from the [verified codes](protocol.md#sampling-codes) ([PR 81](https://github.com/RoniSeppala/ha-topping-ble/pull/81)).
- Display, VU meter, dimming, PCM filter and polarity controls ([PR 81](https://github.com/RoniSeppala/ha-topping-ble/pull/81)), headphone gain, volume step and balance controls ([PR 83](https://github.com/RoniSeppala/ha-topping-ble/pull/83)), PEQ and crossfeed controls ([PR 85](https://github.com/RoniSeppala/ha-topping-ble/pull/85)), and their physical acceptance through a Windows bridge ([PR 87](https://github.com/RoniSeppala/ha-topping-ble/pull/87)).
- Options dialog and entity grouping tidied ([PR 89](https://github.com/RoniSeppala/ha-topping-ble/pull/89)), and monitoring and three controls checked through an ESPHome proxy ([PR 91](https://github.com/RoniSeppala/ha-topping-ble/pull/91)).
- Repository review: agent rules trimmed to what is used, outdated documentation corrected and issue forms added ([PR 72](https://github.com/RoniSeppala/ha-topping-ble/pull/72)), control safety tests strengthened and the integration simplified ([PR 73](https://github.com/RoniSeppala/ha-topping-ble/pull/73)), and one status-read path for both connection modes ([PR 74](https://github.com/RoniSeppala/ha-topping-ble/pull/74)).
- Preview releases up to v0.4.0 ([releases](https://github.com/RoniSeppala/ha-topping-ble/releases)).
