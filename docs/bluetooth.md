# Read-only Bluetooth operation

## Requirements and device selection

Use Home Assistant 2026.12.2 with Bluetooth configured and at least one adapter capable of active BLE GATT connections. A local adapter or a compatible ESPHome Bluetooth proxy with active connections enabled can provide this capability. Passive-only scanners cannot retrieve status. Ensure the DX5 II is powered, Bluetooth is available and the device is within range. An ESPHome proxy is optional.

Home Assistant automatically offers connectable advertisements with the names `DX5 II`, `DX5 2`, `TOPPING DX5 II` or `TOPPING DX5 2`. Open **Settings → Devices & services** and confirm the discovered device. Discovery itself does not connect or send a status request. For manual discovery, select **Add integration → TOPPING BLE** and choose the intended DX5 II from the displayed addresses. Manual selection recognises the same name forms case-insensitively after removing non-alphanumeric characters. Advertisements from multiple scanners for the same address are deduplicated. Compare the displayed address with the intended device before confirming.

The advertised name is a discovery hint. Configuration requires a successful read-only transaction with the expected control service, characteristic properties, write capacity and the observed device-reported model `DX5 II`. The selected address becomes the configuration entry's unique ID. The protocol provides no cryptographic device authentication. See [the protocol evidence and limitations](protocol.md).

## Competing Bluetooth connections

The upstream [DX5 II BLE client](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/src/dx5_ble.py) reports that the DAC accepts one BLE central connection at a time. TOPPING's [official troubleshooting guide](https://toppingaudio.com/faq-item/dx5-ii) also identifies an existing Bluetooth connection as a possible cause of pairing failure. The exact concurrent BLE connection limit on the tested firmware has not been measured. Classic Audio and BLE are distinct Bluetooth transports, as described in the [Bluetooth SIG technology overview](https://www.bluetooth.com/learn-about-Bluetooth/tech-overview/). The [persistent connection investigation](persistent-ble.md#bluetooth-audio-coexistence) demonstrated coexistence of phone Bluetooth audio playback and Windows BLE status requests, including a fresh BLE connection during playback. Other backends and audible continuity require further physical verification.

