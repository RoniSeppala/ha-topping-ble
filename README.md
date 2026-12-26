<h1><img src="docs/images/banner.svg" alt="TOPPING Control for Home Assistant" width="830"></h1>

Monitor and control TOPPING audio devices from Home Assistant, locally over Bluetooth Low Energy. No cloud and no TOPPING account.

The first supported device is the **DX5 II** DAC and headphone amplifier. The goal is an integration for TOPPING devices in general, so other models can follow.

The integration and its cards speak every language of Home Assistant. This page is only in English, but your browser can translate it.

Nine dashboard cards are included, and they follow your theme. **[See each card in a light and a dark theme](docs/cards.md).**

<img src="docs/images/card-dark-wide.png" alt="The wide card with a volume dial, the PEQ with its curve, the input level and the buttons A, B, C1 and C2" width="830">

<table>
<tr>
<td valign="top">
<img src="docs/images/card-dark-small.png" alt="The small card with power, volume, mute, input and output" width="265"><br><br>
<img src="docs/images/card-dark-dial.png" alt="The dial card with a large volume dial, input and output" width="265"><br><br>
<img src="docs/images/card-dark-level.png" alt="The input level card with the level and the spectrum of the signal" width="265"><br><br>
<img src="docs/images/card-dark-buttons.png" alt="The buttons card with the buttons A, B, C1 and C2" width="265">
</td>
<td valign="top">
<img src="docs/images/card-dark-medium.png" alt="The medium card with a button for each input and output, and the PEQ with its curve, high gain and crossfeed" width="265"><br><br>
<img src="docs/images/card-dark-peq.png" alt="The PEQ card with a large curve and the filters" width="265">
</td>
<td valign="top">
<img src="docs/images/card-dark-large.png" alt="The large card with a volume dial, sound settings and the buttons of the remote control" width="265"><br><br>
<img src="docs/images/card-dark-settings.png" alt="The settings card with the tabs Input, Output, Display and Advanced" width="265">
</td>
</tr>
</table>

