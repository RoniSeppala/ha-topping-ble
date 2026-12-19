# TOPPING DX5 II status protocol

## Evidence and scope

The initial read-only experiment used the Python `dx5_probe.py` script with Bleak on Windows and a direct BLE connection to a TOPPING DX5 II. The script scanned for a single matching device, checked the control service and characteristic properties, subscribed to notifications, and sent command `278` after confirming the write size was sufficient. The reported request size was 74 bytes and the write limit was 260 bytes. The device was powered on and using USB input. The device returned a successful status message containing 31 settings.

The recording contains firmware fields `xmos_version = 611`, `mcu_version = 611` and `bt_version = 260`. They are preserved as raw integers. The hypothesis that these represent versions 6.11, 6.11 and 2.60 has not been independently confirmed. The Windows, Python and Bleak versions used for the physical experiment, its date and the original notification bytes are unavailable in the supplied evidence.

The upstream [DX5 II BLE protocol documentation](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/docs/protocol.md) reports measurements on firmware 2.58. It corroborates the service, characteristics, status command, single-frame marker, compression and checksum. The upstream project is distributed under the [MIT licence](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/LICENSE), copyright (c) 2026 DX5 II BLE control contributors. The implementation uses the supplied probe's framing algorithm and independently written validation code.

## Communication parameters

| Property | Value |
| --- | --- |
| Service UUID | `000090fb-0000-1000-8000-00805f9b34fb` |
| Write characteristic | `00008efa-0000-1000-8000-00805f9b34fb` |
| Notify characteristic | `00009cf1-0000-1000-8000-00805f9b34fb` |
| Write method | Write without response |
| Status command | `278` |
| Successful response | `cmd = 278`, `type = 1`, `session_id = 1`, `errcode = 0` |

The transport resolves the two characteristics within the expected service, requires the verified properties and a write capacity of at least 74 bytes, and subscribes before transmitting the status request. See [Bluetooth operation](bluetooth.md) for the transaction lifecycle.

## Single-frame format

The supplied probe uses the following framing for requests and assembled responses.

| Offset | Size (bytes) | Contents |
| --- | --- | --- |
| 0 | 2 | Magic `5E C7` |
| 2 | 2 | Big-endian sequence marker `FF FE` for a single frame |
| 4 | 2 | Big-endian body length |
| 6 | Variable | UTF-8 JSON compressed with raw DEFLATE |
| End minus 4 | 4 | Big-endian CRC32 of the compressed bytes |

The immutable status request encodes the following compact JSON.

```json
{"cmd":278,"type":0,"session_id":1,"errcode":0,"errmsg":"","data":{}}
```

Compression at level 9 on CPython 3.14.10 reproduced the 74-byte request, including the 68-byte body and CRC32 `0x336B2895`. The integration sends those exact immutable bytes without runtime encoding. Tests independently decode the request and verify its empty data payload, command and frame checksum. Simulated GATT tests audit every recorded application write, including fault-injected transactions.

The upstream documentation describes a zero byte followed by a one-byte length, and fragmented messages with a repeated overall length in each header. The probe interprets the two bytes as a 16-bit length and expects per-fragment lengths with numbered fragments followed by `0xFFFF`. The successful request fits both documented length interpretations. The upstream [reassembler](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/src/dx5_ble.py) consumes the low length octet as the individual fragment length, concatenates fragment bodies and checks the resulting checksum. This differs from its documentation of a repeated overall length. The 305-byte synthetic response has a 299-byte body, which exceeds the upstream single-byte length limit. The synthetic frame establishes a test case; the actual compressed size and framing of the physical response remain unknown. Since the original response bytes are unavailable, the actual response framing and fragmentation behaviour remain unresolved. The implementation supports the probe's single-frame format and rejects every other sequence marker.

## Notification assembly and response correlation

There are two distinct forms of fragmentation. Bluetooth notification fragmentation divides the bytes of a single protocol frame across GATT notifications. Application-level fragmentation uses multiple protocol headers with numbered sequences and a final `0xFFFF` marker. The assembler supports the former and rejects the latter immediately. Offline tests accept all 304 two-part notification splits of the synthetic 305-byte frame and reject numbered application fragments with 20, 64, 128 and 255-byte bodies. Independent reconstruction using the upstream per-fragment length algorithm recovers the expected synthetic status in all four cases. These are synthetic results, and firmware-specific framing still requires physical evidence.

