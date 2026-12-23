# HA TOPPING BLE

A local Home Assistant integration for monitoring and controlling compatible TOPPING audio devices over Bluetooth Low Energy (BLE).

## Project goals

- Local device monitoring and control
- Native Home Assistant integration
- ESPHome Bluetooth proxy compatibility
- Bidirectional device state synchronisation
- Installation and updates through HACS
- Safe handling of volume, gain and output changes

## Project status

This project is in early development and publishes preview releases. The initial implementation targets the TOPPING DX5 II. The custom integration (`topping_ble`) targets Home Assistant 2026.12.2 and uses Home Assistant's Bluetooth infrastructure, and is intended to work with local adapters that support active BLE connections and with compatible ESPHome Bluetooth proxies.

What the integration provides:

- Bluetooth discovery, or manual selection, of a connectable DX5 II, with validation of the expected GATT layout and device model.
- Recurring status retrieval at a selectable 15, 30 or 60 second interval, with automatic retry and recovery. Fresh connections are the default.
- Opt-in persistent monitoring that holds a BLE connection, publishes validated state-change notifications immediately and reconnects with bounded backoff.
- Twelve read-only monitoring entities, including the largest possible boost of the active PEQ slot with its filters and the reason why control is unavailable, and 46 disabled-by-default diagnostic sensors: 42 for the remaining status fields, 28 of them with readable labels, and four with the numbers behind readable sensors, plus **Retrieve status** and **Reconnect** buttons. Monitoring can be paused to release the connection.
- Opt-in **Mute control** and **Power control** switches, **Volume control** in decibels, and **Input control** and **Output control** selectors. Further controls set the display, VU meter, PCM filter, polarity, headphone gain, volume step, balance, PEQ, crossfeed and the device setup, such as language, triggers, key functions, aptX, USB mode and the enabled inputs and outputs. Device control is disabled by default.

Verification status of each feature (the safety-relevant column is the last one):

