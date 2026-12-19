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

Currently under development:

- End-to-end communication through Home Assistant

## Hardware compatibility

The initial target device is the TOPPING DX5 II DAC and headphone amplifier.

The integration is intended to work with Home Assistant Bluetooth adapters that support active BLE connections.

For installations without a suitable local Bluetooth adapter, an ESP32 development board running the ESPHome Bluetooth Proxy firmware can provide remote Bluetooth connectivity.

Additional TOPPING devices may be supported as their compatibility is established.

## Development

See [docs/development.md](docs/development.md) to set up the Python development environment and run the local quality checks.

## AI-assisted development

This project supports both traditional and AI-assisted development.

Contributors remain responsible for reviewing, understanding and verifying their contributions.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) for development guidelines.

## Disclaimer

This is an independent community project and is not affiliated with or endorsed by TOPPING, Home Assistant or ESPHome.
