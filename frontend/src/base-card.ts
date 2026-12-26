/** What every card shares: the device, its entities, and the rules for sending changes. */

import { LitElement, type TemplateResult, html, nothing } from "lit";
import { live } from "lit/directives/live.js";

import {
    BASIC_ROLES,
    type EntityIds,
    type EntityRole,
    findDevice,
    findEntities,
    isControl,
    isPending,
    withValue,
} from "./entities";
import { describeNotice } from "./notice";
import { DEFAULT_NAME, formatDb, onTextChange, text, useLanguage } from "./text";
import type { CardConfig, ConfigForm, GridOptions, HassEntity, HomeAssistant } from "./types";
import { type Value, findOption } from "./values";
import { type VolumeRange, clampLevel, parseLevel, readStep, readVolume, stepTarget } from "./volume";

/** How long a browser may take to report a released slider. */
const RELEASE_MS = 100;

/** A slider that the user holds. Its range is frozen, so the thumb stays put. */
interface Drag {
    value: number;
    top: number;
    range: VolumeRange;
    /** The level that the dial had at first. Ending there is no change. */
    start?: number;
}

/**
 * What the device reported when the user took hold of a slider or dial. As soon as it
 * reports anything else, the user's hand must not undo that.
 */
interface Gesture {
    level: number;
    range: VolumeRange;
    /** The levels that this card has asked for, and which are therefore no surprise. */
    own: number[];
}

/** The pointer or the key that holds a slider. */
interface Press {
    pointer?: number;
    /** Whether the browser reported the change before the release. */
    changed?: boolean;
    key?: string;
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

export abstract class BaseCard extends LitElement {
    static override properties = {
        hass: { attribute: false, noAccessor: true },
        _config: { state: true },
        _drag: { state: true },
    };

    /** The entities that this card uses. Only they make it render again. */
    protected readonly roles: readonly EntityRole[] = BASIC_ROLES;

    declare _config: CardConfig | undefined;
    declare protected _drag: Drag | undefined;

    private _hass: HomeAssistant | undefined;
    protected _ids: EntityIds = {};
    /** The entities as the card last saw them. */
    private _seen: (HassEntity | undefined)[] = [];
    /** The output at the last update, to which a drag belongs. */
    private _output: string | undefined;
    /** The states from before a lost connection, until new ones arrive. */
    private _staleStates: HomeAssistant["states"] | undefined;
    /** The options of calls that have not settled yet. */
    protected _requested: Partial<Record<EntityRole, string>> = {};
    protected _request: VolumeRequest | undefined;
    private _gesture: Gesture | undefined;
    private _held: Press | undefined;
    /** After a cancelled drag, ignore the slider until the next gesture. */
    private _ignoreSlider = false;
    private _releaseTimer: ReturnType<typeof setTimeout> | undefined;
    private _stopTexts: (() => void) | undefined;

    static getConfigForm(): ConfigForm {
        return {
            schema: [
                {
                    name: "device_id",
                    required: true,
                    selector: { device: { filter: { integration: "topping_control" } } },
                },
                { name: "name", selector: { text: {} } },
            ],
            computeLabel: (field) => text.form[field.name],
        };
    }

    static getStubConfig(hass: HomeAssistant): Partial<CardConfig> {
        useLanguage(hass.locale?.language);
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
        this.checkConfig(config);
        this._forgetVolume();
        this._config = config;
        this._findEntities();
    }

    /** Reject the wrong options of a single card. */
    protected checkConfig(_config: CardConfig): void {}

    /** The title of an add-on. The other cards have the name of the device. */
    protected defaultName(): string | undefined {
        return undefined;
    }

    abstract getCardSize(): number;

    abstract getGridOptions(): GridOptions;

    /** The card between its frame and the notice. */
    protected abstract renderContent(name: string): TemplateResult;

    protected contentClass(): string {
        return "content";
    }

    get hass(): HomeAssistant | undefined {
        return this._hass;
    }

    /** Set on every state change in the home, so skip what the card does not use. */
    set hass(hass: HomeAssistant | undefined) {
        const old = this._hass;
        const wasLive = this._isLive();
        this._hass = hass;
        if (hass) {
            useLanguage(hass.locale?.language);
        }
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
            old?.locale?.number_format === hass?.locale?.number_format &&
            // Home Assistant replaces it when translations have been loaded.
            old?.formatEntityState === hass?.formatEntityState &&
            (!deviceId || old?.devices[deviceId] === hass?.devices[deviceId]) &&
            Object.values(this._ids).every((id, i) => this._seen[i] === hass?.states[id])
        ) {
            return;
        }
        this._seen = Object.values(this._ids).map((id) => hass?.states[id]);
        this._checkVolume();
        this.requestUpdate();
    }

