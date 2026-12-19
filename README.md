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

The repository includes a read-only custom integration (`topping_ble`) for Home Assistant 2026.12.2. It supports manual selection of a connectable DX5 II from Home Assistant's Bluetooth discovery cache, validation of the device's GATT layout and reported model, and recurring status retrieval with automatic retry and recovery. Each polling transaction uses a fresh connection and releases it after retrieving a validated status. The latest status, its retrieval timestamp and availability are maintained in configuration entry runtime data.

The repository includes an offline status protocol module for the DX5 II. It reproduces the experimentally established status request and interprets recorded JSON and synthetic single-framed responses. See [docs/protocol.md](docs/protocol.md) for the evidence and limitations.

The communication implementation uses Home Assistant's Bluetooth infrastructure for local adapters and compatible ESPHome Bluetooth proxies. Isolated Home Assistant tests exercise synthetic discovery and GATT communication, including 100 scheduled successful polls with a simulated interruption and recovery. See [Bluetooth setup and troubleshooting](docs/bluetooth.md) for requirements, operation and limitations. Physical end-to-end status retrieval through Home Assistant and the ESPHome proxy remains to be verified. Entities, device control and automatic Bluetooth discovery are future milestones.

## Hardware compatibility

The initial target device is the TOPPING DX5 II DAC and headphone amplifier.

The integration is intended to work with Home Assistant Bluetooth adapters that support active BLE connections.

For installations without a suitable local Bluetooth adapter, an ESP32 development board running the ESPHome Bluetooth Proxy firmware can provide remote Bluetooth connectivity.

Additional TOPPING devices may be supported as their compatibility is established.

## Development

See [docs/development.md](docs/development.md) for native development, isolated Linux Home Assistant tests and the CI checks.

## AI-assisted development

This project supports both traditional and AI-assisted development.

Contributors remain responsible for reviewing, understanding and verifying their contributions.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) for development guidelines.

## Disclaimer

This is an independent community project and is not affiliated with or endorsed by TOPPING, Home Assistant or ESPHome.
