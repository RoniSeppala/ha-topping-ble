# DX5 II outgoing control protocol investigation

Use this when: sending or changing any command that alters the DX5 II, or testing control on hardware. Hardware testing needs the maintainer's supervision (see [parallel work](agents/parallel-work.md#5-hardware-testing)). Evidence labels: **verified (hardware)**, **verified (simulated)**, **recorded**, **inferred**, **unknown**.

## Quick reference

| Command | Data | Verified values | Evidence |
| --- | --- | --- | --- |
| 260 mute | `{"is_mute": 0 or 1}` | 0 unmuted, 1 muted, repeats keep state | Verified (hardware), direct Windows BLE, V2.63. Implemented in production as the opt-in Mute control switch. Home Assistant control verified (hardware) in both connection modes in v0.3.0 ([PR 53](verification.md#v030-control-acceptance-pr-53)) |
| 258 volume | `{"volume": raw}` | 0–198 for 0.5 dB steps; 0–99 for 1 dB steps | Verified schema and measured endpoints/representative values using direct BLE and the official app; volume adjustment under mute cancels mute |
| 256 power | `{"is_on": 0 or 1}` | 0 standby, 1 awake. Wake acknowledgement arrives before the device reports awake | Verified (hardware). Preview setter requires full-status completion |
| 262 input | `{"input_type": code}` | 0 USB, 1 OPT, 2 COAX, 3 BT | Verified official-app setters and direct USB/OPT round trip |
| 264 output | `{"output_type": code}` | 0 ALL, 1 HPA ALL, 2 LO ALL, 3 HPA SE, 4 HPA BAL, 5 LO SE, 6 LO BAL | Verified official-app setters and direct HPA BAL/LO BAL round trip |
| 274, 284, 344, 346, 368, 372, 374, 403, 404: display, PCM filter and polarity | One integer field each | See [setters for the remaining settings](#setters-for-the-remaining-settings-pr-77) | Captured from the official app and replayed directly. Implemented in production, while awake; Home Assistant control verified (hardware) through a bridge ([acceptance session](verification.md#control-acceptance-session-pr-87)) |
| 354 gain, 370 volume step, 350 balance | | See [gain, volume step and balance](#gain-volume-step-and-balance-pr-83) | Verified (hardware) by direct BLE and the official app. Preview setters |
| 330 PEQ slot, 336 PEQ on/off, 396 crossfeed, 398 and 400 crossfeed presets | One integer field each | See [setters for the remaining settings](#setters-for-the-remaining-settings-pr-77) | Captured from the official app and replayed directly. Preview setters; Home Assistant control verified (hardware) through a bridge ([acceptance session](verification.md#control-acceptance-session-pr-87)) |
| 326 PEQ filter, 328 slot gain, 342 channels | Every field, see [PEQ edits](#peq-edits-pr-226) | The ranges of the app | Captured from the official app and sent directly: verified (hardware). Implemented as actions: verified (simulated). Only a `334` query confirms them |
| Other settings, including ranges, scenes and custom buttons | | See [setters for the remaining settings](#setters-for-the-remaining-settings-pr-77) and [remaining settings](#remaining-settings-pr-96) | Captured from the official app and sent directly. Implemented as preview setters |
| Authentication (commands 1 and 2) | Official app initiated an exchange; direct tests succeeded without initiating one | Needed once after the device was without power ([PR 226](#authentication-after-a-power-cut-pr-226)). After that, every client is answered until the next power cut | No authentication material retained |

Hard constraints for any control code:

- Write only the independently established schemas and values above. Validate type and range. Reject everything else.
- Obtain validated full status before commanding (by reading live status in fresh mode, or by reusing the current session's reconciled status in persistent mode and reading fresh status first whenever reconciliation is pending). Set absolute values, serialise writes and correlate each acknowledgement with its command and session ID.
- Treat acknowledgement and state completion according to the verified command evidence: for mute (`cmd = 260`), correlated acknowledgement and conflict-free notifications establish the immediate transition, with full-status reconciliation in the background in persistent mode or on the same connection in fresh mode. Routing acknowledges the target plus resulting raw volume and step; validate them and confirm full status, including gain. Deferred wake (`cmd = 256`) requires fresh status confirmation before further writes. After any uncertain result or reconciliation mismatch, invalidate the session and allow only bounded read-only recovery.
- Never retransmit automatically. Never submit stale or superseded commands after reconnection. A backend can complete a previously submitted write after cancellation, so unresolved cleanup prevents replacement connections and an unconfirmed power transition remains fenced until verified target status or a full status read taken after a 30-second design window (twice the transition wait; a later delayed wake is unverified). One case counts as released although disconnecting failed: the Bluetooth client already reported before the attempt that it is not connected, and the attempt failed with an error other than a timeout. That is how a client of an ESPHome proxy behaves once Home Assistant knows that the proxy is gone (read in the source of bleak-esphome 4.0.0). On the DX5 II (**verified (hardware)**, V2.63, persistent mode, PR 228), the network of the proxy was removed for good while the ESP32 stayed powered: about 160 seconds later the old connection counted as released, and a new one through the local adapter was complete 2.5 seconds after that. A timeout never counts, because the proxy may still hold the connection. Home Assistant cannot tell whether a proxy that it lost is still running. If it is, it may hold the DAC for some time, and a command that is stuck in the network could still arrive late. Whether the DAC accepts a second connection while a proxy still holds the first is **unknown**; in the test above it is not known whether the ESP32 still held it.
- Never raise volume, unmute or change gain, input or output without an explicit request. Waking or switching output can reveal a different remembered volume.

## Evidence and scope

On 20 December 2026 the maintainer verified mute, volume, standby and wake commands using direct Windows BLE communication with the DX5 II. The [earlier protocol evidence](protocol.md) and [persistent experiments](persistent-ble.md) establish read-only requests and physical state-change notifications on firmware V2.63, Bluetooth firmware 1.04. The control experiment reported the same raw version fields (`xmos_version = 611`, `mcu_version = 611`, `bt_version = 260`). The displayed firmware versions come from the earlier physical verification. The results apply to the tested device and settings. Home Assistant was read-only during this experiment. The subsequent mute-control preview uses the verified command and requires separate supervised Home Assistant validation.

## Outgoing framing and verified commands

The 74-byte status query and all 12 setter writes used the same six-byte header, raw DEFLATE of compact UTF-8 JSON (level 9), and a four-byte big-endian CRC32 of the compressed bytes. The header comprises:

| Offset | Bytes | Meaning |
| --- | --- | --- |
| 0–1 | `5e c7` | Magic |
| 2–3 | `ff fe` | Complete single-frame message |
| 4–5 | Length octets (interpreted as big-endian unsigned integer) | Body length, including checksum |
| 6 onwards | Variable | Raw DEFLATE stream (no zlib wrapper) |
| Last four | Big-endian CRC32 | Checksum of the compressed bytes |

The experimental body limit was 255 bytes and the total frame was bounded by the negotiated write-without-response capacity. All observed high length octets were zero, leaving the semantics of a non-zero high octet unresolved. All ten connections reported MTU 263 and capacity 260. Only the established control characteristic received writes, without GATT responses. The request envelope uses integer `cmd`, `type` (0), `session_id`, `errcode` (0), string `errmsg` (empty) and object `data`.

| Command | Verified data example | Experimental values |
| --- | --- | --- |
| 278 | `{}` | Status request with distinct positive session identifiers |
| 260 | `{"is_mute": 1}` | Integer 0 (unmuted), 1 (muted), 83-byte frames |
| 258 | `{"volume": 153}` | Integers 151, 152 and 153, 85-byte frames |
| 256 | `{"is_on": 0}` | Integer 0 (standby), 1 (awake), 82-byte frames |

The upstream BLE investigation on firmware V2.58 provided the initial schemas. Independent local capture and physical testing confirmed them. See the [upstream protocol](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/docs/protocol.md) and [reference client](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/src/dx5_ble.py).

### Volume conversion and limits

| Raw value | Independently observed display | Method |
| --- | --- | --- |
| 142 | −71.0 dB | Original and restored physical setting |
| 151 | −75.5 dB | Quiet experimental baseline and setter |
| 152 | −76.0 dB | Setter |
| 153 | −76.5 dB | Setter |
| 198 | −99.0 dB | Physical minimum, status-only read |

The original half-dB experiment established `dB = -raw / 2`, with a quiet endpoint of raw 198. The later supervised testing below established both step encodings and captured endpoint and intermediate setters. The [official manual](https://dl.topping.audio/um/dx5_ii.pdf) documents selectable 0.5 and 1 dB steps and maximum fixed line-level output in DAC mode.

### Additional supervised status observations

On 21 December 2026, a further isolated Windows BLE session (DX5 II firmware fields 611/611/260) retrieved complete status after individually confirmed front-panel actions. Each transaction used the same recorded 74-byte status query, validated the GATT characteristics and reported a 260-byte write capacity, then released its subscription and connection. The following observations establish read-side semantics, while setter support remains subject to outgoing evidence.

| Setting or transition | Observed status and physical result |
| --- | --- |
| 0.5 dB step | `step = 0`, −52 dB raw 104, −80 dB raw 160 |
| 1 dB step | `step = 1`, −81 dB raw 81, −99 dB raw 99; mute off |
| Follow input | `volume_memory_mode = 0`; switching USB to OPT restored −30 dB (raw 60) from −80 dB (raw 160), low gain unchanged |
| Follow output | `volume_memory_mode = 1` as in the earlier capture |
| Disabled | `volume_memory_mode = 2`; changing memory mode while selected on OPT restored −99 dB. OPT subsequently entered standby because the input was disconnected, as confirmed by the maintainer. |
| Disabled, PRE mode | With USB, HPA BAL and −80 dB, changing to LO BAL retained −80 dB. Reducing LO BAL to −80 dB before returning to HPA BAL also retained −80 dB. |
| Fixed-level DAC mode | LO BAL, `mode = 1`, raw volume 0. The display showed no adjustable volume and the local volume controls had no effect. |
| Return to PRE mode | LO BAL, `mode = 0`; restored −40 dB (raw 80), despite −80 dB before entering DAC mode and disabled volume memory. |

The raw volume unit depends on the current `step` setting. Both observed step codes have the same physical quiet endpoint of −99 dB. Volume ceilings must be compared in a common decibel representation and a change of step invalidates pending volume requests. A fixed DAC line output requires a 0 dB limit independently of the stored adjustable volume. The measured transitions establish risks from memory and mode changes even when no volume setter is issued. Do not infer the destination's volume or gain from a previous observation or assume that a disabled memory setting guarantees every transition preserves volume.

### Official app and direct routing verification

On 21 December 2026 the maintainer performed isolated, supervised control actions with TOPPING Home on Android 15. The phone's Bluetooth HCI logging captured the established framing without extracting or retaining authentication payloads. The [sanitised routing capture](../tests/unit/fixtures/dx5_ii_routing_capture.json) preserves selected application request/response frames, full status and confirmed physical observations. The app used session identifiers greater than 65535; the direct integration continues to use the independently verified connection-local range 1–65535.

- Volume raw 161 and 162 selected −80.5 and −81 dB at step 0. App volume down while muted sent the volume setter and the device emitted an unsolicited unmute. Step 1 raw 82 selected −82 dB; step 0 raw 198 and 0 selected −99 and 0 dB on isolated LO BAL in PRE mode. Intermediate half-dB values and step 1 raw 99 were also acknowledged. The implementation uses the measured physical range and conversion, with exact step alignment and volume caps. Individual intermediate values have not all been physically tested.
- With the complete selection ranges enabled, input mask 15 and output mask 127 were reported. The app selected USB/OPT/COAX/BT and ALL/HPA ALL/LO ALL/HPA SE/HPA BAL/LO SE/LO BAL, with the codes listed above. The original options 11/84 represented the subset selected by the maintainer. Route choices must respect the current enabled mask.
- At −82 dB, low gain and PRE with volume memory disabled, all tested app routing changes retained the volume and gain. Follow Output retained settings during the USB/OPT round trip; Follow Input retained settings during the HPA BAL/LO BAL round trip. A high-gain PRE output sequence with disabled memory retained high gain. The converse memory-following dimension can restore a different volume or gain (as observed in earlier tests), so it follows the option for [changes that can recall a louder level](usage.md#changes-that-can-recall-a-louder-level).
- Fixed DAC mode retained raw 0 during LO BAL/LO ALL and USB/OPT routing, and the maintainer confirmed standby/wake restored the fixed setting. The supported fixed-level routing and wake/unmute configuration is restricted to these measured line outputs and inputs. Other mixed or headphone DAC configurations require further evidence. Volume control is unavailable for fixed DAC output.
- Routing responses used `type = 1`, the matching command and session identifier, zero error code, empty error message, and exactly the target field, `volume` and `step`. Four separately authorised direct Windows BLE setters (HPA BAL→LO BAL→HPA BAL, USB→OPT→USB) at −82 dB received successful correlated acknowledgements in 0.297–0.625 s and matching full status. No direct authentication initiation was necessary in the existing pairing arrangement. All connections released.
- Two additional separately authorised direct routing writes while already muted (LO BAL→HPA BAL and USB→OPT) preserved mute, raw volume 164, low gain and PRE with disabled volume memory, at 0.5 dB step. The resulting states were confirmed by full status and physical observation. The reverse directions (HPA BAL→LO BAL with USB input and OPT→USB with HPA BAL output) also preserved mute and volume when sent through Home Assistant at revision `78f484d` (**verified (hardware)**, maintainer-observed, fresh mode, [PR 53](https://github.com/RoniSeppala/ha-topping-control/pull/53)).
- A separate direct read-only persistent observation captured front-panel `370 {"step": 0 or 1}`, `376 {"volume_memory_mode": 0, 1 or 2}` and `288 {"mode": 0 or 1}` events, followed by coupled volume updates. PRE→DAC reported raw 0; returning to PRE reported raw 164. The initial and final complete status matched. These events trigger reconciliation and invalidate stale volume context before control, preserving the bounded clean-session mute path.

The guard checks current volume, gain, operating mode, input/output selection, enabled options and memory configuration. It rejects a route that cannot meet the applicable source and destination volume ceilings. A route that may restore unknown settings is allowed only under the [option for louder levels](usage.md#changes-that-can-recall-a-louder-level), which can mute the device for the duration of the change. With Auto Detect (`input_option` 0) the device changes its input by itself, so Auto Detect is refused together with the memory settings under which an input change counts as a recall: Follow Input, and Follow Output at high gain. What an automatic input change recalls at high gain is **unknown**, so the second refusal is a precaution. Gain, memory mode and volume are never changed as a compensating action. No Home Assistant physical control result is claimed from the app or direct Windows tests.

### Home Assistant acceptance observations (PR 53)

Observed by the maintainer on 21 December 2026 through Home Assistant at revision `78f484d`, firmware V2.63, with all outputs isolated. Single observations unless stated.

- Standby retains mute: after a Home Assistant mute and power-off, the mute sensor still reported muted 10 seconds into standby (**verified (hardware)**).
- Waking from muted standby with the front-panel button unmuted the device: the display showed unmuted immediately, and the status followed about 0.5–1 seconds later (**verified (hardware)**, two front-panel wakes). A Bluetooth wake does the same: four wakes from muted standby returned awake and unmuted at the stored volume, without a mute notification (**verified (hardware)**, two direct and two through the integration, low gain, HPA BAL, PRE, [PR 75](verification.md#windows-bridge-session-pr-75)). Fixed DAC output and high gain are **unknown**.
- Wake took about 2 seconds to start on the device, with full status about 5 seconds after the request in persistent mode, comparable to the official app.
- Returning from fixed DAC mode to PRE restored −45 dB (earlier −40 dB), confirming that the mode change restores a stored, possibly louder, level (**verified (hardware)**).
- Headphone gain and fixed line-output mode affected only their own ports; the other ports kept their own settings (maintainer observation, **recorded**).
- An integration wake within about 25 seconds of an integration power-off failed verification in persistent mode (`state_mismatch`) at 2, 10 and 23 second gaps, while a wake after 65 seconds succeeded. The failure fenced control and recovered read-only within about a second. The maintainer later confirmed the device woke in both repeated attempts and Home Assistant recovered within about a second. The cause was command `394` (`dc_detection_sensitivity`), which the device sends after a wake and which the control path rejected as unrecognised when it arrived before verification finished. The value matched the full status (**verified (hardware)**, reproduced at 2, 10, 23 and 40 second gaps). The integration now accepts the event when its value agrees with the full status ([PR 75](verification.md#windows-bridge-session-pr-75)).

### Setters for the remaining settings (PR 77)

On 22 December 2026 TOPPING Home 2.0.0 (Android 15) changed each setting below while the phone logged Bluetooth traffic, with all outputs and triggers disconnected, −90 dB and firmware fields 611/611/260. Every tap sent one setter with one integer argument and received one correlated successful reply, and each setting was restored. A direct Windows connection then replayed the commands marked **direct**: one or two other values and the original, with a full status after each write. No authentication was initiated, only the requested field changed unless noted, and the final 49-field status matched the first. The [fixture](../tests/unit/fixtures/dx5_ii_setter_evidence.json) holds one exact request and reply per value.

All listed values are **verified (hardware)** as accepted by the device. The labels are those of the app. The audible or visible effect of each value was not checked independently.

| Command | Field | Values | Direct |
| --- | --- | --- | --- |
| 274 | `brightness_type` | 0 Low, 1 Medium, 2 High | yes |
| 284 | `filter` | 0–7: F-1 Minimum Phase (Default), F-2 Linear Phase Fast Roll-Off Apodizing, F-3 Linear Phase Fast Roll-Off, F-4 Linear Phase Fast Roll-Off Low Ripple, F-5 Linear Phase Slow Roll-Off, F-6 Minimum Phase Fast Roll-Off, F-7 Minimum Phase Slow Roll-Off, F-8 Minimum Phase Slow Roll-Off Low Dispersion | yes |
| 344 | `display_mode` | 0 Normal, 1 VU, 2 FFT; a `372` event follows | yes |
| 346 | `theme` | 0 Aurora, 1 Orange, 2 Peru, 3 Pea green, 4 Dark khaki, 5 Rosy brown, 6 Blue, 7 Purple magic, 8 White | yes |
| 368 | `polarity` | 0 Normal, 1 Inverted | yes |
| 372 | `vu_meter_level` | 0 +4 dBu, 1 +10 dBu | yes |
| 374 | `vu_display_mode` | 0 All on, 1 Normal page, 2 FFT page, 3 All off | yes |
| 403 | `dim_screen_timeout` | 0 Never, 10, 30, 60 seconds | yes |
| 404 | `dim_screen_type` | 0 Show Input Only, 1 Completely Off | yes |
| 350 | `balance` | Tenths of a decibel in steps of 5: negative left, positive right, 0 centre. The app stops at ±95 (9.5 dB) | yes |
| 354 | `headphone_gain` | 0 Low, 1 High. Raw volume and mute were unchanged | yes |
| 370 | `step` | 0 0.5 dB, 1 1 dB. The level was kept while the raw volume changed between 180 and 90; see [half-decibel levels](#gain-volume-step-and-balance-pr-83) | yes |
| 330 | `peq_index` | 1–7, the seven PEQ slots. 8 was captured in [PR 226](#peq-edits-pr-226), and 9 was sent from Home Assistant in the [final session](verification.md#final-session-v0100). 10 follows the same numbering, and was not sent | yes, for 1–7 and 9 |
| 336 | `enable` | 0 off, 1 on; the reply holds a Boolean | yes |
| 396 | `crossfeed_type` | 0 C presets, 1 S presets, 2 off | yes |
| 398 | `convolution` | 0 C1 Small Room, 1 C2 Studio | yes |
| 400 | `simple` | 0 S1 Improved, 1 S2 bs2b-Default, 2 S3 bs2b-ChuMoy, 3 S4 bs2b-JanMeier | yes |
| 376 | `volume_memory_mode` | 0 Input, 1 Output, 2 Disabled. Recalls a stored volume | yes (PR 96) |
| 378 | `peq_memory_mode` | 0 Input, 1 Output, 2 Disabled | yes (PR 96) |
| 392 | `crossfeed_memory_mode` | 0 Input, 1 Output, 2 Disabled | yes (PR 96) |
| 266 | `audio_bt_enable` | 0 Off, 1 On, 2 Bluetooth Input Only | yes (PR 96) |
| 268 | `enable`, reply `aptx_enable` | 0 off, 1 on. Restarts the device's Bluetooth | yes (PR 96) |
| 270 | `enable`, reply `remote_enable` | 0 off, 1 on | yes (PR 96) |
| 348 | `power_trigger` | 0 Signal, 1 12V, 2 Off | yes (PR 96) |
| 358 | `language` | 0 English, 1 Simplified Chinese, 2 Japanese, 3 Traditional Chinese | yes (PR 96) |
| 362 | `input_option` | 0 Auto Detect, 1 Manual Selection | yes (PR 96) |
| 390 | `spdif_select` | 0 "1", 1 "2" | yes (PR 96) |
| 405 | `trigger_out` | 0 Follow Power, 1 Follow Line Out | yes (PR 96) |
| 408 | `remote_mute` | 0 Device Mute, 1 Input-based | yes (PR 96) |
| 356, 406, 380, 382 | `multifunction_key`, `multifunction_double_key`, `remote_a_key_function`, `remote_b_key_function` | 0 Input Select, 1 Output Select, 2 Home, 3 Brightness, 4 Dim screen, 5 Mute, 6 PEQ, 7 Power Trigger, 8 PCM Filter, 9 Gain, 11 Crossfeed, 13 Play/Pause, 14 Previous Track; the same list for all four keys. The knob menu on the device also reported 15, whose label is **unknown** | yes (PR 96) |
| 272 | `usb_mode` | 0 UAC 1.0, 1 UAC 2.0 | yes (PR 96) |
| 288 | `mode` | 0 Preamp, 1 DAC (fixed level) | yes (PR 96) |
| 364, 366, 410, 409, 411 | `input_options`, `output_options`, `pcm_options`, `peq_options`, `crossfeed_options` | Bit masks, see [ranges](#remaining-settings-pr-96) | yes (PR 96) |
| 302, 304 | none (`{}`) | Recall scene C1, C2 | yes (PR 96) |
| 384, 386 | none (`{}`) | Press custom button A, B | yes (PR 96, PR 109) |

- The app selects a crossfeed preset with two writes, `396` and then `398` or `400`. Changing `398` or `400` alone while a preset of the same type is active also works. The device then reports the other two crossfeed settings, `396` and `400` or `398`, 0.3 to 0.7 seconds later. The [fixture](../tests/unit/fixtures/dx5_ii_crossfeed_evidence.json) holds the direct tests, including `400` under mute, which did not cancel it.
- Selecting a PEQ slot sends `330`, plus `336` if PEQ was off. The device then sends an unsolicited `334` with the new slot, whose `peq.index` is one lower than `peq_index`. That message contains the user's preset names and filter values, so it must not be logged or stored in a fixture. It spans several fragments. If the connection closes during it, the device sends the remaining fragments on the next connection (**verified (hardware)**).
- The full status holds neither the PEQ slot nor PEQ on/off. A change at the front panel is reported with `330`, `336` and `334`. The app itself shows PEQ as off after every start, even when it is on. A `334` query with empty data returns the slot, while no query for on/off is known, so a client knows it only after a reply or event. The integration sends the `334` query together with the status. A PEQ slot can also boost the signal beyond the volume setting, and the boost is not in the status.
- PEQ on/off can be read after connecting with a `378` that repeats the current mode: the device reports it with `336`, and nothing else changes (**verified (hardware)**, PEQ on and off, PR 96). No field of the `334` reply follows on/off.
- The `334` reply also holds a gain and ten filters per channel. The units were compared with the app's PEQ page for one slot (**verified (hardware)**): filter gain in tenths of a decibel, frequency in hertz, Q multiplied by 10,000, and types 1 peaking, 4 low shelf and 5 high shelf. Types 2 low-pass and 3 high-pass were identified later in the app ([PEQ edits](#peq-edits-pr-226)). The slot gain is linear, with 2^25 as 0 dB; 21171403 was shown as −4 dB. `enable` is the switch that the app shows for the gain (named Preamp there) and for each filter (**verified (hardware)**, PR 226).
- The `334` reply holds a list `names`, and the name of the active profile in `peq.name`. The list is in the order of the slots: with seven different names, each entry was equal to `peq.name` while its slot was active. It has one entry for each profile, not always seven: after an eighth profile had been added in the app it had eight (**verified (hardware)**, PR 226). The integration accepts one to ten names, and offers as many slots. Before it selects EQ8 or a higher slot, it reads the list again unless it did so in the last 2 seconds, because the slot may have been deleted in the app. It refuses the slot if that reply gives no readable number. v0.9.0 accepts exactly seven and shows no names otherwise. The app does not accept an empty name. The list never has gaps, because the device moves the later profiles up when one is deleted ([PEQ edits](#peq-edits-pr-226)).
- The integration calculates an upper bound for the boost of a slot: the slot gain, plus the gain of every enabled filter that boosts, plus 20·log10(√2·Q) for a shelf, low-pass or high-pass filter with a Q above 0.71, which rises above its own gain next to the corner. The bound was checked numerically against the common RBJ cookbook filters. That the device uses these filter shapes is **inferred**.
- With Bluetooth set to Off or Bluetooth Input Only, the control link stayed up and the app could connect again, and with Off the app still listed BT as an input. The effect on Bluetooth audio was not tested.
- Changing aptX dropped the link in the app, which reconnected without help after about a minute. On a direct connection the setter was acknowledged, and then the device stopped answering while Windows still showed the link as connected. A new connection answered within about 11 seconds (PR 96).
- The app put the device in standby and woke it. Volume, gain, routing, crossfeed and PEQ were kept.

### Remaining settings (PR 96)

On 22 December 2026 the app changed the settings that had no recorded setter, and a direct Windows connection then sent every captured value again, followed by a full status each time. Conditions were −90 dB, USB, HPA BAL, PRE, low gain, firmware 611/611/260, and all outputs and triggers disconnected. No authentication was initiated, and the final 49-field status matched the first. The [fixture](../tests/unit/fixtures/dx5_ii_remaining_settings_evidence.json) holds the captured frames, every direct step and the changes made at the front panel. All statements are **verified (hardware)** unless marked.

- **Ranges**: each mask has one bit per choice, and a set bit means enabled. For inputs, outputs and PCM filters the bit number is the code of the choice. In `peq_options`, bit 0 is off and bits 1 to 10 are EQ1 to EQ10. In `crossfeed_options`, bit 0 is off, followed by C1, C2 and S1 to S4. The app does not let the user clear the two "off" bits. It lists ten PEQ slots, while only slots 1 to 7 have a captured selection command.
- **Removing the active choice changes the setting.** Without F-1 in the range, the device switched from F-1 to F-2, and without EQ1 from EQ1 to EQ2. Adding the choice again did not switch back. Removing the active input or output was not tested, and is expected to change the route (**inferred**).
- **Mute survives a recall.** While muted, `376`, `378`, `392`, `288`, `302`, `304`, and `262` and `264` with volume memory following the changed route, all kept mute, although `376` recalled −30 dB and `288` reported full fixed level on LO BAL. Only `258` and `260` cancelled it. With volume memory on Output, the tested outputs held −90 dB, so a louder recall by `264` under mute was not seen in this session. A later session (**verified (hardware)**, PR 109) changed through all four inputs and all seven outputs while muted, with each volume memory setting, low gain, 0.5 dB steps and centred balance: mute held every time.
- **Scenes change more than the app says.** The two recorded scenes changed the volume (to −55 and −35 dB), volume memory, enabled inputs and enabled outputs; one also changed input and output. The PEQ slot follows. The reply is empty and arrives about 0.6 seconds after the request. The events that follow for 2 to 4 seconds do not include volume memory or the enabled inputs and outputs, so a full status is needed. The app saves a scene when its button is held; no save was captured.
- **Custom buttons** run the function that is assigned to the remote button. With brightness assigned, each `384` stepped the brightness and a `274` event followed. With PEQ assigned, each `384` selected the next slot (EQ1, EQ2, EQ3) and the device reported `330`, `336` and `334`. The "off" step of the range was not reached (**verified (hardware)**, PR 109). Every function was then run once with `384` under mute, and only Mute changed the mute state: Input Select and Output Select chose another input and output, Home changed the display mode, and Power Trigger, PCM Filter, Gain and Crossfeed changed their setting. Dim screen, Play/Pause and Previous Track changed nothing in the status. The effect therefore depends on `remote_a_key_function` and `remote_b_key_function`, and can be a mute, gain or output change.
- **Line out mode**: with LO BAL active, DAC reported raw volume 0, and Preamp reported the previous −90 dB again. With HPA BAL active the volume did not change. A `372` event follows.
- **Input-based mute** (`remote_mute` 1) behaved like Device Mute over Bluetooth (**verified (hardware)**, PR 109). `is_mute` stayed the same during every `262` and `264`, muted or not, and mute held during each volume memory setting, line out mode and both scenes, and when `408` itself was changed. Waking from muted standby cleared mute, as with Device Mute. What the setting does with the infrared remote was not tested.
- **The first route change after line out mode recalls another level**, also with volume memory Disabled (**verified (hardware)**, PR 109). After DAC and back on LO BAL, that output had its own stored level. The next `264` or `262` reported the general level instead, for example −91 dB to −90 dB, even after a `258` in between. Further route changes kept the level. No status field shows this state. After DAC and back on HPA BAL, no difference was seen.
- **USB mode** restarted USB audio but kept the Bluetooth link.
- **Volume memory Disabled** can recall a level too: after a scene had set Output, returning to Disabled reported −99 dB instead of the −90 dB that was active before the scene.
- **Front panel**: language, S/PDIF input, power trigger, trigger output, knob function, remote mute, line out mode and volume memory each sent an event with their own command. Volume memory and line out mode changed the volume without a `258` event. The input switching mode was not found in the device menu.

### PEQ edits (PR 226)

On 24 December 2026 TOPPING Home 2.0.0 edited one spare profile and one new test profile while the phone logged Bluetooth traffic. A direct Linux connection, without authentication, then sent the same commands and read the whole slot back with `334` after each one. Conditions were −90 dB, USB, HPA BAL, PRE, low gain, firmware 611/611/260, and no outputs connected. The [fixture](../tests/unit/fixtures/dx5_ii_peq_edit_evidence.json) holds the captured frames. All statements are **verified (hardware)** unless marked.

| Command | Data | Effect |
| --- | --- | --- |
| 326 | `peq_index`, `fir_index`, `l_or_r`, `enable`, `type`, `frequency`, `gain`, `q_val` | Writes one complete filter. The app always sends every field |
| 328 | `peq_index`, `l_or_r`, `enable`, `gain` | Writes the slot gain (Preamp) and its switch |
| 342 | `channel` | How the app edits: 2 both channels together, 0 left, 1 right. The `334` reply has 2 for together, and 0 for both others |
| 330 | `peq_index` 8 | Selects EQ8. The setter counts from 1, while every other PEQ command and `peq.index` count from 0 |
| 332 | `index`, `name`, `channel`, `filter_num`, `left_gain`, `right_gain`, `left_filters`, `right_filters` | Writes a complete slot. The app uses it to add a profile, to import one, and to copy the left channel over the right one when it returns to both channels. [Sent by us](#peq-profiles-add-and-rename-pr-251) to add a profile |
| 338 | `index` | Deletes a profile. Captured only, not sent by us |
| 340 | `index`, `name` | Renames a profile. [Sent by us](#peq-profiles-add-and-rename-pr-251) |

- **Values**: `l_or_r` is 0 left, 1 right, 2 both. `type` is 1 peaking, 2 low-pass, 3 high-pass, 4 low shelf, 5 high shelf. The app limits the filter gain and the slot gain to ±12 dB, the frequency to 20–20,000 Hz and Q to 0.1–15, and shortens a value outside to the limit. It rounds gain to 0.1 dB, and Q to 0.01. Each limit was sent directly and read back unchanged. Values outside were not sent.
- **Nothing is saved separately.** Each confirmed value in the app sends one command at once. No message for saving was seen.
- **The reply to `326` and `328` is empty** and no event follows, so only a `334` query confirms the result. All 36 direct edits were read back exactly, usually 1 to 2 seconds after sending, and no other filter, no other field of the slot and no status field changed. The same was true while muted, and mute held.
- An edit applies to the slot in `peq_index`. Only the active slot was edited. Whether the device accepts an edit of another slot is **unknown**.
- **Deleting a profile moves the later ones up.** With test profiles in EQ8 and EQ9 and EQ9 active, deleting EQ8 made the second one EQ8. The device reported slot 8 with `330` and the shorter list of names with `334`. A profile can therefore change its slot without having been edited. The integration therefore compares the name and the number of slots with what it showed, and refuses an edit if they differ. In persistent mode it reads them again before an edit if the last reading is older than 2 seconds, or if the device has reported a slot since then, even with the same number.
- **Edits are kept without power.** A filter and a slot gain, written directly, were unchanged after the device had been without power for 10 seconds, and again after 10 minutes. So were the 49 status fields, and PEQ was still on after the 10 minutes.
- With `channel` 0 or 1, edits of the left and the right channel were independent. An edit of one channel while `channel` was 2 was not tried.
- When the type changes, the app sets the gain to 0 dB with a second command. **Delete** in the app switches the filter off with `326`, and **Add Filter** writes 632 Hz, 0 dB and Q 0.71. The device always reports ten filters.
- **The integration** sends only the tested combinations: `l_or_r` 2 with `channel` 2, 0 with 0, and 1 with 1. It returns to `channel` 2 only with two equal channels. The `334` reply does not tell which single channel is selected, so `342` goes before every edit of one channel. The new slot is calculated before the first command and compared completely with a `334` query afterwards. If that query still shows the old slot, it is repeated once. No command is repeated (**verified (simulated)**).
- The app calculates the slot gain with less precision: its numbers differ by up to 24 from round(2^25 · 10^(dB/20)). A slot gain or filter value that an edit does not name goes back exactly as it was read. If such a value is outside the tested ranges, the edit is refused.
- The app exports a profile as text, with one line for the preamp and one for each filter, for example `Filter 1: ON PK Fc 632 Hz Gain 0.0 dB Q 0.707`.

### PEQ profiles: add and rename (PR 251)

On 26 December 2026 a direct Linux connection sent `332` and `340` for the first time, without the TOPPING app, with new test profiles only. Conditions were −90 dB, USB, HPA BAL, low gain, firmware 611/611/260, and no outputs connected. The [fixture](../tests/unit/fixtures/dx5_ii_peq_profile_evidence.json) holds the frames. All statements are **verified (hardware)** unless marked.

- **`332` adds a profile.** Three were written to the next free `index`, so they became EQ8, EQ9 and EQ10. One was flat. The other two had filters of all five types, filters that were off, and a preamp of −6 dB. Each was read back with `334` exactly as sent. The seven other profiles and all status fields stayed the same.
- **The device selects a new profile by itself.** 1.3 to 1.7 s after the first frame it sent `334` with the new profile as the active one, without a `330` from us. **Adding a profile therefore changes the sound at once**, if PEQ is on.
- **A profile takes two frames.** It is longer than one frame can hold, so it is sent like the long replies of the device: sequence `0000` with 254 bytes of the body, then `FFFF` with the rest. The CRC32 covers the whole body. Both frames were written with response, as the app does it, while shorter messages are written without response. With invented values and names of up to 40 characters, a complete profile had at most 461 bytes, so three frames should never be needed (**calculated**).
- **The first frame has 260 bytes, which needs an MTU of 263.** The app and the device agree on 263 (**recorded**), and so did the connection of this session. The integration's own Bluetooth client for a local adapter asked for 247 until v0.11.0, which is not enough, and asks for 263 since then. Whether an ESPHome proxy can carry these frames was not tested.
- **`340` renames a profile, also one that is not active.** The reply is empty and no event follows, so only a `334` query confirms it. The active slot and the filters of the active profile did not change. Names of 8 to 10 characters were read back as sent, one of them with `Ü` and `ä`, and the app showed them.
- **Limits in TOPPING Home 2.0.0:** a name has at most 14 characters ("Letters, numbers, and symbols only, max 14 characters"). With ten profiles the app no longer offers **Add**. What the device does with a longer name or an eleventh profile is **unknown**, and neither was sent.
- **The integration** uses `332` only to add a profile to the next free slot, and `340` only to rename one. It reads the slots directly before, and compares the slot, the channel mode, the preamp, all filters, the number of profiles and all names with a `334` query afterwards. Both frames of `332` are written with response and nothing goes between them. It checks before the first one that the connection can carry 260 bytes: BlueZ and ESPHome would otherwise split the write into parts that the device has never received. A new name has 1 to 14 characters of printable ASCII and Latin letters with accents. Two frames are always enough and always needed, because even a flat profile is longer than one frame (**verified (simulated)**, see [recovery](persistent-ble.md#peq-profiles)). `338` cannot be sent.
- `338` was not sent by us. The three profiles were deleted in the app, and the other seven were the same as before.

### Gain, volume step and balance (PR 83)

On 22 December 2026 a direct Windows connection repeated these setters under supervision at −90 dB, with PRE mode, USB, HPA BAL and all outputs disconnected. A full status followed every setter, and the device was restored. The [fixture](../tests/unit/fixtures/dx5_ii_level_settings_evidence.json) holds every step. All statements are **verified (hardware)** for firmware 611/611/260 unless marked.

- **Balance**: all 39 values from −95 to 95 were accepted and read back. With balance 5 and −95, volume changes, mute, unmute, standby, wake and a HPA BAL → LO BAL → HPA BAL round trip kept the balance and the volume. Whether balance boosts one channel or lowers the other is **unknown**, because nothing was measured at the outputs.
- **Volume step**: from raw 181 (−90.5 dB), step 1 reported raw 90 (−90 dB). Returning to step 0 reported raw 181 again, so the device hides the half decibel rather than losing it. The level at the outputs while it is hidden is **unknown**.
- An unsolicited full status arrived 1.3 to 1.8 seconds after every step setter, and after no other setter in this session.
- **Volume Memory on Output**: gain, step and balance behaved as with Disabled, and kept −90 dB.
- **Under mute**: no display, filter, polarity, gain, step, balance, crossfeed or PEQ setter cancelled mute. Only volume setters are known to do so.
- Not tested: these setters in fixed DAC mode, gain with ALL selected, muted routing or muted wake with balance off centre, and whether a step change alters volumes stored for other inputs or outputs.
- A balance change at the front panel is reported with an unsolicited `350` event, after which persistent mode reads the full status. Gain also worked with HPA ALL (both PR 87).

### Memory recall

Volume, PEQ and crossfeed each have a memory mode. The device keeps a separate stored state per input, per output and for Disabled, and recalls it when the mode changes or when the followed input or output changes (**verified (hardware)**, −90 dB unless stated).

| Setting | What was recalled | How the device reports it |
| --- | --- | --- |
| Volume | With Output, changing from HPA BAL at −90 dB recalled **−12.5 dB on HPA SE**, −30 dB on LO SE and −82 dB on LO BAL. With Input, USB recalled −82 dB and OPT −80 dB | Raw volume in the `262` or `264` reply, or a `258` event after `376` |
| PEQ | On/off and slot per mode. Returning to Output restored the slot and on state it had before | `336` after every `378`, even when the mode does not change. The slot is **not** reported after `378`. After an output change, `330` and `336` arrive only if they differ from before |
| Crossfeed | Type per mode, and per input or output while following | **Nothing** after `392`. After a routing change, `396` arrives only if the type differs from before |

Consequences for control: a routing or memory change can raise the volume far above the previous level, so such a change is made only under mute unless the user chooses otherwise. PEQ and crossfeed values are stale after a memory change until the status is read again, and the PEQ slot until a `334` query.

### Authentication after a power cut (PR 226)

On 24 December 2026 the device was tested in a state where the TOPPING app had not connected since it got power, and then after two power cuts of about 10 seconds and 10 minutes ([#158](https://github.com/RoniSeppala/ha-topping-control/issues/158)). The phone's Bluetooth was off during the cuts. All statements are **verified (hardware)** for firmware 611/611/260 unless marked.

| Step, in this order | Untouched | After 10 seconds | After 10 minutes |
| --- | --- | --- | --- |
| Status request from Linux, with the integration's own client | No answer | No answer | No answer |
| Status request through an ESPHome proxy | No answer | No answer | No answer |
| Command 1, then a status request | Not tried | Command 1 answered, status not | Command 1 answered, status not |
| Phone with Bluetooth on, app closed | Not tried | No answer. The phone did not connect | Not tried |
| TOPPING app connected, then a status request from Linux | Answered | Answered | Answered |

- **Without power, the device forgets that a client has authenticated.** Until the next authentication it accepts connections and subscriptions, but sends no reply to a status request and no `413`. Afterwards it answers every client, also one that never authenticated, until it loses power again. Standby does not cause this.
- **Command 1 alone is not enough.** The app sends it first, without a key, and the device answers it with a signature of its own. The app then sends command 2, which carries a signature, and the device answers status requests after its reply. That the signature in command 2 is what the device waits for is **inferred**, because command 2 was never sent by us.
- **No way without a signature was found.** The connection does not need a pairing: the phone that authenticated had none with the device.
- The integration does not authenticate. No key, signature or other content of these messages is kept in this repository.

### Authentication and response correlation

Every control group opened a fresh GATT connection without initiating application authentication. The diagnostic used `pair=False`, preserving the existing operating-system pairing arrangements. Mute, volume, standby and wake all received successful acknowledgements without commands 1 or 2. A previously established authentication explains this result: see [authentication after a power cut](#authentication-after-a-power-cut-pr-226). The upstream report describes a signed challenge-response on commands 1 and 2 and possible authentication for input selection. No local authentication exchange or input setter was attempted. Authentication traffic was unavailable for corroboration.

The upstream [BLE command inventory](https://github.com/facemanfacey/dx5ii-ble-control/blob/main/docs/protocol.md) reports input control on firmware V2.58. The later target-firmware Android capture and direct routing tests above independently established both setters. The [official web controller](https://home.toppingaudio.com/) uses WebHID, which is a separate transport. No credentials or authentication material are used by the integration.

All 46 status replies echoed the corresponding command and session identifier, even when successive queries used distinct IDs. All 12 setter acknowledgements used response `type = 1`, `errcode = 0`, an empty `errmsg`, the matching command and session identifier, and the integer value requested. No status or setter acknowledgement was missing or duplicated in this investigation. Acknowledgement delays ranged from 0.078 to 2.297 seconds after the outgoing write intent. Standby and wake used the same command with different values. The first standby also emitted an unsolicited Boolean power event using session ID 0, distinct from its correlated integer acknowledgement. The 94 sequence-only command-413 envelopes continued without application replies.

Transport write completion, application acknowledgement and state reconciliation are distinct observations. In the mute capture, all four mute and unmute commands (`cmd = 260`) completed their correlated `type = 1` acknowledgements in 0.141–0.172 seconds (`verified (hardware)`), while each 6-fragment full status query (`cmd = 278`) required 1.23–1.61 seconds (`recorded`). All four mute operations applied immediately and matched physical observation. By contrast, wake (`cmd = 256`) returned a successful acknowledgement while the immediately following correlated full status still reported standby, with a later fresh status and physical display confirming wake. The integration accepts a correlated mute acknowledgement with conflict-free notifications and schedules debounced background reconciliation in persistent mode; fresh mode confirms on the same connection. A clean, bounded persistent baseline enables prompt mute and unmute, with limits enforced on unmute. Volume, routing and power setters require full-status confirmation. Wake may require successive read-only status queries within the transition deadline (`verified (simulated)`).

## Supervised investigation

The maintainer isolated every headphone, line and trigger connection, stopped playback, paused Home Assistant monitoring and automations, and closed competing controllers. Original settings were awake, unmuted, −71.0 dB, USB input, HPA BAL output, low gain, half-dB step, volume/PEQ/crossfeed memory following output and auto-power set to never. The maintainer noted that other inputs may permit sleep, so USB remained selected. The physical knob established −75.5 dB before any control writes.

Each operation had a preceding full status and explicit individual approval, one setter transmission, immediate status and an independent physical observation. The successful operations included at least 20 seconds of observation before requesting settled status, and both standby writes included at least 65 seconds. No setter was automatically retransmitted.

| Operation | Result |
| --- | --- |
| Mute on, repeat on, off, repeat off | All four immediate and settled statuses and physical observations agreed. Repeats preserved the requested state. |
| Volume 153, repeat 153, 152, 151 | All four immediate and settled statuses and physical displays agreed. Repeating 153 preserved −76.5 dB. |
| Standby, repeat standby | Both statuses and physical observations agreed. Sampling changed from 2 to 0 on entry; other settings were retained. BLE remained connected through both observation intervals. |
| Wake from a fresh standby connection | Successful correlated acknowledgement. Immediate status still reported standby, so the diagnostic stopped and disconnected. The maintainer observed awake at −75.5 dB, and a fresh status-only connection confirmed awake with sampling 2 and all remaining settings unchanged. |
| Repeat wake on a fresh awake connection | One separately approved command preserved the awake state and all settings in immediate status. An unsolicited display-mode event (`344`, `display_mode = 0`) arrived about 29 seconds after the acknowledgement. The diagnostic fenced further writes and disconnected. The maintainer confirmed an accidental physical display change and the awake, quiet state. A fresh status-only query again reported the original display mode 2 and all quiet baseline settings. |
| Quiet endpoint and restoration | The maintainer selected the physical minimum (−99.0 dB), verified by status as raw 198, unmuted. The original settings were then restored physically. The first restoration scan did not positively identify the target and sent no packet. A separately authorised read-only retry succeeded. All 49 original status fields matched exactly, and BLE cleanup succeeded. The maintainer elected to leave the audio equipment disconnected. |

These observations support absolute mute, volume and power semantics. All tested repeats received acknowledgements and maintained their requested states. Repeat wake lacks an uninterrupted settled-status window because of the independently explained physical display change. The subsequent fresh status reconciled the state. Other firmware, outputs, gain modes, sleep triggers, pairing circumstances and Home Assistant control operation remain unverified.

### Safety requirements for future control implementation

- Validate exact types and supported values, negotiate and check actual write capacity, and keep production writes limited to independently established schemas.
- Obtain current full status before control, including output, gain, mute, power, volume step and memory settings. Consider that switching output and waking can reveal a different remembered setting.
- Explicitly set absolute values. Serialise operations, correlate replies with their outstanding requests, distinguish session-zero unsolicited events, and reconcile full status. An uncertain result requires bounded read-only verification and must fence further control writes. Avoid automatic retransmission, stale queued commands and unintended commands on reconnection.
- Treat unexpected changes, malformed or incomplete responses and unresolved disconnects as failures. Handle the observed delayed wake state without interpreting the first acknowledgement as completed wake.
- Validate any wider volume range and alternative gain/output modes before enabling them. Under supervision, physically isolate every audio and trigger connection, stop playback, pause competing controllers, confirm each operation and verify restoration with a fresh status read. Mute alone cannot provide physical isolation.

## Capability inventory for maintainer review

Compared with TOPPING Home 2.0.0 on 22 December 2026, on the settings pages shown for this device. All listed settings are editable in the app. The Web controller and other firmware were not compared.

| Setting | App choices | Setter evidence |
| --- | --- | --- |
| Standby/wake, mute, volume, input, output | As in the [quick reference](#quick-reference) | 256, 260, 258, 262, 264, implemented |
| Display, PCM filter, polarity | [Table above](#setters-for-the-remaining-settings-pr-77) | App and direct, implemented |
| Balance, gain, volume step | [Section above](#gain-volume-step-and-balance-pr-83) | App and direct, implemented |
| PEQ slot and on/off, crossfeed type and presets | [Table above](#setters-for-the-remaining-settings-pr-77) | App and direct, implemented |
| Memory modes, Bluetooth, aptX, remote, power trigger, trigger output, language, switching mode, S/PDIF input, key assignments, line out mode, UAC | [Table above](#setters-for-the-remaining-settings-pr-77) | App and direct, implemented |
| Output options, manual switching range, cycle switching range | [Ranges](#remaining-settings-pr-96) of inputs, outputs, PCM filters, PEQ slots and crossfeed presets | App and direct, implemented |
| DC protection sensitivity | High shown, `dc_detection_sensitivity` | Read only. Changing it is [excluded](#excluded-by-decision) |
| Scene recall C1 and C2, custom buttons A and B | Buttons on the device page | App and direct, implemented. Saving a scene was not captured |
| PEQ filters and slot gain | Separate page | App and direct ([PEQ edits](#peq-edits-pr-226)), implemented for the active slot |
| Adding, renaming and importing PEQ profiles | Separate page | App and direct ([PEQ profiles](#peq-profiles-add-and-rename-pr-251)), implemented |
| Deleting PEQ profiles | Separate page | App only ([PEQ edits](#peq-edits-pr-226)), and [not planned](roadmap.md#settled-decisions) |
| Cloud presets | Separate page | Not captured, and [not planned](roadmap.md#settled-decisions) |
| Auto EQ | Separate page | Not captured, and [not planned](roadmap.md#settled-decisions) |
| Clear Bluetooth pairings, factory reset, firmware update | Separate actions | [Excluded](#excluded-by-decision) |
| Sampling rate, model, firmware | Read only | Status; see [sampling codes](protocol.md#sampling-codes) |
| Live level and spectrum | Shown on the device page | [Meter stream](protocol.md#live-meter-stream), implemented as a WebSocket command |
| Bit depth, Bluetooth codec | Not found on these pages | Unknown |

Apart from saving a scene, which was not captured, every setting in this table that the app can change is implemented, or [decided against](roadmap.md#settled-decisions).

### Excluded by decision

The maintainer decided on 22 December 2026 that the integration will not offer these functions. Do not capture, test or implement them:

| Function | Reason |
| --- | --- |
| Firmware update | An interrupted or wrong update can make the device unusable |
| Factory reset | Erases all settings and can return the device to a louder or different output configuration |
| Clear Bluetooth pairings | Can cut off paired devices, and cannot be undone from Home Assistant |
| Changing DC protection sensitivity | Protects connected equipment. The value stays readable |

Use the official app or the front panel for them.

References: [TOPPING Home app](https://toppingaudio.com/download/topping-home-app), [Web controller](https://home.toppingaudio.com/), [firmware V2.63 notes](https://toppingaudio.com/download/dx5-ii-version-v2-63-firmware-update), [device manual](https://dl.topping.audio/um/dx5_ii.pdf). The firmware notes report app FFT/VU support and changes to command response, standby/wake and input behaviour.

## Offline verification

The private Windows diagnostic used CPython 3.12.10 and Bleak 3.0.2 and extended the previous persistent status probe. Its synthetic self-tests reproduced the 74-byte status request, validated the proposed setter frames, exercised each primary operation and repeat, and tested delayed acknowledgement, mismatched and duplicate status, malformed or incomplete notifications, missing status, unexpected state, disconnection, refusal without permission, capacity gating and the write fence after failure. They also tested the separate repeat-wake sequence and fresh read-only reconciliation.

The [sanitised bidirectional capture](../tests/unit/fixtures/dx5_ii_control_capture.json) preserves 10 connected sessions, 58 exact outgoing packet bytestrings (46 queries and 12 setters), 384 notification boundaries, 154 decoded messages and the relative times of write intents, transport completions, messages, accepted statuses and confirmations. It includes both stopped wake attempts, the unsuccessful restoration scan, the quiet-endpoint observation and the final recovery. Absolute timestamps, device identifiers, backend details and free-text maintainer confirmations are excluded. Structured physical observations were transcribed from the supervised experiment.

The [recorded capture tests](../tests/unit/test_control_capture.py) independently verify request framing, lengths, checksum and compression, replay notification boundaries through the independent capture decoder, compare expected state changes with the actual responses and physical observations, and audit the recorded approval, write, acknowledgement, status and cleanup ordering. They also replay every recorded session through the production decoder. The private probe self-tests exercise actual write prevention and failure fencing with simulated Bluetooth communication. The production tests audit every application write, including explicit mute requests and status-only monitoring and recovery. Physical control through Home Assistant remains outside this investigation.