Each transaction owns a separate assembler and notification callback. A frame may arrive in several notifications, including a split six-byte header. The assembler waits for the full declared body, checks the frame and decodes the JSON using the existing protocol validation. It accepts a body length up to 65,535 bytes, a cumulative notification budget of 128 KiB and at most 128 complete frames per transaction. The per-frame decompressed payload limit is 262,144 bytes. Malformed frames, unsupported sequence markers and exceeded limits fail the transaction. An incomplete frame fails when the response deadline expires.

Valid response envelopes with a different command or session ID are ignored. The accepted status must have command 278, response type 1, session ID 1, error code 0, the required status fields and the observed device name `DX5 II`. The verified request uses a fixed session ID. Fresh connections, a single outstanding request per address and transaction-specific callbacks isolate earlier connections and discard pre-request notifications. The session ID and CRC32 provide correlation and integrity checks. Neither authenticates the device, and a responding device could imitate the verified protocol.

### Diagnostic evidence

With integration debug logging enabled, each request reports bounded metadata for notifications admitted to its assembler. Frame header tuples contain the sequence marker, high length octet, low length octet and big-endian declared body length. Headers are observed only at recognised frame boundaries with valid magic. The first 16 headers and the last observed header are retained for the summary, along with counts, buffered bytes and expected frame size when available. An unsupported marker is recorded before rejection. Pre-request and stale notifications are excluded.

An unsupported sequence is evidence of an unsupported header, pending confirmation of the complete fragment layout. The transaction ends on the first invalid frame, so the complete fragment series may need a separately authorised capture. Establish the length interpretation, ordering, final marker, checksum placement and message correlation from physical evidence before implementing application-level reassembly. See [Bluetooth troubleshooting](bluetooth.md#diagnostic-logging).

## Status interpretation

`parse_status_payload()` validates decoded UTF-8 JSON. `parse_status_response()` validates single-frame magic, sequence, length and checksum before bounded raw DEFLATE decompression, requires complete consumption of a single compressed stream, and applies the same JSON validation. Both reject payloads exceeding 262,144 bytes, duplicate JSON keys, non-standard numeric constants, unsupported numeric overflow and unexpected response metadata. Invalid messages raise `ProtocolError`, a subclass of `ValueError` with a sanitised failure reason.

`DeviceStatus.raw` preserves all recorded settings, including additional fields. The seven required fields use the types observed in the recording. `device_name` is a string, and `is_on`, `is_mute`, `volume`, `input_type`, `output_type` and `headphone_gain` are integers. JSON booleans and floating-point values are rejected for integer fields. Additional settings are retained as decoded JSON values.

| Field | Recorded value | Interpretation |
| --- | --- | --- |
| `device_name` | `DX5 II` | Device-reported name |
| `is_on` | 1 | Raw power value |
| `input_type` | 0 | USB, corroborated by the experimental device state |
| `volume` | 100 | Raw volume value |
| `output_type` | 4 | Raw output code |
| `headphone_gain` | 0 | Raw gain code |
| `is_mute` | 0 | Raw mute value |

`DeviceStatus.input_name` returns `USB` for input code 0 and `None` for other codes. The upstream reports a volume encoding of twice the negative dB value, which would imply −50 dB for the recorded value 100. This conversion and other input mappings remain unverified locally. No conversion or range validation is applied to raw settings.

## Fixtures and verification

Keep original experimental material in the ignored `.captures/` or `.diagnostics/` directories. Inspect the complete response for credentials, device addresses, serial numbers, personal identifiers and other sensitive information. Preserve protocol-relevant values, document necessary redactions and retain the sanitised decoded JSON as a unit test fixture. For wire-format tests, generate a fixed synthetic frame independently using the established probe framing algorithm.

- [dx5_ii_status.json](../tests/unit/fixtures/dx5_ii_status.json) contains the complete printed response supplied by the maintainer from the direct BLE experiment. It contains the generic device name and settings, with no sensitive identifiers or credentials. No values were redacted.
- [dx5_ii_status_frame.hex](../tests/unit/fixtures/dx5_ii_status_frame.hex) contains a synthetic 305-byte single frame, represented as hexadecimal text. It was generated independently of the protocol module using the supplied probe's `struct.pack(">2sHH", ...)` framing, raw DEFLATE at level 9 and CRC32, with compact JSON serialised from the recorded fixture. Its CRC32 is `0x3EE05049`.

The recorded JSON tests verify interpretation of actual device output. The synthetic frame tests verify offline framing, checksums, compression, parsing, notification assembly and error handling. Home Assistant integration tests exercise the protocol through simulated GATT connections. Original wire-response replay and physical hardware verification of this implementation remain unperformed.
