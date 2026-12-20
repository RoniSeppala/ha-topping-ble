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

This project is in early development. The initial implementation targets the TOPPING DX5 II.

Successfully demonstrated so far:

- Bluetooth device discovery through an ESPHome Bluetooth proxy
- Direct BLE communication and device status retrieval using Python and Bleak on Windows
- Persistent direct Windows BLE monitoring, including a 25-minute idle period, repeated requests on the same connection and unsolicited state-change notifications. See the [persistent BLE investigation](docs/persistent-ble.md).
- Direct Windows BLE detection of repeated standby and wake notifications, with successful retained and fresh status retrieval during standby. See the [standby investigation](docs/persistent-ble.md#standby-and-wake-investigation-pr-15).
- Physical end-to-end Home Assistant monitoring of the DX5 II on PR 11, including recovery and removal

The custom integration (`topping_ble`) targets Home Assistant 2026.12.2. It supports Bluetooth discovery and manual selection of a connectable DX5 II, confirmation of the selected address, validation of the expected GATT layout and reported model, and recurring status retrieval with automatic retry and recovery. Fresh connections remain the default. Opt-in persistent monitoring holds a BLE connection, publishes validated state-change notifications immediately, reconciles complete status at the selected 15, 30 or 60 second interval, and automatically reconnects with bounded backoff. Home Assistant registers eight read-only monitoring entities plus **Retrieve status** and **Reconnect** buttons for communication management. Monitoring can be paused in either mode, releasing the connection. The **Mute control** switch provides explicit mute and unmute in both modes when device control is enabled. Control is disabled by default.

The repository includes an offline status protocol module for the DX5 II. It reproduces the experimentally established status request and interprets recorded JSON, synthetic single-frame responses and the recorded numbered status response. Three follow-up Windows BLE captures established numbered application-level fragmentation and unsolicited sequence messages. The assembler reassembles ordered application fragments across arbitrary notification boundaries and ignores validated unsolicited command 413 messages without replying. See [docs/protocol.md](docs/protocol.md) for the evidence and limitations. Supervised direct Windows BLE experiments also verified the outgoing mute, volume, standby and wake commands, including the need to reconcile status after a wake acknowledgement. See the [outgoing control investigation](docs/control-protocol.md) for the evidence and safety constraints.

The communication implementation uses Home Assistant's Bluetooth infrastructure for local adapters and compatible ESPHome Bluetooth proxies. Isolated Home Assistant tests exercise synthetic discovery and GATT communication, including 100 scheduled successful polls with a simulated interruption and recovery. [Physical Home Assistant verification of PR 11](docs/bluetooth.md#physical-home-assistant-verification) succeeded on DX5 II firmware V2.63. The exact active connection route and tested commit remain unconfirmed. The configurable polling intervals, pause behaviour, persistent mode and standby/wake notifications require separate supervised physical Home Assistant verification. Mute control is a preview restricted to the verified DX5 II firmware and safety settings from the direct BLE experiment. Physical Home Assistant control verification is pending.

## Installation and testing

Select a published version from [GitHub Releases](https://github.com/RoniSeppala/ha-topping-ble/releases) for installation and updates. Read the release notes for device and Home Assistant compatibility, verification evidence and known limitations. Early preview releases are intended for supervised testing and require pre-release selection in HACS. Until a release is published, testers can select an exact development revision manually.

Follow the [installation and supervised hardware test guide](docs/installation.md) for manual or HACS custom-repository installation, initial configuration and safe physical verification. See [Bluetooth setup and troubleshooting](docs/bluetooth.md) for entity behaviour, requirements and limitations.

## Hardware compatibility

The initial target device is the TOPPING DX5 II DAC and headphone amplifier.

The integration is intended to work with Home Assistant Bluetooth adapters that support active BLE connections.

For installations without a suitable local Bluetooth adapter, an ESP32 development board running the ESPHome Bluetooth Proxy firmware can provide remote Bluetooth connectivity.

Additional TOPPING devices may be supported as their compatibility is established.

## Development

See [docs/development.md](docs/development.md) for native development, isolated Linux Home Assistant tests and the CI checks.

See the [release guide](docs/releases.md) for release preparation and publication.

## AI-assisted development

This project supports both traditional and AI-assisted development.

Contributors remain responsible for reviewing, understanding and verifying their contributions.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) for development guidelines.

## Disclaimer

This is an independent community project and is not affiliated with or endorsed by TOPPING, Home Assistant or ESPHome.
