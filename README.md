# Ha Topping BLE
A local Home assistant integration for monitoring and controlling TOPPING audio devices over a bluetooth low energy (BLE) connection.

## Project goals
- Local device monitoring and control
- Native Home Assistant integration
- ESPHome Bluetooth proxy compatibility
- Bidirectional device state synchronisation
- Installation and updates through HACS
- Safe handling of volume, gain and output changes

## Project status
This project is in early parts of the development. Initial implementation targets the Topping DX5 II.
So far tested and demonstarted:
- bluetooth discovery using ESPHome Bluetooth proxy
- direct communication over BLE through Windows terminal
Under development
- end-to-end Home Asisstant communication

## Hardware compatibility
Current compatiblity targets Topping DX5 II, but implementation is not done yet.

## ESPHome BLE proxy with Topping DX5 II
The tested implementation will use a ESP32 dev board as a bluetooth proxy with the topping DX5 II

## AI-assisted development

This project actively supports AI-assisted development.

Contributors remain responsible for reviewing, understanding and verifying their contributions.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) for development guidelines.

## Disclaimer

This is an independent community project and is not affiliated with or endorsed by TOPPING, home assistant, or any other relevant third parties.