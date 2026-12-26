# Development roadmap

Use this when: choosing what to work on next, planning a task, or preparing a release. It says what comes next, in which order and why. **How far a release is, shows its [milestone](https://github.com/RoniSeppala/ha-topping-control/milestones)**, which is always up to date. Finished work is only [noted at the end](#done). Protocol facts, test results and safety rules are in the documents it links to.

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
- **The phases follow the releases.** Phase 1 is the next planned release, and phase 2 the one after it. Each has a milestone. The maintainer decides the content.
- **In the release PR,** move the closed issues of the milestone to [Done](#done), and make the next release phase 1. Compare the phase with its milestone, so that both name the same tasks.
- **A task in phase 1** has one line with its goal and a link to its issue. Later phases may have plans without an issue. They get one when the work comes closer.
- **Hardware** means a supervised session with the DX5 II ([hardware testing](agents/parallel-work.md#5-hardware-testing)).
- Link evidence instead of repeating it. Progress, commands and blockers belong in the issue or PR.

## Next steps

The maintainer decided this order on 24 December 2026. The reviews were added on 25 December, and the new name was decided on 26 December.

1. **Publish v0.8.1**, a regular release that only announces the new name to users of v0.8.0.
2. **Publish v0.11.0** as a pre-release, the first version called TOPPING Control. The new banner comes first, in a pull request of its own.
3. **Test the newest version in the maintainer's own Home Assistant**, starting with v0.8.1 and the [move to the new name](usage.md#move-from-topping-ble). Each version contains the earlier ones, so older pre-releases need no test of their own and stay pre-releases.
4. **Make exactly that version the regular release**, as [releases.md](releases.md) describes.
5. **Submit it to the [Marketplace catalogue](#marketplace-catalogue).** Not earlier: v0.9.0 changed the values that automations use, and v0.11.0 the name. New users should start with neither of the old ones.
6. **Use it every day for a few weeks**, and [review the cards](#phase-1-v100) meanwhile.
7. **Review the whole repository**, and publish [v1.0.0](#phase-1-v100).

## Phase 1: v1.0.0

[Open and finished tasks](https://github.com/RoniSeppala/ha-topping-control/milestone/3). The integration is complete for the DX5 II, tested in everyday use, and does not change in a way that breaks automations.

- **The cards as a whole** ([#231](https://github.com/RoniSeppala/ha-topping-control/issues/231)): consolidate, add and improve. There are eight, made one after another.
- **A full review of the repository** ([#233](https://github.com/RoniSeppala/ha-topping-control/issues/233)), as the last task before the release. After v1.0.0, names, options, entities, actions and card options can no longer change freely.
- **Everything tested:** the [list of what was not tested](untested.md) is empty, or the maintainer has accepted what remains.
- **Working after a power cut without the TOPPING app** ([#158](https://github.com/RoniSeppala/ha-topping-control/issues/158)). The cause is known: the DAC waits for an authentication. The maintainer decides later whether the integration should do this. Until then, the [workaround](usage.md#after-the-dac-was-without-power) stays. This does not hold up v1.0.0.
- **Other firmware versions of the DX5 II** ([#150](https://github.com/RoniSeppala/ha-topping-control/issues/150)): control is allowed only with V2.63, as a precaution, because nothing else was tested. Compare what users report, and decide how a version is added: after a supervised test, or with an option that states the risk. TOPPING offers a downgrade to V2.31, so the maintainer could also test an older version.
- **The rest of the TOPPING app:** decide about the [functions that are still missing](#app-parity).
- **Bluetooth adapters connected directly:** collect the [reports of users](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=direct-adapter.yml). Home Assistant OS, other adapters, and an adapter together with a proxy are untested. When Home Assistant uses the kernel client of its Bluetooth library itself, check whether [our own part](bluetooth.md#local-adapters-and-bluez) is still needed. Proposing the two missing pieces there would help (maintainer decision).
- **Languages:** use the corrections of native speakers. No translation was checked by one.
- **The README in other languages** ([#237](https://github.com/RoniSeppala/ha-topping-control/issues/237)): review whether it needs them. It is only in English, also the installation and the safety advice. Leaving it so is a possible result.
- **First impression:** consistent names and wording, current pictures, an installation guide tried from scratch, no unused code and no outdated documentation.
- **Guidelines:** check the [review](quality-scale.md) again, because the rules of Home Assistant and the Marketplace change.

### App parity

What the official app offers and the integration does not control yet. [Excluded functions](control-protocol.md#excluded-by-decision) and [cloud presets](#settled-decisions) are not listed.

| Group | Evidence | Planned |
| --- | --- | --- |
| Adding, renaming, deleting, importing and exporting PEQ profiles | [Captured](control-protocol.md#peq-edits-pr-226) in the app, not sent by us. An export is a text that the app makes | [#238](https://github.com/RoniSeppala/ha-topping-control/issues/238), in v1.0.0 |
| Auto EQ | Not captured. It may need TOPPING's online service | Decision before v1.0.0 |

## Phase 2: v2.0.0

[Open and finished tasks](https://github.com/RoniSeppala/ha-topping-control/milestone/4). Control over USB is planned. The rest are ideas for much later that are not decided, and each needs answers before it becomes a task.

### Control over USB

Planned as a part of this integration ([#234](https://github.com/RoniSeppala/ha-topping-control/issues/234)), as the maintainer decided on 26 December 2026. A DAC can be connected both ways, and only one integration can apply the same limits to both. The entities, cards and safety rules can be shared. It would reach models without Bluetooth control: TOPPING's [browser tool](https://www.toppingaudio.com/download/topping-home-web-web-control-center) lists the DX1 II, DX5 II, E50 II, DX9 Discrete and D900. Other projects have worked out the USB (HID) protocol, for example [toppingctl](https://github.com/gjcourt/toppingctl), which reports it confirmed on a DX5 II. We have not tested any of this.

**A DAC on another computer:** in many homes the USB port of the DAC is connected to a PC or streamer for music, not to the computer that runs Home Assistant. That needs a small helper program on the other computer. It is a sister project with a repository of its own, and this integration supports it once direct control works ([#241](https://github.com/RoniSeppala/ha-topping-control/issues/241)).

Find out first:

- **Whether Home Assistant can reach** the control interface of the DAC in each type of installation.
- **Whether the commands do the same.** From the source of toppingctl, the message format differs, and the setting values that were compared match. Compare USB with Bluetooth on the DX5 II before anything is shared, and check that control does not disturb music over the same cable. Each new model needs its own evidence and an owner who can test.

### More TOPPING models

Ask users of other models with Bluetooth control for the advertised name and a sanitised status, and start with reading only. Control of a model needs its own evidence and supervised tests, as it did for the DX5 II. The first candidate is the E50 II, which the official app also controls over Bluetooth. Asking owners can start earlier ([#150](https://github.com/RoniSeppala/ha-topping-control/issues/150)). Do not claim support from a simulation, because it can only repeat what was recorded from a DX5 II.

Then separate what is specific to a model (names, codes, ranges, features, tested firmware) from the common protocol, and offer only the entities that a model has. The name, domain and cards already fit several models, also devices that are not DACs.

### Home Assistant core

Perhaps. The integration would then come with Home Assistant. It would need the protocol as a separate library on PyPI, and the cards in a repository of their own. That is more to maintain and to release, and core has its own reviews and release dates. Until this is decided, everything stays in this repository.

## Independent of a release

- **Marketplace catalogue:** see [below](#marketplace-catalogue). After the first tested regular release that follows v0.8.0.
- **orjson advisories** ([#22](https://github.com/RoniSeppala/ha-topping-control/issues/22), blocked: no fixed release): update in a PR of its own when a fixed release fits Home Assistant. Home Assistant already imports a patched fork instead. Its support ends on 31 May 2027, so check the issue again before then and with each Home Assistant update.
- **Pillow advisory** ([#195](https://github.com/RoniSeppala/ha-topping-control/issues/195), blocked: no fixed release): update when Home Assistant uses a fixed version. Only the test environment contains Pillow.

### Marketplace catalogue

Goal: people find the integration by searching in the Home Assistant Marketplace, without adding the repository by its address. The Marketplace is the former HACS, and its catalogue is the repository [hacs/default](https://github.com/hacs/default). The review can take months. It needs a regular release, not a pre-release.

1. Check the [requirements](https://www.hacs.xyz/docs/publish/include/) again. They were met on 24 December 2026 ([review](quality-scale.md#marketplace)). The checks of HACS and hassfest must have passed before the release.
2. The maintainer submits the pull request, from a personal fork and a new branch, with `RoniSeppala/ha-topping-control` added in alphabetical order to the file `integration`. Only the owner or a major contributor may do this. An agent can prepare the text.
3. After it is merged, change the installation steps in the README.

## Settled decisions

The maintainer decided these on 24 December 2026, the last but one on 25 December, and the last one on 26 December. Do not plan or propose them again without new evidence. None of them breaks a rule of the Marketplace or of the [quality scale](quality-scale.md).

- **New installations keep the present default options.** This includes those that affect safety: control is off, and the volume limits start at −50 dB. Existing installations keep their settings.
- **The power and mute sensors stay**, although the control switches show the same state. The sensors also work while control is off, and removing them would break automations.
- **No reconfigure flow.** The only setting is the Bluetooth address, and another address is another device. The quality scale exempts integrations where every change would need a new entry.
- **No entity overrides in the cards.** A card is set up by its device.
- **The protocol and the cards are part of the integration**, so that one installation and one release cover everything. This rules out Home Assistant core, which is [perhaps a goal after v1.0.0](#home-assistant-core).
- **No cloud presets for the PEQ.** They do not fit a local integration.
- **The name is TOPPING Control** (`topping_control`, [#232](https://github.com/RoniSeppala/ha-topping-control/issues/232)). It names neither a connection type nor a kind of device, so control over USB and other devices fit. There is no automatic transfer from TOPPING BLE.

## Done

By release. The [release notes](https://github.com/RoniSeppala/ha-topping-control/releases) say what changed for users, and [verification.md](verification.md) has the test results. Up to v0.10.0 the integration was called TOPPING BLE.

- **[v0.11.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.11.0):** the new name, TOPPING Control ([#232](https://github.com/RoniSeppala/ha-topping-control/issues/232), [#242](https://github.com/RoniSeppala/ha-topping-control/issues/242)), and an answer for a status read that a reload interrupts ([#239](https://github.com/RoniSeppala/ha-topping-control/issues/239)).
- **[v0.10.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.10.0):** a supervised test of v0.9.0 ([#222](https://github.com/RoniSeppala/ha-topping-control/issues/222)), changes of the PEQ filters with an option that limits the boost ([#223](https://github.com/RoniSeppala/ha-topping-control/issues/223)), the input level ([#224](https://github.com/RoniSeppala/ha-topping-control/issues/224)), a PEQ card, sliders that let go and the number format of the user ([#225](https://github.com/RoniSeppala/ha-topping-control/issues/225)), and a card for the settings ([#227](https://github.com/RoniSeppala/ha-topping-control/issues/227)).
- **[v0.9.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.9.0):** all languages of Home Assistant for the integration and the cards ([#175](https://github.com/RoniSeppala/ha-topping-control/issues/175), [#183](https://github.com/RoniSeppala/ha-topping-control/issues/183)), fixed option values and translated error messages ([#174](https://github.com/RoniSeppala/ha-topping-control/issues/174), [#176](https://github.com/RoniSeppala/ha-topping-control/issues/176)), a dial and a remote card with the buttons A, B, C1 and C2 ([#152](https://github.com/RoniSeppala/ha-topping-control/issues/152)), one design for all cards ([PR 189](https://github.com/RoniSeppala/ha-topping-control/pull/189)), names of the PEQ profiles ([#154](https://github.com/RoniSeppala/ha-topping-control/issues/154), [#206](https://github.com/RoniSeppala/ha-topping-control/issues/206)), recovery from internal errors ([#170](https://github.com/RoniSeppala/ha-topping-control/issues/170)), a fix for the volume dial ([#205](https://github.com/RoniSeppala/ha-topping-control/issues/205)), messages under **Repairs** ([#213](https://github.com/RoniSeppala/ha-topping-control/issues/213)), a form for mistakes in a language ([#207](https://github.com/RoniSeppala/ha-topping-control/issues/207)), a review against the [quality scale](quality-scale.md) and the Marketplace requirements ([#211](https://github.com/RoniSeppala/ha-topping-control/issues/211)), tests of every language in a browser ([#215](https://github.com/RoniSeppala/ha-topping-control/issues/215)), and fewer CI runs with a milestone for each release ([#221](https://github.com/RoniSeppala/ha-topping-control/issues/221)).
- **[v0.8.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.8.0):** Bluetooth adapters connected directly, without the GATT client of BlueZ ([#164](https://github.com/RoniSeppala/ha-topping-control/issues/164), [#155](https://github.com/RoniSeppala/ha-topping-control/issues/155)), help for a DAC that does not answer after it was without power ([PR 161](https://github.com/RoniSeppala/ha-topping-control/pull/161)), and the [list of what was not tested](untested.md) ([PR 167](https://github.com/RoniSeppala/ha-topping-control/pull/167)).
- **[v0.7.1](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.7.1):** the first regular release, with the [recorded results](verification.md#v070-acceptance-sessions) of v0.7.0 ([PR 156](https://github.com/RoniSeppala/ha-topping-control/pull/156)).
- **[v0.7.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.7.0):** compact, medium and expanded cards ([PR 146](https://github.com/RoniSeppala/ha-topping-control/pull/146)), changes that wait for each other ([PR 142](https://github.com/RoniSeppala/ha-topping-control/pull/142)), sensors and an action for the enabled choices ([PR 145](https://github.com/RoniSeppala/ha-topping-control/pull/145)), and the persistent mode as default ([PR 149](https://github.com/RoniSeppala/ha-topping-control/pull/149)).
- **[v0.6.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.6.0) and [v0.6.1](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.6.1):** the first dashboard card with its editor ([#67](https://github.com/RoniSeppala/ha-topping-control/issues/67), [PR 116](https://github.com/RoniSeppala/ha-topping-control/pull/116), [PR 120](https://github.com/RoniSeppala/ha-topping-control/pull/120), [PR 121](https://github.com/RoniSeppala/ha-topping-control/pull/121)), its test in a real browser ([PR 123](https://github.com/RoniSeppala/ha-topping-control/pull/123)), documentation for users ([PR 117](https://github.com/RoniSeppala/ha-topping-control/pull/117), [PR 127](https://github.com/RoniSeppala/ha-topping-control/pull/127)), and the icon ([PR 129](https://github.com/RoniSeppala/ha-topping-control/pull/129)).
- **[v0.5.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.5.0):** controls for the remaining settings, memory, scenes and remote buttons ([PR 99](https://github.com/RoniSeppala/ha-topping-control/pull/99), [PR 101](https://github.com/RoniSeppala/ha-topping-control/pull/101), [PR 103](https://github.com/RoniSeppala/ha-topping-control/pull/103)), the PEQ slot and filters read from the device ([PR 105](https://github.com/RoniSeppala/ha-topping-control/pull/105)), **Control state** and pending changes ([PR 107](https://github.com/RoniSeppala/ha-topping-control/pull/107)), and readable sensors ([PR 97](https://github.com/RoniSeppala/ha-topping-control/pull/97), [PR 113](https://github.com/RoniSeppala/ha-topping-control/pull/113)).
- **[v0.4.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.4.0):** display, filter, gain, balance, PEQ and crossfeed controls ([PR 81](https://github.com/RoniSeppala/ha-topping-control/pull/81), [PR 83](https://github.com/RoniSeppala/ha-topping-control/pull/83), [PR 85](https://github.com/RoniSeppala/ha-topping-control/pull/85)), the diagnostics download ([PR 66](https://github.com/RoniSeppala/ha-topping-control/pull/66)), and the captured commands for the remaining settings ([PR 77](https://github.com/RoniSeppala/ha-topping-control/pull/77), [PR 96](https://github.com/RoniSeppala/ha-topping-control/pull/96)).
- **[v0.3.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.3.0) and [v0.3.1](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.3.1):** power, volume, input and output control ([PR 31](https://github.com/RoniSeppala/ha-topping-control/pull/31), [PR 53](https://github.com/RoniSeppala/ha-topping-control/pull/53), [PR 55](https://github.com/RoniSeppala/ha-topping-control/pull/55)).
- **[v0.2.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.2.0):** mute control ([PR 17](https://github.com/RoniSeppala/ha-topping-control/pull/17), [PR 18](https://github.com/RoniSeppala/ha-topping-control/pull/18)).
- **[v0.1.0](https://github.com/RoniSeppala/ha-topping-control/releases/tag/v0.1.0):** discovery, status, polling and persistent monitoring ([PR 8](https://github.com/RoniSeppala/ha-topping-control/pull/8), [PR 12](https://github.com/RoniSeppala/ha-topping-control/pull/12), [PR 14](https://github.com/RoniSeppala/ha-topping-control/pull/14), [PR 15](https://github.com/RoniSeppala/ha-topping-control/pull/15)).