    override connectedCallback(): void {
        super.connectedCallback();
        this._stopTexts = onTextChange(() => this.requestUpdate());
        // The texts can have changed while the card was not shown.
        this.requestUpdate();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this._stopTexts?.();
        this._forgetVolume();
        this._forgetPress();
    }

    protected _findEntities(): void {
        const deviceId = this._config?.device_id;
        const ids = this._hass && deviceId ? findEntities(this._hass.entities, deviceId, this.roles) : {};
        this._seen = [];
        // Home Assistant also calls this when anything else in the home changed. What is on
        // its way still belongs to the same entities then.
        if (JSON.stringify(ids) !== JSON.stringify(this._ids)) {
            this._ids = ids;
            this._requested = {};
        }
    }

    /**
     * Whether the states are current. The frontend keeps the old ones while the
     * connection is lost, and for a moment after it returns. It can also hold a
     * call back and send it after it reconnects.
     */
    protected _isLive(): boolean {
        return this._staleStates === undefined;
    }

    /** The entity of a role. Without current states, there is nothing to control. */
    protected _entity(role: EntityRole): HassEntity | undefined {
        if (isControl(role) && !this._isLive()) {
            return undefined;
        }
        const id = this._ids[role];
        return id === undefined ? undefined : this._hass?.states[id];
    }

    /** An option or a state of an entity as Home Assistant shows it, in the user's language. */
    protected _format(role: EntityRole, value: string): string {
        const id = this._ids[role];
        const entity = id === undefined ? undefined : this._hass?.states[id];
        return (entity && this._hass?.formatEntityState(entity, value)) || value;
    }

    /** Send one command. Home Assistant shows the error of a failed one. */
    protected async _call(
        role: EntityRole,
        service: string,
        data: Record<string, unknown> = {},
    ): Promise<boolean> {
        const id = this._ids[role];
        if (id === undefined || !this._hass) {
            return false;
        }
        this._onAction();
        const domain = id.split(".", 1)[0] as string;
        try {
            await this._hass.callService(domain, service, data, { entity_id: id });
            return true;
        } catch (error) {
            if (this._ids[role] === id) {
                // Not if the card shows another device by now.
                this._onRefusal(error, role);
            }
            return false;
        } finally {
            this.requestUpdate();
        }
    }

    /** An action is about to be sent. */
    protected _onAction(): void {}

    /** An action failed. Home Assistant shows the message, so most cards add nothing. */
    protected _onRefusal(_error: unknown, _role: EntityRole): void {}

    protected _toggle(role: EntityRole): void {
        const state = this._entity(role)?.state;
        if (state === "on") {
            void this._call(role, "turn_off");
        } else if (state === "off") {
            void this._call(role, "turn_on");
        }
    }

    /** Select an option of a list, unless it is the present one. */
    protected async _selectOption(role: EntityRole, option: string): Promise<void> {
        const entity = this._entity(role);
        // The present option also has to be sent if another one is on its way.
        if (!selectOptions(entity)?.includes(option) || !this._isNew(role, option)) {
            this.requestUpdate();
            return;
        }
        await this._sendValue(role, option, "select_option", { option });
    }

    /** Whether a value is another one than the entity shows, or than the last one on its way. */
    protected _isNew(role: EntityRole, value: string, present = this._entity(role)?.state): boolean {
        return value !== present || value !== (this._requested[role] ?? present);
    }

    /** Send a value, and remember it until the call has ended. */
    protected async _sendValue(
        role: EntityRole,
        value: string,
        service: string,
        data: Record<string, unknown>,
    ): Promise<void> {
        const requested = this._requested;
        requested[role] = value;
        await this._call(role, service, data);
        if (requested[role] === value) {
            delete requested[role];
        }
    }

    /** Select what an option stands for, if the entity offers it. */
    protected _selectValue(role: EntityRole, value: Value): void {
        const option = findOption(selectOptions(this._entity(role)), value);
        if (option !== undefined) {
            void this._selectOption(role, option);
        }
    }

    protected _volume(): VolumeRange | undefined {
        return readVolume(withValue(this._entity("volumeControl")));
    }

