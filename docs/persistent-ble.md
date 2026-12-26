# Persistent BLE monitoring investigation

Use this when: changing connection lifecycle, polling, reconnection, unsolicited-event handling or standby/wake behaviour. Evidence labels: **verified (hardware)**, **verified (simulated)**, **recorded**, **inferred**, **unknown**.

## Quick reference

| Fact | Result | Evidence |
| --- | --- | --- |
| Persistent session | One connection stayed healthy for 42 minutes, including a 25-minute idle period, with no polling or command `413` replies | Verified (hardware): direct Windows BLE (Bleak 3.0.2), DX5 II V2.63 |
| Polling on one connection | 15, 30 and 60 second intervals all succeeded (24 requests) | Verified (hardware): Windows |
| State-change events | Volume, mute, input, output, gain, sampling and PEQ index notifications. Output changes also change volume without a volume event, so reconcile full status | Recorded |
| Standby and wake | Power events (command 256) arrive. The BLE connection stays up during standby. Status works in standby and `sampling` changes 2 to 0 | Recorded (Windows) |
| Bluetooth audio coexistence | BLE status requests worked during phone Bluetooth playback, judged visually on the DAC display | Verified (hardware), audible quality unknown |
| Persistence through Home Assistant | Monitoring and recovery after a proxy power cycle worked in sessions of up to 30 minutes | Verified (hardware): v0.3.0 on V2.63, with a reported but unconfirmed ESPHome proxy route ([PR 53](verification.md#v030-control-acceptance-pr-53)). A [45-minute session](verification.md#esphome-proxy-session-v040) through a confirmed ESPHome proxy also stayed connected, and a local adapter held one connection for [15 minutes](verification.md#local-adapter-session-v080) |
| Other firmware, longer sessions, concurrent BLE users | | Unknown |

Implementation rules: persistent mode is the default of new entries since v0.7.0, by decision of the maintainer. Entries without a stored mode keep fresh connections. Treat unsolicited events as partial updates or refresh triggers. Validate each event schema, debounce rapid events and reconcile full status after power and output changes. Answer command `413` only while a client is subscribed to the [input level](protocol.md#live-meter-stream), never during another GATT write.

## Experimental conditions

On 20 December 2026, the maintainer and diagnostic probe tested one TOPPING DX5 II using direct Windows BLE communication (CPython 3.12.10, Bleak 3.0.2, WinRT). The maintainer reported device firmware V2.63 and Bluetooth firmware 1.04. The full status retained raw firmware fields `xmos_version = 611`, `mcu_version = 611` and `bt_version = 260`. Their relationship with the displayed firmware versions remains unknown.

The probe matched the target against its locally recorded identity, resolved the verified service and characteristics, confirmed an MTU of 263 bytes and write capacity of 260 bytes, and subscribed to notifications before requesting status. Every application write was the independently verified 74-byte command `278` packet using session ID 1. All audio outputs remained disconnected, competing applications and Home Assistant monitoring were paused, and only the maintainer made physical changes. The probe continuously recorded notification boundaries, bytes, decoded envelopes and relative timing, with bounded capture size, message assembly and request deadlines. Offline self-tests exercised exact writes, repeated requests, arbitrary response splits, interleaved standalone messages, duplicate responses, invalid data, timeouts, disconnects, capacity gating and unexpected changes.

Bleak's installed WinRT backend sets `GattSession.maintain_connection = True`. This requests session persistence from Windows. The observations establish application-level GATT session continuity, including continuing notifications and successful subsequent writes. The experiment did not capture link-layer exchanges or establish whether Windows could recover a brief link interruption transparently. No Home Assistant or ESPHome proxy persistent session was exercised.

## Endurance and polling

The first passive connection received 22 command `413` messages over approximately 221 seconds. It then received an unsolicited command `258` message reporting the existing volume of 151 (−75.5 dB). The maintainer confirmed that the DAC controls had been untouched. The initial probe conservatively stopped on that unfamiliar envelope, unsubscribed and disconnected without sending an application write. After independently comparing the reported volume with the confirmed display value, the probe was restarted with a guard allowing that exact unchanged-volume envelope.

The second connection remained active for 42 minutes 15 seconds from subscription to successful cleanup. It completed the entire automated programme on the same connection. The first status request followed five minutes of passive observation and returned in 1.266 seconds. Exactly 1,500 seconds after the initial status retrieval completed, the same request returned an identical 49-field status in 1.344 seconds. The 25-minute idle window contained 149 unanswered command `413` messages. Periodic status requests and command `413` acknowledgements were therefore unnecessary for maintaining the tested session over this idle period.

The probe then sent 24 further status requests, with intervals measured from the preceding request's completion:

| Interval | Successful requests | Minimum latency | Median latency | Maximum latency |
| --- | ---: | ---: | ---: | ---: |
| 15 s | 16/16 | 1.250 s | 1.313 s | 1.375 s |
| 30 s | 4/4 | 1.281 s | 1.313 s | 1.328 s |
| 60 s | 4/4 | 1.328 s | 1.336 s | 1.344 s |

All status responses in this connection contained the same 49 settings. The response command, type and session remained `278`, `1` and `1`. No unexpected disconnect, timeout, malformed response or duplicate status was observed. There was no evident degradation in response time. The probe also retrieved the baseline for the first manual action, bringing the session total to 27 successful requests. It ended the connection when the maintainer's action window expired, with successful cleanup. A fresh connection was subsequently used for the manual actions.

The second connection received 251 command `413` messages with consecutive integer sequence values (`27222` through `27472`), each one greater than its envelope session ID. The median interval was approximately 10.078 seconds, with a range of 9.953–11.281 seconds. No response was sent to any of them. The notification capture includes command `413` immediately before the first numbered status fragment and immediately after the final fragment. No standalone message between numbered fragments was observed in this session. The fixture tests preserve the observed ordering and use the existing per-transaction assembler for compatible recorded responses.

These observations support a persistent status session with fixed session ID `1` on this device and Windows backend. An application acknowledgement for command `413` is unnecessary under the measured conditions; it starts the [live meter stream](protocol.md#live-meter-stream). The integration answers only while somebody looks at the input level, and otherwise stays silent as in this experiment. Whether the firmware has a longer inactivity deadline, or whether other backends require different connection handling, remains unverified. The effect of polling on an inactivity deadline could not be established, because the session already survived without polling.

## Physical state-change notifications

On a fresh connection, the probe retrieved a baseline before each maintainer action, opened a timestamped observation window, recorded unsolicited messages and retrieved a complete status afterwards. All physical changes were made while audio outputs were isolated. The maintainer had initially decreased volume to −76.5 dB after the previous session had closed, so starting at that value, the probe captured restoration to −75.5 dB, a repeated decrease and restoration. The other changes followed the same baseline/observation/status procedure.

Every listed state-change message was an individually framed, CRC-valid raw DEFLATE JSON envelope with type 1, session ID 0, error code 0 and an empty error message. Each carried a single field.

| Physical action | Unsolicited command and data | Complete status change |
| --- | --- | --- |
| Volume decrease (−75.5 to −76.5 dB) | `258`: `volume` 152, 153, 153 | `volume` 151 → 153 |
| Volume restore | `258`: `volume` 152, 151, 151 | `volume` 153 → 151 |
| Mute on/off | `260`: `is_mute` true/false | `is_mute` 0 → 1 → 0 |
| USB → OPT | `262` (`input_type` 1), `298` (`sampling` 0 twice) | `input_type` 0 → 1, `sampling` 2 → 0 |
| HPA BAL → LO BAL | `330` (`peq_index` 7), `264` (`output_type` 6) | `output_type` 4 → 6, `volume` 151 → 80 |
| LO BAL → HPA BAL | `330` (`peq_index` 3), `264` (`output_type` 2), `330` (`peq_index` 1), `264` (`output_type` 4) | `output_type` 6 → 4, `volume` 80 → 151 |
| Headphone gain low/high/low | `354`: `headphone_gain` 1 then 0 | `headphone_gain` 0 → 1 → 0 |

The volume notifications include duplicate final values, and one occurred without a physical change. The mute event uses JSON booleans while the full status uses integers. The output selection traversed an intermediate output code 2 and emitted PEQ index notifications. The maintainer confirmed that volume memory follows the output device. The volume changed when switching output even though no separate volume notification was recorded in either output-action window. `peq_index` is absent from the 49-field status response. The semantics and complete range of that field and the sampling codes remain unverified.

These results support treating state-change notifications as partial updates or refresh triggers. A full status refresh following an output change is important because associated settings can change without separate notifications. Debounce/coalesce rapid sequential notifications and validate the event-specific schema, including the different mute value representation. A monotonic capture records when the observation window started and when notifications arrived. The precise instant at which the maintainer manipulated the control was not instrumented, so exact action-to-notification latency cannot be calculated from these recordings.

## Bluetooth audio coexistence

The maintainer selected BT input and connected a phone while the BLE session remained active. Command `262` reported input code 3, command `298` reported sampling code 1, and command `258` reported volume 151. Subsequent full status confirmed BT input, HPA BAL output, gain code 0 and volume 151. The maintainer chose to keep all outputs disconnected and used the DAC's VU display to establish playback. Nine status requests at 30-second intervals succeeded, with a latency range of 1.328–1.766 seconds (median 1.563 seconds). The maintainer deliberately paused and resumed playback approximately two minutes into the test. The complete GATT session, including physical actions and playback, lasted approximately 13 minutes 48 seconds and released successfully.

The phone remained playing while the probe disconnected and started a new BLE connection. The fresh connection succeeded and completed nine more status requests at 30-second intervals, with latencies of 1.312–1.438 seconds (median 1.390 seconds). The maintainer reported that playback appeared uninterrupted during this second test and continued after BLE disconnection. The session lasted approximately 5 minutes 8 seconds, and notification teardown and disconnection succeeded. Both connection orders therefore supported BLE monitoring and visually confirmed Bluetooth audio playback under the tested conditions. Audio continuity was evaluated visually through the DAC display. Audible interruptions and audio quality remain unverified. After BLE cleanup, the maintainer paused playback and restored USB input, with restoration of the original audio arrangement and resumption of Home Assistant monitoring deferred by choice.

## Evidence and limitations

Across all four connections, the private journals record 66 exact status-request writes, 66 successful status responses and 386 command `413` messages. Every observed disconnect callback was associated with intentional cleanup, and all subscriptions and connections were released successfully. The two early stops arose from the unknown unchanged-volume event and the expired manual-action window. Neither was a device disconnection or response timeout. The sequence values advanced by one within each session, and all observed `413` sequence values were one greater than the envelope session ID. No standalone message appeared between numbered fragments in these recordings. The recorded adjacent-message cases complement the existing synthetic interleaving tests.

The [sanitised capture](../tests/unit/fixtures/dx5_ii_persistent_capture.json) contains 56 representative contiguous notification windows (311 notifications and 131 independently decoded messages). It preserves exact notification bytes, order, relative start times from subscription, and relative arrival times within each selected window. Session labels are local ordinal identifiers. Absolute timestamps, device identifiers, backend details and maintainer confirmations were excluded. The response payloads contain the generic device name and numeric or boolean settings. No payload values or wire bytes were redacted or regenerated. The original journals and private diagnostic scripts remain in the ignored `.captures/` directory.

[Recorded-response tests](../tests/unit/test_persistent_capture.py) independently verify frame headers, lengths, fragment order, CRC32, raw DEFLATE decoding and JSON. They compare the idle baseline and subsequent status with independently confirmed display values, verify full status changes and unsolicited event payloads for all tested physical settings, and replay status windows through the production decoder. Persistent operation itself was measured through the private Windows probe. Persistent monitoring in the integration is based on these findings. Standby and wake were investigated subsequently in [PR 15](#standby-and-wake-investigation-pr-15). Further physical testing must cover other firmware, longer sessions, concurrent BLE users, Home Assistant lifecycle behaviour and the connection route through local adapters or ESPHome proxies.

## Integration implementation

Persistent monitoring is implemented as a connection mode next to fresh connections, and is the default of new entries since v0.7.0. See [Bluetooth operation](bluetooth.md#connection-lifecycle-and-polling) for configuration, event handling, retry policy and connection release. See [protocol decoding](protocol.md#continuous-notification-decoding) for the receive-side schema and correlation limits.

The production decoder replays every recorded notification window. Simulated GATT and Home Assistant tests exercise persistent subscriptions, repeated reads, unsolicited events, connection recovery and cleanup. All application writes are audited against the independent 74-byte command `278` fixture. Physical testing is required to establish behaviour through Home Assistant with the actual local adapter or ESPHome proxy. Follow the [supervised acceptance test](hardware-testing.md#persistent-mode-acceptance-test) with the audio outputs and triggers isolated.

### PEQ profiles

Adding and renaming a PEQ profile works in the same way on the open connection and on a fresh one. All statements here are **verified (simulated)**. The commands themselves are [verified with hardware](control-protocol.md#peq-profiles-add-and-rename-pr-251).

| Step | Adding (`332`) | Renaming (`340`) |
| --- | --- | --- |
| Before | `278` and then `334`, always, also if the filters were read a moment ago. If the `334` reply took more than a second, `278` once more | The same |
| Refused without a write | Unknown number or doubtful names, ten profiles, boost, volume limit, a connection that carries less than 260 bytes | Unknown or different names, a slot that does not exist |
| Write | Two frames with response, under the lock that every write needs | One frame without response |
| After the reply | Waits up to 3 seconds for the `334` with which the device reports the new slot | Nothing follows |
| Confirmation | `334` and `278`. If the content is still the old one, `334` once more | The same |

- **A profile that something else adds is noticed if the device reports it before the first frame is handed over**, also while the write waits for another one or while the report is still arriving. Nothing is sent then. A change in the short time after that, or one that the device has not reported yet, cannot be noticed.
- **Nothing goes between the two frames**, not even the answer that keeps the input level coming. It waits for the second frame.
- **If the second frame fails, is cancelled or takes too long, the connection ends at once.** The device could still wait for the rest, so nothing else is written on that connection, not even the end of the subscription. The next connection reads everything again. What a real device does with half a message is **unknown**.
- After the first frame was handed over, every error says that the profile may have been added. Nothing is repeated.

## Standby and wake investigation (PR 15)

On 20 December 2026, the maintainer repeated the direct Windows BLE experiment on the same DX5 II using CPython 3.12.10, Bleak 3.0.2 and WinRT. The raw firmware fields remained 611, 611 and 260. All audio outputs and triggers were disconnected, relevant automations and Home Assistant monitoring were paused, and competing BLE applications were closed. The baseline was USB input, HPA BAL output, gain code 0, volume 143 and mute code 0. Only the maintainer operated the physical power controls. Every connection verified the previously recorded device identity, service, characteristic properties, MTU 263 and write capacity 260.

| Experiment | Observation |
| --- | --- |
| Active baseline | Two retained-session status requests succeeded and reported `is_on = 1`. |
| First standby | Command `256` reported `{"is_on": false}`; subsequent full status reported `is_on = 0`. |
| Standby for 65 seconds | Six command `413` messages arrived during the hold. Full status on the same connection succeeded afterwards and still reported standby. |
| First wake | Command `256` reported `{"is_on": true}`; immediate and settled full status reported `is_on = 1`. |
| Second standby | The same event and status values repeated on a new retained connection, including successful retrieval after another 65-second hold. |
| Fresh connections in standby | Two separate connections retrieved `is_on = 0` successfully. |
| Second wake | The second fresh standby connection received command `256` with `{"is_on": true}`; immediate, settled and final fresh status reported `is_on = 1`. |

All four power events were single-framed CRC-valid raw DEFLATE JSON envelopes with type 1, session ID 0, error code 0, empty error message and one Boolean `is_on` field. Full status uses integer 0 or 1. Both wake windows also contained commands `372` (`vu_meter_level = 0`, twice), `394` (`dc_detection_sensitivity = 1`), `344` (`display_mode = 2`) and `258` (`volume = 143`). The full status `sampling` value changed from 2 to 0 in standby and returned to 2 on wake. Power and sampling were the only full-status fields that changed. Command `394` also arrives after a wake requested over Bluetooth, and its value is checked against the full status during control. This supports full-status reconciliation on power changes, including associated settings that may change without their own notification.

The five sessions completed all 14 status requests in 1.203–1.375 seconds (mean 1.288 seconds) and received 39 command `413` messages. Every application write matched the immutable 74-byte command `278` request. No unexpected disconnect or failed request occurred, and all subscriptions and connections released successfully. Each power event arrived before the maintainer confirmed the physical change; the precise action time was not instrumented.

The previous integration ignored command `256`, so power could update only on the next full status retrieval. Persistent mode now validates the observed Boolean event, publishes changed power immediately and schedules full reconciliation. It preserves a newer event value during an outstanding status request, suppresses duplicate publications and retains existing polling intervals and bounded recovery. The connection remained healthy throughout both standby holds, supporting continued monitoring on the existing connection.

The [sanitised standby capture](../tests/unit/fixtures/dx5_ii_standby_capture.json) contains 23 complete notification windows, 137 exact notifications and 67 decoded messages, with relative timing and ordinal session labels. Absolute timestamps, device identifiers, backend details and maintainer confirmations are excluded. Recorded-response tests verify the framing, checksums, envelopes, power transitions, full status and standby hold periods. Simulated Home Assistant tests cover immediate publication, reconciliation, duplicate and invalid notifications, in-flight status ordering, standby lifecycle changes and connection recovery. Standby and wake later passed with the device in Home Assistant ([PR 75](verification.md#windows-bridge-session-pr-75)).
