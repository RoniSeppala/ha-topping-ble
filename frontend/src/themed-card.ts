/** What the cards have in common: their parts, and the rules for each of them. */

import { type TemplateResult, html, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { repeat } from "lit/directives/repeat.js";

import { BaseCard, openWithKey, selectOptions, switchEntity } from "./base-card";
import { CROSSFEED_PRESETS, type CrossfeedKind, OFF } from "./crossfeed";
import { renderCurve } from "./curve-view";
import { BASIC_ROLES, type EntityRole, isPending, withValue } from "./entities";
import type { LevelSource } from "./input-level";
import { type PeqResponse, readResponse, sameResponse } from "./peq-curve";
import { type EditorHost, PeqEditor } from "./peq-editor";
import { fill, formatNumber, text } from "./text";
import { themedStyles } from "./themed-styles";
import type { CardConfig, ConfigForm, HassEntity } from "./types";
import { PEQ_SLOTS, type Value, choiceName, findOption, isValue, routeIcon } from "./values";
import { parseLevel, stepTarget } from "./volume";

/** The entities of the smallest general card. */
export const THEMED_ROLES = [
    ...BASIC_ROLES,
    "samplingRate",
    "enabledInputs",
    "enabledOutputs",
] as const satisfies readonly EntityRole[];

/** The buttons A and B of the remote control, and the scenes of its buttons C1 and C2. */
const ACTIONS = [
    { role: "buttonAControl", name: "A", functionRole: "buttonAFunction" },
    { role: "buttonBControl", name: "B", functionRole: "buttonBFunction" },
    { role: "sceneC1Control", name: "C1" },
    { role: "sceneC2Control", name: "C2" },
] as const satisfies readonly { role: EntityRole; name: string; functionRole?: EntityRole }[];

/** The entities of these buttons. */
export const ACTION_ROLES: readonly EntityRole[] = ACTIONS.flatMap((action) =>
    "functionRole" in action ? [action.role, action.functionRole] : [action.role],
);

type Action = (typeof ACTIONS)[number];
type Route = "input" | "output";
export type EnabledRole = keyof typeof text.choiceGroups;

/** One choice of a group of buttons. */
export interface Choice {
    label: string;
    active: boolean;
    pending: boolean;
    usable: boolean;
    icon?: string;
    title?: string;
    choose: () => void;
}

export abstract class ThemedCard extends BaseCard {
    static override styles = themedStyles;

    protected override readonly roles: readonly EntityRole[] = THEMED_ROLES;

    /** The kind of crossfeed that was active last, for the switch. */
    private _crossfeedKind: CrossfeedKind = "cPresets";
    /** The crossfeed that a running change asks for. */
    private _wantedCrossfeed: string | undefined;
    /** The button A, B, C1 or C2 whose press has not ended yet. */
    private _running: { action: Action } | undefined;
    /** Lists of enabled choices that were sent and not confirmed yet. */
    private _wantedChoices: Partial<Record<EnabledRole, string[]>> = {};

    protected override _findEntities(): void {
        const old = this._ids;
        super._findEntities();
        if (this._ids !== old) {
            this._wantedChoices = {};
        }
    }

    override setConfig(config: CardConfig): void {
        const device = this._config?.device_id;
        super.setConfig(config);
        if (config.device_id !== device) {
            // The press belongs to the other device.
            this._running = undefined;
        }
    }

    /** Whether the entity exists. One without a value stays visible, but dimmed. */
    protected _has(role: EntityRole): boolean {
        return this._ids[role] !== undefined;
    }

    protected get _power(): string | undefined {
        return (switchEntity(this._entity("powerControl")) ?? withValue(this._entity("power")))
            ?.state;
    }

    protected override contentClass(): string {
        return `content${this._power === "on" ? "" : " off"}`;
    }

    protected _value(role: EntityRole): string | undefined {
        return withValue(this._entity(role))?.state;
    }

    /** The names that are enabled for switching on the device, if they are known. */
    protected _enabled(role: EnabledRole): string[] | undefined {
        return names(this._entity(role), "enabled");
    }

    /** Leave out what the device does not offer, but never the present option. */
    protected _offered(options: string[], role: EnabledRole, active: string | undefined): string[] {
        const enabled = this._enabled(role);
        return enabled
            ? options.filter((option) => enabled.includes(choiceName(option)) || option === active)
            : options;
    }

    /** The input and the sampling rate, or why there is none. */
    protected _stream(): string {
        const power = this._power;
        if (power !== "on") {
            return power === "off" ? text.powerOff : text.offline;
        }
        const rate = parseLevel(this._value("samplingRate"));
        const role = this._value("input") === undefined ? "inputControl" : "input";
        const input = this._value(role);
        const parts = [
            input === undefined ? undefined : this._format(role, input),
            rate === undefined ? undefined : `${formatNumber(rate, 0, 2, this.hass?.locale)}\u00a0kHz`,
        ]
            .filter(Boolean)
            .join(" · ");
        return parts || text.on;
    }

    /** The same on every general card: icon, name, status line and power button. */
    protected _renderHeader(name: string): TemplateResult {
        return html`<div class="header">
            <div class="badge" aria-hidden="true"><ha-icon icon="mdi:audio-video"></ha-icon></div>
            <div class="titles">
                <h2 class="name">${name}</h2>
                <div class="status"><span class="dot" aria-hidden="true"></span>${this._stream()}</div>
            </div>
            ${this._renderRoundButton("powerControl", this._power, text.power, "mdi:power")}
        </div>`;
    }

    /** An add-on has only a title, because the card next to it has the rest. */
    protected _renderTitle(name: string): TemplateResult {
        return html`<h2 class="name title">${name}</h2>`;
    }

    protected _renderMuteButton(): TemplateResult | typeof nothing {
        const state = this._volumeView().muteState;
        const icon = state === "on" ? "mdi:volume-off" : "mdi:volume-high";
        const label = state === "on" || state === "off" ? text.mute : text.muteUnknown;
        return this._renderRoundButton("muteControl", state, label, icon);
    }

    private _renderRoundButton(
        role: "powerControl" | "muteControl",
        state: string | undefined,
        label: string,
        icon: string,
    ): TemplateResult | typeof nothing {
        if (!this._has(role)) {
            return nothing;
        }
        const control = switchEntity(this._entity(role));
        return html`<button
            type="button"
            class="round ${role}"
            aria-label=${label}
            title=${isPending(control) ? text.unconfirmed : label}
            aria-pressed=${state === "on" ? "true" : state === "off" ? "false" : nothing}
            aria-busy=${isPending(control) ? "true" : "false"}
            ?disabled=${!control}
            @click=${() => this._toggle(role)}
        >
            <ha-icon icon=${icon} aria-hidden="true"></ha-icon>
        </button>`;
    }

    /** The volume in words: the level, or that the device is muted. */
    protected _renderLevel(): TemplateResult {
        const { pending, mute } = this._volumeView();
        const busy = pending || isPending(mute);
        return html`<span
            class="level"
            aria-live=${this._drag ? "off" : "polite"}
            aria-busy=${busy ? "true" : "false"}
            title=${busy ? text.unconfirmed : nothing}
            >${this._levelText()}</span
        >`;
    }

    private _levelText(): TemplateResult | string {
        const { level, muted } = this._volumeView();
        if (muted) {
            return html`${text.muted} <span class="muted-level">${level}</span>`;
        }
        return this._muteUnknown
            ? html`${level} <span class="muted-level">${text.muteUnknown}</span>`
            : level;
    }

    /** Whether the device is on, but has not said if it is muted. */
    protected get _muteUnknown(): boolean {
        const { muteState } = this._volumeView();
        // Without an entity for it, there is nothing to say about mute.
        return this._power === "on" && muteState !== undefined && !/^(on|off)$/.test(muteState);
    }

    /** The slider, with the level in it. */
    protected _renderBar(): TemplateResult {
        const { range, shown, level, pending } = this._volumeView();
        // The level is there twice, so that it can be read on and next to the filled part.
        return html`<div
            class="bar ${range ? "" : "fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${pending ? "true" : "false"}
        >
            ${this._renderLevel()}
            ${range && shown !== undefined
                ? html`<div class="fill" aria-hidden="true"><span>${this._levelText()}</span></div>
                      ${this._renderRange(range, shown, level, pending)}`
                : nothing}
        </div>`;
    }

    /** The buttons below a slider or dial: quieter, mute and louder. */
    protected _renderSteps(): TemplateResult {
        return html`<div class="steps">
            ${this._renderStep(-1)} ${this._renderMuteButton()} ${this._renderStep(1)}
        </div>`;
    }

    /** A button that changes the volume by one step of the device. */
    private _renderStep(direction: 1 | -1): TemplateResult | typeof nothing {
        if (!this._has("volumeControl")) {
            return nothing;
        }
        const { range, shown } = this._volumeView();
        const name = direction > 0 ? "plus" : "minus";
        const label = direction > 0 ? text.volumeUp : text.volumeDown;
        // At the end of the range, the button keeps the focus and does nothing.
        const possible =
            range && shown !== undefined && stepTarget(range, shown, direction) !== undefined;
        return html`<button
            type="button"
            class="round ${name}"
            aria-label=${label}
            title=${label}
            ?disabled=${!range}
            aria-disabled=${possible ? "false" : "true"}
            @click=${() => this._stepVolume(direction)}
        >
            <ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>
        </button>`;
    }

    /** How far the volume control is turned up, from 0 to 1. */
    protected _share(): number {
        const { range, shown } = this._volumeView();
        const top = this._drag?.top ?? Math.max(range?.ceiling ?? -Infinity, shown ?? -Infinity);
        return range && shown !== undefined && top > range.min
            ? (shown - range.min) / (top - range.min)
            : 0;
    }

    /** Every choice of an input or output, or only the present one if none can be made. */
    private _route(route: Route) {
        const role = `${route}Control` as const;
        const control = this._entity(role);
        const options = selectOptions(control);
        const active = options ? control?.state : (this._value(route) ?? control?.state);
        const known = active !== undefined && !["unavailable", "unknown"].includes(active);
        const listed =
            options ?? this._enabled(route === "input" ? "enabledInputs" : "enabledOutputs") ?? [];
        // The present one can be missing, because the device can use one that is not enabled.
        const shown = known && !listed.includes(active) ? [...listed, active] : listed;
        return { role, control, shown, active, usable: options !== undefined };
    }

    protected _routes(route: Route): Choice[] {
        const { role, control, shown, active, usable } = this._route(route);
        return shown.map((name) => ({
            label: this._format(role, name),
            icon: routeIcon(route, name),
            active: name === active,
            pending: name === active && isPending(control),
            usable,
            choose: () => void this._selectOption(role, name),
        }));
    }

    /** The input and the output as lists, next to each other if there is room. */
    protected _renderRouteLists(): TemplateResult {
        const list = (route: Route, label: string) =>
            html`<div class="group ${route}">
                <div class="label" aria-hidden="true">${label}</div>
                ${this._renderRouteList(route, label)}
            </div>`;
        return html`<div class="routes">
            ${list("input", text.input)} ${list("output", text.output)}
        </div>`;
    }

    private _renderRouteList(route: Route, label: string): TemplateResult {
        const { role, control, shown, active, usable } = this._route(route);
        return this._renderList(
            route,
            label,
            shown.map((name) => [name, this._format(role, name)]),
            active,
            usable,
            isPending(control),
            (name) => void this._selectOption(role, name),
        );
    }

    /** The choices of a list as buttons, for lists with a few short options. */
    protected _optionChoices(role: EntityRole): Choice[] {
        const control = this._entity(role);
        return (selectOptions(control) ?? []).map((option) => ({
            label: this._format(role, option),
            active: option === control?.state,
            pending: option === control?.state && isPending(control),
            usable: true,
            choose: () => void this._selectOption(role, option),
        }));
    }

    protected _renderChoices(
        kind: "pills" | "segments" | "tiles",
        label: string,
        choices: Choice[],
        extra = "",
    ): TemplateResult {
        // Two even rows, before a row gets too full.
        const columns = choices.length > 4 ? Math.ceil(choices.length / 2) : choices.length || 1;
        return html`<div
            class="${kind} ${extra} ${columns > 3 ? "tight" : ""}"
            style="--columns: ${columns}"
            role="group"
            aria-label=${label}
        >
            ${choices.length === 0
                ? html`<span class="empty">${text.unavailable}</span>`
                : repeat(
                      choices,
                      // A button that is held must not become one for another choice.
                      ({ label: name }) => name,
                      (choice) =>
                          html`<button
                              type="button"
                              aria-pressed=${choice.active ? "true" : "false"}
                              aria-busy=${choice.pending ? "true" : "false"}
                              title=${choice.title ?? (choice.pending ? text.unconfirmed : nothing)}
                              ?disabled=${!choice.usable}
                              @click=${choice.choose}
                          >
                              ${choice.icon
                                  ? html`<ha-icon icon=${choice.icon} aria-hidden="true"></ha-icon>`
                                  : nothing}
                              <span>${choice.label}</span>
                              ${kind === "tiles" && choice.active
                                  ? html`<ha-icon
                                        class="check"
                                        icon="mdi:check"
                                        aria-hidden="true"
                                    ></ha-icon>`
                                  : nothing}
                          </button>`,
                  )}
        </div>`;
    }

    /** An on and off switch. While the state is unknown, both can be chosen. */
    protected _renderSwitch(role: "peqControl", label: string): TemplateResult {
        const entity = this._entity(role);
        if (entity?.state === "unknown") {
            const set = (service: "turn_on" | "turn_off", name: string): Choice => ({
                label: name,
                active: false,
                pending: isPending(entity),
                usable: true,
                choose: () => void this._call(role, service),
            });
            return this._renderChoices(
                "segments",
                `${label}: ${text.unknown}`,
                [set("turn_off", text.off), set("turn_on", text.on)],
                `small ${role}`,
            );
        }
        const control = switchEntity(entity);
        return renderSwitch(role, label, control?.state === "on", control, () =>
            this._toggle(role),
        );
    }

    protected _renderList(
        id: string,
        label: string,
        options: [value: string, label: string][],
        active: string | undefined,
        usable: boolean,
        pending: boolean,
        choose: (option: string) => void,
    ): TemplateResult {
        const known = options.some(([value]) => value === active);
        return html`<select
            id=${id}
            aria-label=${label}
            aria-busy=${pending ? "true" : "false"}
            title=${pending ? text.unconfirmed : nothing}
            ?disabled=${!usable}
            @keydown=${openWithKey}
            @change=${(event: Event) => {
                choose((event.currentTarget as HTMLSelectElement).value);
                this.requestUpdate();
            }}
        >
            ${known
                ? nothing
                : html`<option value="" disabled .selected=${live(true)}>
                      ${usable ? text.unknown : text.unavailable}
                  </option>`}
            ${options.map(
                ([value, name]) =>
                    html`<option value=${value} .selected=${live(value === active)}>
                        ${name}
                    </option>`,
            )}
        </select>`;
    }

    /** A list for one selector, without what the device does not offer. */
    protected _renderEntityList(
        role: EntityRole,
        label: string,
        enabled: EnabledRole,
        name: (option: string) => string = (option) => this._format(role, option),
    ): TemplateResult {
        const control = this._entity(role);
        // A slot can be unknown and still be selected.
        const all = names(control, "options");
        const usable = control !== undefined && control.state !== "unavailable" && all !== undefined;
        const active = withValue(control)?.state;
        const options = usable ? this._offered(all, enabled, active) : [];
        return this._renderList(
            role,
            label,
            options.map((option) => [option, name(option)]),
            active,
            usable,
            isPending(control),
            (option) => {
                if (active === undefined && all?.includes(option)) {
                    void this._call(role, "select_option", { option });
                } else {
                    void this._selectOption(role, option);
                }
            },
        );
    }

    protected _renderPeqList(label: string): TemplateResult {
        return this._renderEntityList("peqSlotControl", label, "enabledPeqSlots", (slot) =>
            this._slotName(slot),
        );
    }

    /** The name of a slot in the lists, for example "Timeless II (EQ1)". */
    protected _slotName(slot: string): string {
        const name = this._config?.peq_names?.[slot]?.trim() || this._profileName(slot);
        return name ? fill(text.peqName, { name, slot }) : this._format("peqSlotControl", slot);
    }

    /** The name of a PEQ profile on the device, which is free text of the user. */
    private _profileName(slot: string): string | undefined {
        const names = this._entity("peqBoost")?.attributes["names"];
        const name =
            typeof names === "object" && names !== null && Object.hasOwn(names, slot)
                ? (names as Record<string, unknown>)[slot]
                : undefined;
        return typeof name === "string" ? name.trim() : undefined;
    }

    /** The active PEQ profile and the switch of the PEQ. */
    protected _renderProfile(): TemplateResult | typeof nothing {
        const list = this._has("peqSlotControl");
        const power = this._has("peqControl");
        return list || power
            ? html`<div class="field">
                  <div class="field-head">
                      <span>${list ? text.peqProfile : text.peq}</span>
                      ${power ? this._renderSwitch("peqControl", text.peq) : nothing}
                  </div>
                  ${list ? this._renderPeqList(text.peqProfile) : nothing}
              </div>`
            : nothing;
    }

    /** High gain and crossfeed, each as a button that turns it on or off. */
    protected _renderChips(): TemplateResult | typeof nothing {
        const chips = [this._renderGainChip(), this._renderCrossfeedChip()];
        return chips.some((chip) => chip !== nothing)
            ? html`<div class="chips">${chips}</div>`
            : nothing;
    }

    private _renderGainChip(): TemplateResult | typeof nothing {
        const gain = this._value("gainControl");
        return this._has("gainControl")
            ? this._renderChip(
                  "gain",
                  "mdi:lightning-bolt",
                  text.highGain,
                  // The gain stays visible while it cannot be changed.
                  isValue(gain ?? this._value("gain"), "high"),
                  gain !== undefined,
                  isPending(this._entity("gainControl")),
                  () => this._toggleGain(),
              )
            : nothing;
    }

    private _renderCrossfeedChip(): TemplateResult | typeof nothing {
        const type = this._value("crossfeedTypeControl");
        return this._has("crossfeedTypeControl")
            ? this._renderChip(
                  "crossfeed",
                  "mdi:headphones-settings",
                  text.crossfeed,
                  type !== undefined && !isValue(type, "off"),
                  type !== undefined,
                  this._crossfeedPending,
                  () => this._toggleCrossfeed(),
              )
            : nothing;
    }

    private _renderChip(
        name: string,
        icon: string,
        label: string,
        on: boolean,
        usable: boolean,
        pending: boolean,
        toggle: () => void,
    ): TemplateResult {
        return html`<button
            type="button"
            class="chip ${name}"
            aria-pressed=${on ? "true" : "false"}
            aria-busy=${pending ? "true" : "false"}
            title=${pending ? text.unconfirmed : nothing}
            ?disabled=${!usable}
            @click=${toggle}
        >
            <ha-icon icon=${icon} aria-hidden="true"></ha-icon>${label}
        </button>`;
    }

    protected _renderCurve(tall = false): TemplateResult | typeof nothing {
        const attributes = this._entity("peqBoost")?.attributes;
        const left = readResponse(attributes?.["left"]);
        const right = readResponse(attributes?.["right"]);
        if (!left || !right) {
            return nothing;
        }
        const off = this._entity("peqControl")?.state === "off";
        const flat: PeqResponse = { gain: 0, filters: [] };
        const channels = off ? [flat] : sameResponse(left, right) ? [left] : [left, right];
        return renderCurve({ channels, off, tall, locale: this.hass?.locale });
    }

    /** Whether the card shows the input level if its configuration does not say. */
    protected readonly levelByDefault: boolean = true;

    /** Where the level at the input comes from, unless the card does not show it. */
    protected _levelSource(): LevelSource | undefined {
        const connection = this.hass?.connection;
        const entityId = this._ids.input;
        const input = this._entity("input")?.state;
        return connection && entityId && this._isLive() && (this._config?.["input_level"] ?? this.levelByDefault)
            ? {
                  connection,
                  entityId,
                  isAvailable: input !== undefined && input !== "unavailable",
                  locale: this.hass?.locale,
              }
            : undefined;
    }

    /** The editor of the filters, which works in every card in the same way. */
    protected _createEditor(): PeqEditor {
        return new PeqEditor(this._editorHost());
    }

    /** What the parts for the PEQ need from the card. */
    protected _editorHost(): EditorHost {
        return {
            hass: () => this.hass,
            isLive: () => this._isLive(),
            entity: (role) => this._entity(role),
            has: (role) => this._has(role),
            requestUpdate: () => {
                this.requestUpdate();
                return this.updateComplete;
            },
            renderList: (...options) => this._renderList(...options),
        };
    }

    protected _renderFilterList(): TemplateResult {
        return this._renderEntityList("filterControl", text.filter, "enabledFilters");
    }

    /** Off, the name of the preset, or nothing if it is not known. */
    protected _crossfeed(): string | undefined {
        const type = this._value("crossfeedTypeControl");
        if (isValue(type, "off")) {
            return OFF;
        }
        const presets = CROSSFEED_PRESETS.filter(({ kind }) => isValue(type, kind));
        this._crossfeedKind = presets[0]?.kind ?? this._crossfeedKind;
        return presets.find(({ role, value }) => isValue(this._value(role), value))?.name;
    }

    protected get _crossfeedPending(): boolean {
        return (
            this._wantedCrossfeed !== undefined ||
            (["crossfeedTypeControl", "crossfeedCControl", "crossfeedSControl"] as const).some(
                (role) => isPending(this._entity(role)),
            )
        );
    }

    protected _renderCrossfeedList(): TemplateResult {
        const active = this._wantedCrossfeed ?? this._crossfeed();
        const enabled = this._enabled("enabledCrossfeed");
        const type = this._entity("crossfeedTypeControl");
        const usable = withValue(type) !== undefined;
        const off = findOption(names(type, "options"), "off");
        const options: [string, string][] =
            off === undefined ? [] : [[OFF, this._format("crossfeedTypeControl", off)]];
        for (const { name, role, value } of CROSSFEED_PRESETS) {
            const option = this._presetOption(role, value);
            if (option !== undefined && (!enabled || enabled.includes(name) || name === active)) {
                options.push([name, this._format(role, option)]);
            }
        }
        return this._renderList(
            "crossfeed",
            text.crossfeed,
            usable ? options : [],
            active,
            usable,
            this._crossfeedPending,
            (name) => void this._chooseCrossfeed(name),
        );
    }

    /** The option of a preset. Its entity lists it also while the other kind is active. */
    private _presetOption(role: EntityRole, value: Value): string | undefined {
        return findOption(listOf(this._entity(role), "options"), value);
    }

    /** Select the kind first, and then the preset, which is available only with its kind. */
    private async _chooseCrossfeed(name: string): Promise<void> {
        const present = this._wantedCrossfeed ?? this._crossfeed();
        const type = withValue(this._entity("crossfeedTypeControl"));
        const preset = CROSSFEED_PRESETS.find((item) => item.name === name);
        const wantedType = findOption(names(type, "options"), preset?.kind ?? "off");
        if (name === present || wantedType === undefined || (!preset && name !== OFF)) {
            return;
        }
        const newer = this._wantedCrossfeed !== undefined;
        const ids = this._ids;
        this._wantedCrossfeed = name;
        this.requestUpdate();
        let going = true;
        if (type?.state !== wantedType || newer) {
            going = await this._call("crossfeedTypeControl", "select_option", {
                option: wantedType,
            });
        }
        // Another choice or another device can have replaced this one in the meantime.
        const current = this._wantedCrossfeed === name && this._ids === ids && this._isLive();
        const option = preset && this._presetOption(preset.role, preset.value);
        if (going && preset && option !== undefined && current) {
            await this._call(preset.role, "select_option", { option });
        }
        if (this._wantedCrossfeed === name) {
            this._wantedCrossfeed = undefined;
        }
        this.requestUpdate();
    }

    /** The kind from before, unless only the other one has an enabled preset. */
    private _kind(): CrossfeedKind {
        const enabled = this._enabled("enabledCrossfeed");
        const kinds = CROSSFEED_PRESETS.filter(({ name }) => enabled?.includes(name)).map(
            ({ kind }) => kind,
        );
        return kinds.includes(this._crossfeedKind)
            ? this._crossfeedKind
            : (kinds[0] ?? this._crossfeedKind);
    }

    /** Turn the crossfeed on with the preset that the device kept, or off. */
    protected _toggleCrossfeed(): void {
        const type = this._value("crossfeedTypeControl");
        // Reads the present kind, which is the one to return to.
        this._crossfeed();
        // A preset that waits for its kind must not follow this.
        this._wantedCrossfeed = undefined;
        this._selectValue("crossfeedTypeControl", isValue(type, "off") ? this._kind() : "off");
    }

    /** The buttons A, B, C1 and C2, with what they do and when they cannot be used. */
    protected _renderActions(titled = true): TemplateResult | typeof nothing {
        const actions = ACTIONS.filter(({ role }) => this._has(role));
        return actions.length === 0
            ? nothing
            : html`<div class="group actions">
                  ${titled
                      ? html`<div class="label" aria-hidden="true">${text.actions.title}</div>`
                      : nothing}
                  <div class="keys" role="group" aria-label=${text.actions.title}>
                      ${actions.map((action) => this._renderAction(action))}
                  </div>
                  <p class="subtitle" id="actions-note" aria-live="polite">
                      ${this._actionsNote(actions)}
                  </p>
              </div>`;
    }

    private _renderAction(action: Action): TemplateResult {
        const running = this._running?.action === action;
        return html`<button
            type="button"
            class="key ${action.role}"
            aria-describedby="actions-note"
            aria-busy=${running ? "true" : "false"}
            aria-disabled=${this._running && !running ? "true" : "false"}
            ?disabled=${!isPressable(this._entity(action.role))}
            @click=${() => void this._press(action)}
        >
            <span class="key-name">${action.name}</span>
            <span class="key-label">${this._actionLabel(action)}</span>
        </button>`;
    }

    /** What a button does. The entity with the function can be disabled in Home Assistant. */
    private _actionLabel(action: Action): string | typeof nothing {
        if (!("functionRole" in action)) {
            return text.actions.scene;
        }
        const assigned = this._value(action.functionRole);
        return assigned === undefined ? nothing : this._format(action.functionRole, assigned);
    }

    private _actionsNote(actions: readonly Action[]): string {
        if (this._running) {
            return "functionRole" in this._running.action ? text.actions.pressing : text.actions.recalling;
        }
        // The notice of the card explains everything that is not special to these buttons.
        if (this._value("controlState") === "available") {
            if (isValue(this._entity("outputMode")?.state, "dac")) {
                return text.actions.dacMode;
            }
            // Apart from DAC mode, only A and B have a rule of their own.
            const blocked = actions.filter(({ role }) => !isPressable(this._entity(role)));
            if (blocked.length > 0 && blocked.every((action) => "functionRole" in action)) {
                return text.actions.unknownFunction;
            }
        }
        return text.actions.hint;
    }

    /** One press at a time, because the device refuses the next one until this one has ended. */
    private async _press(action: Action): Promise<void> {
        if (this._running || !isPressable(this._entity(action.role))) {
            return;
        }
        const running = (this._running = { action });
        this.requestUpdate();
        await this._call(action.role, "press");
        // The card can show another device by now, with a press of its own.
        if (this._running === running) {
            this._running = undefined;
        }
        this.requestUpdate();
    }

    protected _toggleGain(): void {
        this._selectValue(
            "gainControl",
            isValue(this._value("gainControl"), "high") ? "low" : "high",
        );
    }

    protected _renderChoiceGroup(
        group: EnabledRole,
        label: string = text.choiceGroups[group],
    ): TemplateResult {
        const entity = this._isLive() ? this._entity(group) : undefined;
        const enabled = this._wantedChoices[group] ?? names(entity, "enabled");
        const all = names(entity, "choices") ?? [];
        const usable = enabled !== undefined && this._choicesUsable;
        const present = this._present(group);
        const choices = all.map((name): Choice => {
            const active = enabled?.includes(name) ?? false;
            const locked = active && name === present;
            return {
                label: name,
                active,
                pending: this._wantedChoices[group] !== undefined,
                usable: usable && !locked,
                ...(locked ? { title: text.choiceInUse, icon: "mdi:check" } : {}),
                choose: () => void this._setChoice(group, name, !active),
            };
        });
        return html`<div class="choice-group ${group}">
            <div class="label" aria-hidden="true">${label}</div>
            ${this._renderChoices("pills", label, choices)}
        </div>`;
    }

    /** Home Assistant can have the sensor disabled. The integration checks it anyway. */
    protected get _choicesUsable(): boolean {
        return !this._has("controlState") || this._value("controlState") === "available";
    }

    /** The name of the choice in use, which the device would leave at once. */
    private _present(group: EnabledRole): string | undefined {
        const roles: Record<EnabledRole, EntityRole> = {
            enabledInputs: "input",
            enabledOutputs: "output",
            enabledPeqSlots: "peqSlotControl",
            enabledFilters: "filterControl",
            enabledCrossfeed: "crossfeedTypeControl",
        };
        if (group === "enabledCrossfeed") {
            const name = this._crossfeed();
            return CROSSFEED_PRESETS.some((preset) => preset.name === name) ? name : undefined;
        }
        const value = this._value(roles[group]);
        return value === undefined ? undefined : choiceName(value);
    }

    /** The device keeps one list for each group, so the whole list is sent. */
    private async _setChoice(group: EnabledRole, name: string, on: boolean): Promise<void> {
        const entity = this._isLive() ? this._entity(group) : undefined;
        const enabled = this._wantedChoices[group] ?? names(entity, "enabled");
        const all = names(entity, "choices");
        const id = this._ids[group];
        const locked = !on && name === this._present(group);
        if (!enabled || !all || id === undefined || locked || !this._choicesUsable) {
            return;
        }
        const wanted = this._wantedChoices;
        const list = all.filter((item) => (item === name ? on : enabled.includes(item)));
        wanted[group] = list;
        this._onAction();
        this.requestUpdate();
        try {
            await this.hass?.callService(
                "topping_control",
                "set_enabled_choices",
                { choices: list },
                { entity_id: id },
            );
        } catch (error) {
            if (this._ids[group] === id) {
                this._onRefusal(error, group);
            }
        }
        if (wanted[group] === list) {
            delete wanted[group];
        }
        this.requestUpdate();
    }
}

/** The state of a button is the time of its last press, so an unknown one can be pressed. */
function isPressable(entity: HassEntity | undefined): boolean {
    return entity !== undefined && entity.state !== "unavailable";
}

/** The switch of the cards. Home Assistant loads its own one only when it needs it. */
export function renderSwitch(
    name: string,
    label: string,
    on: boolean,
    control: HassEntity | undefined,
    toggle: () => void,
    pending = isPending(control),
): TemplateResult {
    return html`<button
        type="button"
        role="switch"
        class="switch ${name}"
        aria-label=${label}
        title=${pending ? text.unconfirmed : label}
        aria-checked=${on ? "true" : "false"}
        aria-busy=${pending ? "true" : "false"}
        ?disabled=${!control}
        @click=${toggle}
    >
        <span class="knob"></span>
    </button>`;
}

/** A list of names in an attribute, or nothing for anything else. */
export function names(entity: HassEntity | undefined, attribute: string): string[] | undefined {
    return entity?.state === "unavailable" ? undefined : listOf(entity, attribute);
}

/** The same, also for an entity that is not available. */
function listOf(entity: HassEntity | undefined, attribute: string): string[] | undefined {
    const value = entity?.attributes[attribute];
    return Array.isArray(value) && value.every((item): item is string => typeof item === "string")
        ? value
        : undefined;
}

/** The part of the configuration that names the PEQ slots. */
export function checkPeqNames({ peq_names: own }: CardConfig): void {
    if (own === undefined) {
        return;
    }
    if (typeof own !== "object" || own === null || Array.isArray(own)) {
        throw new Error("The card option peq_names must list names by slot, such as EQ1");
    }
    for (const [slot, name] of Object.entries(own)) {
        if (!PEQ_SLOTS.includes(slot)) {
            throw new Error(`The card option peq_names has the unknown slot ${slot}`);
        }
        // The editor can leave a cleared name behind without a value.
        if (name !== undefined && typeof name !== "string") {
            throw new Error(`The name of ${slot} in the card option peq_names must be text`);
        }
    }
}

/** The option that hides the input level on a card with other content. */
export function checkInputLevel({ input_level: shown }: CardConfig): void {
    if (shown !== undefined && typeof shown !== "boolean") {
        throw new Error("The card option input_level must be true or false");
    }
}

/** The form with this option after the name. */
export function withInputLevel(form: ConfigForm, byDefault: boolean): ConfigForm {
    const [device, name, ...rest] = form.schema;
    const level = { name: "input_level", default: byDefault, selector: { boolean: {} } };
    return {
        ...form,
        schema: [device, name, level, ...rest].filter((field) => field !== undefined),
    };
}

/** The editor with a section for the names of the PEQ slots. */
export function withPeqNames(form: ConfigForm): ConfigForm {
    return {
        schema: [
            ...form.schema,
            {
                name: "peq_names",
                type: "expandable",
                title: text.peqNames,
                schema: PEQ_SLOTS.map((name) => ({ name, selector: { text: {} } })),
            },
        ],
        computeLabel: (field) => (PEQ_SLOTS.includes(field.name) ? field.name : form.computeLabel(field)),
    };
}
