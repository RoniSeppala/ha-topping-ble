# TOPPING DX5 II status protocol

Use this when: parsing, framing or assembling DX5 II messages, or changing status handling. The tables below are the quick reference. The sections after them are the evidence record. Evidence labels: **verified (hardware)**, **verified (simulated)**, **recorded**, **inferred**, **unknown**.

## Quick reference

| Fact | Value | Evidence |
| --- | --- | --- |
| Service / write / notify UUIDs | `000090fb-…`, `00008efa-…`, `00009cf1-…` (full UUIDs below) | Verified (hardware): Windows, DX5 II V2.63; corroborated upstream on V2.58 |
| Write method, capacity | Write without response, 260 bytes (MTU 263) | Verified (hardware): Windows only. Other backends and ESPHome proxies unknown |
| Frame layout | Magic `5E C7`, 2-byte sequence marker, 2-byte big-endian length, raw DEFLATE of JSON, 4-byte big-endian CRC32 of the compressed bytes | Verified (hardware) |
| Status request | Command `278`, session ID 1, 74 bytes, compression level 9 | Verified (hardware), reproduced independently in tests |
| Status response | Command 278, type 1, session ID 1, error code 0, 49 fields (V2.63) | Recorded (Windows) |
| Response fragmentation | Numbered application fragments `0000`…, final marker `FFFF`; CRC32 spans all bodies | Recorded (3 captures, Windows). Other paths unknown |
| Non-zero high length octet | Not observed | Unknown |
| Raw version fields `611`, `611`, `260` | Meaning (6.11, 6.11, 2.60) | Unknown (inferred) |
| Command `413` | Unsolicited `seq` message about every 10 s, no reply needed over a 25-minute idle window | Verified (hardware) for no reply on Windows; an answer starts the [meter stream](#live-meter-stream) |
| Unsolicited state events | Commands 256, 258, 260, 262, 264, 288, 298, 330, 336, 344, 354, 370, 372, 376, 394, 396, 398, 400 (table in "Continuous notification decoding") | Recorded |
| Input labels | 0 USB, 1 OPT, 2 COAX, 3 BT | Verified (hardware) V2.63 |
| Output labels | 0 ALL, 1 HPA ALL, 2 LO ALL, 3 HPA SE, 4 HPA BAL, 5 LO SE, 6 LO BAL | Verified (hardware) V2.63 |
| Other settings | See the verified control settings and observations | Additional codes unknown |
| Volume | `dB = -raw / 2` for `step = 0`, `dB = -raw` for `step = 1`; see [control-protocol.md](control-protocol.md#volume-conversion-and-limits) | Verified (hardware) at representative values |
| Device authentication | The protocol does not authenticate the device | Documented limitation |

Rules for code changes: validate length, magic, sequence, CRC32 and decompressed size before parsing, and enforce the stated limits (128 frames, 128 KiB, 262,144 bytes decompressed, 10 s deadline). Reject malformed input without changing state. Do not infer new commands or values from this table.

## Evidence and scope

The initial read-only experiment used the Python `dx5_probe.py` script with Bleak on Windows and a direct BLE connection to a TOPPING DX5 II. The script scanned for a single matching device, checked the control service and characteristic properties, subscribed to notifications, and sent command `278` after confirming the write size was sufficient. The reported request size was 74 bytes and the write limit was 260 bytes. The device was powered on and using USB input. The device returned a successful status message containing 31 settings.

The original recording contains firmware fields `xmos_version = 611`, `mcu_version = 611` and `bt_version = 260`. They are preserved as raw integers. The hypothesis that these represent versions 6.11, 6.11 and 2.60 has not been independently confirmed. The Windows, Python and Bleak versions used for that experiment, its date and the original notification bytes are unavailable in the supplied evidence.

A follow-up experiment on 19 December 2026 captured complete notification payloads using Windows build 26300, CPython 3.12.10 and Bleak 3.0.2 (WinRT). The device was isolated with all audio outputs disconnected. A preliminary connection captured unsolicited traffic and disconnected before sending any application command. Three subsequent fresh connections each sent the same independently verified 74-byte status request, at intervals of 129 and 191 seconds. All three returned byte-identical status responses containing 49 settings, including the same raw firmware values as the earlier recording. All four established connections unsubscribed and disconnected successfully. The three status snapshots were identical, and no settings changes were observed during the experiment. No other application writes were sent.

The upstream [DX5 II BLE protocol documentation](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/docs/protocol.md) reports measurements on firmware 2.58. It corroborates the service, characteristics, status command, single-frame marker, compression and checksum. The upstream project is distributed under the [MIT licence](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/LICENSE), copyright (c) 2026 DX5 II BLE control contributors. The implementation uses the supplied probe's framing algorithm and independently written validation code.

## Communication parameters

| Property | Value |
| --- | --- |
| Service UUID | `000090fb-0000-1000-8000-00805f9b34fb` |
| Write characteristic | `00008efa-0000-1000-8000-00805f9b34fb` |
| Notify characteristic | `00009cf1-0000-1000-8000-00805f9b34fb` |
| Write method | Write without response |
| Status command | `278` |
| Successful response | `cmd = 278`, `type = 1`, `session_id = 1`, `errcode = 0`, `errmsg = ""` |

The transport resolves the two characteristics within the expected service, requires the verified properties and a write capacity of at least 74 bytes, and subscribes before transmitting the status request. See [Bluetooth operation](bluetooth.md) for the transaction lifecycle.

The follow-up Windows experiment measured an MTU of 263 bytes and a reported write-without-response capacity of 260 bytes. The write characteristic also advertises write with response, and the notification characteristic has a Client Characteristic Configuration Descriptor (`2902`). Service discovery also identified the standard GATT (`1801`), GAP (`1800`) and Device Information (`180a`) services, and vendor service `00001100-d102-11e1-9b23-00025b00a5a5`. The three characteristics with UUID prefixes `00001101`, `00001102` and `00001103` expose write, read/notify and read/write-without-response/notify respectively. These additional characteristics were left untouched. Use UUIDs for service and characteristic selection because observed handles can vary across devices and backends.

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

Compression at level 9 on CPython 3.14.10 reproduced the 74-byte request, including the 68-byte body and CRC32 `0x336B2895`. The first query on a connection sends those exact bytes. Subsequent requests use the same encoding with distinct positive session identifiers, as verified in the [outgoing control investigation](control-protocol.md). Tests independently decode the request and verify its empty data payload, command and frame checksum. Simulated GATT tests audit every recorded application write, including fault-injected transactions.

The upstream documentation describes a zero byte followed by a one-byte length and a repeated overall length in fragmented messages. Its [reassembler](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/src/dx5_ble.py) consumes the low length octet as the individual fragment length. The physical response below corroborates per-fragment lengths. All observed high length octets were zero, so both a 16-bit big-endian length and a reserved byte followed by an 8-bit length remain plausible. The existing synthetic 305-byte response has a 299-byte body and exercises the implementation's 16-bit length interpretation. Physical frames with a non-zero high length octet remain unverified.

## Recorded application-level fragmentation

Each of the three complete status responses consisted of six GATT notifications totalling 701 bytes. Each notification contained a complete frame beginning with `5E C7`, followed by the two-byte sequence marker and two length octets.

| Notification | Sequence | Length octets | Frame bytes | Body bytes |
| --- | --- | --- | ---: | ---: |
| 1 | `0000` | `00 7A` | 128 | 122 |
| 2 | `0001` | `00 7A` | 128 | 122 |
| 3 | `0002` | `00 7A` | 128 | 122 |
| 4 | `0003` | `00 7A` | 128 | 122 |
| 5 | `0004` | `00 7A` | 128 | 122 |
| 6 | `FFFF` | `00 37` | 61 | 55 |

The header lengths correspond to each individual fragment body. Numbered fragments start at zero and proceed in order, followed by `FFFF` as the terminal marker. Concatenating only the six bodies produces 665 bytes. The first 661 bytes are a complete raw DEFLATE stream which expands to 937 bytes of UTF-8 JSON. Its initial block uses fixed Huffman coding. The last four bytes are the big-endian CRC32 `0xC1CDED41`, calculated across all 661 compressed bytes. Candidate checksums over the headers, individual fragments and final fragment alone do not match. Level-9 recompression of the decoded JSON produces a different compressed stream, so the receiver must accept valid DEFLATE output independently of encoder settings.

The decoded response has `cmd = 278`, `type = 1`, `session_id = 1`, `errcode = 0` and an empty `errmsg`. First and final status notifications arrived 0.516/1.688, 0.235/1.407 and 0.172/1.265 seconds after the corresponding write intent. The 128-byte application frames were observed despite a larger negotiated MTU. Notification boundaries on Windows coincided with the application frame boundaries. Other connection paths, including ESPHome proxies, may expose different notification boundaries, latency or negotiated capacities.

### Home Assistant transaction evidence

The maintainer supplied transaction measurements from the [physical PR 11 test](verification.md#physical-home-assistant-verification).

| Measurement | Observed result |
| --- | --- |
| Connection establishment | 8.532 s |
| Write capacity | 260 bytes |
| Status request | 74 bytes |
| Notifications received | 6 |
| Total response size | 698 bytes |
| Response sequence | `0000`–`0004`, `FFFF` |
| Total transaction duration | Approximately 9.77 s |
| Cleanup | Successful, resources resolved |

## Notification assembly and response correlation

There are two distinct forms of fragmentation. Bluetooth notification fragmentation divides the bytes of a single protocol frame across GATT notifications. Application-level fragmentation uses multiple protocol headers with numbered sequences and a final `0xFFFF` marker. The assembler supports both forms, including split headers, split bodies and multiple frames per notification. It concatenates positive-length fragment bodies starting at sequence zero, accepts successive numbered fragments and completes the message on `FFFF`. Duplicate, missing, reversed and overlapping sequences are rejected. Offline tests exercise all 304 two-part splits of the synthetic single frame and all 700 two-part splits of the recorded numbered response, including coalesced and byte-at-a-time reception.

Fresh polling, persistent monitoring and control share one decoder, with a new instance for each connection. A frame may arrive in several notifications, including a split six-byte header. The decoder waits for each full declared body and validates the whole message CRC32 before bounded decompression and JSON decoding. Complete single-frame messages can occur between numbered fragments, but a status that overlaps an unfinished numbered message fails the read. The limits are a body length of 65,535 bytes per frame, 128 KiB and 128 frames per numbered message, 128 KiB of buffered notification data and 262,144 bytes of decompressed payload. Malformed frames, unsupported sequence markers and exceeded limits end the connection. An incomplete frame or numbered message fails after 10 seconds.

The accepted status must have command 278, response type 1, the session ID of the outstanding request, error code 0, the required status fields and the observed device name `DX5 II`. A fresh poll sends one request with session ID 1 and ignores every notification before that request and after its reply. While it waits, it ignores valid unsolicited messages, including [unsolicited status](#unsolicited-full-status), and responses to commands that are not in the [state notification table](#continuous-notification-decoding). A status with a different non-zero session ID, a command from that table with any non-zero session ID, a malformed state event, or invalid or duplicate data in the same notification as the reply fails the poll. Separate connections and a single outstanding request per address isolate earlier responses. The session ID and CRC32 provide correlation and integrity checks. Neither authenticates the device, and a responding device could imitate the verified protocol.

### Unsolicited sequence messages

Seven unsolicited command `413` messages were captured across the four Windows connections, including before a status request and after status retrieval. Each was an 86- or 87-byte single frame (`FFFE`) with valid raw DEFLATE and CRC32. The decoded envelopes contained `cmd = 413`, `type = 0`, `errcode = 0`, an empty `errmsg`, an integer `session_id` and a data object containing only an integer `seq`. In every captured envelope, `seq` was one greater than `session_id`. On the three status connections, the two unsolicited messages arrived approximately 10.1 seconds apart, with the session and sequence both increasing by one.

The message asks whether the client wants the [live meter stream](#live-meter-stream): the official app answers it, and the answer starts the stream. Whether it has another purpose is **unknown**. The [persistent connection investigation](persistent-ble.md#endurance-and-polling) demonstrated a 25-minute idle window with 149 unanswered command `413` messages and successful status retrieval afterwards, as well as 24 repeated polling requests on the same connection. No acknowledgement was required under those conditions. The assembler recognises the validated sequence-only envelope as unrelated traffic, which updates no device settings. It is answered only while somebody looks at the [input level](#live-meter-stream). It requires the observed command, type, zero error code, empty error message, integer session ID and an integer sequence as the sole data field. The experimentally observed relationship between the two integers is not required.

### Diagnostic evidence

With integration debug logging enabled, a failed connection reports the stage and reason, the number of notifications and bytes given to its decoder, and the sequence marker and declared body length of the first frame header. The header is only reported if its magic is valid, and it is recorded before an unsupported marker is rejected. Data that arrives before a fresh poll's request is not counted.

An unsupported sequence is evidence that notifications reached the response parser. The captured frame sequence establishes the layout seen on Windows, and the decoder rejects invalid sequence transitions. An incomplete numbered assembly at the deadline is reported as `incomplete_fragments`. Compare the reported header with the recorded frames when diagnosing Home Assistant failures. Connection contention is another plausible failure mode. The logs of the first failed Home Assistant attempt were unavailable, so its cause was never established; retrieval through Home Assistant has worked since [PR 11](verification.md#physical-home-assistant-verification). See [Bluetooth troubleshooting](bluetooth.md#failure-reasons).

## Continuous notification decoding

Persistent mode uses the same validated frame decoding, CRC32, bounded raw DEFLATE and strict JSON parsing. Its limits apply to pending messages rather than the connection lifetime. A numbered assembly may occupy at most 128 frames and 128 KiB of compressed body data; buffered notification and decompressed payload limits are also checked. An incomplete frame or numbered message has a ten-second deadline starting with its first partial bytes, unaffected by intervening standalone envelopes. Completing one message and beginning another starts a new deadline. A continuous session can process complete messages indefinitely within these limits.

The [PR 13 captures](persistent-ble.md#physical-state-change-notifications) and [PR 15 standby investigation](persistent-ble.md#standby-and-wake-investigation-pr-15) establish the following unsolicited type 1, session ID 0, error code 0 envelopes, with an empty error message and exactly one data field.

| Command | Field | Validated value | Monitoring behaviour |
| --- | --- | --- | --- |
| 256 | `is_on` | Boolean | Normalise to integer 0 or 1, publish changed power and reconcile full status, 1.5 s after the event if the device woke up |
| 258 | `volume` | Integer | Publish raw value; defer if coupled volume context reconciliation is pending |
| 260 | `is_mute` | Boolean | Normalise to integer 0 or 1 and publish |
| 262 | `input_type` | Integer | Publish verified codes. Reconcile instead if the input is not enabled, or if the change can recall a volume: input-based or unknown volume memory, after DAC mode, or high gain unless volume memory is disabled |
| 264 | `output_type` | Integer | Reconcile full status including associated volume |
| 288 | `mode` | Integer | Reconcile full status and associated volume |
| 354 | `headphone_gain` | Integer | Publish observed codes 0, 1; reconcile other codes |
| 298 | `sampling` | Integer | Update state. Repeated for some seconds after a USB mode change |
| 330 | `peq_index` | Integer | Publish the slot and trigger reconciliation |
| 336 | `enable` | Boolean | Normalise to integer 0 or 1 and publish PEQ on/off; the full status cannot confirm it. A [`378` that repeats the current mode](control-protocol.md#setters-for-the-remaining-settings-pr-77) makes the device report it |
| 344 | `display_mode` | Integer | Publish the code |
| 370 | `step` | Integer | Reconcile volume units and invalidate pending volume requests |
| 372 | `vu_meter_level` | Integer | Publish the code |
| 376 | `volume_memory_mode` | Integer | Reconcile full status and associated volume/gain |
| 394 | `dc_detection_sensitivity` | Integer | Update state. Reported on every recorded wake |
| 396 | `crossfeed_type` | Integer | Publish the code |
| 398 | `convolution` | Integer | Publish the code |
| 400 | `simple` | Integer | Publish the code |

Command `413` is validated and consumed without an application reply, unless somebody looks at the [input level](#live-meter-stream). Other unsolicited `type = 1, session_id = 0` commands with zero error code and an empty error message are decoded as unrecognised events, which mark the persistent control baseline dirty and schedule full status reconciliation. The recorded display-mode (`344`) and VU-meter (`372`) notifications do not affect control freshness. Uncorrelated responses with a non-zero session ID remain ignored outside strict control windows, unless their command is in the table above: those are malformed event envelopes. Invalid framing, malformed event envelopes, uncorrelated status responses and duplicate status responses invalidate the connection before further requests. Every complete message in a notification is decoded before dispatch, including messages following a valid status. Malformed input does not provide a partial status update.

Requests on a retained connection use increasing session identifiers, starting at 1, and only a status with the identifier of the outstanding request is accepted as its response. Each fresh connection starts again at session ID 1, so it relies on the connection boundary to exclude earlier responses.

### Live meter stream

While the official app was connected, the device sent about 11 extra frames per second with the sequence marker `0xFFFD` (**recorded**, 22 December 2026). The header and trailing CRC32 match other frames, but the 50-byte body is binary, not compressed JSON.

| Body offset | Content | Label |
| --- | --- | --- |
| 0–3 | `9c 01 02 00` in every inspected frame | Recorded, meaning unknown |
| 4–7 | Frame counter, unsigned 32-bit little-endian, continuing across connections | Recorded |
| 8–11 | Left and right level as signed 16-bit little-endian decibels, with −60 as the lowest value. A sine of −40 dBFS gave −40, and one of −30 dBFS gave −30, on the channel that carried it | Verified (hardware) |
| 12–41 | Spectrum of 30 bands from low to high, one signed byte each in decibels, with −60 as the lowest value. Both channels share it | Verified (hardware) |
| 42–45 | Left and right as unsigned 16-bit little-endian numbers: 0 without a signal, 4 at −40 dBFS and 12 at −30 dBFS, so probably a linear level | Inferred |
| 46–49 | CRC32 of the preceding body bytes, big-endian | Verified by calculation |

The stream starts when the client answers the device's command `413` message, as the app does: the same message with `type = 1`. On a direct connection without authentication, one answer gave 375 frames in 29.9 seconds, about 12.6 per second. The stream then stopped by itself, while four further `413` messages stayed unanswered. Without an answer no frame arrived, with or without a `334` query (**verified (hardware)**, PR 96, [`dx5_ii_remaining_settings_evidence.json`](../tests/unit/fixtures/dx5_ii_remaining_settings_evidence.json)). v0.9.0 and earlier do not answer `413`, so they receive the stream only for up to about half a minute after the app was used.

A later session (**verified (hardware)**, PR 226, [`dx5_ii_peq_edit_evidence.json`](../tests/unit/fixtures/dx5_ii_peq_edit_evidence.json)) answered every `413`, as the app does:

- `413` arrives every 10 seconds. The stream continued for as long as each one was answered, and ended about 30 seconds after the last answer.
- 12.5 frames per second arrived through a local adapter, and about 8 through an ESPHome proxy during regular status and PEQ queries. The frames pause while the device sends a reply, for up to 2.7 seconds, and none was missing by the counter. During PEQ edits, several such pauses in a row left only about 1 frame per second, and a single pause lasted up to 3.2 seconds. The counter continued without a gap there too, so the device pauses the stream and no frame is lost. The full rate returned within seconds after the edit (**verified (hardware)**, V2.63, persistent mode, PR 228; the recording is not in the repository). Status and PEQ queries were still answered, each within 2 seconds.
- The stream shows the incoming signal **before** PEQ, mute and volume. −85 and −90 dB, mute, and PEQ on and off did not change it. It is therefore not the level at the outputs.
- The bands are not evenly spaced. One sweep of 50 seconds gave these frequencies, at which each band was the loudest (geometric mean, Hz): 39, 98, 146, 196, 245, 294, 342, 413, 488, 556, 634, 701, 799, 986, 1244, 1459, 1651, 1827, 2022, 2271, 2626, 3014, 3535, 4590, 5706, 7196, 9076, 11364, 14335 and 17818. The first band also holds everything down to 20 Hz. A pure tone also shows in the neighbouring bands.

The integration uses the stream for the [input level](usage.md#input-level) (**verified (simulated)** with the recorded frames):

- **It answers `413` only while at least one client is subscribed**, in persistent mode, while the device is awake, and only with the tested firmware. The answer changes no setting of the device, so it does not need **Device control**. Without a subscriber nothing is sent, and the stream ends by itself.
- An answer never overlaps another write. It waits for the write of a request, but not for its reply. One that cannot be written within 5 seconds is skipped, and only one waits at a time.
- Frames and `413` never extend the deadline of a reply, count as a control event or cause a status read.
- Levels outside −60 to 0 are limited to that range. A frame that does not start with the recorded four bytes is ignored.

The production decoder checks the length and CRC32 of these frames, also between the parts of a numbered message (**verified (simulated)** with the recorded frames), and skips them while nobody is subscribed. A frame with this marker and another length is rejected as `unsupported_sequence`, and a corrupt one as `checksum`. Skipped frames do not extend the deadline of an unfinished numbered message. v0.3.1 and earlier reject every such frame, so a status read can fail when Home Assistant connects while the stream is running, for example just after the app was used.

### Unsolicited full status

The official app captures contain four complete status messages with session ID 0 (**recorded**, official app only, in [`dx5_ii_routing_capture.json`](../tests/unit/fixtures/dx5_ii_routing_capture.json)). Each arrived 1.1 to 1.3 seconds after a status request and 1.2 to 1.5 seconds before its correlated reply, held the same settings as that reply, and was the first status after a change of the volume step. On direct connections the device also sent one 1.3 to 1.8 seconds after each of six volume step setters (**verified (hardware)**, [`dx5_ii_level_settings_evidence.json`](../tests/unit/fixtures/dx5_ii_level_settings_evidence.json)). No other trigger is known.

The decoder reports such a message as an unrecognised event and never uses its contents. If a background status request is outstanding, persistent mode waits for its reply, which is **inferred** from the recorded order to follow and hold the same settings. Otherwise it schedules a full status reconciliation, so a device that sent one after every reply would be polled at the minimum request interval. During a control operation, including the status read that precedes it, the event fails the operation like any other unrecognised event. The exception is the volume step setter itself: in persistent mode it waits up to 3 seconds for this message, so that it cannot fail the next command, and then confirms the result with a correlated status.

## Status interpretation

Fresh polling and persistent monitoring use the same validation. Frame magic, sequence, length and checksum are checked before bounded raw DEFLATE decompression, which must consume a single compressed stream completely. Decompressed payloads exceeding 262,144 bytes, duplicate JSON keys, non-standard numeric constants, unsupported numeric overflow and unexpected response metadata are rejected. `errmsg` must be an empty string: missing, non-empty or incorrectly typed error messages are invalid response envelopes. Invalid messages raise `ProtocolError`, a subclass of `ValueError` with a sanitised failure reason.

`DeviceStatus.raw` preserves all recorded settings, including additional fields. The seven required fields use the types observed in the recording. `device_name` is a string, and `is_on`, `is_mute`, `volume`, `input_type`, `output_type` and `headphone_gain` are integers. JSON booleans and floating-point values are rejected for integer fields. Additional settings are retained as decoded JSON values.

| Field | Recorded value | Interpretation |
| --- | --- | --- |
| `device_name` | `DX5 II` | Device-reported name |
| `is_on` | 1 | Raw power value |
| `input_type` | 0 | USB, corroborated by the experimental device state |
| `volume` | 100 (earlier), 147 (follow-up) | Raw volume value |
| `output_type` | 4 | HPA BAL |
| `headphone_gain` | 0 | Raw gain code |
| `is_mute` | 0 | Raw mute value |

The maintainer confirmed the following input and output labels during physical testing of PR 11 and the subsequent supervised control investigation on DX5 II firmware V2.63 and Bluetooth firmware 1.04.

| Field | Raw code | Display value |
| --- | ---: | --- |
| Input | 0 | USB |
| Input | 1 | OPT |
| Input | 2 | COAX |
| Input | 3 | BT |
| Output | 0 | ALL |
| Output | 1 | HPA ALL |
| Output | 2 | LO ALL |
| Output | 3 | HPA SE |
| Output | 4 | HPA BAL |
| Output | 5 | LO SE |
| Output | 6 | LO BAL |

`DeviceStatus.input_name` and `DeviceStatus.output_name` return these labels or `None` for unverified codes. The [control investigation](control-protocol.md#volume-conversion-and-limits) confirmed the two volume-step representations, measured endpoint and intermediate settings, and captured both route setter formats. Raw monitoring settings retain their original values. The control preview separately validates the safety-relevant settings before any setter.

### Sampling codes

With digital silence played over USB from Windows in exclusive mode, the `sampling` field reported these codes (**verified (hardware)**, PCM, 22 December 2026):

| Code | Rate | Code | Rate |
| ---: | --- | ---: | --- |
| 1 | 44.1 kHz | 5 | 176.4 kHz |
| 2 | 48 kHz | 6 | 192 kHz |
| 3 | 88.2 kHz | 7 | 352.8 kHz |
| 4 | 96 kHz | 8 | 384 kHz |

Code 0 was reported in standby and on OPT without a signal. After playback stops, the field keeps the last code, so it does not show that audio is playing. The driver offered no 705.6 or 768 kHz format. Those rates and DSD have unknown codes.

### Additional status fields

The follow-up status response contains 18 additional fields compared with the historical 31-field recording. Their names and raw integer values are preserved in the [49-field status fixture](../tests/unit/fixtures/dx5_ii_status_wire.json). Read semantics for `step`, `volume_memory_mode` and `mode` are recorded in [additional supervised status observations](control-protocol.md#additional-supervised-status-observations). The [captured setters](control-protocol.md#setters-for-the-remaining-settings-pr-77) establish the codes and app labels of most other settings.

## Additional protocol capabilities reported upstream

The upstream BLE project reports command IDs 256 (power), 258 (volume), 260 (mute), 334 (PEQ state), 262 (input), 1 and 2 (authentication exchange), and several unsolicited state updates. Its [protocol documentation](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/docs/protocol.md) and [implementation](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/src/dx5_ble.py) differ in the confidence expressed about input control. The [persistent connection investigation](persistent-ble.md#physical-state-change-notifications) captured unsolicited notifications for volume, mute, input, output, gain, sampling and PEQ index. These observations establish receive-side message formats. The power, volume and mute commands were later independently verified in the outgoing control investigation. The [USB HID protocol research](https://github.com/tcreswick/topping-dx5ii-linux/blob/main/docs/PROTOCOL.md) provides further hypotheses about setting interpretations, which require confirmation over BLE. Additional application commands require separate evidence and authorisation before physical testing.

## Fixtures and verification

The [outgoing control investigation](control-protocol.md) verified the setter schemas for power, mute, volume, input and output through supervised direct Windows BLE and official-app captures. The bidirectional fixtures preserve correlated acknowledgements, delayed wake-state reconciliation, step-dependent volume and routing changes. The integration exposes these five controls, and the other settings that the [usage reference](usage.md#controls) lists.

Keep original experimental material in the ignored `.captures/` or `.diagnostics/` directories. Inspect the complete response for credentials, device addresses, serial numbers, personal identifiers and other sensitive information. Preserve protocol-relevant values, document necessary redactions and retain sanitised decoded JSON and wire-format fixtures where appropriate. Generate synthetic frames independently for unobserved scenarios.

- [dx5_ii_status.json](../tests/unit/fixtures/dx5_ii_status.json) contains the complete printed response supplied by the maintainer from the direct BLE experiment. It contains the generic device name and settings, with no sensitive identifiers or credentials. No values were redacted.
- [dx5_ii_status_frame.hex](../tests/unit/fixtures/dx5_ii_status_frame.hex) contains a synthetic 305-byte single frame, represented as hexadecimal text. It was generated independently of the protocol module using the supplied probe's `struct.pack(">2sHH", ...)` framing, raw DEFLATE at level 9 and CRC32, with compact JSON serialised from the recorded fixture. Its CRC32 is `0x3EE05049`.
- [dx5_ii_status_wire_notifications.hex](../tests/unit/fixtures/dx5_ii_status_wire_notifications.hex) contains the six exact status notifications captured on Windows on 19 December 2026, one hexadecimal notification per line. The concatenated wire data has SHA-256 `9f09f60a7a724deab235aa8716eb175e11acdb35f7957eed880512bf0adaf16b`. Only the six status notifications were retained from the journal. They contain no device addresses, serial numbers or credentials.
- [dx5_ii_status_wire.json](../tests/unit/fixtures/dx5_ii_status_wire.json) contains the decoded 49-field response corresponding to the physical wire fixture. The generic device name and numeric settings are preserved without redaction.
- [dx5_ii_cmd_413_synthetic.hex](../tests/unit/fixtures/dx5_ii_cmd_413_synthetic.hex) is an independently generated single-frame example of the observed command 413 envelope, using synthetic session and sequence identifiers 42 and 43.
- [dx5_ii_persistent_capture.json](../tests/unit/fixtures/dx5_ii_persistent_capture.json) contains selected recorded notification windows from the persistent connection investigation, with exact wire bytes, relative timing and independently decoded messages. See [the investigation](persistent-ble.md) for recording conditions and verification.
- [dx5_ii_remaining_settings_evidence.json](../tests/unit/fixtures/dx5_ii_remaining_settings_evidence.json) contains captured and directly sent settings, ranges, scenes, front-panel changes and the message that starts the meter stream. See [the session](control-protocol.md#remaining-settings-pr-96).
- [dx5_ii_peq_edit_evidence.json](../tests/unit/fixtures/dx5_ii_peq_edit_evidence.json) contains captured PEQ edits, the complete slots that the app writes, and level frames for known test tones. The names of the other profiles are replaced. See [the session](control-protocol.md#peq-edits-pr-226).
- [dx5_ii_peq_profile_evidence.json](../tests/unit/fixtures/dx5_ii_peq_profile_evidence.json) contains complete profiles and new names that were sent directly, with the frames, the replies and the profile that the device then reported. The names of the other profiles are left out. See [the session](control-protocol.md#peq-profiles-add-and-rename-pr-251).
- [dx5_ii_standby_capture.json](../tests/unit/fixtures/dx5_ii_standby_capture.json) contains retained and fresh standby status retrievals, two standby/wake event sequences and passive traffic during both standby holds. See [the standby investigation](persistent-ble.md#standby-and-wake-investigation-pr-15).

The recorded JSON tests verify interpretation of actual device output. Offline fixture checks independently verify the captured sequence, lengths, checksum and decompressed JSON, and the current payload parser accepts the complete status. The independent experimental decoder also validated all 700 two-part splits of the captured stream and rejected six malformed or incomplete fragment sequences. The synthetic frame tests verify offline framing, checksums, compression, parsing, notification assembly and error handling. Home Assistant integration tests exercise the protocol through simulated GATT connections. The production assembler replays the recorded fragments and returns all 49 captured status fields. Simulated Home Assistant tests exercise configuration validation, initial refresh, polling, interruptions and recovery using the recorded numbered response. Physical end-to-end Home Assistant verification of PR 11 succeeded as recorded in the [verification results](verification.md#physical-home-assistant-verification).