    /** Drop what no longer holds after the entity changed. */
    protected _checkVolume(): void {
        const range = this._volume();
        const gesture = this._gesture;
        const output = (this._entity("outputControl") ?? this._entity("output"))?.state;
        const moved = output !== this._output;
        this._output = output;
        if (
            gesture &&
            (!range ||
                // The level was meant for the output before.
                moved ||
                !isExpected(gesture, range.level) ||
                range.ceiling < gesture.range.ceiling ||
                range.min !== gesture.range.min ||
                range.step !== gesture.range.step)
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

    protected _forgetVolume(): void {
        if (this._drag || this._gesture) {
            this._cancelDrag();
        }
        this._request = undefined;
        this.requestUpdate();
    }

    /** Let go. What the pointer or key still does is ignored until it is released. */
    protected _cancelDrag(): void {
        clearTimeout(this._releaseTimer);
        this._forgetDrag();
        this._ignoreSlider = true;
        this.requestUpdate();
    }

    /** Drop a drag that ended without a release. */
    protected _forgetDrag(): void {
        this._drag = undefined;
        this._gesture = undefined;
    }

    private _forgetPress(): void {
        this._held = undefined;
        window.removeEventListener("pointerup", this._liftPointer);
    }

    /** Remember what the device reports now, at the start of a gesture. */
    protected _takeHold(): void {
        const range = this._volume();
        this._ignoreSlider = false;
        this._gesture = range && {
            level: range.level,
            range,
            own: [...(this._request?.targets ?? [])],
        };
    }

    protected async _setVolume(range: VolumeRange, target: number): Promise<void> {
        const request = (this._request ??= { level: range.level, targets: [], target, calls: 0 });
        request.targets.push(target);
        request.target = target;
        const call = ++request.calls;
        this._gesture?.own.push(target);
        this.requestUpdate();
        const succeeded = await this._call("volumeControl", "set_value", { value: target });
        if (!succeeded) {
            const own = this._gesture?.own ?? [];
            const refused = own.indexOf(target);
            if (refused >= 0) {
                own.splice(refused, 1);
            }
        }
        if (this._request === request && (!succeeded || call === request.calls)) {
            this._request = undefined;
            this.requestUpdate();
        }
    }

    protected _stepVolume(direction: 1 | -1): void {
        if (this._drag) {
            this._cancelDrag();
        }
        const range = this._volume();
        const target = range && stepTarget(range, this._request?.target ?? range.level, direction);
        if (range && target !== undefined) {
            void this._setVolume(range, target);
        }
    }

    private _pressPointer(event: PointerEvent): void {
        if (event.button > 0) {
            // Only the main button moves the slider, and a menu can hide the release.
            return;
        }
        clearTimeout(this._releaseTimer);
        this._held = { pointer: event.pointerId };
        this._drag = undefined;
        this._takeHold();
        // The pointer can be released outside the slider.
        window.addEventListener("pointerup", this._liftPointer);
    }

    private _pressKey(event: KeyboardEvent): void {
        // A pointer keeps its hold, and a key that is held down repeats.
        if (this._held && ("pointer" in this._held || event.repeat)) {
            return;
        }
        if (/^(Shift|Control|Alt|Meta|Tab)$/.test(event.key)) {
            return;
        }
        clearTimeout(this._releaseTimer);
        this._held = { key: event.key };
        this._takeHold();
        // It was pressed somewhere else.
        this._ignoreSlider = event.repeat;
    }

    private _liftPointer = (event: PointerEvent): void => {
        if (this._held && "pointer" in this._held && this._held.pointer === event.pointerId) {
            const { changed } = this._held;
            this._forgetPress();
            if (changed) {
                this._releaseVolume();
            }
            this._endGesture();
        }
    };

    private _liftKey(event: KeyboardEvent): void {
        if (this._held && "key" in this._held && this._held.key === event.key) {
            this._held = undefined;
            this._endGesture();
        }
    }

    private _leaveSlider(): void {
        if (this._held && "pointer" in this._held) {
            this._cancelDrag();
        } else {
            this._held = undefined;
            this._endGesture();
        }
    }

    /** The browser took the pointer, for example to scroll the page. */
    private _losePointer(): void {
        this._forgetPress();
        this._cancelDrag();
    }

    /**
     * Browsers can leave out the change event when the thumb is back where it
     * started. A drag that stays open would hide newer levels.
     */
    private _endGesture(): void {
        clearTimeout(this._releaseTimer);
        this._releaseTimer = setTimeout(() => this._forgetDrag(), RELEASE_MS);
    }

    protected _dragVolume(event: Event): void {
        const slider = event.target as HTMLInputElement;
        const range = this._volume();
        const value = parseLevel(slider.value);
        if (this._ignoreSlider || !range || value === undefined) {
            this.requestUpdate();
            return;
        }
        if (!this._gesture) {
            // Moved without a pointer or key, for example by assistive technology.
            this._takeHold();
        }
        this._drag = this._drag
            ? { ...this._drag, value }
            : { value, top: Number(slider.max), range };
    }

    /**
     * The browser reports a change when the slider is released, but also when it loses the focus
     * while it is still held. So it waits for the pointer, and leaving the slider drops it.
     */
    private _changeSlider(): void {
        if (this._held && "pointer" in this._held) {
            this._held.changed = true;
        } else {
            this._releaseVolume();
        }
    }

    protected _releaseVolume(): void {
        const drag = this._drag;
        this._drag = undefined;
        if (!this._held) {
            this._gesture = undefined;
            this._ignoreSlider = false;
        }
        this.requestUpdate();
        const range = this._volume();
        // Without a drag, this is the end of a cancelled one.
        if (!drag || !range) {
            return;
        }
        if (drag.value === drag.start) {
            // The present level can be another one by now.
            return;
        }
        const present = this._request?.target ?? range.level;
        const target = clampLevel(range, drag.value);
        if (drag.value !== present && target !== present) {
            void this._setVolume(range, target);
        }
    }

    /** Everything that a card needs to show the volume and mute. */
    protected _volumeView() {
        const control = this._entity("volumeControl");
        const range = this._volume();
        const shown = range
            ? (this._drag?.value ?? this._request?.target ?? range.level)
            : parseLevel(this._entity("volume")?.state);
        const level =
            shown === undefined
                ? text.unknown
                : formatDb(shown, readStep(control), this._hass?.locale);
        const mute = switchEntity(this._entity("muteControl"));
        const muteState = (mute ?? this._entity("mute"))?.state;
        const muted = muteState === "on";
        const pending = range !== undefined && (this._request !== undefined || isPending(control));
        return { range, shown, level, mute, muteState, muted, pending };
    }

    override render() {
        const hass = this._hass;
        const config = this._config;
        if (!hass || !config) {
            return nothing;
        }
        const device = config.device_id ? hass.devices[config.device_id] : undefined;
        const name =
            config.name ||
            this.defaultName() ||
            device?.name_by_user ||
            device?.name ||
            DEFAULT_NAME;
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
        const notice = this._isLive() ? this._notice() : text.notice.disconnected;
        return html`<ha-card>
            <div class=${this.contentClass()} @keydown=${ignoreHeldKey}>
                ${this.renderContent(name)}
                <div class="notice" role="status" aria-live="polite">
                    ${notice ? html`<p>${notice}</p>` : nothing}
                </div>
            </div>
        </ha-card>`;
    }

    /** Why something cannot be controlled, for the whole card. */
    protected _notice(): string | undefined {
        return describeNotice((role) => this._entity(role), this.hass);
    }

    /** The slider. Its range is set before the value, which the browser fits into it. */
    protected _renderRange(
        range: VolumeRange,
        shown: number,
        level: string,
        pending: boolean,
    ): TemplateResult {
        return html`<input
            type="range"
            aria-label=${text.volume}
            aria-valuetext=${level}
            aria-busy=${pending ? "true" : "false"}
            min=${range.min}
            max=${this._drag?.top ?? Math.max(range.ceiling, shown)}
            step=${range.step}
            .value=${live(String(shown))}
            @pointerdown=${this._pressPointer}
            @keydown=${this._pressKey}
            @keyup=${this._liftKey}
            @blur=${this._leaveSlider}
            @input=${this._dragVolume}
            @change=${this._changeSlider}
            @pointercancel=${this._losePointer}
            @touchcancel=${this._losePointer}
        />`;
    }
}

/** Whether the device still reports the level from the start, or one that this card asked for. */
function isExpected(gesture: Gesture, level: number): boolean {
    if (level === gesture.level) {
        return true;
    }
    const index = gesture.own.indexOf(level);
    if (index < 0) {
        return false;
    }
    gesture.level = level;
    gesture.own.splice(0, index + 1);
    return true;
}

export function switchEntity(entity: HassEntity | undefined): HassEntity | undefined {
    return entity?.state === "on" || entity?.state === "off" ? entity : undefined;
}

/** The options of a selector that can be used, which include its present value. */
export function selectOptions(entity: HassEntity | undefined): string[] | undefined {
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
export function openWithKey(event: KeyboardEvent): void {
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
