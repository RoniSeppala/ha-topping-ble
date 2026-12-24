# Development roadmap

Use this when: choosing what to work on next, planning a task, or preparing a release. It says what comes next, in which order and why. **How far a release is, shows its [milestone](https://github.com/RoniSeppala/ha-topping-ble/milestones)**, which is always up to date. Finished work is only [noted at the end](#done). Protocol facts, test results and safety rules are in the documents it links to.

## End goal

A Home Assistant integration for TOPPING audio devices that can be controlled over BLE. The DX5 II is the first device, and at present the only one available for testing. Other models follow [after v1.0.0](#more-topping-models), when the DX5 II is complete:

- Every setting that the official TOPPING Home app exposes over BLE is monitored, and controllable where control is verified on hardware ([capability inventory](control-protocol.md#capability-inventory-for-maintainer-review)). Firmware update, factory reset, clearing Bluetooth pairings and changing DC protection are [excluded by decision](control-protocol.md#excluded-by-decision).
- Every feature has simulated Home Assistant tests and supervised physical Home Assistant verification, recorded in the [verification results](verification.md).
- Dashboard cards ship with the integration and work with its entities.
- Installation and updates work through the Home Assistant Marketplace, and the documentation matches the behaviour.

Until then, do not describe the integration as one for the DX5 II only, and keep names, codes and ranges that belong to this model apart from what may be common to several devices. Do not build a general device layer before there is evidence from a second device.

## How to update this file

Only two kinds of PRs edit this file: [release PRs](releases.md#prepare-the-release), and tasks about the roadmap itself. Other PRs [leave it alone](agents/parallel-work.md#6-handoff), because otherwise they all conflict here.

- **The roadmap has the plan, the milestones have the state.** Goals, order, reasons and decisions belong here. Tasks, their steps and their progress belong in the issues of the [milestone](agents/parallel-work.md#milestones). Do not repeat them here.
- **The phases follow the releases.** Phase 1 is the next minor release, phase 2 is v1.0.0, and the far term is everything after that. Each release has a milestone, the far term has none. The maintainer decides the content.
- **In the release PR,** move the closed issues of the milestone to [Done](#done), and make the next release phase 1. Compare the phase with its milestone, so that both name the same tasks.
- **A task in phase 1** has one line with its goal and a link to its issue. Later phases may have plans without an issue. They get one when the work comes closer.
- **Hardware** means a supervised session with the DX5 II ([hardware testing](agents/parallel-work.md#5-hardware-testing)).
- Link evidence instead of repeating it. Progress, commands and blockers belong in the issue or PR.

## Next steps

The maintainer decided this order on 24 December 2026, after v0.9.0 was prepared as a pre-release:

1. **Prepare offline:** a test Home Assistant on a Linux computer with a Bluetooth adapter, as in the [test of v0.8.0](verification.md#local-adapter-session-v080), and a written plan for each supervised session. Only WSL was used so far, so native Linux is new.
2. **Supervised sessions with the DX5 II:** test v0.9.0 ([#222](https://github.com/RoniSeppala/ha-topping-ble/issues/222)), record the commands for PEQ filter editing ([#223](https://github.com/RoniSeppala/ha-topping-ble/issues/223)), examine a DAC that was without power ([#158](https://github.com/RoniSeppala/ha-topping-ble/issues/158)), and record the live level ([#224](https://github.com/RoniSeppala/ha-topping-ble/issues/224)).
3. **Build v0.10.0** from the recordings, test it with the device, and publish it as a pre-release.
4. **Test the newest version in the maintainer's own Home Assistant**, starting with the update from v0.8.0. Each version contains the earlier ones, so older pre-releases need no test of their own and stay pre-releases.
5. **Make exactly that version the regular release**, as [releases.md](releases.md) describes.
6. **Submit it to the [Marketplace catalogue](#marketplace-catalogue).** Not earlier: v0.9.0 changes the values that automations use, and new users should not start with the old ones.
7. **Use it every day for a few weeks**, then finish [v1.0.0](#phase-2-v100).

## Phase 1: v0.10.0

[Open and finished tasks](https://github.com/RoniSeppala/ha-topping-ble/milestone/2). The steps and the conditions for "finished" are in the issues.

- **Test v0.9.0 with the real device** ([#222](https://github.com/RoniSeppala/ha-topping-ble/issues/222), hardware). It is a pre-release, because most of it was only simulated.
- **PEQ filter editing** ([#223](https://github.com/RoniSeppala/ha-topping-ble/issues/223), hardware). Change the filters and the gain of a PEQ slot from Home Assistant. The maintainer decides how a change is kept safe, because it can make the sound louder.
- **A DAC that was without power** ([#158](https://github.com/RoniSeppala/ha-topping-ble/issues/158), hardware). Find out why it may answer Home Assistant only after the TOPPING app [has connected once](usage.md#after-the-dac-was-without-power).
- **More for the cards:** a live level or spectrum ([#224](https://github.com/RoniSeppala/ha-topping-ble/issues/224), hardware), and the number format of the user and a slider that is held while the level drops ([#225](https://github.com/RoniSeppala/ha-topping-ble/issues/225)).

## Phase 2: v1.0.0

The integration is complete for the DX5 II, tested in everyday use, and does not change in a way that breaks automations. Its [milestone](https://github.com/RoniSeppala/ha-topping-ble/milestone/3) gets most of its issues when v0.10.0 is nearly finished.

- **Everything tested:** the [list of what was not tested](untested.md) is empty, or the maintainer has accepted what remains.
- **Other firmware versions of the DX5 II** ([#150](https://github.com/RoniSeppala/ha-topping-ble/issues/150)): control is allowed only with V2.63, as a precaution, because nothing else was tested. Compare what users report, and decide how a version is added: after a supervised test, or with an option that states the risk. TOPPING offers a downgrade to V2.31, so the maintainer could also test an older version.
- **The rest of the TOPPING app:** decide whether [cloud presets and Auto EQ](#app-parity) fit a local integration.
- **Bluetooth adapters connected directly:** collect the [reports of users](https://github.com/RoniSeppala/ha-topping-ble/issues/new?template=direct-adapter.yml). Home Assistant OS, other adapters, and an adapter together with a proxy are untested. When Home Assistant uses the kernel client of its Bluetooth library itself, check whether [our own part](bluetooth.md#local-adapters-and-bluez) is still needed. Proposing the two missing pieces there would help (maintainer decision).
- **Languages:** use the corrections of native speakers. No translation was checked by one.
- **First impression:** consistent names and wording, current pictures, an installation guide tried from scratch, no unused code and no outdated documentation.
- **Guidelines:** check the [review](quality-scale.md) again, because the rules of Home Assistant and the Marketplace change.

### App parity

What the official app offers and the integration does not control yet. [Excluded functions](control-protocol.md#excluded-by-decision) are not listed.

| Group | Evidence | Planned |
| --- | --- | --- |
| PEQ filter editing, import and export of profiles | Not captured | v0.10.0 ([#223](https://github.com/RoniSeppala/ha-topping-ble/issues/223)) |
| Cloud presets, Auto EQ | Not captured. They may need TOPPING's online service | Decision before v1.0.0 |

## Far term: after v1.0.0

### More TOPPING models

Ask users of other models with Bluetooth control for the advertised name and a sanitised status, and start with reading only. Control of a model needs its own evidence and supervised tests, as it did for the DX5 II. The first candidate is the E50 II, which the official app also controls over Bluetooth. Asking owners can start earlier ([#150](https://github.com/RoniSeppala/ha-topping-ble/issues/150)). Do not claim support from a simulation, because it can only repeat what was recorded from a DX5 II.

Then separate what is specific to a model (names, codes, ranges, features, tested firmware) from the common protocol, and offer only the entities that a model has. The name, domain and card already fit several models.

### Home Assistant core

Perhaps. The integration would then come with Home Assistant. It would need the protocol as a separate library on PyPI, and the cards in a repository of their own. That is more to maintain and to release, and core has its own reviews and release dates. Until this is decided, everything stays in this repository.

### Control over USB

An idea for much later, not a plan yet. It would reach models without Bluetooth control: TOPPING's [browser tool](https://www.toppingaudio.com/download/topping-home-web-web-control-center) lists the DX1 II, DX5 II, E50 II, DX9 Discrete and D900. Other projects have worked out the USB (HID) protocol, for example [toppingctl](https://github.com/gjcourt/toppingctl), which reports it confirmed on a DX5 II. We have not tested any of this.

Decide first:

- **Where the cable goes.** The DAC would have to be connected to the computer that runs Home Assistant. In many homes its USB port is connected to a PC or streamer for music instead. That would need a small helper program on that computer, which is a second product to maintain.
- **One integration or two.** The name, the domain `topping_ble` and the connection code are about Bluetooth, and a domain cannot be renamed without a new setup for every user. A separate integration that shares the protocol code may be the better choice.
- **Whether the commands are the same.** Compare USB with Bluetooth on the DX5 II before anything is shared, and check that control does not disturb music over the same cable. Each new model needs its own evidence and an owner who can test.

## Independent of a release

- **Marketplace catalogue:** see [below](#marketplace-catalogue). After the first tested regular release that follows v0.8.0.
- **orjson advisories** ([#22](https://github.com/RoniSeppala/ha-topping-ble/issues/22), blocked: no fixed release): update in a PR of its own when a fixed release fits Home Assistant. Home Assistant already imports a patched fork instead. Its support ends on 31 May 2027, so check the issue again before then and with each Home Assistant update.
- **Pillow advisory** ([#195](https://github.com/RoniSeppala/ha-topping-ble/issues/195), blocked: no fixed release): update when Home Assistant uses a fixed version. Only the test environment contains Pillow.

### Marketplace catalogue

Goal: people find the integration by searching in the Home Assistant Marketplace, without adding the repository by its address. The Marketplace is the former HACS, and its catalogue is the repository [hacs/default](https://github.com/hacs/default). The review can take months. It needs a regular release, not a pre-release.

1. Check the [requirements](https://www.hacs.xyz/docs/publish/include/) again. They were met on 24 December 2026 ([review](quality-scale.md#marketplace)). The checks of HACS and hassfest must have passed before the release.
2. The maintainer submits the pull request, from a personal fork and a new branch, with `RoniSeppala/ha-topping-ble` added in alphabetical order to the file `integration`. Only the owner or a major contributor may do this. An agent can prepare the text.
3. After it is merged, change the installation steps in the README.

## Settled decisions

The maintainer decided these on 24 December 2026. Do not plan or propose them again without new evidence. None of them breaks a rule of the Marketplace or of the [quality scale](quality-scale.md).

- **New installations keep the present default options.** This includes those that affect safety: control is off, and the volume limits start at −50 dB. Existing installations keep their settings.
- **The power and mute sensors stay**, although the control switches show the same state. The sensors also work while control is off, and removing them would break automations.
- **No reconfigure flow.** The only setting is the Bluetooth address, and another address is another device. The quality scale exempts integrations where every change would need a new entry.
- **No entity overrides in the cards.** A card is set up by its device.
- **The protocol and the cards are part of the integration**, so that one installation and one release cover everything. This rules out Home Assistant core, which is [perhaps a goal after v1.0.0](#home-assistant-core).

## Done

By release. The [release notes](https://github.com/RoniSeppala/ha-topping-ble/releases) say what changed for users, and [verification.md](verification.md) has the test results.

- **[v0.9.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.9.0):** all languages of Home Assistant for the integration and the cards ([#175](https://github.com/RoniSeppala/ha-topping-ble/issues/175), [#183](https://github.com/RoniSeppala/ha-topping-ble/issues/183)), fixed option values and translated error messages ([#174](https://github.com/RoniSeppala/ha-topping-ble/issues/174), [#176](https://github.com/RoniSeppala/ha-topping-ble/issues/176)), a dial and a remote card with the buttons A, B, C1 and C2 ([#152](https://github.com/RoniSeppala/ha-topping-ble/issues/152)), one design for all cards ([PR 189](https://github.com/RoniSeppala/ha-topping-ble/pull/189)), names of the PEQ profiles ([#154](https://github.com/RoniSeppala/ha-topping-ble/issues/154), [#206](https://github.com/RoniSeppala/ha-topping-ble/issues/206)), recovery from internal errors ([#170](https://github.com/RoniSeppala/ha-topping-ble/issues/170)), a fix for the volume dial ([#205](https://github.com/RoniSeppala/ha-topping-ble/issues/205)), messages under **Repairs** ([#213](https://github.com/RoniSeppala/ha-topping-ble/issues/213)), a form for mistakes in a language ([#207](https://github.com/RoniSeppala/ha-topping-ble/issues/207)), a review against the [quality scale](quality-scale.md) and the Marketplace requirements ([#211](https://github.com/RoniSeppala/ha-topping-ble/issues/211)), tests of every language in a browser ([#215](https://github.com/RoniSeppala/ha-topping-ble/issues/215)), and fewer CI runs with a milestone for each release ([#221](https://github.com/RoniSeppala/ha-topping-ble/issues/221)).
- **[v0.8.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.8.0):** Bluetooth adapters connected directly, without the GATT client of BlueZ ([#164](https://github.com/RoniSeppala/ha-topping-ble/issues/164), [#155](https://github.com/RoniSeppala/ha-topping-ble/issues/155)), help for a DAC that does not answer after it was without power ([PR 161](https://github.com/RoniSeppala/ha-topping-ble/pull/161)), and the [list of what was not tested](untested.md) ([PR 167](https://github.com/RoniSeppala/ha-topping-ble/pull/167)).
- **[v0.7.1](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.7.1):** the first regular release, with the [recorded results](verification.md#v070-acceptance-sessions) of v0.7.0 ([PR 156](https://github.com/RoniSeppala/ha-topping-ble/pull/156)).
- **[v0.7.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.7.0):** compact, medium and expanded cards ([PR 146](https://github.com/RoniSeppala/ha-topping-ble/pull/146)), changes that wait for each other ([PR 142](https://github.com/RoniSeppala/ha-topping-ble/pull/142)), sensors and an action for the enabled choices ([PR 145](https://github.com/RoniSeppala/ha-topping-ble/pull/145)), and the persistent mode as default ([PR 149](https://github.com/RoniSeppala/ha-topping-ble/pull/149)).
- **[v0.6.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.6.0) and [v0.6.1](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.6.1):** the first dashboard card with its editor ([#67](https://github.com/RoniSeppala/ha-topping-ble/issues/67), [PR 116](https://github.com/RoniSeppala/ha-topping-ble/pull/116), [PR 120](https://github.com/RoniSeppala/ha-topping-ble/pull/120), [PR 121](https://github.com/RoniSeppala/ha-topping-ble/pull/121)), its test in a real browser ([PR 123](https://github.com/RoniSeppala/ha-topping-ble/pull/123)), documentation for users ([PR 117](https://github.com/RoniSeppala/ha-topping-ble/pull/117), [PR 127](https://github.com/RoniSeppala/ha-topping-ble/pull/127)), and the icon ([PR 129](https://github.com/RoniSeppala/ha-topping-ble/pull/129)).
- **[v0.5.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.5.0):** controls for the remaining settings, memory, scenes and remote buttons ([PR 99](https://github.com/RoniSeppala/ha-topping-ble/pull/99), [PR 101](https://github.com/RoniSeppala/ha-topping-ble/pull/101), [PR 103](https://github.com/RoniSeppala/ha-topping-ble/pull/103)), the PEQ slot and filters read from the device ([PR 105](https://github.com/RoniSeppala/ha-topping-ble/pull/105)), **Control state** and pending changes ([PR 107](https://github.com/RoniSeppala/ha-topping-ble/pull/107)), and readable sensors ([PR 97](https://github.com/RoniSeppala/ha-topping-ble/pull/97), [PR 113](https://github.com/RoniSeppala/ha-topping-ble/pull/113)).
- **[v0.4.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.4.0):** display, filter, gain, balance, PEQ and crossfeed controls ([PR 81](https://github.com/RoniSeppala/ha-topping-ble/pull/81), [PR 83](https://github.com/RoniSeppala/ha-topping-ble/pull/83), [PR 85](https://github.com/RoniSeppala/ha-topping-ble/pull/85)), the diagnostics download ([PR 66](https://github.com/RoniSeppala/ha-topping-ble/pull/66)), and the captured commands for the remaining settings ([PR 77](https://github.com/RoniSeppala/ha-topping-ble/pull/77), [PR 96](https://github.com/RoniSeppala/ha-topping-ble/pull/96)).
- **[v0.3.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.3.0) and [v0.3.1](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.3.1):** power, volume, input and output control ([PR 31](https://github.com/RoniSeppala/ha-topping-ble/pull/31), [PR 53](https://github.com/RoniSeppala/ha-topping-ble/pull/53), [PR 55](https://github.com/RoniSeppala/ha-topping-ble/pull/55)).
- **[v0.2.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.2.0):** mute control ([PR 17](https://github.com/RoniSeppala/ha-topping-ble/pull/17), [PR 18](https://github.com/RoniSeppala/ha-topping-ble/pull/18)).
- **[v0.1.0](https://github.com/RoniSeppala/ha-topping-ble/releases/tag/v0.1.0):** discovery, status, polling and persistent monitoring ([PR 8](https://github.com/RoniSeppala/ha-topping-ble/pull/8), [PR 12](https://github.com/RoniSeppala/ha-topping-ble/pull/12), [PR 14](https://github.com/RoniSeppala/ha-topping-ble/pull/14), [PR 15](https://github.com/RoniSeppala/ha-topping-ble/pull/15)).
