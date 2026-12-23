# Bluetooth operation and control

Use this when: working on discovery, config flow, entities, polling, the connection lifecycle, device control behaviour or user troubleshooting. Technical protocol details are in [protocol.md](protocol.md). Home Assistant 2026.12.2 is the targeted version.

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

The integration creates one device for each configured Bluetooth address. Its entities share status retrieval and have stable identifiers across restarts and reloads. Twelve read-only monitoring entities report status:

| Entity | Recorded example | Interpretation |
| --- | --- | --- |
| Power | On | Binary power state |
| Mute | Off | Binary mute state |
| Volume | -73.5 dB | The reported level, unknown without a known volume step |
| Input | USB | Known input label |
| Output | HPA BAL | Known output label |
| Headphone gain | Low | `headphone_gain`: Low or High |
| Volume step | 0.5 dB | `step`: 0.5 dB or 1 dB |
| Volume memory | Follow output | `volume_memory_mode`: Follow input, Follow output or Disabled |
| Output mode | PRE | `mode`: PRE (adjustable volume) or DAC (fixed level), as observed on the line outputs |
| Sampling rate | 48.0 kHz | `sampling`: the eight measured PCM rates from 44.1 to 384 kHz |
| PEQ maximum boost | 6.5 dB | The most that the active PEQ slot can add at any frequency, see [PEQ slot and filters](#peq-slot-and-filters) |
| Control state | Available | Whether the device can be controlled, and why not, see [control state](#control-state) |

Power and mute interpret 0 as off and 1 as on. Other codes are shown as unknown. Input and output labels use the [verified code mappings](protocol.md#status-interpretation). Unknown codes remain visible in the corresponding diagnostic sensor or its `code` attribute. Raw values have no assigned unit or conversion. Volume step, volume memory and output mode use the read semantics recorded in [additional supervised status observations](control-protocol.md#additional-supervised-status-observations) on firmware V2.63; other codes, missing fields and invalid values are shown as unknown. Sampling rate uses the [measured codes](protocol.md#sampling-codes). It keeps the last rate after playback stops, so it does not show that audio is playing, and it is unknown in standby, without a signal and for DSD or rates above 384 kHz.

### PEQ slot and filters

The full status does not hold the PEQ, so the integration reads it with a second query after connecting and with every regular status read. It does so only while the device is awake and has the [verified firmware](#device-control). The query changes nothing on the device.

- **PEQ slot** shows the active slot, and **PEQ maximum boost** its largest possible boost. The attributes `slot`, `left` and `right` hold the slot number, and for each channel the gain and the ten filters with type, gain, frequency and Q. The recorder does not store `left` and `right`.
- The boost is the slot gain plus the gain of every enabled filter that boosts, plus the overshoot of steep shelf filters, for the louder channel. The filters rarely add up at one frequency, so **the real boost is usually lower**. It does not depend on whether PEQ is on.
- Known filter types are peaking, low shelf and high shelf. With another type the boost is shown as unknown, and the limits cannot include it.
- **PEQ on/off is not part of the reply.** It stays unknown after connecting until the device reports it. The only known way to read it is to send a setting again, and the integration never sends settings by itself.
- The reply also holds your preset names. They are never logged, stored or shown.
- If the device does not answer the query, the slot and boost are unknown until a later query succeeds, and the last known boost still counts for the limits. After three failures in a row the integration stops asking until it is reloaded. Monitoring continues.
- Muting, standby and other changes that do not need the PEQ wait at most two seconds for a query that is not answered. A control that was still waiting for that query is then rejected, because the present boost is unknown.
- A volume, unmute or wake request, and other changes that can make the sound louder, are refused if the slot or its boost differs from what Home Assistant showed at the time of the request. The new slot is then shown, so a second request can rely on it.
- With **Any time, within the volume limits**, a [change that can recall a louder level](#changes-that-can-recall-a-louder-level) unmutes only if the filters of the active slot are certain. If another slot is reported meanwhile, or the filters cannot be read, the device stays muted. If the device has stopped answering the query, the change is rejected before anything is sent.

### Control state

**Control state** says why the control entities are unavailable. It keeps a value while the device cannot be reached, and is unavailable only while monitoring is paused.

| State | Code | Meaning |
| --- | --- | --- |
| Available | `available` | The device can be controlled. A single control can still be unavailable because of its own [rules](#device-control), for example **Volume control** while muted |
| Turned off in the options | `disabled` | **Enable device control** is off |
| No connection | `no_connection` | The last status retrieval failed |
| Waiting for confirmation | `confirming` | A standby, wake or aptX change is not confirmed yet |
| Standby | `standby` | Only **Power control** can be available |
| Unsupported firmware | `unsupported_firmware` | The firmware differs from the [verified one](#device-control) |
| Unsupported setting | `unsupported_setting` | Another setting has a value for which control has not been verified. The `detail` attribute names it |

Two buttons manage communication with the device: **Retrieve status** in fresh mode and **Reconnect** in persistent mode (see [connection lifecycle](#connection-lifecycle-and-polling)).

Every other integer field of the recorded 49-field status has a diagnostic sensor named after the protocol field. These 42 sensors are disabled by default; enable them individually in the entity settings. Of these, 28 have [documented codes](control-protocol.md#setters-for-the-remaining-settings-pr-77) and show the label of the official app, for example **Filter** or **Power trigger**, with the number in the `code` attribute. A code without a label is shown as unknown and remains visible in `code`. The other 14, for example **XMOS version (raw)**, show the integer without interpretation, and the firmware fields are not converted to version strings. A field missing from the device status, or carrying a non-integer value, is shown as unknown. The device name field is not exposed. Four more diagnostic sensors show the numbers behind readable ones: **Volume (raw)**, **Input code (raw)**, **Output code (raw)** and **Headphone gain code (raw)**. They are disabled by default in new installations from v0.5.0 and stay enabled in existing ones. All these sensors are read-only and send no setters.

The preview control entities below change the device. They are unavailable until **Enable device control** is turned on in the integration options, and remain unavailable whenever the current status does not meet the safety requirements in [device control](#device-control).

| Entity | Platform | Action |
| --- | --- | --- |
| Mute control | Switch | On mutes, off unmutes |
| Power control | Switch | On wakes, off enters standby |
| Volume control | Number (dB) | Sets an absolute level from −99 to 0 dB at the active 0.5 or 1 dB step, capped by the configured maximum |
| Input control | Select | Selects a device-enabled input with a verified code |
| Output control | Select | Selects a device-enabled output with a verified code |
| Display mode, Display brightness, Display theme | Select | Set the page, brightness and colour theme of the display |
| VU meter display, VU meter reference level | Select | Set where the VU meter is shown and its reference level |
| Dim screen delay, Dim screen style | Select | Set when and how the display dims |
| PCM filter, Polarity | Select | Set the digital filter and the output polarity |
| Display language, S/PDIF input, Input switching | Select | Set the language, the active S/PDIF input, and automatic or manual input switching |
| Bluetooth audio, USB mode | Select | Set Bluetooth audio to off, on or input only, and USB to UAC 1.0 or 2.0 |
| Power trigger, Trigger output | Select | Set what switches the device on, and what the trigger output follows |
| Remote mute | Select | Set whether mute applies to the device or to each input |
| Knob press function, Knob double press function, Remote button A function, Remote button B function | Select | Assign one of 13 functions |
| Remote control, aptX | Switch | Turn the infrared remote and the aptX codec on or off |
| Headphone gain, Volume step control | Select | Select low or high headphone gain, and 0.5 or 1 dB volume steps |
| Balance | Number (dB) | Sets the channel balance from −9.5 (left) to 9.5 dB (right) in 0.5 dB steps |
| PEQ | Switch | Turns the parametric equaliser on or off |
| PEQ slot | Select | Selects one of the seven stored PEQ slots, EQ1 to EQ7 |
| Crossfeed | Select | Selects off, the C presets or the S presets |
| Crossfeed C preset | Select | Selects C1 or C2 while the C presets are active |
| Crossfeed S preset | Select | Selects S1 to S4 while the S presets are active |
| Volume memory control | Select | Follow input, Follow output or Disabled |
| PEQ memory, Crossfeed memory | Select | Follow input, Follow output or Disabled |
| Line out mode | Select | Preamp (adjustable volume) or DAC (fixed full level) |
| Recall scene C1, Recall scene C2 | Button | Recalls a scene stored on the device |
| Press remote button A, Press remote button B | Button | Runs the function assigned to that button of the remote |
| Enabled input, Enabled output (one for each input and output) | Switch | Enable or disable a choice on the device; disabled by default in Home Assistant |
| PCM filter range, PEQ range, Crossfeed range (one for each choice) | Switch | Include a choice when switching with the knob or the remote; disabled by default in Home Assistant |

Home Assistant lists PEQ, crossfeed, the scenes and the remote buttons with the main controls on the device page, and the other settings under Configuration.

### What dashboards can rely on

A dashboard card finds an entity by device, integration (`topping_ble`) and translation key, because users can rename entity IDs. The translation key is the last part of the unique ID, `<address>_<key>`. The switches of one range are the exception: they share a key, such as `pcm_options_control`, and their `code` attribute tells them apart. A test fixes the list of keys, and none of them is renamed or removed without a release note.

| Entities | Attribute | Meaning |
| --- | --- | --- |
| Switches, selectors, **Volume control** and **Balance** | `pending` | True while the shown value is requested and not confirmed. Not recorded |
| **Volume control** | `effective_maximum_db` | The loudest level that the configured limits accept now, or none without a limit |
| Range switches, and diagnostic sensors with labels | `code` | The number that the device uses |
| **PEQ maximum boost** | `slot`, `left`, `right` | See [PEQ slot and filters](#peq-slot-and-filters) |
| **Control state** | `detail` | The unsupported setting, or none |

- The control entities show a requested value at once. The read-only sensors, for example **Mute**, **Volume** and **Input**, show only what the device reported.
- An unavailable control offers no action, and **Control state** says why.
- The choices of a selector and the range and step of a number can change while it is in use, for example after an output is disabled.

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

In the TOPPING BLE configuration entry options under **Settings > Devices & services**, select **Connection mode**, **Polling interval** or clear **Monitoring enabled**. Existing entries inherit fresh connections, 60-second polling and enabled monitoring. Settings persist across restarts.

| Mode | Monitoring behaviour | Device-page button |
| --- | --- | --- |
| Fresh connection (default) | Establish, subscribe, retrieve, unsubscribe and disconnect for every poll. Schedule the next poll approximately one selected interval after cleanup, with Home Assistant's normal scheduling stagger. | Retrieve status |
| Persistent connection (opt-in) | Establish and subscribe once, obtain a validated full status, then publish verified unsolicited events and periodically reconcile full status on the same connection. | Reconnect |

Persistent mode occupies an active Bluetooth connection slot throughout monitoring. Other BLE devices or TOPPING control applications may contend for connection slots or access to the DAC. The 42-minute direct Windows session and the recorded notifications support this design (see the [persistent BLE investigation](persistent-ble.md)). Persistent monitoring and recovery after a proxy power cycle worked in the [v0.3.0 acceptance sessions](#v030-control-acceptance-pr-53) of up to 30 minutes; longer Home Assistant sessions are unverified.

### Persistent updates and recovery

Validated power, volume, mute, known input and known gain events update monitoring entities immediately. Duplicate values do not produce another publication.

Power changes also schedule full status reconciliation, since associated settings can change without separate notifications. The [standby and wake investigation](persistent-ble.md#standby-and-wake-investigation-pr-15) confirmed power events and successful status retrieval on retained connections throughout standby. Output changes schedule a full status refresh because the output selection can also change volume without a separate notification. While output reconciliation is pending, the previous coherent output/volume pair is retained, including when a volume notification arrives.

PEQ-index events and unrecognised input or gain codes also cause reconciliation. Independent events arriving during a request are retained when a response could otherwise overwrite them, with a follow-up refresh for ambiguous ordering. The full response remains the source for unreported changes.

Refresh triggers are coalesced with a 500 ms debounce and a maximum two-second debounce window, with at least two seconds between a completed request and the next request.

Periodic status reconciliation uses the selected interval after completion and continues independently of ordinary unsolicited events.

Communication and partial assembly deadlines are bounded. The direct Windows experiment measured status response latency around 1-2 seconds. Home Assistant notification delivery and refresh latency depend on the adapter or proxy and require measurement.

A lost, timed-out or invalid session makes monitoring entities unavailable promptly. The last validated snapshot is retained internally. The integration retries with delays of 5, 15, 30, 60, 120 and 300 seconds, capped at 300 seconds until a connection succeeds.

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

## Device control

Enable **Enable device control** in the integration options to activate the preview control entities. Control is disabled by default on new and existing entries. **Mute control** explicitly mutes when turned on and unmutes when turned off. **Power control** represents awake and standby, **Volume control** uses decibels and offers no level louder than the effective configured maximum (or the reported level, when it is louder or the limit is unset), and **Input control** and **Output control** expose the confirmed device-enabled choices.

Every switch, selector and number shows the requested value while a change is running, with the attribute `pending`. If the change fails, it returns to the reported value and the action reports an error. The read-only sensors always show the confirmed state.

The nine display, PCM filter and polarity selectors offer exactly the values and labels of the official app. They need no volume limit, because they do not change the volume setting. They are unavailable in standby. They work while muted, and do not cancel mute. Each change reads the status before and after, and fails if the setting is not confirmed or if volume, mute, gain, input, output or another safety setting changed. The front panel can also change these settings. In persistent mode the display mode and VU reference level follow at once from recorded notifications; the others follow at the next status read at the latest.

Twelve further selectors and two switches cover the device setup: **Display language**, **S/PDIF input**, **Input switching**, **Bluetooth audio**, **USB mode**, **Power trigger**, **Trigger output**, **Remote mute**, the functions of the knob press, the knob double press and the remote buttons A and B, **Remote control** and **aptX**. The same rules and checks apply, except where noted. Some of them affect more than the DX5 II:

- **Power trigger** and **Trigger output** can switch connected equipment on or off.
- **USB mode** interrupts USB audio, and the computer detects the device again.
- Turning **Remote control** off disables the infrared remote until it is turned on again here, in the app or on the device.
- **aptX** restarts the device's Bluetooth. The device accepts the change and then stops answering, so the controls stay unavailable until a new connection confirms it, normally within half a minute. The change is never sent again. If the status does not confirm it, control stays closed for up to 30 seconds after the change, and the switch then shows the reported state.
- **Input switching** cannot be set to Auto Detect while muted, or while volume memory follows the input, or directly after DAC mode, because the device could then change to a louder stored volume by itself.
- A knob function that was chosen on the device can have a code without a known label. The selector then shows unknown, and any listed function can still be selected.

The 35 **range** switches decide which inputs, outputs, PCM filters, PEQ slots and crossfeed presets the device offers. Enable the ones you need in the entity settings. They need PRE mode, and no volume limit:

- The choice in use cannot be disabled, because the device would switch to another one at once. Select another choice first. At least one choice therefore always stays enabled.
- If the PEQ slot in use is unknown, disabling a PEQ range is rejected. Enabling is always possible.
- **Input control** and **Output control** offer only the enabled inputs and outputs.
- The device stores each range as a whole. If it changed on the device since the last status, the request is rejected, so that it cannot undo that change.
- EQ8 to EQ10 can be included in the range, but **PEQ slot** cannot select them, because no such selection has been captured.

**Headphone gain**, **Volume step control** and **Balance** can affect loudness, so they have extra rules. They are unavailable in standby and in fixed DAC mode, and they also work while muted:

- High gain is accepted only when the high-gain limit of every active headphone output is configured and the current volume is within it. The volume setting itself does not change, so the sound becomes louder. Low gain is always accepted. Gain needs an active headphone output.
- Changing the volume step keeps the level in decibels. It takes about two seconds longer than other changes, because the device then sends an extra status that must arrive first. At a half-decibel level such as −90.5 dB the device would report −90 dB after a change to 1 dB steps, so that change is rejected; adjust the volume by 0.5 dB first.
- It is not known whether balance boosts one channel or lowers the other. The balance offset therefore counts as a possible boost in every volume limit check, and the offered maximum volume is lower by the same amount. Any balance change needs the limits of the active outputs.
- With balance off centre, waking while muted and changing the input or output while muted are rejected, because they have not been tested. Changes that can [recall a louder level](#changes-that-can-recall-a-louder-level) are the exception.

**PEQ**, **PEQ slot**, **Crossfeed**, **Crossfeed C preset** and **Crossfeed S preset** change the sound itself, so they have their own rules:

- **A PEQ slot can boost the signal beyond the volume setting.** The [volume limits](#maximum-volume-limits) include the largest possible boost of the active slot. The filters of another slot are read only after it has been selected, so **selecting a slot can make the sound louder than the limit**. The controls then reject every louder change. Turning PEQ off can also make the sound louder, if the slot lowers the level. Lower the volume before changing them for the first time.
- Every change needs the limits of all active outputs, and the current volume must be within them. The controls are unavailable in standby and in fixed DAC mode. They work while muted. Each preset control is available only while Crossfeed is set to its presets.
- PEQ on/off is unknown until the device reports it on the present persistent connection, which it does after a change made here or at the front panel and, for some changes, after an output change. In fresh mode it stays unknown. Changes made while it is unknown are still confirmed by the device's reply. While PEQ is unknown, Home Assistant shows separate on and off buttons (lightning bolts) instead of a toggle.
- Because the current value is not reliable, a PEQ command is always sent, even when the value looks unchanged. A slot change takes about two seconds longer than other changes, because the device then sends the filters of the new slot, which must arrive before the next command.

**PEQ memory** and **Crossfeed memory** decide whether the device keeps a separate PEQ or crossfeed state per input or per output. Changing them can recall another PEQ slot or crossfeed type, so the rules above apply. The volume does not change. The device does not report which PEQ slot it recalled, so the integration reads it again.

Existing read-only sensors retain their identifiers. Setup, reload, restart, pause, recovery and entity restoration send no setters.

The preview requires DX5 II firmware with raw versions 611, 611 and 260, known input/output, gain, volume step, balance, memory, power trigger, trigger output and remote mute codes. All controls except power require awake status. Volume adjustment under mute is rejected because the verified BLE behaviour cancels mute.

PRE volume uses −99 to 0 dB at the active 0.5 or 1 dB step, with exact validation and no rounding toward a louder output.

Fixed DAC line-level operation is supported for the measured USB/OPT and LO BAL/LO ALL configuration, with volume control unavailable. These constraints reflect the supervised [direct BLE and official-app control evidence](control-protocol.md).

### Changes that can recall a louder level

The device stores more than one volume. Some changes recall a stored one, and nothing in the status says beforehand how loud it is. In the tests, one output change went from −90 dB to −12.5 dB. This applies to:

- **Volume memory control** and **Line out mode**
- **Recall scene C1** and **Recall scene C2**
- **Input control** while volume memory follows the input, and **Output control** while it follows the output. With high gain, both count unless volume memory is disabled.
- The first input or output change after DAC mode
- **Press remote button A** or **B**, when its function is Input Select or Output Select

The option **Allow changes that can recall a louder level** decides what happens:

| Choice | Behaviour |
| --- | --- |
| Only while muted (default) | The change is rejected unless the device is muted. It stays muted afterwards, and unmuting is only possible within the volume limits |
| Any time, within the volume limits | The integration mutes the device, makes the change, reads the full status, and unmutes only if the new level is within the limit of every active output. Otherwise the device stays muted, and the error says why |
| Any time, without protection | The command is sent as it is. **The new level is heard at once** |

- The integration never unmutes a device that was muted before the change, or that you mute during it.
- Unless changes are allowed without protection, volume memory cannot follow the input while **Input switching** is on Auto Detect, because the device could then recall a level by itself. A scene that ends in this combination stays muted.
- If a step fails or is interrupted, the device can stay muted. Nothing is repeated. Check the level, then unmute.
- With the middle choice, the limit of the present output must be set, or of the new output for an output change. A scene can select any output, so its limit is checked afterwards.
- If the function of a remote button was changed on the device and Home Assistant does not show it yet, the press is rejected. Try again after the next status.
- **DAC mode** plays at full level on the line outputs. It can be selected only with USB or OPT as input, LO BAL or LO ALL as output, low gain, 0.5 dB steps and disabled volume memory. The first two choices also need 0 dB limits on the line outputs and centred balance. In DAC mode, volume memory, scenes and the remote buttons are unavailable. Returning to **Preamp** recalls the level of that output, which can differ from the level before.
- After **DAC mode**, the next input or output change recalls another level, even with volume memory disabled and even if you changed the volume in between. It therefore follows this option too. Home Assistant only knows this if it saw DAC mode: in persistent mode while connected, in fresh mode if a status was read during it. It forgets it when Home Assistant itself restarts. In other cases, mute the device before the first input or output change after DAC mode.

**Scenes** store most settings, and more than the official app says: also volume memory and the enabled inputs and outputs. The device needs about five seconds to apply a scene and report the result. Scenes can only be recalled here, not saved. Save them on the device or in the app.

**Press remote button A** and **B** follow the rules of the function assigned to the button. A button that switches mute, gain, PEQ or crossfeed needs what those controls need. If the function is unknown, the button is unavailable.

### Maximum volume limits

Enter maximum attenuation settings in dB for each physical output in the integration options. New entries start with a −50 dB limit on every output; existing entries keep their stored limits.

The form shows the stored limits, and clearing a field unsets that limit. An unset limit prevents volume increases, waking and unmuting on that output. Limits apply only to requests from the integration, not to the front panel, the remote or the TOPPING app. Accepted limits range from −99 to 0 dB in half-decibel steps. Separate high-gain headphone limits apply when the reported gain is high.

For combined outputs the strictest applicable limit applies. In 1 dB mode a half-decibel ceiling remains binding, so a −75.5 dB limit permits −76 dB and quieter. A fixed-level DAC operation requires explicit 0 dB limits for all affected physical line outputs.

A limit is required for wake, unmute, routing and volume increases; a quieting adjustment can be made without a complete set of limits if it respects every configured limit on the active outputs. With a configured limit, a volume setter must request a value at or below it, even if the device currently exceeds it. Mute-on and standby remain possible in the verified configuration.

The limits also include what the volume setting does not show: the balance offset, and the largest possible boost of the active [PEQ slot](#peq-slot-and-filters). PEQ counts as on while on/off is unknown. With a boost of 6 dB and a limit of −50 dB, the loudest accepted volume is −56 dB. The integration can therefore reject a change that an earlier version accepted. Changes that end the present boost are not held back by it: turning PEQ off, and selecting or recalling another slot. An unknown boost counts as none. In fixed DAC mode the boost does not count, because that mode already needs 0 dB limits.

The volume entity reports its effective maximum as an attribute. Limits are enforced on integration actions, including automations. They do not change the device automatically or constrain another controller or the physical knob.

Volume memory following an output or input can restore a different volume and headphone gain. Input changes with Follow Input, output changes with Follow Output, and high-gain routing without disabled volume memory therefore follow the option for [changes that can recall a louder level](#changes-that-can-recall-a-louder-level). Disabled memory permits both directions in PRE mode, subject to the live safety settings, enabled choices and applicable caps.

Output changes require configured limits on both the present and destination physical outputs. While muted, a change that recalls no other level needs low gain, 0.5 dB steps, centred balance and PRE mode. Mute was observed to hold for every input and output in this configuration, with each volume memory setting.

Waking the device from muted standby also unmutes it (see [control protocol](control-protocol.md#home-assistant-acceptance-observations-pr-53)). Wake while muted is therefore accepted only when the stored volume is within the configured limits, and completes only when full status reports the device awake and unmuted. It is rejected for fixed DAC output, high gain and balance off centre, where it is unverified.

The fixed DAC operations additionally require disabled memory, low gain and the 0.5 dB setting as measured.

Unexpected volume, step or gain changes in the acknowledgement or full status invalidate the connection for read-only recovery. Apart from the temporary mute of the option above, no change introduces an automatic mute, unmute, gain or volume adjustment.

### Command execution and recovery

An unsent control request expires 10 seconds after admission. In fresh mode this includes opening the connection and the first status read, so a slow connection can expire a request before anything is written. The request then reports an error, the status just read is published and the setting is unchanged. In persistent mode, a clean session whose last complete status retrieval remains within its monotonic freshness bound (`interval + 12 s`) can send both mute-on and unmute promptly (still enforcing the active output's volume limit on unmute) and publish the result on a matching acknowledgement, followed by a debounced background status reconciliation.

Dirty or expired baselines and an unmute following an unconfirmed mute require a full status read before sending.

A change that can recall a louder level reads the full status before the first command, after the temporary mute, and after the change. The sequence has 30 seconds, and the controls are busy until it ends.

Volume, routing, power and the display, filter and polarity settings obtain full current status for safety before sending, and reject a prepared safety snapshot older than two seconds at transmission.

Fresh mode opens one temporary connection and reads full status before and after each changed setter; mute publishes the acknowledged change immediately while that same connection confirms full status, and a pre-write rejection publishes the freshly read status without disconnecting monitoring. Power may need repeated read-only queries for up to 15 seconds after acknowledgement to confirm a deferred transition.

Rapid absolute volume requests coalesce for 150 ms, retaining at most one submitted request and the newest unsent request. A pending volume request can reuse the preceding confirmed full status for up to 500 ms on the same clean persistent session.

A newer invalid request reaching the integration invalidates earlier unsent volume requests. In fresh mode, the connection already being opened for a volume request carries the newest requested value. A volume request replaced by a newer volume request before its setter was written finishes without an error, and the newest request reports the outcome. Invalidation for any other reason is reported as an error.

Conflicting requests, external changes, invalidated sessions, option changes and lifecycle interruption discard pending volume. The deadline and authorisation are checked immediately before handing a setter to the Bluetooth backend.

While a control is running, another request is handled as follows:

- **The same setting:** the newest value waits, and replaces an earlier value that was still waiting. The replaced request ends without an error. If the running request already sets that value, nothing more is sent, and both report the same result.
- **Mute:** waits for the running control, goes before every other waiting request, and replaces a waiting unmute. A temporary mute from a [change that can recall a louder level](#changes-that-can-recall-a-louder-level) then stays on.
- **Everything else**, including repeated scenes and remote buttons, is rejected with an error.

A request waits for at most 30 seconds. It is checked against the status at the time when it is sent. A request that can make the sound louder is rejected if anything relevant changed on the device since the request was made. Nothing is sent if the connection was lost, the options changed or the integration was unloaded while it waited.

If a control request fails or is cancelled in fresh mode and leaves the entities unavailable, the integration reads the status once, 5 seconds later, instead of waiting for the next poll. This recovery read sends no setter and never repeats the failed request.

Uncertain submitted writes invalidate the session. A backend may complete a previously submitted write after cancellation; the existing cleanup fence prevents replacement communication until that operation settles.

A deferred power or aptX command remains fenced across entry reload within the Home Assistant process until fresh full status confirms the requested setting and unchanged safety settings, or until a full status read is taken more than 30 seconds after the command was submitted. The 30-second window is a design bound (twice the 15-second transition wait), not a measured device limit; a wake completing later than this is unverified.

After the window, every further command validates against that fresh status and the configured limits. Until then, keep equipment isolated and reconcile the physical settings before attempting further control. Restarting Home Assistant alone cannot establish that an operation submitted to the device completed. Commands are never automatically retransmitted.

Follow the [supervised mute acceptance procedure](installation.md#mute-control-acceptance-test-preview) before using this preview with physical hardware.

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
| Cleanup remains unresolved | Check adapter or proxy connectivity. The integration retries cleanup with bounded backoff, including while paused or unloaded, and blocks further connections until resolved. |

## Diagnostic logging

Before confirming the device or activating an existing entry, enable debug logging for TOPPING BLE. Merge the following into the existing `logger` configuration in `configuration.yaml` and restart Home Assistant as needed. Keep existing entries disabled until physical isolation is complete.

```yaml
logger:
    logs:
        custom_components.topping_ble: debug
```

For runtime logging, use **Developer tools > Actions**, select `logger.set_level` and set `custom_components.topping_ble` to `debug`. For a test involving restart, use the YAML configuration to retain the level across startup. Read Home Assistant Core logs under **Settings > System > Logs**. Restore the previous level after the test. See the [logger documentation](https://www.home-assistant.io/integrations/logger/).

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

Successful normal transactions and persistent status validation produce debug messages. Persistent failures record the sanitised reason and retry delay. Unresolved cleanup generates a warning once per retained transaction.

Integration messages exclude device addresses, names, private backend exception text and raw payloads. Keep logging scoped to the integration. Broader Home Assistant, Bluetooth and dependency logs may contain private identifiers or payloads. Review and sanitise all excerpts before sharing, and keep original material in ignored local directories. See [the contribution and hardware safety guidance](../CONTRIBUTING.md) before physical verification.

### Diagnostics download

To collect a configuration-entry snapshot without enabling debug logging, open **Settings > Devices & services > TOPPING BLE**, open the entry menu and select **Download diagnostics**. Downloading diagnostics reads only in-memory entry, coordinator and last validated status state; it opens no Bluetooth connection, sends no status request or control command, and does not wait on in-flight transactions.

The integration data section redacts the Bluetooth address, `device_name`, configuration entry title and unique ID, and excludes raw BLE payloads, backend exception text and adapter or proxy identifiers. Firmware version fields and status setting codes are included as raw protocol values without additional interpretation, or `status` is `null` when no validated status has been received yet. Home Assistant wraps this section with general system, custom-component and integration-manifest metadata; review the downloaded JSON file before sharing it.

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

The exact tested commit and active Bluetooth connection route remain unconfirmed. See [the recorded transaction measurements](protocol.md#home-assistant-transaction-evidence). PR 11 did not include the configurable polling intervals, pausing, the output entity, persistent mode or the manual buttons. The PR 53 sessions below covered part of persistent mode, the output entity with HPA BAL and LO BAL, and **Retrieve status** as recovery in fresh mode. The [Windows bridge session](#windows-bridge-session-pr-75) covered the polling intervals, pausing, **Reconnect** and changes made on the device itself.

#### v0.3.0 control acceptance (PR 53)

On 21 December 2026 the maintainer supervised and performed the [acceptance procedure](installation.md#mute-control-acceptance-test-preview) for revision `78f484ddff63f27351d918dbb303a86b92b25133`, installed through HACS, in two sessions of about 15 and 30 minutes. Environment as above (Home Assistant Core 2026.12.2, Supervisor 2026.12.4, ESPHome 2026.12.1); the maintainer reported an ESP32 ESPHome Bluetooth proxy route, not independently confirmed. All outputs and triggers were disconnected and competing controllers closed. Results are the maintainer's observations of the display, the entities and the debug logs.

| Area | Fresh | Persistent |
| --- | --- | --- |
| Monitoring with control disabled | Pass | Pass |
| Mute on, off and repeated requests | Pass | Pass |
| Volume steps, configured and reduced maximums, rejection above the maximum | Pass | Pass |
| Volume unavailable while muted | Pass | Pass |
| Power off, retained settings, wake after 65 s | Pass | Pass (wake starts after about 2 s, status after about 5 s) |
| Wake while muted | Rejected as designed | Not repeated |
| Wake within about 25 s of an integration power-off | Not tested | **Defect:** `state_mismatch`, read-only recovery in about 1 s |
| 1 dB step and misaligned request rejection | Pass | Not repeated |
| Input USB/OPT, output HPA BAL/LO BAL, unset-limit rejection | Pass | Pass |
| Muted routing in all four directions | Pass | Not repeated |
| Follow Input and Follow Output rejections | Not repeated | Pass |
| Fixed DAC: volume unavailable, LO ALL and wake gated by 0 dB limits | Not tested | Pass (one wake hit the defect above) |
| Rapid volume changes | **Defect:** error popups; entities once became unavailable until Retrieve status | **Defect:** error popups; the final value applied |
| ESPHome proxy power-cycle | Not tested | Pass; an unresolved disconnect stayed fenced until released, then monitoring resumed |

Control latency was about 0.3–0.5 s to the device, with about 1 s (persistent) and 3–5 s (fresh) until Home Assistant showed the confirmed state, which the maintainer judged acceptable.

No unrequested change to volume, mute, gain, input or output was observed; level changes on volume-memory and DAC-to-PRE transitions were device restorations of stored levels.

A Developer tools action on the unavailable Volume entity showed no error because Home Assistant drops unavailable entities from entity actions.

The defects fail safely. PR 55 (v0.3.1) fixes clearing a limit in the options form (the previous value was restored), adds −50 dB default limits for new entries, shows the pending volume target, caps the slider at the active limit and removes the error popups for superseded volume requests. The [Windows bridge session](#windows-bridge-session-pr-75) retested these fixes, except the default limits of new entries, and resolved the wake defect, the fresh-mode unavailability and wake while muted ([issue 56](https://github.com/RoniSeppala/ha-topping-ble/issues/56)).

#### Windows bridge session (PR 75)

On 22 December 2026 the maintainer supervised a session with Home Assistant Core 2026.12.2 on Linux. A private test component forwarded its Bluetooth calls to a Windows adapter and allowed only the commands of the current step. The device reported raw firmware versions 611, 611 and 260. All outputs and triggers were disconnected and the volume stayed at −90 dB or quieter. These results do not verify the local-adapter or ESPHome proxy route, or real advertisement expiry.

The monitoring checks and diagnosis used revision `4133e2e`. The fixes were then retested with revision `6ec23ad`.

| Area | Result |
| --- | --- |
| Fresh polling at 15, 30 and 60 s | Pass: 3, 3 and 10 cycles, one status request each, every connection released |
| Pause while idle and during a request, resume, reload, restart while paused | Pass: no requests while paused |
| **Retrieve status** and **Reconnect** | Pass, including Reconnect during a request and during the retry delay |
| System polling disabled | Pass in both modes: no periodic requests |
| Persistent session | Pass: one connection for 46 minutes, then a clean disconnect |
| Lost connection | Pass: monitoring recovered after about 10 s. A connection lost during a mute request reported an error, recovered by reading and did not resend the command |
| Front-panel volume, mute, input, gain, standby and wake | Pass: entities and events agreed, confirmed by the next full status |
| Entry removal | Pass: connection released, no further requests |
| Volume limits and pending target | Pass: the range stops at the limit, louder and unlimited increases are rejected without a write, clearing a limit unsets it |
| Wake 2 and 10 s after power-off, persistent | Failed before the fix, passed after it |
| Wake while muted | Pass after the fix in both modes: awake and unmuted at the stored volume |
| Rapid volume changes | Persistent passed before the fixes. Fresh failed in one of three bursts before the fix and passed three of three after it, with one connection and one volume write each |
| Failed fresh-mode write | Before the fix, entities were still unavailable 25 s later. After it, one status read restored them within about 16 s |

One fresh-mode volume request expired because its connection took 8.2 s to open. Nothing was written and monitoring stayed available. This is a known limitation of fresh mode with a slow connection.

The final full status matched the initial status in all 49 fields.

#### Control acceptance session (PR 87)

On 22 December 2026 the maintainer supervised a second session with the same bridge, Home Assistant version and device firmware. Volume Memory was Disabled, all outputs and triggers were disconnected, and the volume stayed at −90 dB or quieter. It used revision `f35fc1d` of `main`; the fix and the crossfeed preset controls were then tested with revision `795f141`. The same limits on what a bridge verifies apply.

| Area | Fresh | Persistent |
| --- | --- | --- |
| Nine display, PCM filter and polarity selectors: another value and back | Pass | Pass |
| Headphone gain high and low, with HPA BAL and with HPA ALL | Pass | Pass |
| Volume step 1 dB and back; refused at −90.5 dB | Pass | Pass |
| Balance 0.5, −0.5 and 0 dB; the offered maximum follows the offset | Pass | Pass |
| PEQ off and on, slot EQ2 and EQ1 | **Failed**, passed after the fix | Pass |
| Crossfeed off, C and S presets; C1, C2, S1 and S2; S preset under mute | Pass | Pass |
| Gain, PEQ, slot, crossfeed and balance without their limit | Refused, nothing sent | Refused, nothing sent |
| Repeated values that the status confirms | Nothing sent | Nothing sent |
| Mute, a display change while muted, volume, USB/OPT, HPA BAL/LO BAL, standby and wake | Pass | Pass |
| Mute directly after an output change | Pass | Pass |
| Reload | No setter sent | No setter sent |

- **Defect found and fixed**: in fresh mode, a command sent right after a PEQ slot change failed before it was written. The device sends a long message about 1.5 s after the change, the integration disconnected during it, and the rest arrived on the next connection. The integration now waits for that message, also after a volume step change. Six slot changes and four step changes in a row then passed in each mode.
- **Front panel, persistent mode**: PEQ on/off, PEQ slot, balance, crossfeed and gain changes were all reported, and the entities matched the device afterwards.
- Two fresh-mode requests expired because opening the connection took too long. Nothing was sent, and repeating the request worked.

All 49 status fields matched the initial status at the end, except the sampling code, which was not compared. PEQ was on with slot EQ1, as before.

#### Status field comparison (PR 96)

On 22 December 2026 the full status was compared with the settings pages of the official app, and every value that the app shows matched. The maintainer also checked the device's own menus and reported that everything seemed to match. The menus are arranged differently, so that check was approximate and not made field by field, and the input switching mode was not found there. Eight settings were then changed at the front panel, and the device reported each one ([details](control-protocol.md#remaining-settings-pr-96)). This session used a direct Windows connection, not Home Assistant.

#### ESPHome proxy session (v0.4.0)

On 22 December 2026 the maintainer checked revision `b8c9398` of `main` in their own Home Assistant, with an ESPHome 2026.12.2 Bluetooth proxy as its only Bluetooth adapter. All results are maintainer observations. All outputs and triggers were disconnected and the volume was −90 dB or quieter.

| Area, persistent mode with 60-second polling | Result |
| --- | --- |
| Power, mute, input, output and volume entities compared with the display | Pass |
| Mute on and off | Pass |
| Volume −90.5 dB and back to −90 dB | Pass |
| Display brightness changed and restored | Pass |
| 45 minutes without interaction | Pass: the power entity was never unavailable, and the device settings were unchanged |

The other controls, fresh mode and recovery after a lost connection were not repeated through the proxy. Selecting a previous value again very quickly was sometimes ignored; see the known limitation under [command execution](#command-execution-and-recovery). PR 89 later changed only the options dialog and the grouping of entities.

#### v0.5.0 acceptance session (PR 109)

On 23 December 2026 the maintainer supervised a third session with the same bridge and device firmware. All outputs and triggers were disconnected, so louder levels were recalled without anything connected. The baseline was USB, HPA BAL, PRE, low gain, 0.5 dB steps, −90 dB and volume memory Disabled. It started with revision `8807ef2`; the fixes were then tested with revisions `a2f7f01`, `c7447d3` and `1a9c5bd`. The same limits on what a bridge verifies apply.

| Area | Fresh | Persistent |
| --- | --- | --- |
| Every device setup selector and switch: another value and back, under mute except **Input switching** and **Remote mute** | Pass | Pass |
| One choice of each range off and on; the choice in use | Pass | Pass; refused, nothing sent |
| USB mode, then another control | Pass | **Failed**, passed after the fix |
| aptX off and on; controls available again after 23 to 26 s | Pass | Pass |
| PEQ and crossfeed memory, all settings | Pass | Pass |
| PEQ slots EQ1 to EQ7: boost, filters and offered maximum | Pass | Pass |
| Remote button A with mute and brightness; with PEQ | Pass | Pass; **slot not updated**, passed after the fix |
| Loud changes, only while muted: volume memory, both scenes | Pass | Pass; refused while unmuted, nothing sent |
| Loud changes within the limits: level above the limit | Pass | Pass: muted first, then left muted with an error |
| Loud changes within the limits: level below the limit | Pass | Pass: muted, changed and unmuted |
| Loud changes at any time | Pass | Pass: one command |
| DAC mode on LO BAL and back, then an output change | Pass | **Unexpected level**, passed after the fix |
| Quick re-selection, and mute during other changes | Pass | Pass |
| Standby and wake | **Wake expired** in 3 of 4 first tries; the second try passed | Pass |
| Volume, and reload without a setter | Pass | Pass |
| Basic controls, standby and wake with **Power trigger** 12V, **Trigger output** Follow Line Out and **Remote mute** Input-based | Not run | Pass |
| Crossfeed C preset under mute; wake from muted standby with input-based mute (revision `1a9c5bd`) | Not run | Pass; the wake unmuted at the stored −90 dB |
| Changes at the front panel while muted: language, volume memory, output, line out mode DAC and back | Not run | Pass: followed, nothing sent |
| Unmuted output change after the DAC visit at the front panel | Not run | Pass: refused, nothing sent |

- **Defects found and fixed**
    - After a quick reconnection, the device first sent the rest of an earlier reply, and the connection was closed. This rest is now skipped.
    - After a USB mode change, repeated sampling reports blocked the next controls for some seconds.
    - A remote button with the PEQ function selects the next slot. The old slot stayed in place, and with it the old boost in the volume limits.
    - The first input or output change after DAC mode recalled another level although volume memory was disabled. It now follows the option for loud changes.
- **Mute held** in every direct test: all four inputs and seven outputs with each volume memory setting, both input switching modes, and all recalls with input-based mute. It also held during the changes at the front panel, including the fixed 0 dB of DAC mode. The rules that refused these changes were removed.
- **Direct tests of the remote buttons**: all 13 functions with button A under mute, and brightness and mute with button B.
- **Known limitation, fresh mode**: after standby, the first new connection often took a little more than 10 seconds with this bridge, so the wake request expired before anything was sent. Repeating it worked. Other connections took 0.1 to 4 s. One unmute expired for the same reason. Persistent mode is not affected, because it stays connected.

#### ESPHome proxy session (v0.5.0)

On 23 December 2026 the maintainer checked revision `2fd12cc` of `main` in their own Home Assistant, with an ESPHome 2026.12.2 Bluetooth proxy as its only Bluetooth adapter. All results are maintainer observations. All outputs and triggers were disconnected and the baseline was the one of the session above.

| Area, persistent mode | Result |
| --- | --- |
| Control state, and entities compared with the display | Pass |
| PEQ slot and maximum boost shown | Pass |
| Mute on and off; volume −90.5 dB and back to −90 dB | Pass |
| Display language changed and restored | Pass |
| Volume memory changed to Follow output while unmuted | Pass: refused |
| The same while muted, then back to Disabled | Pass: recalled −55 dB, stayed muted, then returned to −90 dB |
| Power off and on | Pass |
| 15 minutes without interaction | Pass: the entities stayed available, and the device settings were unchanged |

The other new controls, fresh mode and recovery after a lost connection were not repeated through the proxy. PR 113 later added two read-only sensors and moved four raw sensors to the diagnostic section, without changing what is sent.
