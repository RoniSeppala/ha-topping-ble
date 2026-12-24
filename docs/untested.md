# Not tested in a real Home Assistant

Use this when: preparing a release, adding something that the maintainer cannot test, or checking whether a feature has been tested in everyday use.

This is the one list of everything that is released, or about to be, without a recorded test in a **real Home Assistant**: an installation in normal use, with its own Bluetooth connection to the device. A test installation that exists only for one session does not count, and neither does the private Windows bridge, even with the real device. Such tests are still good evidence, so the list names them. The results are in [verification.md](verification.md), and the rules are in the [release guide](releases.md#features-that-were-not-tested).

**Have you used something from this list?** Please [open an issue](https://github.com/RoniSeppala/ha-topping-ble/issues/new?title=Tested%3A%20), whether it worked or not.

## Features and fixes

| What | Since | Tested instead | Missing | Permission |
| --- | --- | --- | --- | --- |
| Recovery from an unexpected internal error in persistent mode ([PR 184](https://github.com/RoniSeppala/ha-topping-ble/pull/184)) | v0.9.0 | Simulated | A real error. None is known, so it cannot be caused on purpose | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Names of the PEQ profiles, as an attribute of **PEQ maximum boost** ([PR 188](https://github.com/RoniSeppala/ha-topping-ble/pull/188), [PR 209](https://github.com/RoniSeppala/ha-topping-ble/pull/209)) | v0.9.0 | Simulated, and with the real device in a test installation ([results](verification.md#native-linux-session-v090)). The names are in the order EQ1 to EQ7, and a profile cannot be without a name. With more or fewer than seven profiles no names are shown | Everyday use, and when a new name appears after renaming a profile in the TOPPING app | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Card texts in the language of the user ([PR 191](https://github.com/RoniSeppala/ha-topping-ble/pull/191)) | v0.9.0 | Simulated, in real browsers in all languages with an invented device, and with the real device in a test installation in Finnish and Arabic ([results](verification.md#native-linux-session-v090)) | Everyday use in another language, also one that is written from right to left | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Options and states as fixed values that Home Assistant translates ([PR 187](https://github.com/RoniSeppala/ha-topping-ble/pull/187)) | v0.9.0 | Simulated, and with the real device in a test installation in English, Finnish and Arabic, with an automation ([results](verification.md#native-linux-session-v090)) | Everyday use | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Error messages that Home Assistant translates ([PR 190](https://github.com/RoniSeppala/ha-topping-ble/pull/190)) | v0.9.0 | Simulated, and one message with the real device in a test installation in English, Finnish and Arabic ([results](verification.md#native-linux-session-v090)) | Everyday use, and the other messages | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Messages under **Repairs** for a DAC that does not answer and for missing permissions of the Bluetooth adapter ([PR 214](https://github.com/RoniSeppala/ha-topping-ble/pull/214)) | v0.9.0 | Simulated | Any use in a real Home Assistant: whether the messages appear, help, and disappear when the problem is solved | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Texts of the integration and the cards in 64 languages besides English ([PR 197](https://github.com/RoniSeppala/ha-topping-ble/pull/197), [PR 198](https://github.com/RoniSeppala/ha-topping-ble/pull/198), [PR 199](https://github.com/RoniSeppala/ha-topping-ble/pull/199), [PR 200](https://github.com/RoniSeppala/ha-topping-ble/pull/200)) | v0.9.0 | Tests for missing texts and placeholders, and in a real browser that every text is shown and fits | Reading by a native speaker. All of them are machine translated. [Report a mistake](https://github.com/RoniSeppala/ha-topping-ble/issues/new?template=translation.yml) | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Dial that sends no older, louder level when it is released ([PR 208](https://github.com/RoniSeppala/ha-topping-ble/pull/208)) | v0.9.0 | Simulated, and with the real device in a test installation while the knob turned the volume down ([results](verification.md#native-linux-session-v090)) | Everyday use | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Icons, descriptions of all options, and one log message for a lost connection ([PR 212](https://github.com/RoniSeppala/ha-topping-ble/pull/212)) | v0.9.0 | Simulated, and the options in a test installation ([results](verification.md#native-linux-session-v090)) | Any use in a real Home Assistant | Maintainer, 24 December 2026, for the pre-release v0.9.0 |
| Bluetooth adapter connected directly ([PR 165](https://github.com/RoniSeppala/ha-topping-ble/pull/165)) | v0.8.0 | Simulated, and with the real device in test installations in WSL ([results](verification.md#local-adapter-session-v080)) and in Fedora ([results](verification.md#native-linux-session-v090)) | Home Assistant OS, other adapters, an adapter together with a proxy, several Bluetooth devices, more than 15 minutes | Maintainer, 23 December 2026, for the regular release v0.8.0 |
| Setup of a DAC that was turned off and on after its discovery ([PR 159](https://github.com/RoniSeppala/ha-topping-ble/pull/159)) | v0.8.0 | Simulated | Any test with the real device | Maintainer, 23 December 2026, for the regular release v0.8.0 |
| Steps for a DAC that does not answer after it was without power ([PR 161](https://github.com/RoniSeppala/ha-topping-ble/pull/161)) | v0.8.0 | The behaviour was observed on the real device, also after a power cut of 10 seconds ([results](control-protocol.md#authentication-after-a-power-cut-pr-226)) | Following the steps as they are written | Maintainer, 23 December 2026, for the regular release v0.8.0 |
| Inputs other than USB and OPT, and outputs other than HPA BAL and LO BAL | v0.3.0 | Direct tests with the real device, and some through the bridge ([results](verification.md#v050-acceptance-session-pr-109)) | A recorded result for each choice | Before this rule |
| Headphone gain, volume step and balance | v0.4.0 | Bridge ([results](verification.md#control-acceptance-session-pr-87)) | A recorded result for each control | Before this rule |
| PEQ, crossfeed, display settings except brightness and language, VU meter, PCM filter and polarity | v0.4.0 | Bridge ([results](verification.md#control-acceptance-session-pr-87)) | A recorded result for each control | Before this rule |
| Device setup except the display language, enabled choices, PEQ and crossfeed memory, line out mode, scenes, and remote buttons | v0.5.0 | Bridge ([results](verification.md#v050-acceptance-session-pr-109)) | A recorded result for each control | Before this rule |
| Action `topping_ble.set_enabled_choices` and its sensors | v0.7.0 | Bridge ([results](verification.md#v070-acceptance-sessions)) | A recorded result | Before this rule |

## Situations

| What | Tested instead |
| --- | --- |
| Update from v0.8.0 to v0.9.0, with automations that use an option or state | The update with the real device in a test installation, with one automation ([results](verification.md#native-linux-session-v090)). Allowed by the maintainer on 24 December 2026 for the pre-release v0.9.0 |
| Update from v0.7.1 to v0.8.0 | Updates between earlier versions. Allowed by the maintainer on 23 December 2026 for the regular release v0.8.0 |
| New installation of v0.7.0 or newer | Updates, and a new installation of v0.6.1 |
| The buttons A, B, C1 and C2 on the cards, and the dial and remote cards | The cards in a disposable Home Assistant with real browsers, with invented values, and with the real device in a test installation ([results](verification.md#native-linux-session-v090)). C1 and C2 were only refused there, because the device was not muted. The line above about device setup covers the buttons themselves. Allowed by the maintainer on 24 December 2026 for the pre-release v0.9.0 |
| Names of the PEQ profiles on the cards | Invented names in a disposable Home Assistant with real browsers, and the names of the real device in a test installation ([results](verification.md#native-linux-session-v090)). Allowed by the maintainer on 24 December 2026 for the pre-release v0.9.0 |
| The common design of the cards | The cards in a disposable Home Assistant with real browsers, with invented values, and with the real device in a test installation ([results](verification.md#native-linux-session-v090)). Allowed by the maintainer on 24 December 2026 for the pre-release v0.9.0 |
| Cards with a screen reader | The cards were used without one, and tested in real browsers |
| Firmware other than V2.63, and other models | Nothing. Control stays off with other firmware |

## Keeping the list

- **Name it in the pull request** that adds or changes the feature, under Verification: what was not tested in a real Home Assistant, what was tested instead, and what is missing. Do not edit this list there, because the pull requests would conflict here.
- **Add the rows in the release pull request**, from the descriptions of all pull requests since the last release.
- **Permission** names who allowed the release, when, and for which version and release type. Leave it as "Not given" until the maintainer has said so.
- **Remove a row** in the pull request that records the test in [verification.md](verification.md). A report from a user counts if it names the versions, the connection and what was tried. Link the report there.
