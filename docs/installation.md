# Install and safely test TOPPING BLE

## Requirements

- Home Assistant 2026.12.2 with Bluetooth configured.
- A TOPPING DX5 II within range of a connectable Bluetooth adapter. An ESPHome Bluetooth proxy must support active connections.
- Access to Home Assistant's configuration directory for manual installation, or HACS for custom-repository installation.

The integration implements read-only monitoring, including the recorded Windows response with numbered application-level fragments and validated unsolicited command 413 envelopes. Physical Home Assistant monitoring succeeded on PR 11. The active connection route remains unconfirmed and the configurable monitoring behaviour requires supervised verification. See [the physical verification results](bluetooth.md#physical-home-assistant-verification).

Before installing or updating a test revision, disable any existing TOPPING BLE configuration entry and follow the physical isolation procedure below. An enabled existing entry can start polling automatically when Home Assistant restarts. Keep the entry disabled until the device is isolated and you have confirmed the intended Bluetooth address.

## Install

### Manual installation

1. Download the source archive of the exact GitHub pull request revision or the merged revision you intend to test.
2. Extract it and copy the entire `custom_components/topping_ble` directory into your Home Assistant configuration directory under `custom_components`. The resulting manifest must be at `custom_components/topping_ble/manifest.json`. Back up any existing installation before replacing it.
3. Restart Home Assistant.

### HACS custom repository

After the changes have merged into the repository's default branch:

1. Open HACS, choose **Custom repositories** from the menu and enter `https://github.com/RoniSeppala/ha-topping-ble`.
2. Select the Integration category and add the repository.
3. Download TOPPING BLE and restart Home Assistant.

See the [HACS custom repositories guide](https://www.hacs.xyz/docs/faq/custom_repositories/) for details. The first version uses custom-repository installation.

## Prepare the isolated test device

Physical verification of new revisions must be supervised. The integration sends the established status request only. Verify safe operation with the actual firmware and the changed monitoring behaviour.

1. Stop all playback and switch off the DX5 II, downstream amplifiers and active speakers.
2. Disconnect headphones, RCA/XLR outputs and any 12 V triggers.
3. Disable Home Assistant automations that react to the device's states.
4. Power on the isolated DX5 II and establish muted, low-volume, low-gain settings.
5. Record firmware version and front-panel settings privately as a baseline.

Keep the audio equipment isolated throughout testing. The DX5 II supports fixed-level DAC output and trigger-controlled equipment, and volume adjustment can cancel mute. Consult the [DX5 II manual](https://device.report/m/5fa8f14d8d9b3c562d7d134d0d72d476751d5717a18ab2ffca67e451b4899d8e) and [TOPPING safety guidance](https://toppingaudio.com/faq-item/dx5-ii).

## Supervised acceptance test

Before enabling an existing entry or confirming a new device, enable [integration diagnostic logging](bluetooth.md#diagnostic-logging). Record the exact integration revision, Home Assistant and ESPHome versions and firmware labels privately. Close competing TOPPING control applications and disconnect active Bluetooth audio and control links to the DX5 II on PCs and phones, preserving existing pairings. See [competing Bluetooth connections](bluetooth.md#competing-bluetooth-connections). Verify the intended proxy is active and has an available connection slot. Confirm the connection path using Home Assistant's Bluetooth information and the test environment; an advertisement through a proxy does not establish that the active connection used that proxy. If the route cannot be confirmed, record it as unverified. Avoid interrupting other equipment.

Proceed in order, checking the physical settings and the transaction diagnostics at each stage. Configuration validation automatically initiates the connection, status retrieval and cleanup. Successful validation creates the entry, whose initial refresh immediately performs another transaction. Observe these successive checkpoints in the logs.

| Stage | Procedure | Expected result |
| --- | --- | --- |
| Discovery | Open Settings → Devices & services. Find TOPPING BLE, or use Add integration if discovery has not appeared. | Intended Bluetooth address is visible, settings unchanged. |
| BLE connectivity | Confirm the intended address and inspect the validation transaction. | Connection succeeds, expected GATT layout and properties pass, reported write capacity is at least 74 bytes. |
| Protocol communication | Check subscription, request and reception diagnostics. | Status response validates, framing is identifiable, settings unchanged. |
| Cleanup | Check unsubscribe and disconnect outcomes before further testing. | Cleanup succeeds, resources resolve and the proxy connection slot is released. |
| Initial integration operation | Open the registered DX5 II device after the initial refresh. | Initial refresh and cleanup succeed; eight sensor entities appear, settings unchanged. |
| Idle monitoring | Leave the isolated device untouched for ten successful polling cycles at the default interval. | Available states and baseline settings stay consistent. |
| Polling intervals | In the entry's options select 15, 30 and 60 seconds in turn. Observe at least three completed transactions per interval. | One fresh retrieval after each change, then approximately the selected delay after each cleanup before the next connection. No overlapping transactions or unexpected state changes. |
| Pause while idle | Clear Monitoring enabled in the entry options. Wait longer than the selected interval and invoke Home Assistant's update entity action. | Device and all eight entities remain registered and unavailable. No new status retrieval occurs. |
| Pause during communication | Enable monitoring again, then clear Monitoring enabled while a transaction is in progress. Inspect the transaction and cleanup logs. | Active communication is cancelled, cleanup resolves, and further connections cease. |
| Persistence and resume | Restart Home Assistant while paused, then enable monitoring in the entry options. | The selected interval and pause persist through restart. Enabling monitoring initiates one fresh retrieval and restores the schedule and entity availability. |
| State synchronisation | Use the physical controls for a small volume reduction and mute test, one change at a time. | Home Assistant reflects changes after the next successful poll. Volume adjustment may cancel mute. |
| Interruption | Temporarily interrupt the chosen proxy's connectivity using a safe method for your installation. Avoid power cycling the DX5 II. Restore the proxy. | Entities become unavailable after failed communication and recover after a successful poll, settings unchanged. |
| Reload and restart | Reload the integration, then restart Home Assistant. | The same device and entities return with fresh status, settings unchanged. |
| Removal | Remove the configured integration. | Its entities and device registration disappear and polling stops. |

For proxy-specific verification, ensure the device is reached through the intended ESPHome proxy. Home Assistant can choose another connectable adapter when one is available. See [Bluetooth operation](bluetooth.md) for polling intervals, raw values and troubleshooting.

Gain increases, output switching and high-volume tests are covered by synthetic response tests. Keep the physical test limited to safe local settings.

### Stop conditions

Stop testing immediately if volume, mute, gain, power, input or output changes unexpectedly, or if a pairing prompt, unexpected protocol behaviour or unresolved connection cleanup occurs. Abort an unfinished configuration flow or disable the configured integration and keep the audio equipment isolated throughout investigation. If cleanup remains unresolved, check proxy connectivity and confirm release before another supervised attempt. Restarting Home Assistant alone cannot establish that the physical connection was released. If the device displays a fault or protection indication or heats abnormally, safely power it off. Preserve only sanitised diagnostic evidence.

When verification is complete, unload or remove the integration, restore safe device settings, power down the equipment and reconnect the audio system before returning it to normal operation.

Record which stages passed, the actual firmware labels, Home Assistant, ESPHome and integration versions, adapter type, verified connection path and any unexpected behaviour. Include the sanitised transaction excerpts showing reported write capacity, notification count and lengths, header markers and length fields, validation result, cleanup and recovery. Confirm whether physical settings remained unchanged and whether competing clients were disconnected. Restore the previous logging level. Keep device addresses, original logs and network details private. If unsupported fragmentation occurs, preserve the available metadata and compare it with the [recorded Windows response](protocol.md#recorded-application-level-fragmentation) before further testing.
