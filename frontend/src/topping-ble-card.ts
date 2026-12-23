import { LitElement, type TemplateResult, html, nothing } from "lit";
import { live } from "lit/directives/live.js";

import {
    type EntityIds,
    type EntityRole,
    findDevice,
    findEntities,
    isControl,
    isPending,
    withValue,
} from "./entities";
import { describeNotice } from "./notice";
import { styles } from "./styles";
import { formatDb, text } from "./text";
import type { CardConfig, ConfigForm, GridOptions, HassEntity, HomeAssistant } from "./types";
import { type VolumeRange, clampLevel, parseLevel, readStep, readVolume, stepTarget } from "./volume";

const CARD_TYPE = "topping-ble-card";
/** How long a browser may take to report a released slider. */
const RELEASE_MS = 100;

/** A slider that the user holds. Its range is frozen, so the thumb stays put. */
interface Drag {
    value: number;
    top: number;
    range: VolumeRange;
}

/** Volume calls that have not settled yet. */
interface VolumeRequest {
    /** The level that the entity showed last. */
    level: number;
    /** The targets that the entity can still show, oldest first. */
    targets: number[];
    target: number;
    calls: number;
}

export class ToppingBleCard extends LitElement {
    static override properties = {
        hass: { attribute: false, noAccessor: true },
        _config: { state: true },
        _drag: { state: true },
    };

    static override styles = styles;

    declare _config: CardConfig | undefined;
    declare private _drag: Drag | undefined;

    private _hass: HomeAssistant | undefined;
    private _ids: EntityIds = {};
    /** The entities as the card last saw them. */
    private _seen: (HassEntity | undefined)[] = [];
    /** The states from before a lost connection, until new ones arrive. */
    private _staleStates: HomeAssistant["states"] | undefined;
    /** The options of calls that have not settled yet. */
    private _requested: Partial<Record<EntityRole, string>> = {};
    private _request: VolumeRequest | undefined;
    /** After a cancelled drag, ignore the slider until the next gesture. */
    private _ignoreSlider = false;
    private _releaseTimer: ReturnType<typeof setTimeout> | undefined;

    static getConfigForm(): ConfigForm {
        return {
            schema: [
                {
                    name: "device_id",
                    required: true,
                    selector: { device: { filter: { integration: "topping_ble" } } },
                },
                { name: "name", selector: { text: {} } },
            ],
            computeLabel: (field) => text.form[field.name],
        };
    }

    static getStubConfig(hass: HomeAssistant): Partial<CardConfig> {
        const deviceId = findDevice(hass.entities);
        return deviceId ? { device_id: deviceId } : {};
    }

    setConfig(config: CardConfig): void {
        if (typeof config !== "object" || config === null || Array.isArray(config)) {
            throw new Error("The card configuration must be an object");
        }
        for (const key of ["device_id", "name"]) {
            if (config[key] !== undefined && typeof config[key] !== "string") {
                throw new Error(`The card option ${key} must be text`);
            }
        }
        this._forgetVolume();
        this._config = config;
        this._findEntities();
    }

