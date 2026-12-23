/** Every text that the card shows or announces, in British English. */

export const text = {
    defaultName: "TOPPING DX5 II",
    unknown: "Unknown",
    unconfirmed: "Waiting for confirmation",

    power: "Power",
    powerOn: "On",
    powerOff: "Standby",

    volume: "Volume",
    volumeUp: "Increase volume",
    volumeDown: "Decrease volume",

    mute: "Mute",
    muted: "Muted",
    muteUnknown: "Mute: Unknown",

    input: "Input",
    output: "Output",

    card: { name: "TOPPING BLE", description: "Controls a TOPPING DX5 II." },
    compactCard: {
        name: "TOPPING BLE compact",
        description: "Power, volume, input and output in little space.",
    },
    mediumCard: {
        name: "TOPPING BLE medium",
        description: "Adds the PEQ with its curve, high gain and crossfeed.",
    },
    expandedCard: {
        name: "TOPPING BLE expanded",
        description: "A full control panel with a volume dial, sound and display settings.",
    },

    subtitle: "DAC & Headphone Amp",
    online: "Online",
    offline: "Not connected",
    preamp: "Preamp",
    dacMode: "DAC mode",
    unavailable: "Unavailable",

    tuning: "Audio tuning",
    sound: "Sound & DSP",
    peq: "PEQ",
    peqProfile: "PEQ profile",
    preset: "Preset",
    on: "On",
    off: "Off",
    curve: "Calculated PEQ curve",
    curveOf: (highest: string, lowest: string) =>
        `Calculated PEQ curve, between ${lowest} and ${highest}`,
    left: "Left",
    right: "Right",
    gain: "Gain",
    highGain: "High gain",
    crossfeed: "Crossfeed",
    filter: "PCM filter",
    display: "Display",
    theme: (name: string) => `${name} theme`,
    brightness: "Display brightness",
    peqName: (name: string, slot: string) => `${name} (${slot})`,
    peqNames: "Names of the PEQ slots",

    choices: "Choices on the device",
    choicesHint:
        "Only the marked choices are offered on this card, and by the knob and the remote control.",
    choiceInUse: "This choice is in use, so it cannot be turned off",
    choiceGroups: {
        enabledInputs: "Inputs",
        enabledOutputs: "Outputs",
        enabledPeqSlots: "PEQ slots",
        enabledFilters: "PCM filters",
        enabledCrossfeed: "Crossfeed presets",
    },

    form: { device_id: "Device", name: "Name" } as Record<string, string>,

    hint: {
        noDevice: "Select a TOPPING device in the settings of this card.",
        notFound: "The selected device was not found, or it has no TOPPING BLE entities.",
    },

    notice: {
        disconnected: "There is no connection to Home Assistant. The values can be out of date.",
        unreachable: "Monitoring is turned off, or the device cannot be reached.",
        muted: "The volume cannot be changed while the device is muted.",
        fixedVolume: "The volume is fixed, because the line out mode is DAC.",
        noLimit:
            "The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",
        unavailable: "Some controls are not available at the moment.",
        unknownState: "The device cannot be controlled at the moment.",
    },

    /** Reasons by the code of the Control state sensor. */
    controlState: {
        disabled: "To control the device, turn on “Device control” in the options of TOPPING BLE.",
        no_connection: "There is no connection to the device.",
        confirming: "Waiting for the device to confirm a change.",
        standby: "The device is in standby. Turn it on to use the other controls.",
        unsupported_firmware: "Control has not been tested with the firmware of this device, so it stays off.",
        unsupported_setting: "Control is not supported with the present settings of the device.",
    } as Record<string, string>,

    unsupportedSetting: (detail: string) =>
        `Control is not supported with the present settings of the device: ${detail}`,
};

/** Format a level in decibels, with a real minus sign. */
export function formatDb(value: number, step: number | undefined, language?: string): string {
    const digits = step !== undefined && Number.isInteger(step) && Number.isInteger(value) ? 0 : 1;
    const options = { minimumFractionDigits: digits, maximumFractionDigits: digits };
    let number: string;
    try {
        number = new Intl.NumberFormat(language, options).format(value);
    } catch {
        // The language is not a valid tag.
        number = new Intl.NumberFormat("en-GB", options).format(value);
    }
    return `${number.replace("-", "−")}\u00a0dB`;
}
