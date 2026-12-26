# Bluetooth operation and control

Use this when: working on discovery, the config flow, polling, the connection lifecycle or how control requests are checked and sent. Entities, options, volume limits and troubleshooting are described for users in [usage.md](usage.md), which is also the reference for their behaviour. Protocol details are in [protocol.md](protocol.md), and test results in [verification.md](verification.md). Home Assistant 2026.12.2 is the targeted version.

## Device selection and validation

Use Home Assistant 2026.12.2 or newer with Bluetooth configured and at least one adapter capable of active BLE GATT connections. A compatible ESPHome Bluetooth proxy with active connections enabled provides this capability. A local adapter on Linux works as well, through [a separate client](#local-adapters-and-bluez). Passive-only scanners cannot retrieve status. Ensure the DX5 II is powered, Bluetooth is available and the device is within range.

Home Assistant automatically offers connectable advertisements with the names `DX5 II`, `DX5 2`, `TOPPING DX5 II` or `TOPPING DX5 2`. Open **Settings → Devices & services** and confirm the discovered device. Discovery itself does not connect or send a status request. For manual discovery, select **Add integration → TOPPING Control** and choose the intended DX5 II from the displayed addresses. Manual selection recognises the same name forms case-insensitively after removing non-alphanumeric characters. Advertisements from multiple scanners for the same address are deduplicated. Compare the displayed address with the intended device before confirming.

The advertised name is a discovery hint. Just after power-on the device was seen as `QCC5125` for about two seconds, the default name of its Bluetooth chip, and then as `DX5 II` (`recorded`, once, firmware V2.63). Home Assistant keeps the longer of two names for an address, so the right name does not come back until Home Assistant restarts. A device that was already offered can still be confirmed, because the confirmation checks only that its address is connectable. `QCC5125` alone is not offered, because other products can use the same chip. Configuration requires a successful read-only transaction with the expected control service, characteristic properties, write capacity and the observed device-reported model `DX5 II`. The selected address becomes the configuration entry's unique ID. The protocol provides no cryptographic device authentication. See [the protocol evidence and limitations](protocol.md).

## Competing Bluetooth connections

The upstream [DX5 II BLE client](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/src/dx5_ble.py) reports that the DAC accepts one BLE central connection at a time. TOPPING's [official troubleshooting guide](https://toppingaudio.com/faq-item/dx5-ii) also identifies an existing Bluetooth connection as a possible cause of pairing failure. The exact concurrent BLE connection limit on the tested firmware has not been measured. Classic Audio and BLE are distinct Bluetooth transports, as described in the [Bluetooth SIG technology overview](https://www.bluetooth.com/learn-about-Bluetooth/tech-overview/). The [persistent connection investigation](persistent-ble.md#bluetooth-audio-coexistence) demonstrated coexistence of phone Bluetooth audio playback and Windows BLE status requests, including a fresh BLE connection during playback. Other backends and audible continuity require further physical verification.

Before a supervised test, close competing TOPPING control applications and disconnect any active DX5 II Bluetooth audio or control connections on PCs and phones. Preserve existing pairings. A stored pairing alone does not establish that a device is actively connected. Confirm the intended ESPHome proxy supports active GATT connections and has a free slot, as described in the [ESPHome Bluetooth proxy documentation](https://esphome.io/components/bluetooth_proxy/). A free proxy slot does not establish that the DAC can accept another connection.

Use the transaction diagnostics to identify the failing stage. Discovery and connection failures can be consistent with a competing connection. Receipt of an invalid sequence followed by `unsupported_sequence` establishes that the transaction reached the response parser. The receiver supports the recorded Windows numbered response and reports `incomplete_fragments` if a numbered assembly remains incomplete at the response deadline. See [recorded application-level fragmentation](protocol.md#recorded-application-level-fragmentation).

Establishing the concurrent BLE connection limit would require a separately authorised experiment with two independent centrals. Verify a successful single-central baseline, then test with a known competing BLE GATT connection and confirm recovery after releasing it. Keep the device isolated and settings constant, and use only the verified status request for application writes.

## Local adapters and BlueZ

The GATT client of BlueZ, which Home Assistant normally uses for a local adapter, does not work with this device. Two separate problems were found ([session](verification.md#native-adapter-session-v070), BlueZ 5.85, firmware V2.63).

1. **Setup fails.** After discovery BlueZ writes `05` to the Client Supported Features characteristic (`0x2b29`). The device answered neither this write nor anything else on that connection, so subscribing to notifications failed (`recorded`, in both attempts). The second attempt was made directly between two successful status reads with the BlueZ build described below. The device answered the next connection without being turned off, so the effect does not last. The upstream project [reports the same](https://github.com/facemanfacey/dx5ii-ble-control). With a BlueZ build that leaves out only this write, status and control worked. BlueZ 5.85 has no setting that turns off only this write, and it happens before the integration gets the connection. A [proposed change to BlueZ](https://github.com/bluez/bluez/pull/3075) skips it for listed devices, but only on Bluetooth Classic connections, which this device does not use for control.
2. **Persistent connections end after 50 seconds**, also without that write. About 0.2 seconds after connecting, the device usually asks for a connection interval of 90 to 110 ms. Home Assistant sets a maximum of 7.5 ms for local adapters while it connects, and Linux rejects every request above the maximum. All four connections with a rejected request that were kept open ended after 50.2 seconds with a connection timeout. The three connections of more than 50 seconds without a rejected request did not (`recorded`). The likely mechanism is the 40-second limit for an unfinished link-layer request, followed by the supervision timeout of 10 seconds (`inferred`). Fresh connections are too short to be affected.

[`local_adapter.py`](../custom_components/topping_control/local_adapter.py) therefore connects through the kernel client of `habluetooth`, the Bluetooth library of Home Assistant. BlueZ still scans, but its GATT client takes no part in the connection. The [session with it](verification.md#local-adapter-session-v080) had neither problem.

- **Path:** Home Assistant still chooses between adapters and proxies, counts connection slots and disconnects when an adapter is removed. Only the client for a local adapter is replaced. An ESPHome proxy avoids both problems, and its connections do not change.
- **Interval:** a maximum of 125 ms is loaded before the connection, instead of 7.5 ms, so the kernel accepts the request of the device.
- **Requests of the device:** the device is a GATT client as well. It asks for the MTU and the services of Home Assistant while Home Assistant asks for its own. The kernel client does not expect that, so the integration answers: MTU 263, which a whole [PEQ profile](control-protocol.md#peq-profiles-add-and-rename-pr-251) needs, and "request not supported" for everything else.
- **Discovery:** only the control service is read. Reading all services took about 6 seconds, because each request takes about 250 to 550 ms. Connecting can also wait up to about 10 seconds for a running scan to end.
- **Pairing:** never requested.
- **Fallback:** Home Assistant does not use this client itself yet, and its interface is not declared stable. If it is missing or Home Assistant lacks the permissions `NET_ADMIN` and `NET_RAW`, the connection goes through BlueZ as before, and the log says why. The same happens if a part of it that the integration needs to connect was renamed, removed or changed: the attempt ends before anything is written to the device, and the next one goes through BlueZ. Missing permissions also appear under **Repairs** in Home Assistant. The integration tests use the real library with a simulated kernel, so run them for every Home Assistant update.

## Connection lifecycle and polling

The integration uses Home Assistant to resolve the device address and select the available connection path. Each connection is established through `bleak-retry-connector`, validates the GATT layout and capacity, subscribes to notifications and transmits the verified status request using write without response, beginning with the 74-byte session-one frame. It assembles and validates the reply before publishing state. Connection ownership includes notification callbacks, pending backend operations and disconnection. Only one connection owner per address can run at a time.

| Operation | Deadline or interval |
| --- | ---: |
| Connection establishment, including retries | 25 seconds |
| Write capacity negotiation | 2 seconds |
| Notification subscription | 5 seconds |
| Status or PEQ request transmission | 5 seconds |
| Status or PEQ response | 10 seconds |
| Notification cleanup | 5 seconds |
| Disconnection | 10 seconds |
| Normal polling | 15, 30 or 60 seconds (default 60) |
| Fresh-mode consecutive failure backoff | 60, 120, 240, then 300 seconds maximum |
| Persistent-mode reconnect backoff | 5, 15, 30, 60, 120, then 300 seconds maximum |

In the TOPPING Control configuration entry options under **Settings > Devices & services**, select **Connection mode**, **Polling interval** or clear **Monitoring enabled**. New entries store the persistent mode. Entries that never stored a mode are from before v0.7.0 and use fresh connections. The other defaults are 60-second polling and enabled monitoring. Settings persist across restarts.

| Mode | Monitoring behaviour | Device-page button |
| --- | --- | --- |
| Fresh connection | Establish, subscribe, retrieve, unsubscribe and disconnect for every poll. Schedule the next poll approximately one selected interval after cleanup, with Home Assistant's normal scheduling stagger. | Retrieve status |
| Persistent connection (default for new entries since v0.7.0) | Establish and subscribe once, obtain a validated full status, then publish verified unsolicited events and periodically reconcile full status on the same connection. | Reconnect |

Persistent mode occupies an active Bluetooth connection slot throughout monitoring. Other BLE devices or TOPPING control applications may contend for connection slots or access to the DAC. The 42-minute direct Windows session and the recorded notifications support this design (see the [persistent BLE investigation](persistent-ble.md)). Persistent monitoring and recovery after a proxy power cycle worked in the [v0.3.0 acceptance sessions](verification.md#v030-control-acceptance-pr-53). Sessions of 45 minutes passed [through a Windows bridge](verification.md#windows-bridge-session-pr-75) and [through an ESPHome proxy](verification.md#esphome-proxy-session-v040); longer sessions are unverified.

### Persistent updates and recovery

Validated power, volume, mute, known input and known gain events update monitoring entities immediately. Duplicate values do not produce another publication.

Power changes also schedule full status reconciliation, since associated settings can change without separate notifications. The [standby and wake investigation](persistent-ble.md#standby-and-wake-investigation-pr-15) confirmed power events and successful status retrieval on retained connections throughout standby. After a wake at the device, this status is read 1.5 seconds after the event, because the device ends mute without an event and can still report the old value before that.

An input change schedules a full status refresh if it can recall a volume: with input-based or unknown volume memory, after DAC mode, or at high gain unless volume memory is disabled. Output changes schedule a full status refresh because the output selection can also change volume without a separate notification. While output reconciliation is pending, the previous coherent output/volume pair is retained, including when a volume notification arrives.

PEQ-index events and unrecognised input or gain codes also cause reconciliation. Independent events arriving during a request are retained when a response could otherwise overwrite them, with a follow-up refresh for ambiguous ordering. The full response remains the source for unreported changes.

Refresh triggers are coalesced with a 500 ms debounce and a maximum two-second debounce window, with at least two seconds between a completed request and the next request.

Periodic status reconciliation uses the selected interval after completion and continues independently of ordinary unsolicited events.

Communication and partial assembly deadlines are bounded. The direct Windows experiment measured status response latency around 1-2 seconds. Home Assistant notification delivery and refresh latency depend on the adapter or proxy and require measurement.

A lost, timed-out or invalid session makes monitoring entities unavailable promptly. The last validated snapshot is retained internally. The integration retries with delays of 5, 15, 30, 60, 120 and 300 seconds, capped at 300 seconds until a connection succeeds. An unexpected internal error is handled in the same way, except during the first connection, where it fails the setup and Home Assistant tries again. A control command is never sent again.

A full valid status restores availability; 60 seconds of stable operation resets the backoff. Each new session resolves the current connection path and validates the device again.

If notification delivery or the link silently fails, periodic status retrieval detects failed communication. Home Assistant's system polling preference suppresses periodic retrieval in both modes. Persistent notifications, event-triggered reconciliation, manual requests and reconnects continue, but silent failure detection may be delayed while periodic requests are disabled.

### Manual refresh and connection release

**Retrieve status** starts one immediate read-only fresh transaction when idle. **Reconnect** releases the persistent session and establishes a new one, including full initial status validation. Both buttons retain their identifiers.

Only the button for the selected mode is available, even if the corresponding monitoring entities are unavailable. Repeated presses and native update requests are coalesced or discarded while communication is in progress.

A reconnect press during the automatic retry delay can expedite one attempt per recovery episode without resetting the automatic backoff. Home Assistant's native `homeassistant.update_entity` and `homeassistant.reload_config_entry` actions remain available.

Enabled entry setup requires a successful status retrieval and uses Home Assistant's configuration entry retry handling on temporary errors. Option changes reload the entry.

Pause, unload, reload, shutdown, connection-mode changes and manual reconnect all stop new requests and fence old callbacks before waiting for pending operations, unsubscribing and disconnecting. Pausing retains the device, every entity as unavailable. Resuming establishes communication in the selected mode.

If an operation exceeds its deadline, the integration cancels it and waits within the cleanup budget for the backend to settle. If the operation or disconnection remains unresolved, cleanup-only retries continue with bounded backoff, even while monitoring is paused or the entry has been unloaded. The previous owner must resolve before another connection can start. At Home Assistant shutdown the integration makes a bounded final cleanup attempt.

The integration communicates only with the selected address. It uses a status query and a PEQ query, both with an empty data object, and a distinct positive session identifier for each request on a retained connection. There is no automatic pairing, request splitting or fallback to a different write method. Neither button changes device settings.

## Status values

- Power and mute interpret 0 as off and 1 as on. Other codes are shown as unknown. Input and output labels use the [verified code mappings](protocol.md#status-interpretation). Unknown codes remain visible in the corresponding diagnostic sensor or its `code` attribute.
- Volume step, volume memory and output mode use the read semantics recorded in [additional supervised status observations](control-protocol.md#additional-supervised-status-observations) on firmware V2.63. Sampling rate uses the [measured codes](protocol.md#sampling-codes).
- The labels of 28 diagnostic sensors come from the [documented codes](control-protocol.md#setters-for-the-remaining-settings-pr-77). Other raw values have no assigned unit or conversion, and the firmware fields are not converted to version strings.
- A field that is missing or carries a non-integer value is shown as unknown. The device name field is not exposed.

## PEQ query

The full status does not hold the PEQ, so the integration reads it with a second query after connecting and with every regular status read, only while the device is awake and has the [verified firmware](usage.md#control-state). The query changes nothing on the device. The reply does not say whether PEQ is on. The only known way to read that is to send a setting again, and the integration never sends settings by itself.

- Three kinds of changes need the PEQ: a PEQ range, because the slot in use must stay enabled, a change of a filter or the preamp, and the selection of EQ8 to EQ10, because an added profile can have been deleted. Every other change waits at most two seconds for a query that is not answered. If mute or standby overtakes the query that one of these three needs, that change is rejected.

## Control checks

The [usage reference](usage.md#device-control) lists the rules that users see. They reflect the supervised [direct BLE and official-app control evidence](control-protocol.md).

- Control requires DX5 II firmware with raw versions 611, 611 and 260, known input/output, gain, volume step, balance, memory, power trigger, trigger output and remote mute codes. All controls except power require awake status.
- PRE volume uses −99 to 0 dB at the active 0.5 or 1 dB step, with exact validation and no rounding toward a louder output. Volume adjustment under mute is rejected because the verified BLE behaviour cancels mute.
- Except for a mute change in persistent mode and changes that can recall a louder level, which are described below, each change reads the full status before and after, and fails if the setting is not confirmed or if volume, mute, gain, input, output or another safety setting changed. Unexpected volume, step or gain changes in the acknowledgement or full status invalidate the connection for read-only recovery. Apart from the temporary mute for changes that can recall a louder level, no change introduces an automatic mute, unmute, gain or volume adjustment.
- In persistent mode the display mode and VU reference level follow front-panel changes at once from recorded notifications; the other display, filter and polarity settings follow at the next status read at the latest.
- A volume step change takes about two seconds longer than other changes, because the device then sends an extra status that must arrive first. At a half-decibel level the device would report the next louder whole decibel after a change to 1 dB steps, so that change is rejected.
- A PEQ slot change also takes about two seconds longer, because the device then sends the filters of the new slot, which must arrive before the next command. Because the reported PEQ state is not reliable, a PEQ command is always sent, even when the value looks unchanged.
- After an aptX change the device accepts the command and then stops answering. The change is never sent again. If the status does not confirm it, control stays closed for up to 30 seconds after the change, and the switch then shows the reported state.
- Only PEQ slots that exist on the device can be selected, at most EQ1 to EQ10. A range is stored as a whole, so a request is rejected if the range changed on the device since the last status.
- With balance off centre, waking while muted and routing while muted are rejected because they have not been tested.
- Mute was observed to hold for every input and output with low gain, 0.5 dB steps, centred balance and PRE mode, with each volume memory setting. Waking the device from muted standby also unmutes it (see [control protocol](control-protocol.md#home-assistant-acceptance-observations-pr-53)); a wake while muted completes only when full status reports the device awake and unmuted.
- Fixed DAC line-level operation is supported for the measured USB/OPT and LO BAL/LO ALL configuration. It requires disabled memory, low gain and the 0.5 dB setting as measured, and explicit 0 dB limits for all affected physical line outputs.

## Command execution and recovery

An unsent control request expires 10 seconds after admission in persistent mode, and 30 seconds after it in fresh mode. In fresh mode this includes waiting for a poll in progress, opening the connection and reading the PEQ and the status, so a very slow connection can still expire a request before anything is written. The request then reports an error, the status just read is published and the setting is unchanged. In persistent mode, a clean session whose last complete status retrieval remains within its monotonic freshness bound (`interval + 12 s`) can send mute, unmute and volume without another full status read before them. Unmute and volume are still checked against the limit of the active output. Mute and unmute publish the result on a matching acknowledgement, followed by a debounced background status reconciliation. Volume is confirmed with a full status read, as every other change.

This relies on the [events](persistent-ble.md) with which the device reports a changed volume, mute or output. Such an event makes the baseline dirty at once, and an unsent request is then checked again or rejected. A change at the device in the moment before the command arrives cannot be excluded, with or without a read before it.

Dirty or expired baselines and an unmute following an unconfirmed mute require a full status read before sending.

A change that can recall a louder level reads the full status before the first command, after the temporary mute, and after the change. The sequence has 30 seconds, and the controls are busy until it ends.

Routing, power and all other settings, and volume on a dirty or expired baseline, obtain full current status for safety before sending, and reject a prepared safety snapshot older than two seconds at transmission.

Fresh mode opens one temporary connection and reads full status before and after each changed setter; mute publishes the acknowledged change immediately while that same connection confirms full status, and a pre-write rejection publishes the freshly read status without disconnecting monitoring. Power may need repeated read-only queries for up to 15 seconds after acknowledgement to confirm a deferred transition.

Rapid absolute volume requests coalesce for 150 ms, retaining at most one submitted request and the newest unsent request. Any change that waited for another one can reuse the full status that confirmed it for up to 500 ms on the same clean persistent session.

A newer invalid request reaching the integration invalidates earlier unsent volume requests. In fresh mode, the connection already being opened for a volume request carries the newest requested value. A volume request replaced by a newer volume request before its setter was written finishes without an error, and the newest request reports the outcome. Invalidation for any other reason is reported as an error.

Mute, standby, external changes, invalidated sessions, option changes and lifecycle interruption discard pending volume. The deadline and authorisation are checked immediately before handing a setter to the Bluetooth backend.

While a control is running, up to eight other requests wait, and are sent in the order in which they were made:

- **The same setting twice in a row:** only the newest value is kept. The replaced request ends without an error. If the running request already sets that value, nothing more is sent, and both report the same result. With another setting in between, both values are sent, because their order can matter: a lower volume before a change of output must not move behind it.
- **Mute:** goes before every other waiting request and is never refused because of the limit of eight. It cancels unsent volume changes, unmutes and wakes, because each of them would end the mute, and everything that was requested after such a change. Volume is refused while mute is requested. A temporary mute from a [change that can recall a louder level](usage.md#changes-that-can-recall-a-louder-level) then stays on.
- **Standby:** cancels every other unsent volume change and every waiting request except mute.
- **A failed, expired or cancelled request** cancels everything that was requested after it, except mute, because later requests may rely on it.
- **Scenes and remote buttons** never wait, and nothing except mute waits for them, because their result is not known in advance. The request is rejected with an error.

A request waits for at most 30 seconds, and a mute for at most 40. In fresh mode both have 20 seconds more. It is checked against the status at the time when it is sent, including the volume limit of the output that is then active. A request that can make the sound louder is rejected if anything relevant changed on the device since the request was made. Nothing is sent if the connection was lost, the options changed or the integration was unloaded while it waited.

If a control request fails or is cancelled in fresh mode and leaves the entities unavailable, the integration reads the status once, 5 seconds later, instead of waiting for the next poll. This recovery read sends no setter and never repeats the failed request.

Uncertain submitted writes invalidate the session. A backend may complete a previously submitted write after cancellation; the existing cleanup fence prevents replacement communication until that operation settles.

A deferred power or aptX command remains fenced across entry reload within the Home Assistant process until fresh full status confirms the requested setting and unchanged safety settings, or until a full status read is taken more than 30 seconds after the command was submitted. The 30-second window is a design bound (twice the 15-second transition wait), not a measured device limit; a wake completing later than this is unverified.

After the window, every further command validates against that fresh status and the configured limits. Until then, keep equipment isolated and reconcile the physical settings before attempting further control. Restarting Home Assistant alone cannot establish that an operation submitted to the device completed. Commands are never automatically retransmitted.

Follow the [supervised acceptance procedures](hardware-testing.md) when testing a change with physical hardware.

## Transaction messages

Enable the [debug log](usage.md#diagnostic-logging) before confirming the device or activating an existing entry. For a test involving a restart, use the YAML configuration to retain the level across startup, and restore the previous level after the test. See the [logger documentation](https://www.home-assistant.io/integrations/logger/).

Transaction numbers identify a connection and its cleanup retries within one running process.

Debug messages identify resolution, connection, GATT checks, initial and final reported write capacity, subscription, request transmission, response parsing, cleanup and elapsed times. A completed write is a backend operation outcome; a validated status is the protocol outcome.

A failed connection reports its stage and reason with the number of notifications and bytes received and the first frame header, as sequence and declared body length. These are untrusted metadata.

For example, the following synthetic excerpts describe an unexpected numbered sequence followed by a failed disconnect:

```text
Transaction 12: failed stage=response reason=unsupported_sequence notifications=1 bytes=70 first_header=0x0001/64
Transaction 12: disconnect outcome=backend_failure ...
Transaction 12: cleanup success=False resolved=False ...
Transaction 12: Bluetooth connection cleanup remains unresolved
```

The configuration flow reports cleanup failure when retrieval and cleanup both fail. The debug output preserves both causes.

A failed unsubscribe followed by successful disconnection is reported as unsuccessful cleanup with resolved resources. A retained unresolved transaction blocks new connections and subsequent attempts retry cleanup first.

Successful normal transactions and persistent status validation produce debug messages. Persistent failures record the sanitised reason and retry delay. In both connection modes, one message without debug logging says that the device became unavailable, and one that it is back. Failed attempts in between are not repeated there. An unexpected internal error in persistent mode is logged as an error with its traceback. Unresolved cleanup generates a warning once per retained transaction.

Integration messages exclude device addresses, names, private backend exception text and raw payloads. The traceback of an unexpected internal error is not sanitised, so check it before sharing. Keep logging scoped to the integration. Broader Home Assistant, Bluetooth and dependency logs may contain private identifiers or payloads. Review and sanitise all excerpts before sharing, and keep original material in ignored local directories. See [the contribution and hardware safety guidance](../CONTRIBUTING.md) before physical verification.

The [diagnostics download](usage.md#diagnostics-download) reads only in-memory entry, coordinator and last validated status state. It opens no Bluetooth connection, sends no status request or control command, and does not wait on in-flight transactions. It redacts the Bluetooth address, `device_name`, configuration entry title and unique ID, and excludes raw BLE payloads, backend exception text and adapter or proxy identifiers. Firmware version fields and status setting codes are included as raw protocol values, or `status` is `null` when no validated status has been received yet.

### Failure reasons

| Symptom | Check |
| --- | --- |
| No connectable DX5 II devices | Device power, BLE range, the Bluetooth discovery cache and release of any competing Bluetooth connections. A passive advertisement alone is insufficient. |
| Incompatible device | The model, GATT service and characteristics, and effective write capacity. The request requires a single 74-byte write without response. |
| Bluetooth communication failed | The failing stage in the debug log, device reachability, available proxy slots and competing BLE clients. |
| Response timeout | Whether notifications arrived, whether the header or body remained incomplete, or whether only unrelated responses arrived. |
| Unsupported protocol sequence | BLE communication reached the response parser. The assembler rejects unexpected sequence transitions, including orphan terminal markers and overlapping assemblies. Stop a supervised test and retain the sequence and length metadata. |
| Invalid response | The reported validation reason, such as checksum, compression, envelope, fields or receive limits. |
| Bluetooth cleanup failed | Notification cleanup, pending operation settlement and disconnect outcomes. Stop supervised testing pending investigation. |
| Cleanup remains unresolved | Adapter or proxy connectivity. The integration retries cleanup with bounded backoff, including while paused or unloaded, and blocks further connections until resolved. |