    getCardSize(): number {
        return 6;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    get hass(): HomeAssistant | undefined {
        return this._hass;
    }

    /** Set on every state change in the home, so skip what the card does not use. */
    set hass(hass: HomeAssistant | undefined) {
        const old = this._hass;
        const wasLive = this._isLive();
        this._hass = hass;
        if (hass?.connected === false) {
            this._staleStates = hass.states;
        } else if (hass?.states !== this._staleStates) {
            this._staleStates = undefined;
        }
        const deviceId = this._config?.device_id;
        if (old?.entities !== hass?.entities) {
            this._findEntities();
        } else if (
            wasLive === this._isLive() &&
            old?.locale?.language === hass?.locale?.language &&
            (!deviceId || old?.devices[deviceId] === hass?.devices[deviceId]) &&
            Object.values(this._ids).every((id, i) => this._seen[i] === hass?.states[id])
        ) {
            return;
        }
        this._seen = Object.values(this._ids).map((id) => hass?.states[id]);
        this._checkVolume();
        this.requestUpdate();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this._forgetVolume();
    }

    private _findEntities(): void {
        const deviceId = this._config?.device_id;
        this._ids = this._hass && deviceId ? findEntities(this._hass.entities, deviceId) : {};
        this._seen = [];
        this._requested = {};
    }

    /**
     * Whether the states are current. The frontend keeps the old ones while the
     * connection is lost, and for a moment after it returns. It can also hold a
     * call back and send it after it reconnects.
     */
    private _isLive(): boolean {
        return this._staleStates === undefined;
    }

    /** The entity of a role. Without current states, there is nothing to control. */
    private _entity(role: EntityRole): HassEntity | undefined {
        if (isControl(role) && !this._isLive()) {
            return undefined;
        }
        const id = this._ids[role];
        return id === undefined ? undefined : this._hass?.states[id];
    }

    /** Send one command. Home Assistant shows the error of a failed one. */
    private async _call(
        role: EntityRole,
        service: string,
        data: Record<string, unknown> = {},
    ): Promise<boolean> {
        const id = this._ids[role];
        if (id === undefined || !this._hass) {
            return false;
        }
        const domain = id.split(".", 1)[0] as string;
        try {
            await this._hass.callService(domain, service, data, { entity_id: id });
            return true;
        } catch {
            return false;
        } finally {
            this.requestUpdate();
        }
    }

    private _toggle(role: "powerControl" | "muteControl"): void {
        const state = this._entity(role)?.state;
        if (state === "on") {
            void this._call(role, "turn_off");
        } else if (state === "off") {
            void this._call(role, "turn_on");
        }
    }

    private async _select(role: "inputControl" | "outputControl", event: Event): Promise<void> {
        const option = (event.target as HTMLSelectElement).value;
        const entity = this._entity(role);
        const present = entity?.state;
        // The present option also has to be sent if another one is on its way.
        const wanted = option !== present || option !== (this._requested[role] ?? present);
        if (!selectOptions(entity)?.includes(option) || !wanted) {
            this.requestUpdate();
            return;
        }
        const requested = this._requested;
        requested[role] = option;
        await this._call(role, "select_option", { option });
        if (requested[role] === option) {
            delete requested[role];
        }
    }

    private _volume(): VolumeRange | undefined {
        return readVolume(withValue(this._entity("volumeControl")));
    }

    /** Drop what no longer holds after the entity changed. */
    private _checkVolume(): void {
        const range = this._volume();
        const drag = this._drag;
        if (
            drag &&
            (!range ||
                range.ceiling < drag.range.ceiling ||
                range.min !== drag.range.min ||
                range.step !== drag.range.step)
        ) {
            this._cancelDrag();
        }
        const request = this._request;
        if (request && range?.level !== request.level) {
            // The entity shows the requested targets in turn. Any other level
            // comes from elsewhere, and the next step has to start from it.
            const index = range ? request.targets.indexOf(range.level) : -1;
            if (range && index >= 0) {
                request.level = range.level;
                request.targets.splice(0, index);
            } else {
                this._request = undefined;
            }
        }
    }

    private _forgetVolume(): void {
        if (this._drag) {
            this._cancelDrag();
        }
        this._request = undefined;
        this.requestUpdate();
    }

    private _cancelDrag(): void {
        clearTimeout(this._releaseTimer);
        window.removeEventListener("pointerup", this._endGesture);
        this._drag = undefined;
        this._ignoreSlider = true;
        this.requestUpdate();
    }

    private async _setVolume(range: VolumeRange, target: number): Promise<void> {
        const request = (this._request ??= { level: range.level, targets: [], target, calls: 0 });
        request.targets.push(target);
        request.target = target;
        const call = ++request.calls;
        this.requestUpdate();
        const succeeded = await this._call("volumeControl", "set_value", { value: target });
        if (this._request === request && (!succeeded || call === request.calls)) {
            this._request = undefined;
            this.requestUpdate();
        }
    }

    private _stepVolume(direction: 1 | -1): void {
        if (this._drag) {
            this._cancelDrag();
        }
        const range = this._volume();
        const target = range && stepTarget(range, this._request?.target ?? range.level, direction);
        if (range && target !== undefined) {
            void this._setVolume(range, target);
        }
    }

    private _startGesture(event: Event): void {
        clearTimeout(this._releaseTimer);
        this._ignoreSlider = false;
        if (event.type === "pointerdown") {
            this._drag = undefined;
            // The pointer can be released outside the slider.
            window.addEventListener("pointerup", this._endGesture, { once: true });
        }
    }

    /**
     * Browsers can leave out the change event when the thumb is back where it
     * started. A drag that stays open would hide newer levels.
     */
    private _endGesture = (): void => {
        clearTimeout(this._releaseTimer);
        this._releaseTimer = setTimeout(() => {
            this._drag = undefined;
        }, RELEASE_MS);
    };

    private _dragVolume(event: Event): void {
        const slider = event.target as HTMLInputElement;
        const range = this._volume();
        const value = parseLevel(slider.value);
        if (this._ignoreSlider || !range || value === undefined) {
            this.requestUpdate();
            return;
        }
        this._drag = this._drag
            ? { ...this._drag, value }
            : { value, top: Number(slider.max), range };
    }

    private _releaseVolume(): void {
        const drag = this._drag;
        this._drag = undefined;
        this._ignoreSlider = false;
        this.requestUpdate();
        const range = this._volume();
        // Without a drag, this is the end of a cancelled one.
        if (!drag || !range) {
            return;
        }
        const present = this._request?.target ?? range.level;
        const target = clampLevel(range, drag.value);
        if (drag.value !== present && target !== present) {
            void this._setVolume(range, target);
        }
    }

    override render() {
        const hass = this._hass;
        const config = this._config;
        if (!hass || !config) {
            return nothing;
        }
        const device = config.device_id ? hass.devices[config.device_id] : undefined;
        const name = config.name || device?.name_by_user || device?.name || text.defaultName;
        if (Object.keys(this._ids).length === 0) {
            return html`<ha-card>
                <div class="content">
                    <h2 class="name">${name}</h2>
                    <p class="hint secondary">
                        ${config.device_id ? text.hint.notFound : text.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;
        }
        const notice = this._isLive()
            ? describeNotice((role) => this._entity(role))
            : text.notice.disconnected;
        return html`<ha-card>
            <div class="content" @keydown=${ignoreHeldKey}>
                ${this._renderHeader(name)} ${this._renderVolume()}
                <div class="routes">
                    ${this._renderRoute("input", text.input)}
                    ${this._renderRoute("output", text.output)}
                </div>
                <div class="notice" role="status" aria-live="polite">
                    ${notice ? html`<p>${notice}</p>` : nothing}
                </div>
            </div>
        </ha-card>`;
    }

    private _renderHeader(name: string): TemplateResult {
        const control = switchEntity(this._entity("powerControl"));
        const state = (control ?? this._entity("power"))?.state;
        const status =
            state === "on" ? text.powerOn : state === "off" ? text.powerOff : text.unknown;
        return html`<div class="row">
            <div class="grow">
                <h2 class="name">${name}</h2>
                <div class="status secondary">
                    <span class="visually-hidden">${text.power}: </span>${status}
                    ${renderUnconfirmed(isPending(control))}
                </div>
            </div>
            ${control
                ? this._renderToggle("powerControl", control, text.power, "mdi:power")
                : nothing}
        </div>`;
    }

    private _renderToggle(
        role: "powerControl" | "muteControl",
        control: HassEntity,
        label: string,
        icon: string,
    ): TemplateResult {
        return html`<button
            type="button"
            class=${role}
            aria-label=${label}
            title=${label}
            aria-pressed=${control.state === "on" ? "true" : "false"}
            aria-busy=${isPending(control) ? "true" : "false"}
            @click=${() => this._toggle(role)}
        >
            <ha-icon icon=${icon} aria-hidden="true"></ha-icon>
        </button>`;
    }

    private _renderVolume(): TemplateResult {
        const control = this._entity("volumeControl");
        const range = this._volume();
        const shown = range
            ? (this._drag?.value ?? this._request?.target ?? range.level)
            : parseLevel(this._entity("volume")?.state);
        const level =
            shown === undefined
                ? text.unknown
                : formatDb(shown, readStep(control), this._hass?.locale?.language);
        const mute = switchEntity(this._entity("muteControl"));
        const muteState = (mute ?? this._entity("mute"))?.state;
        const muted = muteState === "on";
        const pending = range !== undefined && (this._request !== undefined || isPending(control));
        return html`<div class="volume" role="group" aria-label=${text.volume}>
            <div class="row">
                <div class="grow">
                    <div class="secondary">
                        ${text.volume}${muted ? html` <span class="muted-level">${level}</span>` : nothing}
                        ${renderUnconfirmed(pending || isPending(mute))}
                    </div>
                    <div class="level" aria-live=${this._drag ? "off" : "polite"}>${
                        muted
                            ? html`<ha-icon icon="mdi:volume-off" aria-hidden="true"></ha-icon
                                  >${text.muted}`
                            : level
                    }</div>
                    ${muted || muteState === "off"
                        ? nothing
                        : html`<div class="mute-text secondary">${text.muteUnknown}</div>`}
                </div>
                ${mute
                    ? this._renderToggle(
                          "muteControl",
                          mute,
                          text.mute,
                          mute.state === "on" ? "mdi:volume-off" : "mdi:volume-high",
                      )
                    : nothing}
            </div>
            ${range && shown !== undefined
                ? this._renderSlider(range, shown, level, pending)
                : nothing}
        </div>`;
    }

    private _renderSlider(
        range: VolumeRange,
        shown: number,
        level: string,
        pending: boolean,
    ): TemplateResult {
        const button = (direction: 1 | -1, name: string, label: string) =>
            html`<button
                type="button"
                class=${name}
                aria-label=${label}
                title=${label}
                aria-disabled=${stepTarget(range, shown, direction) === undefined ? "true" : "false"}
                @click=${() => this._stepVolume(direction)}
            >
                <ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>
            </button>`;
        // The range has to be set before the value, which the browser fits into it.
        return html`<div class="row slider">
            ${button(-1, "minus", text.volumeDown)}
            <input
                type="range"
                class="grow"
                aria-label=${text.volume}
                aria-valuetext=${level}
                aria-busy=${pending ? "true" : "false"}
                min=${range.min}
                max=${this._drag?.top ?? Math.max(range.ceiling, shown)}
                step=${range.step}
                .value=${live(String(shown))}
                @pointerdown=${this._startGesture}
                @keydown=${this._startGesture}
                @keyup=${this._endGesture}
                @blur=${this._endGesture}
                @input=${this._dragVolume}
                @change=${this._releaseVolume}
                @pointercancel=${this._cancelDrag}
                @touchcancel=${this._cancelDrag}
            />
            ${button(1, "plus", text.volumeUp)}
        </div>`;
    }

    private _renderRoute(role: "input" | "output", label: string): TemplateResult {
        const controlRole = `${role}Control` as const;
        const control = this._entity(controlRole);
        const options = selectOptions(control);
        if (!options) {
            const value = withValue(this._entity(role))?.state ?? text.unknown;
            return html`<div class=${role}>
                <div class="secondary">${label}</div>
                <div class="value">${value}</div>
            </div>`;
        }
        const pending = isPending(control);
        return html`<div class=${role}>
            <div class="secondary">
                <label for=${role}>${label}</label> ${renderUnconfirmed(pending)}
            </div>
            <select
                id=${role}
                aria-busy=${pending ? "true" : "false"}
                @keydown=${openWithKey}
                @change=${(event: Event) => this._select(controlRole, event)}
            >
                ${options.map(
                    (option) =>
                        html`<option
                            value=${option}
                            .selected=${live(option === control?.state)}
                        >
                            ${option}
                        </option>`,
                )}
            </select>
        </div>`;
    }
}

function switchEntity(entity: HassEntity | undefined): HassEntity | undefined {
    return entity?.state === "on" || entity?.state === "off" ? entity : undefined;
}

/** The options of a selector that can be used, which include its present value. */
function selectOptions(entity: HassEntity | undefined): string[] | undefined {
    const options = withValue(entity)?.attributes["options"];
    return Array.isArray(options) &&
        options.every((option): option is string => typeof option === "string") &&
        options.some((option) => option === entity?.state)
        ? options
        : undefined;
}

/** A button that is held down must not repeat its action. */
function ignoreHeldKey(event: KeyboardEvent): void {
    if (event.repeat && (event.target as Element).localName === "button") {
        event.preventDefault();
    }
}

/**
 * On some systems, arrow keys and letters change a closed list right away, which
 * would switch the device through every option on the way. Open the list instead.
 */
function openWithKey(event: KeyboardEvent): void {
    const select = event.currentTarget as HTMLSelectElement;
    const changes =
        /^(Arrow|Page)|^(Home|End)$/.test(event.key) ||
        (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey);
    if (!changes || isOpen(select)) {
        return;
    }
    event.preventDefault();
    try {
        select.showPicker();
    } catch {
        // Not every browser can do this. The space bar still opens the list.
    }
}

function isOpen(select: HTMLSelectElement): boolean {
    try {
        return select.matches(":open");
    } catch {
        return false;
    }
}

/** On the line of a label, so that no button moves under a finger. */
function renderUnconfirmed(pending: boolean): TemplateResult | typeof nothing {
    return pending ? html`<span class="unconfirmed">${text.unconfirmed}</span>` : nothing;
}

// The module can be loaded more than once, for example after an update.
if (!customElements.get(CARD_TYPE)) {
    customElements.define(CARD_TYPE, ToppingBleCard);
    window.customCards ??= [];
    window.customCards.push({
        type: CARD_TYPE,
        name: "TOPPING BLE",
        description: "Controls a TOPPING DX5 II.",
        documentationURL: "https://github.com/RoniSeppala/ha-topping-ble",
        // The picker shows the card with the configuration of getStubConfig().
        preview: true,
    });
}