Before a supervised test, close competing TOPPING control applications and disconnect any active DX5 II Bluetooth audio or control connections on PCs and phones. Preserve existing pairings. A stored pairing alone does not establish that a device is actively connected. Confirm the intended ESPHome proxy supports active GATT connections and has a free slot, as described in the [ESPHome Bluetooth proxy documentation](https://esphome.io/components/bluetooth_proxy/). A free proxy slot does not establish that the DAC can accept another connection.

Use the transaction diagnostics to identify the failing stage. Discovery and connection failures can be consistent with a competing connection. Receipt of an invalid sequence followed by `unsupported_sequence` establishes that the transaction reached the response parser. The receiver supports the recorded Windows numbered response and reports `incomplete_fragments` if a numbered assembly remains incomplete at the response deadline. See [recorded application-level fragmentation](protocol.md#recorded-application-level-fragmentation).

Establishing the concurrent BLE connection limit would require a separately authorised experiment with two independent centrals. Verify a successful single-central baseline, then test with a known competing BLE GATT connection and confirm recovery after releasing it. Keep the device isolated and settings constant, and use only the verified status request for application writes.

## Entities

The integration creates one device for each configured Bluetooth address. The eight entities share a single status retrieval and have stable identifiers across restarts and reloads.

| Entity | Recorded example | Interpretation |
| --- | --- | --- |
| Power | On | Binary power state |
| Mute | Off | Binary mute state |
| Volume (raw) | 100 | Integer protocol value |
| Input | USB | Known input label |
| Input code (raw) | 0 | Integer input code |
| Output | HPA BAL | Known output label |
| Output code (raw) | 4 | Integer output code |
| Headphone gain code (raw) | 0 | Integer gain code |

Power and mute interpret 0 as off and 1 as on. Other codes are shown as unknown. Input and output labels use the [verified code mappings](protocol.md#status-interpretation). Unknown codes remain visible in the corresponding raw sensor. Raw values have no assigned unit or conversion. All entities are read-only.

## Connection lifecycle and polling

The integration uses Home Assistant to resolve the device address and select the available connection path. Each transaction establishes a new connection through `bleak-retry-connector`, validates the GATT layout and capacity, subscribes to notifications and transmits the verified 74-byte status request using write without response. It assembles and validates the reply before unsubscribing and disconnecting. Notifications and connection state belong to that transaction. Only one transaction per address can run at a time.

| Operation | Deadline or interval |
| --- | ---: |
| Connection establishment, including retries | 25 seconds |
| Write capacity negotiation | 2 seconds |
| Notification subscription | 5 seconds |
| Status request transmission | 5 seconds |
| Status response | 10 seconds |
| Notification cleanup | 5 seconds |
| Disconnection | 10 seconds |
| Normal polling | 15, 30 or 60 seconds (default 60) |
| Consecutive failure backoff | 60, 120, 240, then 300 seconds maximum |

In **Settings → Devices & services → TOPPING BLE**, open the configuration entry's options to select the polling interval or clear **Monitoring enabled** to pause monitoring. Existing entries inherit the 60-second enabled defaults. Settings persist across restarts. Polling is scheduled approximately one selected interval after transaction completion, with Home Assistant's normal scheduling stagger. A ten-second transaction therefore results in approximately 25, 40 or 70 seconds between transaction starts. Refresh requests during active communication are discarded.

Enabled entry setup requires a successful status retrieval and uses Home Assistant's configuration entry retry handling on temporary errors. After setup, communication failures mark the device unavailable while preserving the previous validated snapshot and timestamp. A successful retrieval restores availability and the selected polling interval. The integration respects Home Assistant's polling preference. Changing options reloads the entry, stops scheduled and active communication and waits for cleanup. Pausing retains the device and entities as unavailable and prevents manual refreshes. Resuming or changing an enabled interval initiates a fresh retrieval. If an operation exceeds its deadline, the integration cancels it and waits within the cleanup budget for the backend to settle. If the operation or disconnection remains unresolved, later attempts must complete that connection's cleanup before starting a new transaction.

The integration communicates only with the selected address, using the verified status command. There is no automatic pairing, request splitting or fallback to a different write method.

A direct Windows connection remained active through a 25-minute idle period and 24 further requests at the supported polling intervals. See the [persistent BLE investigation and proposed design](persistent-ble.md) for empirical results and the caveats of retaining a connection slot. The tested session used the Windows WinRT backend; a Home Assistant persistent mode remains a proposed feature.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No active adapters | Confirm Home Assistant's Bluetooth integration is set up and at least one adapter supports active connections. For a proxy, check its active connection support. |
| No connectable DX5 II devices | Confirm device power, BLE range, the Bluetooth discovery cache and release of any competing Bluetooth connections. A passive advertisement alone is insufficient. |
| Selected device unavailable | Check that the selected address is still visible through a connectable adapter. Wait for fresh advertisements and retry. |
| Incompatible device | Verify the model, GATT service and characteristics, and effective write capacity. The request requires a single 74-byte write without response. |
| Bluetooth communication failed | Check the failing stage in debug logs, device reachability, available proxy slots and competing BLE clients. |
| Response timeout | Check whether notifications arrived, whether the header or body remained incomplete, or whether only unrelated responses arrived. |
| Unsupported protocol sequence | BLE communication reached the response parser. The assembler rejects unexpected sequence transitions, including orphan terminal markers and overlapping assemblies. Stop the supervised test and retain the sequence and length metadata. |
| Invalid response | Check the reported validation reason, such as checksum, compression, envelope, fields or receive limits. |
| Bluetooth cleanup failed | Check notification cleanup, pending operation settlement and disconnect outcomes. Stop supervised testing pending investigation. |
| Cleanup remains unresolved | Check adapter or proxy connectivity. The integration will retry disconnection before attempting a fresh connection. |

## Diagnostic logging

Before confirming the device or activating an existing entry, enable debug logging for TOPPING BLE. Merge the following into the existing `logger` configuration in `configuration.yaml` and restart Home Assistant as needed. Keep existing entries disabled until physical isolation is complete.

```yaml
logger:
    logs:
        custom_components.topping_ble: debug
```

For runtime logging, use **Developer tools > Actions**, select `logger.set_level` and set `custom_components.topping_ble` to `debug`. For a test involving restart, use the YAML configuration to retain the level across startup. Read Home Assistant Core logs under **Settings > System > Logs**. Restore the previous level after the test. See the [logger documentation](https://www.home-assistant.io/integrations/logger/).

Transaction numbers identify a connection and its cleanup retries within one running process. Debug messages identify resolution, connection, GATT checks, initial and final reported write capacity, subscription, request transmission, response parsing, cleanup and elapsed times. A completed write is a backend operation outcome; a validated status is the protocol outcome. The response summary reports accepted notification count, total bytes, the first 32 notification lengths and last length, plus the first 16 recognised headers and last header. Truncation flags indicate omitted samples. Header tuples use `(sequence, high length octet, low length octet, declared body length)`. Frame count, ignored frames, buffered bytes and expected frame size help interpret incomplete responses. Header and length observations are untrusted metadata.

For example, the following synthetic excerpts describe an unexpected numbered sequence followed by a failed disconnect:

```text
Transaction 12: reception outcome=unsupported_sequence ... metadata={... 'headers': (('0x0001', 0, 64, 64),), ...}
Transaction 12: disconnect outcome=backend_failure ...
Transaction 12: cleanup success=False resolved=False ...
Transaction 12: Bluetooth connection cleanup remains unresolved
```

The configuration flow reports cleanup failure when retrieval and cleanup both fail. The debug output preserves both causes. A failed unsubscribe followed by successful disconnection is reported as unsuccessful cleanup with resolved resources. A retained unresolved transaction blocks new connections and subsequent attempts retry cleanup first. Successful normal transactions produce debug messages; availability transitions use Home Assistant's coordinator logging and unresolved cleanup generates a warning once per retained transaction.

Integration messages exclude device addresses, names, private backend exception text and raw payloads. Keep logging scoped to the integration. Broader Home Assistant, Bluetooth and dependency logs may contain private identifiers or payloads. Review and sanitise all excerpts before sharing, and keep original material in ignored local directories. See [the contribution and hardware safety guidance](../CONTRIBUTING.md) before physical verification.

## Verification status

The direct Windows Bleak experiments retrieved three identical complete status responses with numbered application-level fragments and observed command `413` messages. All four established connections released successfully. Discovery through an ESPHome proxy has also been demonstrated. The Home Assistant integration is tested with synthetic advertisements and simulated GATT connections, including successful repeated transactions, failures, recovery and release of simulated connection resources. The production assembler successfully replays the recorded numbered fragments. Simulated Home Assistant transactions exercise the recorded response through local and proxy discovery paths.

### Physical Home Assistant verification

The maintainer reported successful physical testing of [PR 11](https://github.com/RoniSeppala/ha-topping-ble/pull/11) in the following environment.

| Component | Tested version |
| --- | --- |
| Home Assistant OS | 18.4 |
| Home Assistant Core | 2026.12.2 |
| Home Assistant Supervisor | 2026.12.4 |
| ESPHome Device Builder | 2026.12.1 |
| ESPHome Bluetooth proxy | 2026.12.1 |
| TOPPING DX5 II firmware | V2.63 |
| TOPPING Bluetooth firmware | 1.04 |
| Integration | PR 11 |

Automatic discovery, BLE connection and protocol communication succeeded. All seven entities present in PR 11 functioned and synchronised with the DX5 II. Monitoring worked during device sleep, recovered after Bluetooth obstruction and automatically resumed following a Home Assistant restart. Polling stopped after integration removal. No unexpected physical device state changes were observed.

The exact tested commit and active Bluetooth connection route remain unconfirmed. See [the recorded transaction measurements](protocol.md#home-assistant-transaction-evidence). The new polling intervals, pause behaviour and output entity require separate supervised physical verification.