| Feature | Direct BLE experiments (Windows) | Simulated Home Assistant tests | Physical Home Assistant test | Details |
| --- | --- | --- | --- | --- |
| Discovery and read-only status | Done | Done | Done (PR 11, firmware V2.63, exact route and commit unconfirmed); fresh polling retested after its v0.3.1 changes (bridge, PR 75) | [Bluetooth](docs/bluetooth.md#physical-home-assistant-verification) |
| Configurable polling and pause | Not applicable | Done | Done (bridge, PR 75) | [Bluetooth](docs/bluetooth.md#windows-bridge-session-pr-75) |
| Persistent monitoring | Done (including a 25-minute idle period) | Done | Done (v0.3.0: monitoring and recovery after a proxy power cycle; bridge, PR 75: 45-minute session and Reconnect; ESPHome proxy, v0.4.0: 45-minute session) | [Bluetooth](docs/bluetooth.md#esphome-proxy-session-v040), [Persistent BLE](docs/persistent-ble.md) |
| Standby and wake notifications | Done | Done | Done (bridge, PR 75) | [Standby investigation](docs/persistent-ble.md#standby-and-wake-investigation-pr-15) |
| Remaining status fields (read-only) | Recorded full status and supervised front-panel observations | Done | Yes (bridge, PR 75: stable values and front-panel changes; PR 96: compared with the official app, and roughly with the device menus) | [Bluetooth](docs/bluetooth.md#entities) |
| Mute control (preview) | Done | Done | Done (v0.3.0, both modes; ESPHome proxy, v0.4.0 and v0.5.0, persistent mode) | [Control protocol](docs/control-protocol.md) |
| Power control (preview) | Done | Done | Done (v0.3.0; early wake and wake while muted fixed and retested, bridge, PR 75; ESPHome proxy, v0.5.0, persistent mode) | [Bluetooth](docs/bluetooth.md#windows-bridge-session-pr-75) |
| Volume control (preview) | Direct BLE and official-app endpoint and step tests | Done | Done (v0.3.0; rapid changes and limit handling fixed and retested, bridge, PR 75; ESPHome proxy, v0.4.0 and v0.5.0, persistent mode) | [Bluetooth](docs/bluetooth.md#windows-bridge-session-pr-75) |
| Input and output control (preview) | Direct USB/OPT and HPA BAL/LO BAL round trips; all choices captured using the official app | Done | Done (v0.3.0, including muted routing, memory rules and fixed DAC) | [Bluetooth](docs/bluetooth.md#v030-control-acceptance-pr-53) |
| Headphone gain, volume step and balance control (preview) | All offered values sent directly, with full status after each | Done | Done (bridge, PR 87) | [Bluetooth](docs/bluetooth.md#control-acceptance-session-pr-87) |
| PEQ and crossfeed control (preview) | All offered values captured using the official app; representative values replayed | Done | Done (bridge, PR 87) | [Bluetooth](docs/bluetooth.md#control-acceptance-session-pr-87) |
| Display, VU meter, PCM filter and polarity control (preview) | All values captured using the official app; representative values replayed | Done | Done (bridge, PR 87; ESPHome proxy, v0.4.0: display brightness only) | [Bluetooth](docs/bluetooth.md#control-acceptance-session-pr-87) |
| Device setup control: language, inputs, remote, keys, triggers, Bluetooth audio, aptX, USB mode (preview) | All offered values captured using the official app and sent directly | Done | Done (bridge, PR 109; ESPHome proxy, v0.5.0: display language only) | [Bluetooth](docs/bluetooth.md#v050-acceptance-session-pr-109) |
| Enabled inputs, outputs and switching ranges (preview) | Each choice captured using the official app and sent directly | Done | Done (bridge, PR 109) | [Bluetooth](docs/bluetooth.md#v050-acceptance-session-pr-109) |
| PEQ slot, filters and boost (read-only), and the boost in the volume limits | Query sent directly; units compared with the official app for one slot | Done | Done (bridge, PR 109; ESPHome proxy, v0.5.0: slot and boost shown) | [Bluetooth](docs/bluetooth.md#v050-acceptance-session-pr-109) |
| Pending values, waiting requests and control state | Not applicable | Done | Done (bridge, PR 109) | [Bluetooth](docs/bluetooth.md#v050-acceptance-session-pr-109) |
| Volume, PEQ and crossfeed memory, line out mode, scenes and remote buttons (preview) | Captured using the official app and sent directly | Done | Done (bridge, PR 109; ESPHome proxy, v0.5.0: volume memory only) | [Bluetooth](docs/bluetooth.md#v050-acceptance-session-pr-109) |

"Bridge" means a real Home Assistant Core connected to the DX5 II through a private test bridge to a Windows Bluetooth adapter. It does not verify the Home Assistant local-adapter or ESPHome proxy route. "ESPHome proxy" means the maintainer's own Home Assistant with a proxy as its only Bluetooth adapter. A local adapter has not been tested.

Control is restricted to the verified DX5 II firmware and safety settings. Volume accepts −99 to 0 dB at the active device step. Explicit output volume limits are required for volume increases, wake, unmute, routing, high headphone gain, balance, PEQ and crossfeed changes. The limits include the largest possible boost of the active PEQ slot. Selecting another slot can still make the sound louder than the limit, because its filters are read afterwards. Changes that can recall an unknown, louder level are allowed only while muted, unless you [choose otherwise](docs/bluetooth.md#changes-that-can-recall-a-louder-level). Fixed DAC mode supports the measured LO BAL/LO ALL and USB/OPT configuration with explicit 0 dB limits. See [Bluetooth control](docs/bluetooth.md#device-control) for safeguards and limitations.

## Installation and testing

Select a published version from [GitHub Releases](https://github.com/RoniSeppala/ha-topping-ble/releases) for installation and updates. Read the release notes for device and Home Assistant compatibility, verification evidence and known limitations. Preview releases are intended for supervised testing and require pre-release selection in HACS.

Follow the [installation and supervised hardware test guide](docs/installation.md) for manual or HACS custom-repository installation, initial configuration and safe physical verification. See [Bluetooth setup and troubleshooting](docs/bluetooth.md) for entity behaviour, requirements and limitations.

## Hardware compatibility

The initial target device is the TOPPING DX5 II DAC and headphone amplifier.

The integration is intended to work with Home Assistant Bluetooth adapters that support active BLE connections.

For installations without a suitable local Bluetooth adapter, a compatible ESPHome Bluetooth proxy with active connection support can provide remote Bluetooth connectivity. Persistent monitoring for 45 minutes and three controls were tested through such a proxy. See the verification table above.

Additional TOPPING devices may be supported as their compatibility is established.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to contribute, [docs/development.md](docs/development.md) for native development, isolated Linux Home Assistant tests and the CI checks, and the [release guide](docs/releases.md) for release preparation and publication.

## AI-assisted development

This project supports both traditional and AI-assisted development. Several coding agents may work on the repository at the same time, each on its own issue and branch.

Contributors remain responsible for reviewing, understanding and verifying their contributions. See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution policy and [AGENTS.md](AGENTS.md) for the instructions that coding agents follow.

## Disclaimer

This is an independent community project and is not affiliated with or endorsed by TOPPING, Home Assistant or ESPHome.
