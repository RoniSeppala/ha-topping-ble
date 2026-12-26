// @vitest-environment happy-dom
/** The rules in base-card.ts, on the small card, and on the dial card for the volume buttons. */
import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import type { BaseCard } from "../src/base-card";
import type { HassEntity, HomeAssistant } from "../src/types";
import {
    CONTROLS,
    type Changes,
    DEVICE,
    OTHER_DEVICE,
    choose,
    createHass,
    drag,
    entityId,
    find,
    fire,
    has,
    holdCalls,
    mount,
    settle,
    sentLevels,
    textOf,
    unavailable,
    update,
    usable,
    useAll,
} from "./helpers";

const VOLUME = "number.volume_control";

/** The card with buttons for quieter and louder. */
function mountDial(hass: HomeAssistant, device = DEVICE): Promise<BaseCard> {
    return mount(hass, { device_id: device }, "topping-control-dial-card");
}

function volume(state: string, attributes: object = {}): Changes {
    return { [VOLUME]: { state, attributes } };
}

function limit(level: number | null, max = level): object {
    return { max, effective_maximum_db: level };
}

function sliderValue(card: BaseCard): string {
    return find<HTMLInputElement>(card, "input").value;
}

function isDisabled(card: BaseCard, name: string): boolean {
    return find(card, `.${name}`).getAttribute("aria-disabled") === "true";
}

/** What a list shows while it is closed. */
function selectedText(card: BaseCard, selector: string): string {
    const [option] = find<HTMLSelectElement>(card, selector).selectedOptions;
    return (option?.textContent ?? "").trim();
}

function click(card: BaseCard, selector: string): void {
    find(card, selector).click();
}

/** Press a key and return whether the browser would still act on it. */
function press(
    card: BaseCard,
    selector: string,
    init: KeyboardEventInit,
): boolean {
    return find(card, selector).dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, composed: true, cancelable: true, ...init }),
    );
}

afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
});

