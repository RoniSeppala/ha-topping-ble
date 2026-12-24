/**
 * Every option value that the cards compare or send. Home Assistant translates an
 * option only if it is a lower case key, so the integration replaces its English
 * labels with keys. The cards know both, and send the one that the entity offers.
 */

/** The key, and the labels from before. */
const VALUES = {
    off: ["off", "Off"],
    cPresets: ["c_presets", "C presets"],
    sPresets: ["s_presets", "S presets"],
    c1: ["c1", "C1: Small Room"],
    c2: ["c2", "C2: Studio"],
    s1: ["s1", "S1: Improved"],
    s2: ["s2", "S2: bs2b-Default"],
    s3: ["s3", "S3: bs2b-ChuMoy"],
    s4: ["s4", "S4: bs2b-JanMeier"],
    low: ["low", "Low"],
    high: ["high", "High"],
    // The sensor and the selector of the line out mode name this one differently.
    preamp: ["preamp", "pre", "Preamp", "PRE"],
    dac: ["dac", "DAC"],
} as const satisfies Record<string, readonly string[]>;

export type Value = keyof typeof VALUES;

export function isValue(option: string | undefined, value: Value): boolean {
    return option !== undefined && (VALUES[value] as readonly string[]).includes(option);
}

/** The option of a list that stands for a value, or nothing if it is not offered. */
export function findOption(options: string[] | undefined, value: Value): string | undefined {
    return options?.find((option) => isValue(option, value));
}

/**
 * The name of an option in the lists of enabled choices, which keep the names of the
 * device: F-1 for "f_1" and "F-1: Minimum Phase (Default)", and C1 for "c1".
 */
export function choiceName(option: string): string {
    return (option.split(":", 1)[0] as string).replace(/^[a-z]_?\d+$/, (key) =>
        key.toUpperCase().replace("_", "-"),
    );
}

/** The slots that can be selected. Their names are the same in every language. */
export const PEQ_SLOTS = ["EQ1", "EQ2", "EQ3", "EQ4", "EQ5", "EQ6", "EQ7"];

const INPUT_ICONS: Record<string, string> = {
    USB: "mdi:usb",
    OPT: "mdi:toslink",
    COAX: "mdi:audio-input-rca",
    BT: "mdi:bluetooth",
};

export function routeIcon(route: "input" | "output", name: string): string {
    if (route === "input") {
        return INPUT_ICONS[name] ?? "mdi:login-variant";
    }
    return name.startsWith("HPA")
        ? "mdi:headphones"
        : name.startsWith("LO")
          ? "mdi:speaker"
          : "mdi:speaker-multiple";
}