[![Latest release](https://img.shields.io/github/v/release/RoniSeppala/ha-topping-control?label=release)](https://github.com/RoniSeppala/ha-topping-control/releases)

> [!NOTE]
> This has been tested with one DX5 II, with firmware **V2.63**. v1.0.0 is a pre-release for now. Until it becomes a regular release, names of entities, options and cards can still change, and the release notes say when they do.

## Features

- **See the state of your DAC**: power, volume in dB, mute, input, output, headphone gain, sampling rate and more.
- **Control it**: power, mute, volume, inputs and outputs, PEQ on/off, slots and filters, crossfeed, headphone gain, balance, PCM filter, display, scenes and most device settings.
- **Dashboard cards**: nine to choose from, from a small card to a control panel for a whole page, set up without YAML.
- **Volume limits**: a maximum for each output, and for the boost of a PEQ change, when the change is made from Home Assistant.
- **Follows the device**: changes made with the knob or the remote appear in Home Assistant, in the persistent connection mode usually at once.
- **In your language**: the integration and the cards have texts in all 65 languages of Home Assistant. They are machine translated, so please [tell us about mistakes](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=translation.yml).
- **Safe by default**: control is off until you turn it on, and starting or reconnecting never changes a setting.

## What you need

- A **TOPPING DX5 II**. Supporting other TOPPING models is the goal, but we have no other model to test with, so none is supported yet. If you own one that connects to the TOPPING Home app over Bluetooth, please [tell us](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=device.yml).
- **Firmware V2.63** to control the device, because this is the only version we could test. With other versions the integration should still show the state of the device, but it keeps control turned off as a precaution. Whether control would work with them is not known. If you have another version, please [tell us](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=device.yml).
- **Home Assistant 2026.12.2** or newer.
- One of these Bluetooth connections, close to the DAC. See [what has been tested](docs/verification.md).
    - An **[ESPHome Bluetooth proxy](https://esphome.io/components/bluetooth_proxy/)** with active connections. This is the recommended connection, because it has been tested the most.
    - A **Bluetooth adapter connected directly to Home Assistant** on Linux. This is new in v0.8.0 and has had little testing. Read [the note about it](#with-a-direct-bluetooth-adapter) first.

<!-- ha-marketplace:exclude-start -->

## Installation

**Do you use TOPPING BLE?** That is the old name of this integration. [Move to the new one](docs/usage.md#move-from-topping-ble) before you set it up here.

### With the Marketplace

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=RoniSeppala&repository=ha-topping-control&category=integration)

1. Select the button above. Or open **Settings > Marketplace** in Home Assistant, select **Add from link** and enter `https://github.com/RoniSeppala/ha-topping-control`.
    - On your first visit, the Marketplace shows a warning about community software that you have to accept.
    - If Home Assistant asks you to connect a GitHub account, do that first and then repeat this step.
2. Install TOPPING Control and restart Home Assistant when it asks you to.

The Marketplace is part of Home Assistant since version 2026.11 and replaces HACS.

<details>
<summary><strong>Without the Marketplace</strong></summary>

1. Download the source code (zip) of the newest version from [Releases](https://github.com/RoniSeppala/ha-topping-control/releases).
2. Copy the folder `custom_components/topping_control` from it into the `custom_components` folder of your Home Assistant configuration. Create that folder if it does not exist.
3. Restart Home Assistant.

You then have to repeat these steps for every update.

</details>

<!-- ha-marketplace:exclude-end -->

## Setup

1. Turn the DX5 II on and **close the TOPPING app** on your phone. The app and Home Assistant can block each other's connection.
2. Open **Settings > Devices & services**. The DX5 II should appear as discovered. If it does not, select **Add integration** and search for **TOPPING Control**, or use this button:

    [![Open your Home Assistant instance and start setting up TOPPING Control.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=topping_control)

3. Confirm the device. Home Assistant now shows its state, and cannot change anything yet. It stays connected, so the TOPPING app may not be able to connect. The connection mode in step 6 changes that.

To control the device, open the options of the TOPPING Control entry:

4. **Set the maximum volume** of the outputs you use. The limits start at −50 dB. Read [Before you turn the volume up](#before-you-turn-the-volume-up) first.
5. Turn on **Device control**.
6. Keep or change the **Connection mode**:
    - **Persistent connection** (default) reacts fastest and is the better choice for control. It always uses one connection of your proxy, and the TOPPING app may not be able to connect.
    - **Fresh connection** connects only for a moment at a time. Changes take a few seconds, and changes made on the device appear with a delay of up to a minute.

All options are described in the [reference](docs/usage.md#options).

### With a direct Bluetooth adapter

The steps are the same with a Bluetooth adapter in or on the computer that runs Home Assistant. If Home Assistant runs in a container, first give the container the permissions `NET_ADMIN` and `NET_RAW`, as in the [instructions for Bluetooth](https://www.home-assistant.io/integrations/bluetooth/).

> [!NOTE]
> **Tried a direct adapter? Please [fill in this short form](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=direct-adapter.yml), whether it worked or not.** We could test only one adapter, for a short time and not with Home Assistant OS, so your report shows others what works.

If it does not work for you, use an ESPHome Bluetooth proxy. [More about direct adapters](docs/usage.md#direct-bluetooth-adapter).

## Before you turn the volume up

- **The limits apply only to Home Assistant.** The knob, the remote and the TOPPING app can still go louder.
- **Find your level first.** Turn the volume down, play music and note the loudest level you want for each output. Use that as the limit. Headphone outputs have a separate limit for high gain, which is louder at the same volume setting, so find that level separately.
- **PEQ can make the sound louder than the limit suggests.** A limit applies to the volume on the display of the DAC. What a PEQ slot adds to that does not count. The sensor **PEQ maximum boost** shows how much that can be for the active slot. Lower the volume before you try a slot for the first time.
- **Some changes recall a stored volume.** Scenes, volume memory, line out mode, and some input and output changes can jump to a much louder level. By default, Home Assistant allows them only while the device is muted. [How this works](docs/usage.md#changes-that-can-recall-a-louder-level).

## Dashboard card

The cards come with the integration, so there is nothing else to install. They use the colours of your Home Assistant theme. Choose the one that fits your dashboard ([pictures of each card](docs/cards.md)):

- **TOPPING Control small**: power, volume, mute, input and output in little space.
- **TOPPING Control dial**: the same with a large volume dial.
- **TOPPING Control medium**: also the PEQ with its curve, high gain and crossfeed.
- **TOPPING Control large**: everything for listening in one column, with a volume dial, sound settings, and the buttons A, B, C1 and C2 of the remote control.
- **TOPPING Control wide**: a control panel for a wide section or a whole page, with the PEQ curve and the input level.

These extra cards have one purpose each, and go next to one of the cards above:

- **TOPPING Control PEQ**: shows and changes the PEQ filters, and adds, imports, renames and exports PEQ profiles.
- **TOPPING Control input level**: the level and the spectrum of the signal at the input.
- **TOPPING Control settings**: the other settings of the device in four tabs, for example the display, the balance and the remote control.
- **TOPPING Control buttons**: the buttons A, B, C1 and C2.

If a card shows "Custom element doesn't exist" after an update to v1.0.0, it has [another name now](docs/usage.md#cards-from-before-v100).

**Add a card to a dashboard:**

1. Open the dashboard and select the **pencil** in the top right corner.
2. Select the **plus** where you want the card.
3. Open the **By card** tab and search for **TOPPING**. The previews show your DAC with its present values. Select a card.
4. The next window has the settings of the card. Your DX5 II is already selected. **Name** is optional and changes the title. The medium, large, wide and PEQ cards can also show your own names for the PEQ slots.
5. Select **Save**, then **Done** in the top right corner.

**Good to know:**

- **While the DAC is muted**, the card shows "Muted" in large text and the volume in small text. Unmute it to change the volume.
- **Volume** changes when you let go of the slider, not while you drag it. A tap on the slider goes straight to that level, but never above your limit. The dial of the dial, large and wide cards turns only by its handle.
- **A PEQ change** is not sent if it could make the sound louder than your option **Maximum PEQ boost** permits.
- **A new or imported PEQ profile** is selected by the device at once, and can be louder. Lower the volume first.
- **A pulsing value** means that the device has not confirmed the change yet.
- **If something cannot be controlled**, the card says why, for example because the DAC is in standby.

If a card is missing after an installation or update, reload the page. In the Home Assistant app, close the app and open it again. More in the [reference](docs/usage.md#dashboard-card).

## Entities

| Group | Entities |
| --- | --- |
| Status | Power, Mute, Volume, Input, Output, Headphone gain, Volume step, Volume memory, Output mode, Enabled inputs, outputs, PCM filters, PEQ slots and crossfeed presets, Sampling rate, PEQ maximum boost, Control state |
| Main controls | Power, mute and volume; input and output; PEQ and its slot; crossfeed and its presets; scenes C1 and C2; remote buttons A and B |
| Settings | Headphone gain, balance, volume step, memory, line out mode, display, VU meter, PCM filter, polarity, Bluetooth audio, aptX, USB mode, triggers, knob and remote functions |
| Disabled by default | Switches for the inputs, outputs and presets that the device offers, and 46 diagnostic sensors |

If controls are unavailable, the **Control state** entity says why. The [reference](docs/usage.md#entities) describes every entity and its rules.

### Automation examples

Turn the DAC on together with the TV:

```yaml
alias: Turn on the DAC with the TV
triggers:
    - trigger: state
      entity_id: media_player.living_room_tv
      from: "off"
      not_to:
          - unavailable
          - unknown
actions:
    - action: switch.turn_on
      target:
          entity_id: switch.topping_dx5_ii_power_control
```

Lower the volume in the evening if it is louder than −60 dB:

```yaml
alias: Lower the DAC volume in the evening
triggers:
    - trigger: time
      at: "22:30:00"
conditions:
    - condition: numeric_state
      entity_id: sensor.topping_dx5_ii_volume
      above: -60
actions:
    - action: number.set_value
      target:
          entity_id: number.topping_dx5_ii_volume_control
      data:
          value: -60
```

Your entity IDs can differ. Nothing happens if a control is unavailable, for example the volume while the DAC is muted.

## Known limitations

- Only the DX5 II is supported so far, and control is available only with the tested firmware, V2.63.
- A Bluetooth adapter connected directly to Home Assistant is new and was tested with only one adapter. A Home Assistant update could stop it from working. [Details](docs/usage.md#direct-bluetooth-adapter).
- Some features were tested only in a test installation or a simulation. [This list](docs/untested.md) names them.
- After the DAC was without power, it does not answer Home Assistant until the TOPPING app has connected to it once. Standby is not affected.
- Volume cannot be changed while the device is muted, because the device would unmute itself.
- The device does not tell whether PEQ is on when Home Assistant connects. The PEQ switch is unknown until it changes, and always in fresh connection mode.
- PEQ filters can be changed only in the active slot. Deleting PEQ profiles needs the TOPPING app.
- Scenes can be recalled, but not saved. Use the TOPPING app or the device for that.
- In fresh connection mode, a slow connection can make a change fail. Nothing is sent then, and you can try again.
- The integration and the cards support all languages of Home Assistant, but the texts are machine translated and were not checked by native speakers. If you find a mistake, please [fill in this short form](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=translation.yml) or [correct it yourself](docs/translations.md#correct-a-text).

## Troubleshooting

- **The device is not found, or setup fails:** close the TOPPING app, check that the DX5 II is on, and check that your proxy is online, close to the DAC and allows active connections.
- **It does not work with a direct Bluetooth adapter:** check the [permissions](#with-a-direct-bluetooth-adapter) if Home Assistant runs in a container. Then please [send a report](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=direct-adapter.yml). An ESPHome proxy is the alternative.
- **The DAC does not answer after it was without power:** connect to it once with the TOPPING app, close the app and try again. [More about this](docs/usage.md#after-the-dac-was-without-power).
- **Controls are unavailable:** look at **Control state**. Often **Device control** is off, or the DAC is in standby.
- **The volume does not go as high as you want:** check the limit of the active output, and whether the balance is off centre.
- **You want to use the TOPPING app:** turn off **Monitoring enabled** in the options while you use it.

More help is in the [troubleshooting reference](docs/usage.md#troubleshooting).

## Updating and removing

The Marketplace shows updates like any other Home Assistant update. Read the release notes, install the update and restart Home Assistant when it asks you to. Your settings and entities stay. To go back, choose **Install another version** in the menu of TOPPING Control.

To remove the integration, delete the TOPPING Control entry in **Settings > Devices & services**. Then uninstall it in the Marketplace and restart Home Assistant.

## Getting help and contributing

- [Report a bug or request a feature](https://github.com/RoniSeppala/ha-topping-control/issues/new/choose). Please attach the [diagnostics download](docs/usage.md#diagnostics-download).
- [Tell us how a direct Bluetooth adapter works for you](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=direct-adapter.yml), also if everything is fine.
- [Report a mistake in a language](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=translation.yml), also in English.
- See [what comes next](https://github.com/RoniSeppala/ha-topping-control/milestones) and the [plan behind it](docs/roadmap.md).
- To help with code, tests or documentation, start with [CONTRIBUTING.md](CONTRIBUTING.md).

This is an independent community project. It is not affiliated with or endorsed by TOPPING, Home Assistant or ESPHome. Available under the [MIT License](LICENSE).
