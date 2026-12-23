# Install and safely test TOPPING BLE

Use this when: installing the integration, or planning or running a supervised physical test. Agents never start a physical test on their own: ask the maintainer first (see [parallel work](agents/parallel-work.md#5-hardware-testing)). Follow the stop conditions at the end of this guide.

## Requirements

- Home Assistant 2026.12.2 with Bluetooth configured.
- A TOPPING DX5 II within range of a connectable Bluetooth adapter. An ESPHome Bluetooth proxy must support active connections.
- Access to Home Assistant's configuration directory for manual installation, or HACS for custom-repository installation.

Monitoring in both connection modes and all control entities have been tested on a physical DX5 II, with the limits recorded in the [verification results](bluetooth.md#physical-home-assistant-verification). Most of these results come from a private Windows bridge; an [ESPHome proxy](bluetooth.md#esphome-proxy-session-v040) has been tested in persistent mode with three controls, and a local adapter has not been tested. The [README](../README.md#project-status) shows the status of each feature.

Before installing or updating a test revision, disable any existing TOPPING BLE configuration entry and follow the physical isolation procedure below. An enabled existing entry can start polling automatically when Home Assistant restarts. Keep the entry disabled until the device is isolated and you have confirmed the intended Bluetooth address.

## Install

### Manual installation

1. Select the intended version on [GitHub Releases](https://github.com/RoniSeppala/ha-topping-ble/releases), review its release notes and download its source archive. For supervised development testing, use the source archive of the exact pull request or merged commit instead.
2. Extract it and copy the entire `custom_components/topping_ble` directory into your Home Assistant configuration directory under `custom_components`. The resulting manifest must be at `custom_components/topping_ble/manifest.json`. Back up any existing installation before replacing it.
3. Restart Home Assistant.

### HACS custom repository

Select a published release when available:

1. Open HACS, choose **Custom repositories** from the menu and enter `https://github.com/RoniSeppala/ha-topping-ble`.
2. Select the Integration category and add the repository.
3. Open TOPPING BLE and select the intended release when downloading. For an early preview, enable **Show beta versions** using the HACS repository's beta switch and select the pre-release explicitly.
4. Restart Home Assistant.

See the [HACS custom repositories guide](https://www.hacs.xyz/docs/faq/custom_repositories/) and [beta versions switch](https://www.hacs.xyz/docs/use/entities/switch/) for details.

### Updates and rollback

Read the release notes for compatibility, migration steps and verification limits before updating. Back up the Home Assistant configuration and existing integration, disable the existing entry and follow the physical isolation procedure below before testing the new version.

In HACS, download or redownload the intended version using the repository's version selector. For manual installations, replace the integration directory with the complete directory from the intended release archive. Restart Home Assistant and confirm that the installed version is the intended one before supervised testing.

If an update fails, disable the entry, select the last working release by the same installation method and restart Home Assistant. Restore the configuration backup if a release has introduced incompatible configuration changes. Keep the device isolated until safe behaviour is confirmed. See the [HACS repository controls](https://www.hacs.xyz/docs/use/repositories/dashboard/) for selecting versions.

## Prepare the isolated test device

Physical verification of new revisions must be supervised. Keep device control disabled during the monitoring acceptance tests. Enable it only for the supervised control procedures below. Verify safe operation with the actual firmware and the changed monitoring behaviour.

1. Stop all playback, close competing control applications and switch off the DX5 II, downstream amplifiers and active speakers.
2. Disconnect headphones, RCA/XLR outputs and any 12 V triggers.
3. Disable Home Assistant automations that react to or control the device and downstream equipment.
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
| Initial integration operation | Open the registered DX5 II device after the initial refresh. | Initial refresh and cleanup succeed; fourteen monitoring entities, two communication-management buttons and the control entities appear, with every control unavailable and **Control state** showing that control is turned off in the options. 42 diagnostic sensors and 35 range switches are registered but disabled. Settings unchanged. |
| Idle monitoring | Leave the isolated device untouched for ten successful polling cycles at the default interval. | Available states and baseline settings stay consistent. |
| Polling intervals | In the entry's options select 15, 30 and 60 seconds in turn. Observe at least three completed transactions per interval. | One fresh retrieval after each change, then approximately the selected delay after each cleanup before the next connection. No overlapping transactions or unexpected state changes. |
| Pause while idle | Clear Monitoring enabled in the entry options. Wait longer than the selected interval and invoke Home Assistant's update entity action. | The device and all its entities remain registered and unavailable. No new status retrieval occurs. |
| Pause during communication | Enable monitoring again, then clear Monitoring enabled while a transaction is in progress. Inspect the transaction and cleanup logs. | Active communication is cancelled, cleanup resolves, and further connections cease. |
| Persistence and resume | Restart Home Assistant while paused, then enable monitoring in the entry options. | The selected interval and pause persist through restart. Enabling monitoring initiates one fresh retrieval and restores the schedule and entity availability. |
| State synchronisation | Use the physical controls for a small volume reduction and mute test, one change at a time. | Home Assistant reflects changes after the next successful poll. Volume adjustment may cancel mute. |
| Interruption | Temporarily interrupt the chosen proxy's connectivity using a safe method for your installation. Avoid power cycling the DX5 II. Restore the proxy. | Entities become unavailable after failed communication and recover after a successful poll, settings unchanged. |
| Reload and restart | Reload the integration, then restart Home Assistant. | The same device and entities return with fresh status, settings unchanged. |
| Removal | Remove the configured integration. | Its entities and device registration disappear and polling stops. |

For proxy-specific verification, ensure the device is reached through the intended ESPHome proxy. Home Assistant can choose another connectable adapter when one is available. See [Bluetooth operation](bluetooth.md) for polling intervals, raw values and troubleshooting.

Keep the physical test limited to safe local settings. High-volume testing is unnecessary. Gain and output changes can affect other equipment; keep all audio outputs and triggers disconnected throughout the following supervised tests.

### Persistent mode acceptance test

After the fresh-connection baseline passes, open the integration options and select **Persistent connection** explicitly. Keep the same isolated device and check the stop conditions below throughout the test. Record notification and full-status timing, confirmed active connection route and exact integration revision. Perform the test on each available intended connection route separately.

| Stage | Procedure | Expected result |
| --- | --- | --- |
| Initial session | Enable persistent monitoring with the default interval. | Initial full status succeeds and the BLE slot remains occupied. Reconnect is available; Retrieve status is unavailable. |
| Sustained monitoring | Leave the connection active for at least 45 minutes, including the three polling intervals in separate sessions and a quiet period. | Repeated status succeeds on each retained connection, no unexpected physical changes or unbounded reconnects. |
| Unsolicited settings | Make small safe local volume reductions, toggle mute, select input and test gain with outputs isolated. Compare the display with Home Assistant after each change. | Validated independent values update promptly; periodic full retrieval confirms them. |
| Standby and wake | With 60-second polling selected, enter standby manually, record the power entity update latency, wait at least 65 seconds and wake manually. Repeat the sequence, including a transition during status retrieval if practical. | Power updates promptly on each notification, full status confirms each change, other settings remain accurate, and monitoring continues on the retained connection. |
| Lifecycle during standby | Enter standby, pause and resume monitoring, reload the entry, and switch between fresh and persistent mode. Wake manually after returning to persistent mode. | Paused entities are unavailable and the connection releases. Each resumed or replaced session validates standby, wake updates promptly, and no overlapping connections occur. |
| Output and volume memory | With all outputs disconnected, switch output using the local DAC controls, then restore the original output. | Output and associated volume reconcile together after a full status response. No integration-initiated control change. |
| Manual reconnect | Press Reconnect, including during a status request. | The old subscription and BLE slot release, one new session validates full status and notifications resume. |
| Interruption and recovery | Interrupt only the intended Bluetooth route safely and restore it. Observe reconnect delays. Try Reconnect during a retry delay. | Monitoring entities become unavailable, retries follow bounded backoff, full status restores availability after reconnection. One manual press can expedite recovery. |
| Pause and resume | Pause while idle and again during a status request. Leave paused beyond the selected interval, then resume. | Old connection releases, both buttons and monitoring entities become unavailable, no new requests while paused. Resuming validates a new session. |
| Mode and lifecycle changes | Switch to fresh mode and press Retrieve status. Switch back, reload and restart Home Assistant. | Every replaced session releases cleanly. The selected mode and entity IDs persist, and Retrieve status uses one fresh transaction. |
| Removal | Unload or remove the persistent entry. | The Bluetooth slot releases and further requests and reconnects cease. |

If disabling Home Assistant's system polling for a test, verify that independent events and manual operations continue while periodic requests cease. Re-enable polling after the test to retain silent failure detection. Record any backend-specific differences in timing or connection release.

### Mute control acceptance test (preview)

Perform this procedure only after the monitoring tests pass. Keep headphones, all line outputs and triggers physically disconnected, playback stopped and competing automations and controllers disabled throughout. Record the original settings and select USB, HPA BAL, low gain, 0.5 dB volume step and output-based volume, PEQ and crossfeed memory. Establish a quiet baseline of -75.5 dB (raw 151) while awake. Confirm firmware V2.63 and Bluetooth 1.04 (raw 611, 611, 260). The preview requires the supported settings described in [Bluetooth operation](bluetooth.md#device-control).

For each connection mode, complete these steps, confirming each action at the physical display before proceeding.

1. With **Enable device control** cleared, confirm the switch is unavailable and that setup and retrieval leave all settings unchanged.
2. Select **Enable device control** in the integration options and set the HPA BAL low-gain maximum to −75.5 dB for the isolated quiet test. Confirm that the switch and read-only mute sensor reflect the actual mute state and settings remain unchanged after reload.
3. Explicitly turn the switch on and confirm the physical mute indication, switch and sensor all agree. In persistent mode, confirm prompt response (~0.2 seconds on a clean session) followed by a background status reconciliation in debug logs; in fresh mode, confirm a single temporary connection performing status validation, the mute write, correlated acknowledgement and full-status confirmation before cleanup. Repeat the on request and confirm unchanged settings.
4. Explicitly turn the switch off and confirm the physical unmute indication, both entities and the quiet baseline. Repeat off and confirm unchanged settings. In persistent mode, unmute may use a clean, sufficiently recent and confirmed baseline and must enforce the volume limit; dirty, expired or unconfirmed status requires a fresh read.
5. Mute and unmute locally, verifying state synchronisation after each change. Enter standby locally and confirm the switch becomes unavailable. Wake locally and confirm availability returns after status validation.
6. Interrupt the Bluetooth route during monitoring. Confirm unavailability and read-only recovery, with no unsolicited change to settings. With outputs still isolated, repeat the test during an individually authorised control request. Treat any failed command as uncertain and check the physical display and all settings before further requests.
7. Pause, resume, reload and restart, checking that the opt-in setting persists and that no mute changes occur without an explicit request. Disable control and verify the switch is unavailable.
8. Restore the original device settings manually and verify fresh full status, then follow the restoration procedure below.

Record the observed physical state, raw status before and after each request, connection mode, explicit action, acknowledgement, status verification and cleanup. Stop immediately on any discrepancy. Home Assistant control and HACS runtime installation are separately verified outcomes.

### Power and volume control acceptance test (preview)

Use the same isolated device, firmware, quiet settings and explicit HPA BAL limit as above. Work in each connection mode separately. Confirm device control is enabled and no other controller is active. Each setter is an individually authorised action.

1. Establish awake, unmuted status at −75.5 dB. Set **Volume control** to −76.0 dB and then −76.5 dB. Verify the physical display, number, raw sensor and unchanged safety settings after each confirmed response.
2. Restore −75.5 dB through the control and verify that the configured maximum is respected. Change the configured maximum to −76.5 dB without transmitting any setter; verify the louder setting remains reported, a −76.0 dB request is rejected, and an explicit −76.5 dB reduction is accepted. Restore the test limit of −75.5 dB.
3. Explicitly turn **Power control** off. Confirm standby, continued read-only monitoring, and unavailable volume and mute controls. Wait at least 65 seconds and confirm the retained settings.
4. Explicitly turn power on. Verify that acknowledgement alone does not publish awake; the switch shows the request with `pending`, and the sensor changes only after confirmed full status and must agree with the physical device. No additional setter is issued during the transition.
5. With isolated, quiet LO BAL in PRE mode, verify step 1 and a 1 dB volume reduction, then attempt a half-dB request while step 1 is active. The invalid request must be rejected without a setter. Verify that volume adjustment while muted is rejected and mute remains on. Restore PRE, step 0, quiet volume and USB/HPA BAL.

### Input and output control acceptance test (preview)

With all physical outputs disconnected, use a quiet −82 dB baseline, USB/HPA BAL, PRE, low gain and Volume Memory Disabled. Configure −82 dB maximums for HPA BAL and LO BAL. Perform each explicit selection in both connection modes.

1. Select OPT and return to USB promptly. Select LO BAL and return to HPA BAL. Each acknowledgement reports the target, raw volume and step. Full status must confirm those settings and unchanged gain/mute.
2. Clear the destination limit or set it quieter than the current level. Attempt the output selection and confirm rejection without a setter or physical change. Restore the limit and repeat only when the target is safe.
3. With the default option for louder levels, select Follow Input locally, establish the quiet baseline, and verify an integration input change is rejected while unmuted. Select Follow Output locally, establish the quiet baseline, and confirm an output change is rejected while unmuted. Restore Disabled memory and confirm the intended routes are available.
4. Mute through the integration at the quiet baseline. Select LO BAL, return to HPA BAL, select OPT and return to USB. Confirm after each change that mute, raw volume, gain and step are preserved by acknowledgement, full status and the physical display. Repeat this step for each new firmware or revision; all four directions passed at revision `78f484d`.
5. With isolated LO BAL in fixed DAC mode, verify that volume control is unavailable. Set explicit 0 dB limits for LO BAL and LO SE before selecting LO ALL or waking the line outputs. With an unset or quieter limit, the corresponding action must be rejected. Confirm the verified line-only route, input and power transitions retain raw 0 and the fixed mode.
6. Test rapid volume requests and expiry using the integration logs and physical display. Confirm a superseded or expired unsent command cannot execute after recovery, reload or reconnection, and that a request replaced by a newer one shows no error. Stop immediately on any unintended setting change.

### Display, PCM filter and polarity acceptance test (preview)

With all physical outputs disconnected and the quiet baseline above, record every original value first. Work in each connection mode.

1. For each selector, choose one other value and then the original. Confirm the entity, the device display or menu, and unchanged volume, mute, gain, input and output after each change.
2. Select the current value again and confirm in the debug log that no setter was sent.
3. Mute through the integration, change one selector and restore it. Confirm that the device stays muted, then unmute.
4. In persistent mode, change the display mode at the front panel and confirm that the selector follows.
5. Reload the entry and confirm that no setter is sent and all settings are unchanged.

### Device setup acceptance test (preview)

With all outputs and both triggers disconnected and the quiet baseline above, record every original value first. Work in each connection mode.

1. For each selector and for **Remote control**, choose one other value and then the original, first unmuted and then while muted. **Input switching** to Auto Detect must be rejected while muted. Confirm the entity and unchanged volume, mute, gain, input and output after each change.
2. With the power trigger on 12V and on Off, the trigger output on Follow Line Out, and the remote mute on input-based, one at a time, repeat mute, unmute, one volume step, standby and wake. With input-based mute, waking while muted must be rejected, and an input change while muted must keep mute. Then restore the original values.
3. Turn **aptX** off. Confirm that the controls become unavailable, return without action after a new connection, and show the new state. Turn it on again.
4. Change **Display language** on the device and confirm that the selector follows.

### Range acceptance test (preview)

With all physical outputs disconnected and the quiet baseline above, enable one switch of each range and the switches of the choices in use. Work in each connection mode.

1. Turn a choice that is not in use off and on again. Confirm the device menu, the offered choices of **Input control** or **Output control**, and unchanged volume, mute, gain, input and output.
2. Turn the choice in use off and confirm that it is rejected without a setter.
3. Confirm that the PEQ range of the slot shown by **PEQ slot** cannot be disabled.
4. Reload the entry and confirm that no setter is sent and all ranges are unchanged.

### Louder level acceptance test (preview)

All headphones, line outputs and triggers must be disconnected, because this test recalls stored levels up to 0 dB. Use −90 dB, PRE, low gain, USB and HPA BAL, and set the HPA BAL limit to −82 dB. Record all settings first, including the stored level of each input and output. Work in each connection mode, and set **Allow changes that can recall a louder level** to each choice in turn.

1. **Only while muted:** confirm that a volume memory change, both scenes and an output change with Follow output are rejected without a setter while unmuted. Mute, repeat them, and confirm that the device stays muted throughout. Confirm that unmuting above the limit is rejected.
2. **Any time, within the volume limits:** repeat the changes unmuted. Confirm on the display that the device mutes before each change and unmutes only when the new level is within the limit. Otherwise it must stay muted, with an error.
3. **Any time, without protection:** repeat one change and confirm that a single setter is sent.
4. With isolated LO BAL and disabled volume memory, confirm that DAC mode is rejected without 0 dB limits on the line outputs. Set them, select DAC and return to Preamp. Confirm that the next output change is rejected unless muted, or follows the chosen option.
5. Assign each function to remote button A in turn and press it from Home Assistant. Confirm the effect, and that a function with a rule is rejected when the rule is not met.
6. Reload the entry and confirm that no setter is sent. Restore all settings.

### Headphone gain, volume step and balance acceptance test (preview)

With all physical outputs disconnected, use −90 dB, PRE, low gain, USB and HPA BAL. Set the HPA BAL limit to −82 dB for both gains. Work in each connection mode.

1. Select 1 dB volume steps and return to 0.5 dB. Confirm that the level stays at −90 dB. Set −90.5 dB and confirm that 1 dB steps are rejected, then return to −90 dB.
2. Set balance to 0.5 dB, −0.5 dB and 0. Confirm the device display or menu, an unchanged volume, and that the offered maximum volume drops by the balance offset.
3. Clear the high-gain limit and confirm that high gain is rejected without a setter. Restore the limit, select high gain and return to low gain. Confirm that volume and mute stay unchanged.
4. Reload the entry and confirm that no setter is sent and all settings are unchanged.

### PEQ and crossfeed acceptance test (preview)

With all physical outputs disconnected, use −90 dB, PRE, low gain, USB and HPA BAL, and set the HPA BAL limit to −70 dB. Record PEQ on/off, the slot, the crossfeed setting and the filters of two slots from the device or the app first. Work in each connection mode.

1. Turn PEQ off and on, then select another slot and the original. Confirm the device display, and unchanged volume, mute and gain. **PEQ slot** follows in both modes. PEQ on/off follows in persistent mode and stays unknown in fresh mode.
2. Select C presets and S presets, change each preset and restore it, then restore the original crossfeed setting.
3. Clear the HPA BAL limit and confirm that the PEQ and crossfeed controls are rejected without a setter. Restore the limit.
4. In persistent mode, turn PEQ on or off at the front panel and confirm that the entity follows.
5. Reload the entry and confirm that no setter is sent, that **PEQ slot** shows the active slot and that PEQ on/off is unknown.
6. Select a slot that boosts. Confirm that the filters in the attributes of **PEQ maximum boost** match the app, that the maximum of **Volume control** drops by the boost, and that a louder request is rejected without a setter. In persistent mode, turn PEQ off and confirm that the maximum returns.
7. Change the slot at the front panel. Confirm that the slot and boost follow, in fresh mode after the next status read.

### Pending request acceptance test (preview)

With all physical outputs disconnected and the quiet baseline above, work in each connection mode.

1. Select another **Display brightness** and, before `pending` ends, the original value. Confirm that the selector shows each choice at once, and that the device ends at the original value without an error.
2. Start a brightness change and mute at once. Confirm that both are carried out and that the device is muted. Unmute.
3. Start a brightness change and change **Display theme** at once. Confirm that the second change is rejected with an error, and that the selector returns to the reported value.
4. Confirm that **Control state** shows Standby in standby, No connection while the Bluetooth route is interrupted, and Available afterwards.

Outstanding device tests are tracked in the [roadmap](roadmap.md).

Restore the original device settings manually and verify fresh full status, then follow the restoration procedure below.

### Stop conditions

Stop testing immediately if volume, mute, gain, power, input or output changes unexpectedly, or if a pairing prompt, unexpected protocol behaviour or unresolved connection cleanup occurs. Abort an unfinished configuration flow or disable the configured integration and keep the audio equipment isolated throughout investigation. If cleanup remains unresolved, check proxy connectivity and confirm release before another supervised attempt. Restarting Home Assistant alone cannot establish that the physical connection was released. If the device displays a fault or protection indication or heats abnormally, safely power it off. Preserve only sanitised diagnostic evidence.

When verification is complete, unload or remove the integration, restore safe device settings, power down the equipment and reconnect the audio system before returning it to normal operation.

Record which stages passed, the actual firmware labels, Home Assistant, ESPHome and integration versions, adapter type, verified connection path and any unexpected behaviour. Include the sanitised transaction excerpts showing reported write capacity, notification count and lengths, header markers and length fields, validation result, cleanup and recovery. Confirm whether physical settings remained unchanged and whether competing clients were disconnected. Restore the previous logging level. Keep device addresses, original logs and network details private. If unsupported fragmentation occurs, preserve the available metadata and compare it with the [recorded Windows response](protocol.md#recorded-application-level-fragmentation) before further testing.
