# Read-only Bluetooth operation

## Requirements and device selection

Use Home Assistant 2026.12.2 with Bluetooth configured and at least one adapter capable of active BLE GATT connections. A local adapter or a compatible ESPHome Bluetooth proxy with active connections enabled can provide this capability. Passive-only scanners cannot retrieve status. Ensure the DX5 II is powered, Bluetooth is available and the device is within range. An ESPHome proxy is optional.

Home Assistant automatically offers connectable advertisements with the names `DX5 II`, `DX5 2`, `TOPPING DX5 II` or `TOPPING DX5 2`. Open **Settings → Devices & services** and confirm the discovered device. Discovery itself does not connect or send a status request. For manual discovery, select **Add integration → TOPPING BLE** and choose the intended DX5 II from the displayed addresses. Manual selection recognises the same name forms case-insensitively after removing non-alphanumeric characters. Advertisements from multiple scanners for the same address are deduplicated. Compare the displayed address with the intended device before confirming.

The advertised name is a discovery hint. Configuration requires a successful read-only transaction with the expected control service, characteristic properties, write capacity and the observed device-reported model `DX5 II`. The selected address becomes the configuration entry's unique ID. The protocol provides no cryptographic device authentication. See [the protocol evidence and limitations](protocol.md).

## Entities

The integration creates one device for each configured Bluetooth address. The seven entities share a single status retrieval and have stable identifiers across restarts and reloads.

| Entity | Recorded example | Interpretation |
| --- | --- | --- |
| Power | On | Binary power state |
| Mute | Off | Binary mute state |
| Volume (raw) | 100 | Integer protocol value |
| Input | USB | Known input label |
| Input code (raw) | 0 | Integer input code |
| Output code (raw) | 4 | Integer output code |
| Headphone gain code (raw) | 0 | Integer gain code |

Power and mute interpret 0 as off and 1 as on. Other codes are shown as unknown. The input label is unknown for codes other than the confirmed USB code, which remain visible in the raw input sensor. Raw values have no assigned unit or conversion. All entities are read-only.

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
| Normal polling | 60 seconds |
| Consecutive failure backoff | 60, 120, 240, then 300 seconds maximum |

Home Assistant staggers scheduled polling. Initial entry setup requires a successful status retrieval and uses Home Assistant's configuration entry retry handling on temporary errors. After setup, communication failures mark the device unavailable while preserving the previous validated snapshot and timestamp. A successful retrieval restores availability and the normal polling interval. The integration respects the entry's polling preference. Reload or unload cancels polling and waits for active communication cleanup. If an operation exceeds its deadline, the integration cancels it and waits within the cleanup budget for the backend to settle. If the operation or disconnection remains unresolved, later attempts must complete that connection's cleanup before starting a new transaction.

The integration communicates only with the selected address, using the verified status command. There is no automatic pairing, request splitting or fallback to a different write method.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No active adapters | Confirm Home Assistant's Bluetooth integration is set up and at least one adapter supports active connections. For a proxy, check its active connection support. |
| No connectable DX5 II devices | Confirm device power, BLE range and the Bluetooth discovery cache. A passive advertisement alone is insufficient. |
| Selected device unavailable | Check that the selected address is still visible through a connectable adapter. Wait for fresh advertisements and retry. |
| Incompatible device | Verify the model, GATT service and characteristics, and effective write capacity. The request requires a single 74-byte write without response. |
| Communication failure | Check device reachability, available proxy connection slots and competing BLE clients. Allow the coordinator to retry and re-resolve the address. |
| Cleanup remains unresolved | Check adapter or proxy connectivity. The integration will retry disconnection before attempting a fresh connection. |

Integration diagnostics use sanitised error descriptions. Keep raw Bluetooth captures and private device addresses in ignored local directories when investigating an issue. See [the contribution and hardware safety guidance](../CONTRIBUTING.md) before physical verification.

## Verification status

The local Windows experiment retrieved status directly using Bleak. Discovery through an ESPHome proxy has also been demonstrated. The Home Assistant integration is tested with synthetic advertisements and simulated GATT connections, including successful repeated transactions, failures, recovery and release of simulated connection resources. Physical end-to-end status retrieval through Home Assistant and the ESPHome proxy, including actual connection slot release and multi-notification response framing, requires authorised hardware verification.