describe("content", () => {
    it("shows inputs and outputs with the texts of Home Assistant", async () => {
        const formatEntityState = (entity: HassEntity, state = entity.state) => `${state}!`;
        const card = await mount({ ...createHass(), formatEntityState });
        expect(textOf(card, "#input")).toBe("USB! OPT! COAX!");
        await update(card, unavailable("select.output_control"));
        expect(selectedText(card, "#output")).toBe("HPA BAL!");
    });

    it("shows an awake device with every control", async () => {
        const card = await mount(createHass());
        expect(textOf(card, ".name")).toBe("TOPPING DX5 II");
        expect(textOf(card, ".status")).toBe("USB");
        expect(find(card, ".powerControl").getAttribute("aria-pressed")).toBe("true");
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(sliderValue(card)).toBe("-35.5");
        expect(find<HTMLSelectElement>(card, "#input").value).toBe("USB");
        expect(find<HTMLSelectElement>(card, "#output").value).toBe("HPA BAL");
        expect(textOf(card, ".notice")).toBe("");
        expect(has(card, '[aria-busy="true"]')).toBe(false);
    });

    it.each([
        [{ device_id: DEVICE, name: "Desk" }, "Bedroom", "Desk"],
        [{ device_id: DEVICE }, "Bedroom", "Bedroom"],
        [{ device_id: DEVICE }, null, "TOPPING DX5 II"],
    ])("chooses the name for %j", async (config, nameByUser, expected) => {
        const hass = createHass();
        hass.devices[DEVICE] = { name: "TOPPING DX5 II", name_by_user: nameByUser };
        expect(textOf(await mount(hass, config), ".name")).toBe(expected);
    });

    it("shows a hint without a device", async () => {
        const card = await mount(createHass(), {});
        expect(textOf(card, ".hint")).toBe(
            "Select a TOPPING device in the settings of this card.",
        );
        expect(has(card, "button, input, select")).toBe(false);
    });

    it("shows a hint for a device that is gone", async () => {
        const card = await mount(createHass(), { device_id: "gone" });
        expect(textOf(card, ".hint")).toContain("not found");
    });

    it("uses the entities of the configured device only", async () => {
        const hass = createHass({}, { [VOLUME]: { state: "-70" } });
        const card = await mountDial(hass, OTHER_DEVICE);
        expect(textOf(card, ".level")).toBe("−70.0 dB");
        click(card, ".minus");
        expect(hass.callService.mock.calls).toEqual([
            [
                "number",
                "set_value",
                { value: -70.5 },
                { entity_id: entityId(VOLUME, OTHER_DEVICE) },
            ],
        ]);
    });

    it("offers no action in standby except power", async () => {
        const hass = createHass({
            ...unavailable(...CONTROLS.slice(1)),
            "switch.power_control": { state: "off" },
            "binary_sensor.power": { state: "off" },
            "sensor.control_state": { state: "standby" },
        });
        const card = await mount(hass);
        expect(textOf(card, ".status")).toBe("Standby");
        expect(usable(card)).toEqual(["Power"]);
        expect(textOf(card, ".notice")).toBe(
            "The device is in standby. Turn it on to use the other controls.",
        );
        await useAll(card);
        expect(hass.callService.mock.calls).toEqual([
            ["switch", "turn_on", {}, { entity_id: entityId("switch.power_control") }],
        ]);
    });

    it("shows a muted device", async () => {
        const hass = createHass({
            ...unavailable(VOLUME),
            "switch.mute_control": { state: "on" },
            "binary_sensor.mute": { state: "on" },
        });
        const card = await mount(hass);
        // The level stays visible, because unmuting returns to it.
        expect(textOf(card, ".level")).toBe("Muted −35.5 dB");
        expect(textOf(card, ".muted-level")).toBe("−35.5 dB");
        expect(find(card, ".muteControl ha-icon").getAttribute("icon")).toBe("mdi:volume-off");
        expect(has(card, "input")).toBe(false);
        expect(usable(card)).toEqual(["Power", "Mute", "Input", "Output"]);
        expect(textOf(card, ".notice")).toBe(
            "The volume cannot be changed while the device is muted.",
        );
        click(card, ".muteControl");
        expect(hass.callService.mock.calls).toEqual([
            ["switch", "turn_off", {}, { entity_id: entityId("switch.mute_control") }],
        ]);
    });

    it.each(["off", "on"])("explains the fixed volume with mute %s", async (mute) => {
        const card = await mount(
            createHass({
                ...unavailable(VOLUME),
                "sensor.output_mode": { state: "DAC" },
                "switch.mute_control": { state: mute },
            }),
        );
        expect(textOf(card, ".notice")).toBe(
            "The volume is fixed, because the line out mode is DAC.",
        );
        expect(has(card, "input")).toBe(false);
    });

    it("explains a missing limit", async () => {
        const hass = createHass(volume("-40", limit(null, -40)));
        const card = await mountDial(hass);
        expect(textOf(card, ".notice")).toContain("can only be turned down until you set");
        expect(isDisabled(card, "plus")).toBe(true);
        click(card, ".plus");
        click(card, ".minus");
        expect(sentLevels(hass)).toEqual([-40.5]);
    });

    it.each([
        ["disabled", null, "turn on “Device control” in the options of TOPPING Control"],
        ["no_connection", null, "There is no connection to the device."],
        ["confirming", null, "Waiting for the device to confirm a change."],
        ["standby", null, "The device is in standby."],
        ["unsupported_firmware", null, "not been tested with the firmware"],
        ["unsupported_setting", null, "present settings of the device."],
        ["something_new", null, "The device cannot be controlled at the moment."],
        ["constructor", null, "The device cannot be controlled at the moment."],
        ["unavailable", null, "Monitoring is turned off, or the device cannot be reached."],
        ["unknown", null, "Monitoring is turned off, or the device cannot be reached."],
    ])("explains the control state %s", async (state, detail, expected) => {
        const hass = createHass({
            ...unavailable(...CONTROLS),
            "sensor.control_state": { state, attributes: { detail } },
        });
        const card = await mount(hass);
        expect(textOf(card, ".notice")).toContain(expected);
        expect(usable(card)).toEqual([]);
        await useAll(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    describe("names the setting that is not supported", () => {
        const GENERIC = "Control is not supported with the present settings of the device.";
        const KEY = "component.topping_control.entity.select.headphone_gain_control.name";

        async function noticeFor(detail: unknown, localize?: HomeAssistant["localize"]) {
            const hass: HomeAssistant = createHass({
                ...unavailable(...CONTROLS),
                "sensor.control_state": { state: "unsupported_setting", attributes: { detail } },
            });
            if (localize) {
                hass.localize = localize;
            }
            return textOf(await mount(hass), ".notice");
        }

        it("in the language of the user", async () => {
            const localize = (key: string) => (key === KEY ? "Kuulokkeiden vahvistus" : "");
            expect(await noticeFor("headphone_gain", localize)).toBe(
                "Control is not supported with the present settings of the device: Kuulokkeiden vahvistus",
            );
        });

        it.each([
            ["volume", "number.volume_control"],
            ["input_type", "select.input_control"],
            ["output_type", "select.output_control"],
            ["step", "select.step_control"],
            ["mode", "select.mode_control"],
            ["balance", "number.balance_control"],
            ["input_options", "sensor.enabled_inputs"],
        ])("%s with the name of %s", async (detail, entity) => {
            expect(await noticeFor(detail, (key) => `<${key}>`)).toContain(
                `: <component.topping_control.entity.${entity}.name>`,
            );
        });

        it.each([undefined, () => undefined, () => ""])(
            "not without its name: %s",
            async (localize) => {
                expect(await noticeFor("headphone_gain", localize)).toBe(GENERIC);
            },
        );

        it.each(["new_setting", "Active route is disabled", "constructor", "", 5, null, ["step"]])(
            "not with the unknown detail %j",
            async (detail) => {
                expect(await noticeFor(detail, () => "Wrong")).toBe(GENERIC);
            },
        );
    });

    it("explains unavailable controls without a control state sensor", async () => {
        const missing = { "sensor.control_state": null };
        const card = await mount(createHass({ ...unavailable(...CONTROLS), ...missing }));
        expect(textOf(card, ".notice")).toContain("Monitoring is turned off");
        expect(textOf(await mount(createHass(missing)), ".notice")).toBe("");
    });

    it("shows mute in place of the level without controls", async () => {
        const card = await mount(
            createHass({
                ...unavailable(...CONTROLS),
                "binary_sensor.mute": { state: "on" },
                "sensor.control_state": { state: "disabled" },
            }),
        );
        expect(textOf(card, ".level")).toBe("Muted −35.5 dB");
        expect(textOf(card, ".muted-level")).toBe("−35.5 dB");
        expect(usable(card)).toEqual([]);
    });

    it("explains a single unavailable control", async () => {
        const card = await mount(createHass(unavailable("select.input_control")));
        expect(textOf(card, ".notice")).toBe("Some controls are not available at the moment.");
        // The present value stays visible.
        expect(selectedText(card, "#input")).toBe("USB");
        expect(usable(card)).not.toContain("Input");
        expect(usable(card)).toContain("Output");
    });

    it("shows unavailable and unknown values as unknown", async () => {
        const changes: Changes = {
            ...unavailable(...CONTROLS, "sensor.input", "sensor.volume"),
            "sensor.enabled_inputs": null,
            "sensor.enabled_outputs": null,
        };
        for (const key of ["binary_sensor.power", "binary_sensor.mute", "sensor.output"]) {
            changes[key] = { state: "unknown" };
        }
        const card = await mount(createHass(changes));
        expect(textOf(card, ".status")).toBe("Not connected");
        expect(textOf(card, ".level")).toBe("Unknown");
        expect(find(card, ".muteControl").getAttribute("aria-label")).toBe("Mute: Unknown");
        expect(selectedText(card, "#input")).toBe("Unavailable");
        expect(selectedText(card, "#output")).toBe("Unavailable");
        expect(usable(card)).toEqual([]);
    });

    it("offers no action for unknown controls", async () => {
        const hass = createHass(
            Object.fromEntries(CONTROLS.map((key) => [key, { state: "unknown" }])),
        );
        const card = await mount(hass);
        expect(usable(card)).toEqual([]);
        await useAll(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("leaves out the controls of missing entities", async () => {
        const card = await mount(
            createHass(Object.fromEntries(CONTROLS.map((key) => [key, null]))),
        );
        expect(has(card, "button, input")).toBe(false);
        expect(usable(card)).toEqual([]);
        expect(textOf(card, ".status")).toBe("USB");
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(selectedText(card, "#output")).toBe("HPA BAL");
        expect(textOf(card, ".notice")).toBe("");
    });

    it("marks pending values as unconfirmed and shows them", async () => {
        const pending = { pending: true };
        const card = await mount(
            createHass({
                "switch.power_control": { state: "on", attributes: pending },
                "switch.mute_control": { state: "off", attributes: pending },
                "number.volume_control": { state: "-50", attributes: pending },
                "select.input_control": { state: "OPT", attributes: pending },
                "select.output_control": { attributes: { pending: "yes" } },
            }),
        );
        expect(textOf(card, ".level")).toBe("−50.0 dB");
        expect(find<HTMLSelectElement>(card, "#input").value).toBe("OPT");
        for (const selector of [".powerControl", ".muteControl", "input", "#input"]) {
            expect(find(card, selector).getAttribute("aria-busy")).toBe("true");
        }
        for (const selector of [".powerControl", ".muteControl", ".level", "#input"]) {
            expect(find(card, selector).getAttribute("title")).toBe("Waiting for confirmation");
        }
        expect(find(card, "#output").getAttribute("aria-busy")).toBe("false");
        expect(find(card, "#output").hasAttribute("title")).toBe(false);
    });

    it.each([
        { max: "-20" },
        { min: Number.NaN },
        { step: undefined },
        { step: "0.5" },
    ])("offers no volume action with %j", async (attributes) => {
        const hass = createHass(volume("-35.5", attributes));
        const card = await mount(hass);
        expect(has(card, "input")).toBe(false);
        expect(usable(card)).toEqual(["Power", "Mute", "Input", "Output"]);
        await useAll(card);
        expect(hass.callService.mock.calls.map(([domain]) => domain)).not.toContain("number");
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(textOf(card, ".notice")).toBe("Some controls are not available at the moment.");
    });
});

describe("updates", () => {
    it("never sends anything without a user action", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await update(card, volume("-10", limit(-20, -10)));
        await update(card, unavailable(...CONTROLS));
        await update(card, volume("-30", limit(-20)));
        card.setConfig({ type: "custom:topping-control-small-card", device_id: DEVICE, name: "Desk" });
        card.remove();
        document.body.append(card);
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("renders only when something that it uses changed", async () => {
        const hass = createHass({}, {});
        const card = await mount(hass);
        const render = vi.spyOn(card, "render");
        const states = {
            ...hass.states,
            "light.other": { entity_id: "light.other", state: "on", attributes: {} },
            [entityId(VOLUME, OTHER_DEVICE)]: undefined,
        };
        card.hass = { ...hass, states };
        await card.updateComplete;
        expect(render).not.toHaveBeenCalled();
        await update(card, volume("-36"));
        expect(render).toHaveBeenCalledTimes(1);
    });

    it("follows the entity registry", async () => {
        const hass = createHass();
        const card = await mount(hass);
        const { [entityId("select.input_control")]: _removed, ...entities } = hass.entities;
        card.hass = { ...hass, entities };
        await card.updateComplete;
        expect(usable(card)).not.toContain("Input");
        expect(usable(card)).toContain("Output");
    });
});

describe("power, mute and routes", () => {
    it.each([
        [".powerControl", "switch.power_control", "on", "turn_off"],
        [".powerControl", "switch.power_control", "off", "turn_on"],
        [".muteControl", "switch.mute_control", "on", "turn_off"],
        [".muteControl", "switch.mute_control", "off", "turn_on"],
    ])("%s sends one call when %s is %s", async (selector, key, state, service) => {
        const hass = createHass({ [key]: { state } });
        const card = await mount(hass);
        expect(find(card, selector).getAttribute("aria-pressed")).toBe(
            state === "on" ? "true" : "false",
        );
        click(card, selector);
        expect(hass.callService.mock.calls).toEqual([
            ["switch", service, {}, { entity_id: entityId(key) }],
        ]);
    });

    it("sends nothing from a button whose control just became unavailable", async () => {
        const hass = createHass();
        const card = await mountDial(hass);
        const buttons = [...(card.shadowRoot?.querySelectorAll("button") ?? [])];
        expect(buttons).toHaveLength(4);
        const updated = update(card, unavailable(...CONTROLS));
        for (const button of buttons) {
            button.click();
        }
        await updated;
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("selects an input and an output", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await choose(card, "input", "COAX");
        await choose(card, "output", "HPA SE");
        expect(hass.callService.mock.calls).toEqual([
            [
                "select",
                "select_option",
                { option: "COAX" },
                { entity_id: entityId("select.input_control") },
            ],
            [
                "select",
                "select_option",
                { option: "HPA SE" },
                { entity_id: entityId("select.output_control") },
            ],
        ]);
    });

    it("sends nothing for the present option", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await choose(card, "input", "USB");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("sends the present option again while another one is on its way", async () => {
        const hass = createHass();
        const calls = holdCalls(hass);
        const card = await mount(hass);
        await choose(card, "input", "COAX");
        await choose(card, "input", "USB");
        await choose(card, "input", "USB");
        const options = () => hass.callService.mock.calls.map((call) => call[2].option);
        expect(options()).toEqual(["COAX", "USB"]);
        calls.forEach((call) => call.resolve());
        await settle(card);
        await choose(card, "input", "USB");
        expect(options()).toEqual(["COAX", "USB"]);
    });

    it.each(["ArrowDown", "ArrowUp", "PageDown", "Home", "End", "c"])(
        "opens the list with %s and does not change the option",
        async (key) => {
            const card = await mount(createHass());
            const select = find<HTMLSelectElement>(card, "#output");
            select.showPicker = vi.fn();
            expect(press(card, "#output", { key })).toBe(false);
            expect(select.showPicker).toHaveBeenCalledOnce();
        },
    );

    it.each(["Tab", "Enter", " ", "Escape"])("leaves %j to the browser", async (key) => {
        const card = await mount(createHass());
        const select = find<HTMLSelectElement>(card, "#output");
        select.showPicker = vi.fn();
        expect(press(card, "#output", { key })).toBe(true);
        expect(select.showPicker).not.toHaveBeenCalled();
    });

    it("changes nothing with a key when the list cannot be opened", async () => {
        const card = await mount(createHass());
        const select = find<HTMLSelectElement>(card, "#output");
        for (const showPicker of [
            () => {
                throw new Error("not allowed");
            },
            undefined,
        ]) {
            Object.assign(select, { showPicker });
            expect(press(card, "#output", { key: "ArrowDown" })).toBe(false);
        }
    });

    it("returns to the entity value after a failed selection", async () => {
        const hass = createHass();
        const calls = holdCalls(hass);
        const card = await mount(hass);
        await choose(card, "input", "COAX");
        calls[0]?.reject(new Error("refused"));
        await settle(card);
        expect(find<HTMLSelectElement>(card, "#input").value).toBe("USB");
    });
});

describe("volume steps", () => {
    it.each([
        [0.5, "-40", ".plus", -39.5],
        [0.5, "-40", ".minus", -40.5],
        [1, "-40", ".plus", -39],
        [1, "-40", ".minus", -41],
    ])("with step %d from %s, %s asks for %d", async (step, state, selector, expected) => {
        const hass = createHass(volume(state, { step }));
        const card = await mountDial(hass);
        click(card, selector);
        expect(sentLevels(hass)).toEqual([expected]);
    });

    it("ignores the repeats of a held key, but not on the slider", async () => {
        const card = await mountDial(createHass());
        for (const selector of [".plus", ".minus", ".muteControl", ".powerControl"]) {
            expect(press(card, selector, { key: "Enter" })).toBe(true);
            expect(press(card, selector, { key: "Enter", repeat: true })).toBe(false);
        }
        const slider = await mount(createHass());
        expect(press(slider, "input", { key: "ArrowUp", repeat: true })).toBe(true);
    });

    it("sends nothing from a button without a further step", async () => {
        const hass = createHass(volume("-20"));
        const card = await mountDial(hass);
        expect(isDisabled(card, "plus")).toBe(true);
        click(card, ".plus");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("stops at the effective maximum, not at the maximum of the slider", async () => {
        const hass = createHass(volume("-30.5", limit(-30, -10)));
        const card = await mountDial(hass);
        expect(find(card, ".slider").getAttribute("aria-valuemax")).toBe("-30");
        for (let press = 0; press < 5; press++) {
            click(card, ".plus");
        }
        expect(sentLevels(hass)).toEqual([-30]);
    });

    it("aligns a half-decibel maximum down with 1 dB steps", async () => {
        const hass = createHass(volume("-22", { ...limit(-20.5), step: 1 }));
        const card = await mountDial(hass);
        expect(textOf(card, ".level")).toBe("−22 dB");
        click(card, ".plus");
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-21]);
    });

    it("goes straight to the maximum from a level above it", async () => {
        const hass = createHass(volume("-10", limit(-20, -10)));
        const card = await mountDial(hass);
        expect(textOf(card, ".level")).toBe("−10.0 dB");
        expect(find(card, ".slider").getAttribute("aria-valuenow")).toBe("-10");
        expect(isDisabled(card, "plus")).toBe(true);
        click(card, ".minus");
        expect(sentLevels(hass)).toEqual([-20]);
    });

    it("cannot go below the minimum", async () => {
        const card = await mountDial(createHass(volume("-99")));
        expect(isDisabled(card, "minus")).toBe(true);
        expect(isDisabled(card, "plus")).toBe(false);
    });

    it("adds up quick presses until the newest call settles", async () => {
        const hass = createHass(volume("-40"));
        const calls = holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".plus");
        click(card, ".plus");
        await update(card, volume("-39.5", { pending: true }));
        click(card, ".plus");
        await settle(card);
        expect(textOf(card, ".level")).toBe("−38.5 dB");
        expect(find(card, ".slider").getAttribute("aria-busy")).toBe("true");
        calls[0]?.resolve();
        await settle(card);
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-39.5, -39, -38.5, -38]);
        for (const call of calls) {
            call.resolve();
        }
        await settle(card);
        // The entity did not follow, so the next press starts from its value.
        expect(textOf(card, ".level")).toBe("−39.5 dB");
        click(card, ".minus");
        expect(sentLevels(hass).at(-1)).toBe(-40);
    });

    it("keeps quick presses within a maximum that drops", async () => {
        const hass = createHass(volume("-22", limit(-20)));
        holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".plus");
        click(card, ".plus");
        await update(card, volume("-22", limit(-21.5)));
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-21.5, -21]);
        click(card, ".minus");
        expect(sentLevels(hass)).toEqual([-21.5, -21, -21.5]);
    });

    it("starts from the entity after a failed call", async () => {
        const hass = createHass(volume("-40"));
        const calls = holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".plus");
        click(card, ".plus");
        calls[1]?.reject(new Error("refused"));
        await settle(card);
        expect(textOf(card, ".level")).toBe("−40.0 dB");
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-39.5, -39, -39.5]);
    });

    it("starts from the entity after an older call failed", async () => {
        const hass = createHass(volume("-40"));
        const calls = holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".plus");
        click(card, ".plus");
        calls[0]?.reject(new Error("refused"));
        await settle(card);
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-39.5, -39, -39.5]);
    });

    it("starts from the entity after a change from elsewhere", async () => {
        const hass = createHass(volume("-30"));
        const calls = holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".plus");
        await update(card, volume("-60"));
        expect(textOf(card, ".level")).toBe("−60.0 dB");
        click(card, ".plus");
        // The old call must not end the new one.
        calls[0]?.reject(new Error("superseded"));
        await settle(card);
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-29.5, -59.5, -59]);
    });

    it("starts from the entity after it returned to its old level", async () => {
        const hass = createHass(volume("-30"));
        holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".plus");
        click(card, ".plus");
        await update(card, volume("-29", { pending: true }));
        await update(card, volume("-30", { pending: false }));
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-29.5, -29, -29.5]);
    });

    it("starts from the entity after the control was unavailable", async () => {
        const hass = createHass(volume("-30"));
        holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".plus");
        click(card, ".plus");
        await update(card, volume("unavailable"));
        await update(card, volume("-30"));
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-29.5, -29, -29.5]);
    });
});

