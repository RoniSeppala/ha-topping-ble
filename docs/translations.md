# Translations

The integration and its dashboard cards have their texts in every language that the interface of Home Assistant offers. English is the source. The other languages are machine translated, and no native speaker has checked them.

- [Correct a text](#correct-a-text): for users
- [Files](#files), [Rules](#rules), [Texts about safety](#texts-about-safety), [Names that stay the same](#names-that-stay-the-same), [Glossary](#glossary), [Languages](#languages): for everybody who writes or changes a translation

## Correct a text

You know your language better than a machine does, so every correction is welcome. You do not need to know how to program.

- **Tell us:** [fill in this short form](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=translation.yml).
- **Or change it yourself:** open the file of your language in one of the two folders [below](#files) on GitHub, select the pencil and propose your change as a pull request. Change only the text to the right of the colon, and keep everything in curly brackets, such as `{name}`.

The correction of a native speaker counts more than the glossary and the words of Home Assistant.

If the English text itself is unclear, [report that](https://github.com/RoniSeppala/ha-topping-control/issues/new?template=translation.yml) with the same form. Every language is translated from it.

## Files

| Texts | Folder | Shown by |
| --- | --- | --- |
| Integration: setup, options, entities, their states, services, errors and repair messages | `custom_components/topping_control/translations/` | Home Assistant |
| Dashboard cards | `custom_components/topping_control/frontend/translations/` | The cards |

Each folder has one file per language, named after its code in the [list](#languages), for example `pt-BR.json`. `en.json` is the source.

`tests/unit/test_translations.py` checks that every language is complete: the same keys and placeholders as in English, and no characters that Home Assistant would read as formatting. It cannot see whether a translation still matches a changed English text. A text with a new meaning therefore gets a new key where possible.

If a text is missing, Home Assistant and the cards show it in English. The cards also do this for a text with missing or additional placeholders. They do not use a related language instead: `es-419` needs its own complete file, although `es` exists.

## Rules

**Format**

- Keep all keys in the order of `en.json`, and translate only the values. Use UTF-8 with real characters, not `\u` codes.
- Keep every placeholder, such as `{address}`, exactly as it is. You can move it to where your language needs it. Many are filled with a name, a code or a whole sentence, so write the text around them in a way that is correct with any value. For example, *Theme: {name}* is better than a sentence that needs a certain gender or case.
- **Never write a straight apostrophe (`'`) directly before a curly bracket.** Home Assistant then shows the name of the placeholder instead of its value. Use the typographic apostrophe: `l’{choice}`, not `l'{choice}`.
- Do not use `<` and `>`, HTML or Markdown. Do not add spaces at the beginning or the end.
- Use the quotation marks of your language where English has “ ”.

**Words**

- Use the words that Home Assistant itself uses in your language, for example for *Unavailable*, *Options*, *Device* and *Standby*. Users see both next to each other. To see them, change the language in your Home Assistant profile. The files are in the Python package [home-assistant-frontend](https://pypi.org/project/home-assistant-frontend/), and not in the repository of Home Assistant.
- If a word has several meanings, the [glossary](#glossary) says which one is meant.
- Use one word for one thing, in the integration and in the cards. A text that names another one must use its exact words: a card that says to turn on “Device control” needs the name of that option.
- Names that differ in English must differ in your language too. For example, *Volume* shows the level and *Volume control* changes it.
- If there is no common word for a technical term, keep the English one. Audio fans know *crossfeed* better than an invented translation.

**Tone**

- Address the user as Home Assistant does in your language, for example with *du* in German.
- Be direct, friendly and short, in simple words. Do not add explanations, politeness or exclamation marks that English does not have.
- Use the capital letters of your language, not those of English. Names of entities and options are labels, not sentences.
- Buttons and names on the cards have little space. Choose the shorter of two good words.

## Texts about safety

A wrong word here can make somebody's headphones much louder than expected. Compare these texts with English once more after everything else is finished:

| Text | What must stay clear |
| --- | --- |
| Volume limits (`max_volume_…`, the description of the options, `noLimit`) | It is the highest permitted level. The limits apply **only** to changes made from Home Assistant, not to the knob or the remote control. *High gain* has its own limits |
| `loud_changes`, its description and its choices | Which changes can recall a louder level, and what protects the user. *Only while muted*, *within the volume limits* and *without protection* must not sound alike. *Without protection* must sound like a warning |
| `-12.5 dB instead of -90 dB` | Both numbers with their minus signs. -12.5 dB is the **louder** one. Use the decimal separator of your language |
| *High gain*, *Low*, *High* | *High* is louder. Do not turn it into *good* or *much* |
| *Mute*, *Muted* | The sound is off, but the device stays on. Do not confuse it with *Off* or *Standby* |
| `maybe_still_muted`, `stays_muted` | *May still be* and *stays* are different. The first one is uncertain |
| Errors about a louder level, such as `loud_change`, `input_after_dac`, `input_high_gain`, `input_volume_memory` and `route_volume_memory` | *Could*, *can* and *may* say that it is possible, not certain. *Mute the device first* is an instruction to the user |
| `max_peq_boost` and its description | It is the highest permitted boost, not a fixed one. It limits **only** changes of the filters and the preamp from Home Assistant. It does **not** limit the choice of a slot, and does **not** affect the TOPPING app |
| `peq_boost_exceeded`, `peq_boost_unknown` | `{boost}` is what the change would cause, and `{maximum}` is what is permitted. The change was refused, so nothing was changed |
| `add_peq_profile` and its description, `louder` | The device selects the new profile **at once**. If PEQ is on, the sound changes immediately and **can** become louder |
| `maybe_added`, `maybe_renamed`, `noAnswer` | *May have been* is uncertain. The user has to look before they try again |
| Errors about limits, such as `limit_exceeded`, `configure_limit` and `dac_limits` | Which limit is meant, and that 0 dB is the loudest level |
| Errors such as *Not sent* and *Nothing was changed* | The change did **not** happen |

## Names that stay the same

Do not translate or transliterate these, whatever the script of your language is:

- **Products and companies:** TOPPING, TOPPING Control, DX5 II, Home Assistant, ESPHome, aptX, XMOS.
- **Inputs and outputs:** USB, OPT, COAX, BT, HPA SE, HPA BAL, HPA ALL, LO SE, LO BAL, LO ALL, ALL, S/PDIF.
- **Audio terms and units:** PEQ, EQ1 and other slots, PCM, DAC, DSP, UAC, VU, FFT, dB, dBu, 12V.
- **Labels on the device:** the buttons and scenes A, B, C1 and C2, and the output mode PRE.
- **Parts of the device:** MCU.
- **Codes before a choice:** F-1 to F-8, C1, C2, and S1 to S4. Translate only the words after the code, so that users find the choice on the display of the device. The names bs2b, ChuMoy and JanMeier stay the same.
- **Themes:** Aurora and Peru. Translate the other themes, which are colours. In *Purple magic*, translate both words.

In languages that are written from right to left, these names stay in Latin script too.

Write *Bluetooth* as Home Assistant does in your language: 蓝牙 in simplified Chinese, 藍牙 in traditional Chinese, 블루투스 in Korean, بلوتوث in Arabic and ബ്ലൂടൂത്ത് in Malayalam. In the other languages it stays *Bluetooth*.

## Glossary

| English | Meaning here |
| --- | --- |
| Address | The Bluetooth address of the device. Not a street or web address |
| Adapter, proxy | The Bluetooth hardware of the computer, and an ESPHome device that extends its range. Use the words of Home Assistant |
| Answer, response | What the device sends back |
| Auto detect, manual selection | How the device chooses its input |
| Balance | Between the left and the right channel. Not an amount of money |
| Boost | The strongest amplification that the PEQ causes, in dB |
| Brightness | Of the display |
| Characteristic, service, session, transaction | Technical words of Bluetooth in error messages. Keep them recognisable for a bug report |
| Choice | One of the values that a setting offers |
| Cleanup | Closing the Bluetooth connection properly |
| Convolution | The mathematical method behind the crossfeed C presets. Keep the technical term |
| Confirm, confirmation | The device reports that it has made a change |
| Control (*Volume control*, *Device control*) | Operating the device: German *Steuerung*, French *commande*. Not checking or supervising it |
| Crossfeed | Mixes a little of each channel into the other, for a more natural sound with headphones |
| Curve | The graph of the PEQ: how much it changes each frequency |
| Device | The TOPPING DX5 II |
| Dial | The round control on a card, which looks like a knob |
| Dim, dim screen | The display becomes darker or turns off after a while |
| Enabled choices | The values that the user has left available on the device. Not the value that is in use |
| Expired | Too much time has passed, so it is no longer done |
| Fast or slow roll-off, linear or minimum phase, apodizing, ripple, dispersion | Properties of digital audio filters. Use the technical terms of your language if they are common, otherwise the English ones |
| Filter | The digital audio filter of the DAC. Not a search filter |
| Filter of the PEQ | One of the ten filters that change the sound around a frequency. Not the *PCM filter* |
| Filter types: peaking, low-pass, high-pass, low shelf, high shelf | Technical terms of audio equalisers. Use those of your language if they are common, otherwise the English ones. *Low* and *high* are frequencies here |
| Firmware | The software in the device |
| Follow input, follow output | The device remembers the setting separately for each input or output |
| Follow power, follow line out | What the trigger output depends on: the power state of the device, or its line output |
| Fresh connection | A new connection for every status request. The opposite of *persistent* |
| Gain | The amplification of the headphone output, *low* or *high*. Not profit or an advantage |
| Headphone amp | A headphone amplifier |
| Home (function of a button) | Goes to the main page of the display. Not a house |
| Input, output | The audio connections of the device |
| Knob | The round control on the device, which can be turned and pressed |
| Level | How loud it is, in dB |
| Line out | The output for speakers or an amplifier |
| Monitoring | Home Assistant reads the state of the device regularly |
| Multifunction key | The knob of the device, which can have another function |
| Mute | Turns the sound off, while the device stays on |
| Panel | The controls of a card |
| Persistent connection | The connection stays open |
| Polarity: normal, inverted | The direction of the audio signal |
| Polling interval | The time between two requests of the state |
| Power (*Power control*, *Power*) | Turning the device on, or to standby. Not electrical power in watts, and not strength |
| Preamp | A preamplifier: the line output follows the volume. In the *DAC* mode, its volume is fixed |
| Preamp of the PEQ | The gain of a whole PEQ slot, which raises or lowers all frequencies equally. Not the *Preamp* mode of the line output |
| Preset, profile | Stored settings of the PEQ or the crossfeed |
| PEQ | Parametric equaliser. The abbreviation stays the same |
| Q, Q factor | How narrow a filter is. The letter Q stays the same |
| Range (*PCM filter range*, *PEQ range*, *Crossfeed range*) | The choices that are enabled on the device. These switches turn one choice on or off, exactly like *Enabled input*, so translate them in the same way. Not a frequency range |
| Raw | The value as the device sends it, without interpretation. Not uncooked or rough |
| Recall | Load stored settings again. Not remember or call back |
| Reconnect | Close the connection and open it again |
| Reference level | The level at which the VU meter shows 0 |
| Remote mute: device mute, input-based | Whether the mute button of the remote control applies to the whole device, or to each input separately |
| Remote, remote control | The infrared remote control of the device. Not access from far away |
| Request | One change or question that Home Assistant sends to the device |
| Restore | The same as *recall*: the device loads a stored value |
| Retrieve status | Read the state of the device now |
| Route, routing | The active input and output. Not a network route |
| Sampling rate | How many audio samples per second the source has, in kHz |
| Scene (C1, C2) | A set of settings that is stored in the device. The word can be the same as for the scenes of Home Assistant |
| Power trigger: Signal, 12V | What turns the device on: a signal at an input, or 12 volts at the trigger input |
| Slot | One of the places in the device that store a PEQ profile |
| Standby | The device is turned off, but can be turned on from Home Assistant |
| Step | The smallest change of a value |
| Theme | The colours of the display |
| Trigger | A 12-volt signal between audio devices that turns them on together. Not the trigger of an automation |
| Tuning (*Audio tuning*) | Settings of the sound |
| Unmeasured, outside measured range | Nobody has measured how loud the device is there |
| Untested, unverified, unsupported | *Untested* and *unverified*: nobody has checked whether it works safely, so it is refused. *Unsupported*: it does not work |
| Volume memory | The device stores a separate volume for each input or output |
| VU meter | Shows the present level of the sound, like the needle on old audio devices |
| Wake | Turn the device on from standby |

## Languages

These are the 65 languages that the interface of Home Assistant 2026.12.2 offers, including English.

| Code | Language | Code | Language | Code | Language |
| --- | --- | --- | --- | --- | --- |
| `af` | Afrikaans | `ga` | Irish | `nn` | Norwegian Nynorsk |
| `ar` | Arabic | `gl` | Galician | `pl` | Polish |
| `bg` | Bulgarian | `gsw` | Swiss German | `pt` | Portuguese |
| `bn` | Bengali | `he` | Hebrew | `pt-BR` | Brazilian Portuguese |
| `bs` | Bosnian | `hi` | Hindi | `ro` | Romanian |
| `ca` | Catalan | `hr` | Croatian | `ru` | Russian |
| `cs` | Czech | `hu` | Hungarian | `sk` | Slovak |
| `cy` | Welsh | `hy` | Armenian | `sl` | Slovenian |
| `da` | Danish | `id` | Indonesian | `sq` | Albanian |
| `de` | German | `is` | Icelandic | `sr` | Serbian |
| `el` | Greek | `it` | Italian | `sr-Latn` | Serbian (Latin) |
| `en` | English | `ja` | Japanese | `sv` | Swedish |
| `en-GB` | British English | `ka` | Georgian | `ta` | Tamil |
| `eo` | Esperanto | `ko` | Korean | `te` | Telugu |
| `es` | Spanish | `lb` | Luxembourgish | `th` | Thai |
| `es-419` | Latin American Spanish | `lt` | Lithuanian | `tr` | Turkish |
| `et` | Estonian | `lv` | Latvian | `uk` | Ukrainian |
| `eu` | Basque | `mk` | Macedonian | `ur` | Urdu |
| `fa` | Persian | `ml` | Malayalam | `vi` | Vietnamese |
| `fi` | Finnish | `ms` | Malay | `zh-Hans` | Simplified Chinese |
| `fr` | French | `nb` | Norwegian Bokmål | `zh-Hant` | Traditional Chinese |
| `fy` | Frisian | `nl` | Dutch |  |  |

Notes:

- **en-GB:** the English source already is British English, so its texts are the same.
- **es** is for Spain and **es-419** for Latin America. **pt** is for Portugal and **pt-BR** for Brazil.
- **nb** and **nn** are the two written forms of Norwegian.
- **sr** is written in Cyrillic and **sr-Latn** in Latin script. The words are the same.
- **zh-Hans** has simplified and **zh-Hant** traditional characters. Use the words of the regions, not only other characters.
- **gsw** has no official spelling. Follow the Swiss German of Home Assistant, without ß.
- **ar**, **fa**, **he** and **ur** are written from right to left. The layout changes by itself, so do not add direction marks, with one exception: put a left-to-right mark (U+200E) directly before the minus sign of a number. Without it, the minus sign appears on the wrong side: `12.5-` instead of `-12.5`.
