# Development roadmap

Use this when: choosing what to work on next, planning a task, or finishing one. This is the shared plan from the current state of the repository to the end goal. It is a plan, not an evidence record: protocol facts, verification results and safety rules live in the documents it links to.

## End goal

A Home Assistant integration for TOPPING audio devices that can be controlled over BLE. The DX5 II is the first device, and at present the only one available for testing. Other models follow [after 1.0](#after-10-more-devices), when the DX5 II is complete:

- Every setting that the official TOPPING Home app exposes over BLE is monitored, and controllable where control is verified on hardware ([capability inventory](control-protocol.md#capability-inventory-for-maintainer-review)). Firmware update, factory reset, clearing Bluetooth pairings and changing DC protection are [excluded by decision](control-protocol.md#excluded-by-decision).
- Every feature has simulated Home Assistant tests and supervised physical Home Assistant verification, recorded in the [verification results](verification.md).
- A custom Lovelace card ships with the integration and works with its entities.
- Installation and updates work through the Home Assistant Marketplace, and the documentation matches the behaviour.

Until then, do not describe the integration as one for the DX5 II only, and keep names, codes and ranges that belong to this model apart from what may be common to several devices. Do not build a general device layer before there is evidence from a second device.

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
| 1.14 | Card documentation and supervised physical acceptance | documentation done (#127), acceptance planned | yes | the hardware slot |
| 1.25 | README and documentation for users | written (#117), installation check planned | no | the next published preview |
| 1.26 | Native Bluetooth adapter test | planned | yes | the hardware slot |

Phase 1 ends with the first release without the pre-release flag. The first session, on v0.6.1, found that changes in fresh mode often expired through a proxy, so v0.6.1 stays a pre-release. One supervised session on the release commit covers 1.14 and 1.26.

### Custom card MVP (1.10 to 1.14)

The architecture follows the maintainer's decision in [#67](https://github.com/RoniSeppala/ha-topping-ble/issues/67): a TypeScript and Lit card bundled in this repository, with its source in `frontend/` and one committed, reproducible ES module bundle at `custom_components/topping_ble/frontend/topping-ble-card.js`. The integration serves and registers the bundle, so one Marketplace install and one release cover both. Where the proposal left a choice open, the plan uses the simpler option. The maintainer can still change it in review of 1.10:

- npm with a committed lockfile and `npm ci`, because npm needs no tool beyond Node itself.
- esbuild as the only bundler, because it adds the fewest dependencies.
- Configuration by device, with the native form editor (`getConfigForm`). Optional entity overrides are left for later, because the entity keys are fixed by a test.
- The cache-busting version comes from `manifest.json` at registration (`?v=<version>`), so release preparation never needs a Node rebuild.

Every tool version was checked against its upstream source, not taken from the proposal.

Safety invariants for every card task:

- The card calls only the standard services of the existing entities (switch, number, select, button), and relies only on the [documented keys and attributes](usage.md#what-dashboards-can-rely-on). Firmware, ceiling, step and freshness checks stay in the integration, never in the card.
- Controls follow the entity state, and show a requested value as unconfirmed while the entity's `pending` attribute is true. An unavailable or unknown entity is shown as such and offers no action, with the reason from **Control state**. The volume range, step and maximum come from the entity's `min`, `max`, `step` and `effective_maximum_db`, never from card configuration.
- Volume is sent on release or an explicit step press, not while dragging.

### 1.14 Card documentation and supervised physical acceptance

Goal: the card in the [README](../README.md) and the [usage reference](usage.md), and a supervised session in which every card control is checked against the device under the existing [acceptance procedure](hardware-testing.md#supervised-acceptance-test) and stop conditions, through an ESPHome proxy and in both connection modes. Acceptance: results recorded in [verification](verification.md#verification-status); the device is restored and confirmed by a fresh full status.

### 1.25 README and documentation for users

Goal: a README for people who want to install and use the integration, with the full reference in [usage](usage.md). Installation follows the Marketplace, which replaced HACS in Home Assistant 2026.11. Test results and test procedures move to [verification](verification.md) and [hardware testing](hardware-testing.md). Acceptance: every step of the installation has been followed in a clean Home Assistant; no evidence is lost; no setup message refers to testing.

### 1.26 Native Bluetooth adapter test

Goal: find out whether the integration works when Home Assistant uses a Bluetooth adapter directly, through Linux and BlueZ. [Another project](https://github.com/facemanfacey/dx5ii-ble-control) reports that BlueZ writes to the Client Supported Features characteristic after connecting and that the device then stops answering. An integration cannot prevent that write. Acceptance: discovery, status and representative controls tested in both connection modes with unmodified BlueZ, or the failure reproduced and its cause shown with a BlueZ build that skips the write; the README states the result. A negative result does not hold back the release.

## Phase 2: medium term

- **Review the default options**: decide again which values suit a new installation, now that the controls and the card are tested. This covers monitoring, polling interval, device control, the volume limits and the changes that can recall a louder level. New installations already start in persistent mode ([#147](https://github.com/RoniSeppala/ha-topping-ble/issues/147)). Existing installations keep their settings. The maintainer decides about the defaults that affect safety.
- **One design for all cards, and two new ones** ([#152](https://github.com/RoniSeppala/ha-topping-ble/issues/152)): the issue lists where the cards differ today.
    - The same header on every card: icon, name, power button, and a status line with the online dot, input and sampling rate in the same place. Controls that look the same behave the same, built from shared parts.
    - A **remote** card that works like a remote control, and a minimal **dial** card with the large volume dial of the expanded card.
    - The buttons A, B, C1 and C2 on the remote card and some of the others, with their function and the reason if they cannot be used.
- **Names of the PEQ profiles** ([#154](https://github.com/RoniSeppala/ha-topping-ble/issues/154)): show the names stored on the device in the cards, next to the number of the slot. The integration already receives them with the PEQ and drops them today. They stay out of logs and diagnostics.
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
- More for the cards: optional entity overrides; VU or FFT display from the [live meter stream](protocol.md#live-meter-stream), which Home Assistant can [start without the app](protocol.md#live-meter-stream).
- Translatable text: connection modes, sensor states and error messages are hard-coded in English. The translations in [Phase 4](#phase-4-polish-before-10) need this first.
- Repair issues and a reconfigure flow.
- **Other firmware versions of the DX5 II**: control is allowed only with V2.63 (Bluetooth firmware 1.04), because nothing else has been tested. This is a precaution, not a known limit of the device. Collect the versions and status fields that users report, compare them with the known ones, and decide how a version is added: after a supervised test, or with an option that states the risk (maintainer decision, because it affects safety). TOPPING offers a downgrade to V2.31, so an older version could also be tested on the maintainer's device, if the maintainer decides that this is worth the risk ([#150](https://github.com/RoniSeppala/ha-topping-ble/issues/150)).
- Most controls not yet tested through an ESPHome proxy; and, if 1.26 fails, support for native Bluetooth adapters.
- Settle overlapping entities before 1.0: the power and mute sensors duplicate the control switches. The four raw sensors that duplicate readable ones are diagnostic and disabled by default since v0.5.0. Removing entities after 1.0 would break automations.

## Phase 4: polish before 1.0

The last step, once the features and the card are finished. It adds no features.

- **Marketplace guidelines**: review the repository against the current [Marketplace requirements](https://contributors.home-assistant.io/marketplace/reference/repository-structure/): README, description and topics, brand images, metadata, releases and both validators without ignored checks.
- **Every language that Home Assistant supports**: translate the integration and the card into each language in the [Home Assistant language list](https://github.com/home-assistant/frontend/blob/master/src/translations/translationMetadata.json) (65 in December 2026, including English). Decide first how translations are checked and how later text changes reach every language. A test should compare the keys and placeholders of each language with English.
- **Home Assistant guidelines**: review against the [integration quality scale](https://developers.home-assistant.io/docs/core/integration-quality-scale/) and record why any rule does not apply.
- **First impression**: consistent names and wording for entities, options and errors; README screenshots; an installation guide tried from scratch; no unused code or outdated documentation.
- **1.0 readiness**: all features physically verified, card stable, listing in the [Marketplace catalogue](#marketplace-catalogue).

## Marketplace catalogue

Goal: people find the integration by searching in the Home Assistant Marketplace, without adding the repository by its address. The Marketplace is the former HACS, and its catalogue is the repository [hacs/default](https://github.com/hacs/default). This does not need to wait for 1.0. It can start as soon as there is a full release, and reviews can take months, so submit early.

1. Publish the first release without the pre-release flag. A tag alone is not enough.
2. Check the [requirements](https://www.hacs.xyz/docs/publish/include/) again: description, topics, issues, licence, `hacs.json`, brand icon, and the HACS and Hassfest validators without errors or ignored checks.
3. The maintainer submits the pull request, from a personal fork and a new branch, with `RoniSeppala/ha-topping-ble` added in alphabetical order to the file `integration`. Only the owner or a major contributor may do this. An agent can prepare the text.
4. After it is merged, change the installation steps in the README.

## After 1.0: more devices

- **More TOPPING models**: ask users of other models with Bluetooth control for the advertised name and a sanitised status, and start with reading only. Control of a model needs its own evidence and supervised tests, as it did for the DX5 II. The first candidate is the E50 II, which the official app also controls over Bluetooth. Asking owners can start before 1.0 ([#150](https://github.com/RoniSeppala/ha-topping-ble/issues/150)). Do not claim support from a simulation, because it can only repeat what was recorded from a DX5 II.
- Then separate what is specific to a model (names, codes, ranges, features, tested firmware) from the common protocol, and offer only the entities that a model has. The name, domain and card already fit several models.

### Control over USB

An idea for much later, not a plan yet. It would reach models without Bluetooth control: TOPPING's [browser tool](https://www.toppingaudio.com/download/topping-home-web-web-control-center) lists the DX1 II, DX5 II, E50 II, DX9 Discrete and D900. Other projects have worked out the USB (HID) protocol, for example [toppingctl](https://github.com/gjcourt/toppingctl), which reports it confirmed on a DX5 II. We have not tested any of this.

Decide first:

- **Where the cable goes.** The DAC would have to be connected to the computer that runs Home Assistant. In many homes its USB port is connected to a PC or streamer for music instead. That would need a small helper program on that computer, which is a second product to maintain.
- **One integration or two.** The name, the domain `topping_ble` and the connection code are about Bluetooth, and a domain cannot be renamed without a new setup for every user. A separate integration that shares the protocol code may be the better choice.
- **Whether the commands are the same.** Compare USB with Bluetooth on the DX5 II before anything is shared, and check that control does not disturb music over the same cable. Each new model needs its own evidence and an owner who can test.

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
- PEQ slot, gain and filters read from the device, with the largest possible boost as a sensor (former 1.21, [PR 105](https://github.com/RoniSeppala/ha-topping-ble/pull/105)). The volume limits counted that boost until v0.6.1.
- Requested values shown until they are confirmed, the newest request kept, a sensor for the reason why control is unavailable, and the [entities and attributes](usage.md#what-dashboards-can-rely-on) that the card may rely on (former 1.22, [PR 107](https://github.com/RoniSeppala/ha-topping-ble/pull/107)).
- v0.5.0 controls accepted on the physical device in both connection modes, with fixes for the first route change after DAC mode, quick reconnection and USB mode (former 1.23, [PR 109](https://github.com/RoniSeppala/ha-topping-ble/pull/109)).
- Labels in the diagnostic status sensors, and a fixed list of entity identifiers (former 1.17, [PR 97](https://github.com/RoniSeppala/ha-topping-ble/pull/97)).
- Readable volume and headphone gain sensors, with the raw values moved to the diagnostic section ([PR 113](https://github.com/RoniSeppala/ha-topping-ble/pull/113)).
- Options dialog and entity grouping tidied ([PR 89](https://github.com/RoniSeppala/ha-topping-ble/pull/89)), and monitoring and three controls checked through an ESPHome proxy ([PR 91](https://github.com/RoniSeppala/ha-topping-ble/pull/91)).
- Representative v0.5.0 controls [checked through an ESPHome proxy](verification.md#esphome-proxy-session-v050) before the release (former 1.24, [PR 111](https://github.com/RoniSeppala/ha-topping-ble/pull/111)).
- Repository review: agent rules trimmed to what is used, outdated documentation corrected and issue forms added ([PR 72](https://github.com/RoniSeppala/ha-topping-ble/pull/72)), control safety tests strengthened and the integration simplified ([PR 73](https://github.com/RoniSeppala/ha-topping-ble/pull/73)), and one status-read path for both connection modes ([PR 74](https://github.com/RoniSeppala/ha-topping-ble/pull/74)).
- Card toolchain, placeholder card and the CI job that rebuilds the committed bundle (former 1.10, [PR 116](https://github.com/RoniSeppala/ha-topping-ble/pull/116)).
- The integration serves the dashboard card and loads it in the frontend, also while the device is unreachable (former 1.11, [PR 120](https://github.com/RoniSeppala/ha-topping-ble/pull/120)).
- Dashboard card with power, mute, volume, input and output, and its visual editor (former 1.12, [PR 121](https://github.com/RoniSeppala/ha-topping-ble/pull/121)).
- The card and its editor tested in a disposable Home Assistant with a real browser, in CI and locally (former 1.13, [PR 123](https://github.com/RoniSeppala/ha-topping-ble/pull/123)).
- A [format for release notes](releases.md#release-notes) that puts what users notice first ([PR 125](https://github.com/RoniSeppala/ha-topping-ble/pull/125)).
- Other settings can be changed while a change is still being confirmed, and volume changes in persistent mode need no status read before them (simulated, to be tested in the next supervised session, [#139](https://github.com/RoniSeppala/ha-topping-ble/issues/139)).
- Readable sensors for the enabled inputs, outputs, PCM filters, PEQ slots and crossfeed presets, next to the raw ones, and an [action](usage.md#enabled-choices) that sets them (simulated, to be compared with the device in the next supervised session, [#130](https://github.com/RoniSeppala/ha-topping-ble/issues/130)).
- Preview releases up to v0.5.0 ([releases](https://github.com/RoniSeppala/ha-topping-ble/releases)).
