# Development roadmap

Use this when: choosing what to work on next, planning a task, or finishing one. This is the shared plan from the current state of the repository to the end goal. It is a plan, not an evidence record: protocol facts, verification results and safety rules live in the documents it links to.

## End goal

A TOPPING DX5 II Home Assistant integration over BLE where:

- Every setting that the official TOPPING Home app exposes over BLE is monitored, and controllable where control is verified on hardware ([capability inventory](control-protocol.md#capability-inventory-for-maintainer-review)). Firmware update, factory reset, clearing Bluetooth pairings and changing DC protection are [excluded by decision](control-protocol.md#excluded-by-decision).
- Every feature has simulated Home Assistant tests and supervised physical Home Assistant verification, recorded in the [verification results](verification.md).
- A custom Lovelace card ships with the integration and works with its entities.
- Installation and updates work through the Home Assistant Marketplace, and the documentation matches the behaviour.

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
| 1.11 | Serve and register the card from the integration | planned | no | 1.10 |
| 1.12 | Card MVP and visual editor | planned | no | 1.10 |
| 1.13 | Card smoke test in a real Home Assistant frontend | planned | no | 1.11, 1.12 |
| 1.14 | Card documentation and supervised physical acceptance | planned | yes | 1.13; the hardware slot |
| 1.25 | README and documentation for users | in progress (#117) | no | none |
| 1.26 | Native Bluetooth adapter test | planned | yes | 1.13; the hardware slot |

Phase 1 ends with v0.6.0, the first release without the pre-release flag. One supervised session on its release commit covers 1.14 and 1.26.

### Custom card MVP (1.10 to 1.14)

The architecture follows the maintainer's decision in [#67](https://github.com/RoniSeppala/ha-topping-ble/issues/67): a TypeScript and Lit card bundled in this repository, with its source in `frontend/` and one committed, reproducible ES module bundle at `custom_components/topping_ble/frontend/topping-ble-card.js`. The integration serves and registers the bundle, so one Marketplace install and one release cover both. Where the proposal left a choice open, the plan uses the simpler option. The maintainer can still change it in review of 1.10:

- npm with a committed lockfile and `npm ci`, because npm needs no tool beyond Node itself.
- esbuild as the only bundler, because it adds the fewest dependencies.
- Configuration by device, with the native form editor (`getConfigForm`). Optional entity overrides are left for card v2, because the entity keys are fixed by a test.
- The cache-busting version comes from `manifest.json` at registration (`?v=<version>`), so release preparation never needs a Node rebuild.

Every tool version was checked against its upstream source, not taken from the proposal.

Safety invariants for every card task:

- The card calls only the standard services of the existing entities (switch, number, select, button), and relies only on the [documented keys and attributes](usage.md#what-dashboards-can-rely-on). Firmware, ceiling, step and freshness checks stay in the integration, never in the card.
- Controls follow the entity state, and show a requested value as unconfirmed while the entity's `pending` attribute is true. An unavailable or unknown entity is shown as such and offers no action, with the reason from **Control state**. The volume range, step and maximum come from the entity's `min`, `max`, `step` and `effective_maximum_db`, never from card configuration.
- Volume is sent on release or an explicit step press, not while dragging.

### 1.10 Card toolchain, skeleton and CI

Goal: a minimal card that registers its custom element and card-picker metadata and renders a placeholder, plus the Node toolchain and the CI to keep it reproducible. This is a reserved-area PR with maintainer approval: it adds the Node version file, `frontend/package.json`, the lockfile and TypeScript configuration, a `frontend` CI job required by `CI required` (locked install, strict type check, unit tests, clean rebuild with `git diff --exit-code` on the committed bundle), npm audit in the advisory dependency job, `linguist-generated` for the bundle, and the setup and check commands in [development](development.md). It also adds the [ownership-map](agents/parallel-work.md#ownership-map) rows for the new paths in the same PR, because the repository test rejects rows that match no tracked file. Acceptance: CI passes on Windows, Linux and macOS for the Python checks and on Linux for the frontend job; a rebuild from a clean checkout reproduces the committed bundle byte for byte; no runtime network imports.

### 1.11 Serve and register the card from the integration

Goal: the integration serves the bundle once per Home Assistant process and adds it as an extra frontend module, following the [official pattern](https://contributors.home-assistant.io/marketplace/guides/integrations/#bring-your-own-frontend-code): `frontend` and `http` in `dependencies`, `StaticPathConfig` without cache headers, and `frontend.add_extra_js_url` with the version. Unlike the official example, both steps run in `async_setup`, because the entry setup fails while the device is unreachable and the dashboard would then show a missing element instead of an unavailable card. Touches `__init__.py` (shared) and `manifest.json` (reserved), so no other PR may hold either. Acceptance: simulated Home Assistant tests show the bundle is served with a JavaScript content type, the versioned module URL is registered once, also after reloads and while the device is unreachable, the package still imports without Home Assistant, and the distribution test confirms the bundle ships in the source archive. Can run in parallel with 1.12, because it does not edit the bundle.

### 1.12 Card MVP and visual editor

Goal: power, mute, volume in decibels, input and output selection, and availability and status for one configured DX5 II, using existing entities only. Entities are resolved from the selected device by integration and translation key, as described in [what dashboards can rely on](usage.md#what-dashboards-can-rely-on). Includes the configuration form, the card-picker stub configuration and `setConfig` validation. Acceptance: unit tests with synthetic `hass` objects cover awake, standby, muted, fixed DAC mode (volume unavailable), pending values, every control state, unavailable and unknown states, 0.5 and 1 dB steps, the ceiling taken from the entity, no service call during a drag, step buttons that respect the bounds, and the editor's `config-changed` flow; the rebuilt bundle is committed.

### 1.13 Card smoke test in a real Home Assistant frontend

Goal: a CI job that starts the Home Assistant container at the version pinned for the `ha-test` group in `pyproject.toml` (the minimum in `hacs.json`), referenced by image digest, with the integration mounted read-only, a disposable configuration and a paused entry, so no Bluetooth is needed. A Playwright Chromium test then checks that the module loads, the card renders on a dashboard without console errors and the editor opens. Acceptance: the job passes in CI and runs locally on Linux or WSL with Docker; it follows the CI pinning and permission rules in [development](development.md#continuous-integration).

### 1.14 Card documentation and supervised physical acceptance

Goal: the card in the [README](../README.md) and the [usage reference](usage.md), and a supervised session in which every card control is checked against the device under the existing [acceptance procedure](hardware-testing.md#supervised-acceptance-test) and stop conditions, through an ESPHome proxy and in both connection modes. Acceptance: results recorded in [verification](verification.md#verification-status); the device is restored and confirmed by a fresh full status.

### 1.25 README and documentation for users

Goal: a README for people who want to install and use the integration, with the full reference in [usage](usage.md). Installation follows the Marketplace, which replaced HACS in Home Assistant 2026.11. Test results and test procedures move to [verification](verification.md) and [hardware testing](hardware-testing.md). Acceptance: every step of the installation has been followed in a clean Home Assistant; no evidence is lost; no setup message refers to testing.

### 1.26 Native Bluetooth adapter test

Goal: find out whether the integration works when Home Assistant uses a Bluetooth adapter directly, through Linux and BlueZ. [Another project](https://github.com/facemanfacey/dx5ii-ble-control) reports that BlueZ writes to the Client Supported Features characteristic after connecting and that the device then stops answering. An integration cannot prevent that write. Acceptance: discovery, status and representative controls tested in both connection modes with unmodified BlueZ, or the failure reproduced and its cause shown with a BlueZ build that skips the write; the README states the result. A negative result does not hold back the release.

## Phase 2: medium term

- **Recover from an unexpected internal error in persistent mode**: an unhandled exception ends the monitoring task, and the entities stay unavailable and Reconnect does nothing until the integration is reloaded. No trigger is known.
- **orjson dependency advisories** (former 1.2, blocked: no fixed upstream release): resolve [#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22) as a dedicated dependency PR once a compatible fixed release exists. The assessment in the issue found none and confirmed that Home Assistant already imports a patched fork instead. Support for that fork currently ends on 31 May 2027, so check the issue again before then and with each Home Assistant update.
- **Releases** per [releases](releases.md) as features land.

### App parity

Everything the official app offers that the integration does not control yet.

| Group | Evidence | Needed before a control | Task |
| --- | --- | --- | --- |
| PEQ band editing, profile import and export | Not captured | Captured setters and value ranges | Phase 3 |
| Cloud presets, Auto EQ | Not captured | Decide whether they fit a local integration, because they may need TOPPING's online service | none |

## Phase 3: later

Coarse and expected to change.

- PEQ band editing, and profile import and export. The filters can already be [read](usage.md#peq-slot-and-filters).
- Card v2: PEQ and crossfeed panels; optional entity overrides; VU or FFT display from the [live meter stream](protocol.md#live-meter-stream), which Home Assistant can [start without the app](protocol.md#live-meter-stream).
- Translatable text: connection modes, sensor states and error messages are hard-coded in English. The translations in [Phase 4](#phase-4-polish-before-10) need this first.
- Repair issues and a reconfigure flow.
- Firmware compatibility beyond V2.63; most controls not yet tested through an ESPHome proxy; and, if 1.26 fails, support for native Bluetooth adapters.
- Settle overlapping entities before 1.0: the power and mute sensors duplicate the control switches. The four raw sensors that duplicate readable ones are diagnostic and disabled by default since v0.5.0. Removing entities after 1.0 would break automations.

## Phase 4: polish before 1.0

The last step, once the features and the card are finished. It adds no features.

- **Marketplace guidelines**: review the repository against the current [Marketplace requirements](https://contributors.home-assistant.io/marketplace/reference/repository-structure/): README, description and topics, brand images, metadata, releases and both validators without ignored checks.
- **Every language that Home Assistant supports**: translate the integration and the card into each language in the [Home Assistant language list](https://github.com/home-assistant/frontend/blob/master/src/translations/translationMetadata.json) (65 in December 2026, including English). Decide first how translations are checked and how later text changes reach every language. A test should compare the keys and placeholders of each language with English.
- **Home Assistant guidelines**: review against the [integration quality scale](https://developers.home-assistant.io/docs/core/integration-quality-scale/) and record why any rule does not apply.
- **First impression**: consistent names and wording for entities, options and errors; README screenshots; an installation guide tried from scratch; no unused code or outdated documentation.
- **1.0 readiness**: all features physically verified, card stable, listing in the Marketplace catalogue decided (maintainer; possible from v0.6.0).

## Done

- Discovery and read-only status, physically verified in Home Assistant ([Bluetooth verification](verification.md#physical-home-assistant-verification)).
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
- Evidence for every remaining setting, the PEQ filter units and the start of the meter stream (former 1.16), and the comparison of the status fields that closed the monitoring verification (former 1.3, [PR 96](https://github.com/RoniSeppala/ha-topping-ble/pull/96)).
- Controls for language, inputs, remote, key functions, triggers, Bluetooth audio, aptX and USB mode (former 1.18, [PR 99](https://github.com/RoniSeppala/ha-topping-ble/pull/99)).
- Switches for the enabled inputs, outputs and switching ranges (former 1.19, [PR 101](https://github.com/RoniSeppala/ha-topping-ble/pull/101)).
- Volume, PEQ and crossfeed memory, line out mode, scenes and remote buttons, with an [option](usage.md#changes-that-can-recall-a-louder-level) for changes that can recall a louder level (former 1.20, [PR 103](https://github.com/RoniSeppala/ha-topping-ble/pull/103)).
- PEQ slot, gain and filters read from the device, with the largest possible boost as a sensor and in the volume limits (former 1.21, [PR 105](https://github.com/RoniSeppala/ha-topping-ble/pull/105)).
- Requested values shown until they are confirmed, the newest request kept, a sensor for the reason why control is unavailable, and the [entities and attributes](usage.md#what-dashboards-can-rely-on) that the card may rely on (former 1.22, [PR 107](https://github.com/RoniSeppala/ha-topping-ble/pull/107)).
- v0.5.0 controls accepted on the physical device in both connection modes, with fixes for the first route change after DAC mode, quick reconnection and USB mode (former 1.23, [PR 109](https://github.com/RoniSeppala/ha-topping-ble/pull/109)).
- Labels in the diagnostic status sensors, and a fixed list of entity identifiers (former 1.17, [PR 97](https://github.com/RoniSeppala/ha-topping-ble/pull/97)).
- Readable volume and headphone gain sensors, with the raw values moved to the diagnostic section ([PR 113](https://github.com/RoniSeppala/ha-topping-ble/pull/113)).
- Options dialog and entity grouping tidied ([PR 89](https://github.com/RoniSeppala/ha-topping-ble/pull/89)), and monitoring and three controls checked through an ESPHome proxy ([PR 91](https://github.com/RoniSeppala/ha-topping-ble/pull/91)).
- Representative v0.5.0 controls [checked through an ESPHome proxy](verification.md#esphome-proxy-session-v050) before the release (former 1.24, [PR 111](https://github.com/RoniSeppala/ha-topping-ble/pull/111)).
- Repository review: agent rules trimmed to what is used, outdated documentation corrected and issue forms added ([PR 72](https://github.com/RoniSeppala/ha-topping-ble/pull/72)), control safety tests strengthened and the integration simplified ([PR 73](https://github.com/RoniSeppala/ha-topping-ble/pull/73)), and one status-read path for both connection modes ([PR 74](https://github.com/RoniSeppala/ha-topping-ble/pull/74)).
- Preview releases up to v0.5.0 ([releases](https://github.com/RoniSeppala/ha-topping-ble/releases)).