describe("the volume slider", () => {
    it("sends nothing during a drag and once on release", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await drag(card, -40);
        await drag(card, -45.5);
        expect(textOf(card, ".level")).toBe("−45.5 dB");
        expect(hass.callService).not.toHaveBeenCalled();
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-45.5]);
    });

    it("waits for the release if the browser reports the change before it", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await drag(card, -45.5);
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-45.5]);
    });

    it("sends nothing when a held slider loses the focus", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await drag(card, -20);
        // Chrome reports the change first.
        await fire(card, "input", "change");
        await fire(card, "input", "blur");
        expect(sliderValue(card)).toBe("-35.5");
        await drag(card, -15);
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("is not held by another button of the mouse", async () => {
        const hass = createHass();
        const card = await mount(hass);
        find(card, "input").dispatchEvent(new PointerEvent("pointerdown", { button: 2 }));
        await drag(card, -45);
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-45]);
    });

    it("keeps the thumb in place when the maximum rises during a drag", async () => {
        const card = await mount(createHass());
        await drag(card, -45);
        await update(card, volume("-35.5", limit(-10)));
        expect(sliderValue(card)).toBe("-45");
        expect(find(card, "input").getAttribute("max")).toBe("-20");
        expect(textOf(card, ".level")).toBe("−45.0 dB");
    });

    it.each([
        ["lower", "-60"],
        ["higher", "-30"],
    ])("lets go when the level becomes %s elsewhere", async (_name, level) => {
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await drag(card, -45);
        await update(card, volume(level));
        expect(sliderValue(card)).toBe(level);
        // The pointer is still down.
        await drag(card, -44);
        expect(sliderValue(card)).toBe(level);
        await fire(card, "input", "change");
        await drag(card, -43);
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();

        await fire(card, "input", "pointerdown");
        await drag(card, -45);
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-45]);
    });

    it("lets go when the level changes before the first movement", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await update(card, volume("-60"));
        await drag(card, -40);
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("ignores a key that is still held after it let go", async () => {
        const hass = createHass();
        const card = await mount(hass);
        const key = (type: string, name: string, repeat = false) =>
            find(card, "input").dispatchEvent(new KeyboardEvent(type, { key: name, repeat }));
        const step = async (level: number) => {
            await drag(card, level);
            await fire(card, "input", "change");
        };
        key("keydown", "ArrowRight");
        await step(-35);
        // The own level is no reason to let go.
        await update(card, volume("-35"));
        key("keydown", "ArrowRight", true);
        await step(-34.5);
        await update(card, volume("-34.5"));
        expect(sentLevels(hass)).toEqual([-35, -34.5]);
        await update(card, volume("-60"));
        key("keydown", "ArrowRight", true);
        await step(-59.5);
        key("keydown", "Shift");
        key("keyup", "Shift");
        key("keydown", "ArrowRight", true);
        await step(-59);
        expect(sentLevels(hass)).toEqual([-35, -34.5]);
        key("keyup", "ArrowRight");
        key("keydown", "ArrowRight");
        await step(-59.5);
        expect(sentLevels(hass)).toEqual([-35, -34.5, -59.5]);
    });

    it("keeps its hold while a level that it asked for arrives, also after the answer", async () => {
        const hass = createHass();
        const calls = holdCalls(hass);
        const card = await mount(hass);
        await drag(card, -36);
        await fire(card, "input", "change");
        await fire(card, "input", "pointerdown");
        await drag(card, -45);
        calls[0]?.resolve();
        await settle(card);
        await update(card, volume("-36"));
        await drag(card, -46);
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-36, -46]);
    });

    it("does not take a refused level for its own", async () => {
        const hass = createHass();
        const calls = holdCalls(hass);
        const card = await mount(hass);
        await drag(card, -36);
        await fire(card, "input", "change");
        await fire(card, "input", "pointerdown");
        await drag(card, -45);
        calls[0]?.reject(new Error("refused"));
        await settle(card);
        await update(card, volume("-36"));
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-36]);
    });

    it("follows only the pointer that holds it", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        const card = await mount(createHass());
        find(card, "input").dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1 }));
        await drag(card, -45);
        window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2 }));
        vi.runAllTimers();
        await card.updateComplete;
        expect(sliderValue(card)).toBe("-45");
    });

    it("sends nothing for the present level", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await drag(card, -40);
        await drag(card, -35.5);
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it.each(["pointerup", "keyup", "blur"])(
        "follows the entity again after %s without a change event",
        async (type) => {
            vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
            const hass = createHass();
            const card = await mount(hass);
            await fire(card, "input", type === "pointerup" ? "pointerdown" : "keydown");
            await drag(card, -40);
            await drag(card, -35.5);
            if (type === "pointerup") {
                // Outside the slider.
                window.dispatchEvent(new Event(type));
            } else {
                await fire(card, "input", type);
            }
            vi.runAllTimers();
            await update(card, volume("-60"));
            expect(textOf(card, ".level")).toBe("−60.0 dB");
            expect(sliderValue(card)).toBe("-60");
            await drag(card, -59.5);
            await fire(card, "input", "change");
            expect(sentLevels(hass)).toEqual([-59.5]);
        },
    );

    it("still sends a release that is reported shortly after the pointer", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await drag(card, -40);
        window.dispatchEvent(new Event("pointerup"));
        vi.advanceTimersByTime(50);
        await fire(card, "input", "change");
        vi.runAllTimers();
        expect(sentLevels(hass)).toEqual([-40]);
    });

    it("does not end a new drag with the release of the previous one", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        const card = await mount(createHass());
        await fire(card, "input", "pointerdown");
        await drag(card, -40);
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "pointerdown");
        await drag(card, -50);
        vi.advanceTimersByTime(1000);
        await card.updateComplete;
        expect(sliderValue(card)).toBe("-50");
    });

    it("accepts keys after a cancelled drag", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await drag(card, -25);
        await fire(card, "input", "pointercancel");
        await fire(card, "input", "keydown");
        await drag(card, -36);
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-36]);
    });

    it("never asks for more than the maximum", async () => {
        const hass = createHass(volume("-10", limit(-20, -10)));
        const card = await mount(hass);
        await drag(card, -10);
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
        await drag(card, -15);
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-20]);
    });

    it.each(["pointercancel", "touchcancel"])("drops the drag on %s", async (type) => {
        const hass = createHass();
        const card = await mount(hass);
        await fire(card, "input", "pointerdown");
        await drag(card, -25);
        await fire(card, "input", type);
        expect(sliderValue(card)).toBe("-35.5");
        await drag(card, -24);
        expect(sliderValue(card)).toBe("-35.5");
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();

        await fire(card, "input", "pointerdown");
        await drag(card, -30);
        window.dispatchEvent(new Event("pointerup"));
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-30]);
    });

    it("drops the drag when the control becomes unavailable", async () => {
        const hass = createHass();
        const card = await mount(hass);
        const slider = find<HTMLInputElement>(card, "input");
        await drag(card, -25);
        await update(card, volume("unavailable"));
        expect(has(card, "input")).toBe(false);
        slider.dispatchEvent(new Event("change"));
        await update(card, volume("-35.5"));
        expect(sliderValue(card)).toBe("-35.5");
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("drops the drag when the maximum drops, even to above the thumb", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await drag(card, -30);
        await update(card, volume("-35.5", limit(-25)));
        expect(sliderValue(card)).toBe("-35.5");
        await drag(card, -26);
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("drops the drag when the card is removed", async () => {
        const hass = createHass();
        const card = await mount(hass);
        await drag(card, -25);
        card.remove();
        await fire(card, "input", "change");
        document.body.append(card);
        await card.updateComplete;
        expect(sliderValue(card)).toBe("-35.5");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("drops the drag when the configuration changes", async () => {
        const hass = createHass({}, {});
        const card = await mount(hass);
        await drag(card, -25);
        card.setConfig({ type: "custom:topping-control-small-card", device_id: OTHER_DEVICE });
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("returns to the entity value after a failed call", async () => {
        const hass = createHass();
        const calls = holdCalls(hass);
        const card = await mount(hass);
        await drag(card, -45);
        await fire(card, "input", "change");
        expect(sliderValue(card)).toBe("-45");
        calls[0]?.reject(new Error("refused"));
        await settle(card);
        expect(sliderValue(card)).toBe("-35.5");
    });
});

describe("the connection to Home Assistant", () => {
    async function connect(
        card: BaseCard,
        changes: Partial<NonNullable<typeof card.hass>>,
    ): Promise<void> {
        card.hass = { ...(card.hass as NonNullable<typeof card.hass>), ...changes };
        await card.updateComplete;
    }

    it("offers no action without one, and says why", async () => {
        const card = await mount(createHass());
        await connect(card, { connected: false });
        expect(usable(card)).toEqual([]);
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(textOf(card, ".notice")).toBe(
            "There is no connection to Home Assistant. The values can be out of date.",
        );
    });

    it("waits for new states after it returns", async () => {
        const hass = createHass();
        const card = await mountDial(hass);
        await connect(card, { connected: false });
        await connect(card, { connected: true });
        expect(usable(card)).toEqual([]);
        await useAll(card);
        expect(hass.callService).not.toHaveBeenCalled();
        await update(card, volume("-60"));
        click(card, ".plus");
        expect(sentLevels(hass)).toEqual([-59.5]);
    });

    it("offers the controls again when nothing changed in the meantime", async () => {
        const card = await mount(createHass());
        await connect(card, { connected: false });
        await connect(card, { connected: true });
        await connect(card, { states: { ...card.hass?.states } });
        expect(has(card, "input")).toBe(true);
        expect(textOf(card, ".notice")).toBe("");
    });

    it("sends nothing from buttons that are still on the page", async () => {
        const hass = createHass();
        const card = await mountDial(hass);
        const buttons = [".plus", ".minus", ".muteControl"].map((name) => find(card, name));
        card.hass = { ...hass, connected: false };
        // Before the card has rendered again.
        buttons.forEach((element) => element.click());
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("sends nothing from elements that are still on the page", async () => {
        const hass = createHass();
        const card = await mount(hass);
        const slider = find<HTMLInputElement>(card, "input");
        const elements = [".muteControl", ".powerControl"].map((name) => find(card, name));
        const select = find<HTMLSelectElement>(card, "#input");
        await drag(card, -25);
        card.hass = { ...hass, connected: false };
        // Before the card has rendered again.
        elements.forEach((element) => element.click());
        slider.dispatchEvent(new Event("change"));
        select.value = "COAX";
        select.dispatchEvent(new Event("change"));
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("starts from the entity after an open call was lost", async () => {
        const hass = createHass();
        const calls = holdCalls(hass);
        const card = await mountDial(hass);
        click(card, ".minus");
        click(card, ".minus");
        await connect(card, { connected: false });
        calls.forEach((call) => call.reject(new Error("connection lost")));
        await settle(card);
        await connect(card, { connected: true, states: { ...card.hass?.states } });
        click(card, ".minus");
        expect(sentLevels(hass)).toEqual([-36, -36.5, -36]);
    });
});

describe("accessibility", () => {
    it("names every control", async () => {
        const card = await mount(createHass());
        expect(usable(card)).toEqual(["Power", "Mute", "Volume", "Input", "Output"]);
        expect(find(card, "input").getAttribute("aria-valuetext")).toBe("−35.5\u00a0dB");
    });

    it("names every button for the volume", async () => {
        expect(usable(await mountDial(createHass()))).toEqual([
            "Power",
            "Decrease volume",
            "Mute",
            "Increase volume",
            "Input",
            "Output",
        ]);
    });

    it("keeps one polite live region for the notice", async () => {
        const card = await mount(createHass());
        const region = find(card, ".notice");
        expect(region.getAttribute("aria-live")).toBe("polite");
        await update(card, { "sensor.control_state": { state: "no_connection" } });
        expect(find(card, ".notice")).toBe(region);
        expect(textOf(card, ".notice")).toBe("There is no connection to the device.");
    });

    it("shows mute with an icon, not only with a colour", async () => {
        const card = await mount(createHass());
        const icon = () => find(card, ".muteControl ha-icon").getAttribute("icon");
        expect(icon()).toBe("mdi:volume-high");
        await update(card, { "switch.mute_control": { state: "on" } });
        expect(icon()).toBe("mdi:volume-off");
    });
});
