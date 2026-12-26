/** The editor for the filters of the active PEQ slot, for the PEQ, large and wide cards. */

import { type TemplateResult, html, nothing } from "lit";
import { live } from "lit/directives/live.js";

import { type Mark, renderCurve } from "./curve-view";
import { type EntityRole, withValue } from "./entities";
import { describeNotice } from "./notice";
import { levelAt } from "./peq-curve";
import {
    type Channel,
    type ChannelChoice,
    type Edit,
    type Field,
    type Filter,
    type FilterType,
    type Limits,
    type PeqSlot,
    applyEdit,
    boostOfSlot,
    hasGain,
    isPermitted,
    positionOf,
    readLimits,
    readSlot,
    responseOf,
    sameChannels,
    sameFilter,
    valueAt,
    valueByKeys,
} from "./peq-slot";
import { fill, formatDb, formatNumber, parseNumber, text } from "./text";
import type { HassEntity, HomeAssistant } from "./types";
import { isValue } from "./values";

/** How long a browser may take to report a released slider. */
const RELEASE_MS = 100;
/** The steps of a slider. The values are rounded to those of the device afterwards. */
const POSITIONS = 1000;

/** The names that the TOPPING app uses, in every language. */
const SHORT: Record<FilterType, string> = {
    peaking: "PK",
    low_pass: "LP",
    high_pass: "HP",
    low_shelf: "LS",
    high_shelf: "HS",
};
const UNITS: Record<Field, string> = { frequency: "Hz", gain: "dB", q: "" };

/** What the editor needs from the card that shows it. */
export interface EditorHost {
    hass(): HomeAssistant | undefined;
    isLive(): boolean;
    entity(role: EntityRole): HassEntity | undefined;
    has(role: EntityRole): boolean;
    /** Draw again. A promise tells when that has happened. */
    requestUpdate(): unknown;
    renderList(
        id: string,
        label: string,
        options: [value: string, label: string][],
        active: string | undefined,
        usable: boolean,
        pending: boolean,
        choose: (option: string) => void,
    ): TemplateResult;
}

/** What the user changes, as it was at the first touch. */
interface Aim {
    /** The channels that the user changes. */
    channel: ChannelChoice;
    /** What the device reported at the start. Anything else ends it. */
    base: PeqSlot;
    limits: string;
    /** What tells the profile in the slot from another one that moved there. */
    profile: string;
    /** The edits of this card that the device can still show. They are no surprise. */
    own: Edit[];
    /** After it let go, ignore the rest of the gesture. */
    over: boolean;
}

/** A slider that is held, or a number that is being typed, and not sent yet. */
interface Hold extends Aim {
    field: Field;
    /** Whether it is the number and not the slider. */
    typing: boolean;
    /** What the slider shows, once it was moved. */
    value?: number | undefined;
    /** What was typed. */
    draft?: string;
    /** Whether the typed number cannot be used. */
    invalid?: boolean;
    key?: string;
}

/** A pointer that is down on a slider. It stays known when the slider let go of the value. */
interface Press {
    pointer: number;
    /** What it moves. If the editor holds anything else by now, the pointer moves nothing. */
    hold: Hold | undefined;
    /** Whether the browser reported the change before the release. */
    changed: boolean;
}

export class PeqEditor {
    /** Whether a profile is being added or renamed. An edit must not reach the new one. */
    locked = false;
    private _channel: ChannelChoice | undefined;
    private _number = 1;
    private _hold: Hold | undefined;
    private _press: Press | undefined;
    /** The edits whose calls have not ended yet, oldest first. */
    private _pending: Edit[] = [];
    private _message: string | undefined;
    /** What the switch or the list of types was about when the user took it. */
    private _aim: Aim | undefined;
    private _timer: ReturnType<typeof setTimeout> | undefined;
    private readonly _host: EditorHost;

    constructor(host: EditorHost) {
        this._host = host;
    }

    /** Forget everything, for another device. */
    reset(): void {
        this._drop();
        if (this._aim) {
            // A list can still be open.
            this._aim.over = true;
        }
        this._channel = undefined;
        this._number = 1;
        this._pending = [];
        this._message = undefined;
    }

    /** Allow no change for now, and drop what is not sent yet. */
    lock(): void {
        this.locked = true;
        if (this._hold?.invalid) {
            // Its field was left already, so nothing else would end it.
            this._hold = undefined;
        }
        this.letGo();
    }

    /** End a gesture or an input without sending it. The rest of the gesture is ignored. */
    letGo(): void {
        clearTimeout(this._timer);
        if (this._hold) {
            this._hold.over = true;
        }
        this._host.requestUpdate();
    }

    /** The browser took the pointer, for example to scroll the page. */
    private _losePointer(): void {
        this._forgetPress();
        this.letGo();
    }

    private _forgetPress(): void {
        window.removeEventListener("pointerup", this._liftPointer);
        this._press = undefined;
    }

    /**
     * Forget what is held, because the controls are about something else now. A gesture that
     * goes on stays known, or its next movement would be one for the new filter.
     */
    private _drop(): void {
        const hold = this._hold;
        if (hold && (this._press?.hold === hold || (hold.typing && !hold.invalid))) {
            this._lose(hold);
        } else {
            this._hold = undefined;
        }
        this._host.requestUpdate();
    }

    private _lose(hold: Hold): void {
        hold.over = true;
        hold.value = undefined;
        delete hold.draft;
        delete hold.invalid;
    }

    /** Whether a change has not been confirmed or refused yet. */
    get busy(): boolean {
        return this._pending.length > 0;
    }

    private get _attributes(): Record<string, unknown> | undefined {
        return withValueOrUnknown(this._host.entity("peqBoost"))?.attributes;
    }

    private get _reported(): PeqSlot | undefined {
        return readSlot(this._attributes);
    }

    private get _limits(): Limits | undefined {
        return readLimits(this._attributes?.["limits"]);
    }

    /** The reported slot with the changes that are on their way. */
    private _requested(): PeqSlot | undefined {
        const reported = this._reported;
        return reported && this._pending.reduce(applyEdit, reported);
    }

    /** The same with what is held at the moment. */
    private _shown(): PeqSlot | undefined {
        const slot = this._requested();
        const hold = this._hold;
        return slot && hold && !hold.over && hold.value !== undefined
            ? applyEdit(slot, this._edit(slot, { [hold.field]: hold.value }))
            : slot;
    }

    private _edit(slot: PeqSlot, changes: Filter): Edit {
        return { slot: slot.slot, channel: this._chosenChannel(slot), number: this._number, changes };
    }

    /**
     * Both channels, unless they differ. If they begin to differ, the choice becomes the left
     * one and stays there, so that an edit never reaches a second channel unexpectedly.
     */
    private _chosenChannel(slot: PeqSlot): ChannelChoice {
        const separate = this._attributes?.["channels"] === "separate";
        this._channel ??= separate ? "left" : "both";
        if (this._channel === "both" && !sameChannels(slot)) {
            this._channel = "left";
        }
        return this._channel;
    }

    /** Whether the active slot is known. */
    get isKnown(): boolean {
        return this._reported !== undefined;
    }

    /** Why nothing can be changed, or nothing if it can. */
    reason(): string | undefined {
        return this.cause() ?? (this.locked ? text.unconfirmed : undefined);
    }

    /** The same without the lock. */
    cause(): string | undefined {
        const { isLive, entity, has } = this._host;
        if (!isLive()) {
            return text.notice.disconnected;
        }
        const ready = has("controlState")
            ? entity("controlState")?.state === "available"
            : entity("power")?.state === "on";
        if (!ready) {
            return describeNotice(entity, this._host.hass()) ?? text.notice.unavailable;
        }
        if (isValue(entity("outputMode")?.state, "dac")) {
            return text.peqEditor.dacMode;
        }
        if (this._attributes && !this._limits) {
            return text.peqEditor.outdated;
        }
        return this._reported ? undefined : text.peqEditor.unknown;
    }

    /** Let go if the device reports something that this card has not asked for. */
    check(): void {
        const { _hold: hold, _aim: aim } = this;
        if (aim && !aim.over && !this._isCurrent(aim)) {
            aim.over = true;
        }
        if (hold && !hold.over && !this._isCurrent(hold)) {
            this._lose(hold);
            this._host.requestUpdate();
        }
    }

    private _isCurrent(aim: Aim): boolean {
        const reported = this._reported;
        return this.reason() === undefined && !!reported && this._isExpected(aim, reported);
    }

    private _isExpected(hold: Aim, reported: PeqSlot): boolean {
        if (
            hold.base.slot !== reported.slot ||
            hold.limits !== JSON.stringify(this._limits) ||
            hold.profile !== this._profileIn(reported.slot)
        ) {
            return false;
        }
        const { channel } = hold;
        if (this._chosenChannel(reported) !== channel) {
            return false;
        }
        let expected = hold.base;
        for (let count = 0; ; count++) {
            if (
                (channel === "right" || this._isSame(expected.left, reported.left)) &&
                (channel === "left" || this._isSame(expected.right, reported.right))
            ) {
                hold.base = reported;
                hold.own.splice(0, count);
                return true;
            }
            const next = hold.own[count];
            if (!next) {
                return false;
            }
            expected = applyEdit(expected, next);
        }
    }

    /** The name in a slot and the number of profiles, as the integration compares them too. */
    private _profileIn(slot: string): string {
        const { names, profiles } = this._attributes ?? {};
        const own = typeof names === "object" && names !== null && Object.hasOwn(names, slot);
        return JSON.stringify([own ? (names as Record<string, unknown>)[slot] : null, profiles]);
    }

    private _isSame(one: Channel, other: Channel): boolean {
        return sameFilter(one[this._number], other[this._number]);
    }

    private _take(field: Field, more: Partial<Hold> = {}): Hold | undefined {
        clearTimeout(this._timer);
        const aim = this._takeNow();
        if (!aim) {
            this._hold = undefined;
            return undefined;
        }
        this._message = undefined;
        this._hold = { ...aim, field, typing: false, ...more };
        return this._hold;
    }

    private _takeNow(): Aim | undefined {
        const base = this._reported;
        if (!base || this.reason() !== undefined) {
            return undefined;
        }
        return {
            channel: this._chosenChannel(base),
            base,
            limits: JSON.stringify(this._limits),
            profile: this._profileIn(base.slot),
            own: [...this._pending],
            over: false,
        };
    }

    /** Send a change of the chosen filter, unless it changes nothing or is not permitted. */
    private async _send(changes: Filter): Promise<void> {
        const before = this._requested();
        const limits = this._limits;
        const hass = this._host.hass();
        const id = this._host.entity("peqBoost")?.entity_id;
        this._message = undefined;
        this._host.requestUpdate();
        if (!before || !limits || !hass || id === undefined || this.reason() !== undefined) {
            return;
        }
        const edit = this._edit(before, changes);
        const after = applyEdit(before, edit);
        if (this._isSame(before.left, after.left) && this._isSame(before.right, after.right)) {
            return;
        }
        if (!isPermitted(before, after, limits.maximumBoost)) {
            this._message = this._refusal(limits);
            return;
        }
        const pending = this._pending;
        pending.push(edit);
        this._hold?.own.push(edit);
        this._aim?.own.push(edit);
        const { slot, channel, number } = edit;
        try {
            await hass.callService(
                "topping_control",
                number === 0 ? "set_peq_preamp" : "set_peq_filter",
                { slot, channel, ...(number > 0 && { filter: number }), ...changes },
                { entity_id: id },
            );
        } catch (error) {
            if (this._pending === pending) {
                // Home Assistant shows it too, but maybe behind the dialog.
                const message = messageOf(error) ?? text.peqEditor.failed;
                this._message = message;
                void translatedMessage(hass, error).then((translated) => {
                    // Not over what was said since.
                    if (translated !== undefined && this._message === message) {
                        this._message = translated;
                        this._host.requestUpdate();
                    }
                });
            }
            remove(this._hold?.own, edit);
            remove(this._aim?.own, edit);
        } finally {
            remove(pending, edit);
            this._host.requestUpdate();
        }
    }

    private _refusal(limits: Limits): string {
        return fill(text.peqEditor.refused, { maximum: this._db(limits.maximumBoost) });
    }

    private _db(level: number): string {
        return formatDb(level, undefined, this._host.hass()?.locale);
    }

    private _format(field: Field, value: number): string {
        const step = this._limits?.[field].step ?? 0.1;
        const digits = (String(step).split(".")[1] ?? "").length;
        const locale = this._host.hass()?.locale;
        // Without groups, a number is easier to change.
        return formatNumber(value, digits, Math.max(digits, 3), locale, { useGrouping: false });
    }

    private _withUnit(field: Field, value: number): string {
        const unit = UNITS[field];
        return `${this._format(field, value)}${unit && `\u00a0${unit}`}`;
    }

    /** Which numbers a field accepts. */
    private _invalid(field: Field): string | undefined {
        const range = this._limits?.[field];
        return (
            range &&
            fill(text.peqEditor.invalid, {
                lowest: this._withUnit(field, range.min),
                highest: this._withUnit(field, range.max),
            })
        );
    }

    // Sliders

    private _pressPointer(field: Field, event: PointerEvent): void {
        if (event.button > 0) {
            // Only the main button moves the slider, and a menu can hide the release.
            return;
        }
        this._message = undefined;
        if (this._hold?.typing) {
            // This press leaves the number, but the browser reports that only afterwards.
            this._confirm(this._hold.field);
        }
        const refused = this._hold?.invalid ? this._invalid(this._hold.field) : this._message;
        const hold = this._take(field);
        this._press = { pointer: event.pointerId, hold, changed: false };
        // Why the number was not sent.
        this._message = refused;
        // The pointer can be released outside the slider.
        window.addEventListener("pointerup", this._liftPointer);
    }

    private _liftPointer = (event: PointerEvent): void => {
        const press = this._press;
        if (press?.pointer !== event.pointerId) {
            return;
        }
        this._forgetPress();
        const { hold, changed } = press;
        if (hold && hold === this._hold) {
            if (changed) {
                this._releaseSlider(hold.field);
                return;
            }
            // Browsers can leave out the change event when nothing changed.
            this._timer = setTimeout(() => this._forget(hold), RELEASE_MS);
        }
    };

    private _forget(hold: Hold | undefined): void {
        if (this._hold === hold) {
            this._hold = undefined;
            this._host.requestUpdate();
        }
    }

    private _moveSlider(field: Field, event: Event): void {
        this.check();
        if (this._press && this._press.hold !== this._hold) {
            // The rest of a gesture after another control was used.
            this._host.requestUpdate();
            return;
        }
        const range = this._limits?.[field];
        // Without a pointer or key, for example by assistive technology.
        const hold = this._hold ?? this._take(field);
        const reported = this._requestedFilter()?.[field];
        this._host.requestUpdate();
        if (!hold || hold.over || hold.field !== field || !range || reported === undefined) {
            return;
        }
        const position = Number((event.target as HTMLInputElement).value);
        // A value between two steps is not changed by touching its slider.
        hold.value =
            position === positionFor(field, range, reported)
                ? reported
                : valueAt(field, range, position / POSITIONS);
    }

    private _releaseSlider(field: Field): void {
        this.check();
        const hold = this._hold;
        if (!hold || hold.typing) {
            this._host.requestUpdate();
            return;
        }
        if (this._press) {
            // The browser also reports a change when a held slider loses the focus. So it
            // waits for the release, and leaving the slider drops it.
            this._press.changed ||= this._press.hold === hold && hold.field === field;
            return;
        }
        const value = hold.over ? undefined : hold.value;
        clearTimeout(this._timer);
        this._hold = undefined;
        this._host.requestUpdate();
        if (value !== undefined && hold.field === field) {
            void this._send({ [field]: value });
        }
    }

    /** The own steps, because 1 % is a better one than what a browser makes of the range. */
    private _pressKey(field: Field, event: KeyboardEvent): void {
        const presses = {
            ArrowUp: 1,
            ArrowRight: 1,
            ArrowDown: -1,
            ArrowLeft: -1,
            PageUp: 10,
            PageDown: -10,
            Home: -Infinity,
            End: Infinity,
        }[event.key];
        if (presses === undefined || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        event.preventDefault();
        this.check();
        const old = this._hold;
        if (this._press || (event.repeat && (!old || old.over))) {
            // The pointer has it, or it let go, or the key was pressed somewhere else.
            return;
        }
        const goesOn = old && !old.over && old.key !== undefined && old.field === field;
        const hold = goesOn ? old : this._take(field);
        const range = this._limits?.[field];
        const from = hold?.value ?? this._requestedFilter()?.[field];
        if (!hold || !range || from === undefined) {
            return;
        }
        hold.key = event.key;
        hold.value = Number.isFinite(presses)
            ? valueByKeys(field, range, from, presses)
            : presses > 0
              ? range.max
              : range.min;
        this._host.requestUpdate();
    }

    private _liftKey(field: Field, event: KeyboardEvent): void {
        if (this._hold?.key === event.key && !this._press) {
            this._releaseSlider(field);
        }
    }

    private _leaveSlider(field: Field): void {
        const hold = this._hold;
        // Another control can have been taken already, before this one is told.
        if (hold?.field === field && !hold.typing) {
            this.letGo();
            if (hold.key !== undefined) {
                this._hold = undefined;
            }
        }
    }

    // Numbers

    /** Coming back to a field begins a new number, also if the last one was dropped. */
    private _enterNumber(field: Field): void {
        const hold = this._hold;
        if (hold?.typing && hold.over && hold.field === field) {
            this._forget(hold);
        }
    }

    private _type(field: Field, event: Event): void {
        this.check();
        const old = this._hold;
        // After it let go, the rest of the number would be added to another one.
        const hold = old?.typing && old.field === field ? old : this._take(field, { typing: true });
        if (hold && !hold.over) {
            hold.draft = (event.target as HTMLInputElement).value;
            delete hold.invalid;
            this._message = undefined;
        }
        this._host.requestUpdate();
    }

    /** Enter confirms a number, and Escape drops it. */
    private _pressInNumber(field: Field, event: KeyboardEvent): void {
        // Safari reports the Enter that ends a composition only by this number.
        if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) {
            this._confirm(field);
        } else if (event.key === "Escape") {
            this._hold = undefined;
            this._host.requestUpdate();
        }
    }

    /** Leaving the field confirms it too. Leaving the window does not. */
    private _leaveNumber(field: Field, input: HTMLInputElement): void {
        const hold = this._hold;
        if (hold?.typing && hold.field === field && document.hasFocus() && !document.hidden) {
            // A field that is removed loses the focus first. Only afterwards it is known why.
            queueMicrotask(() => {
                const isShown = input.isConnected && input.closest("dialog")?.open !== false;
                if (hold.over) {
                    // The next number is a new one.
                    this._forget(hold);
                } else if (this._hold === hold && isShown) {
                    this._confirm(field);
                }
            });
        }
    }

    private _confirm(field: Field): void {
        this.check();
        const hold = this._hold;
        const range = this._limits?.[field];
        if (!hold || hold.over || hold.draft === undefined || hold.field !== field || !range) {
            this._forget(hold);
            return;
        }
        const value = parseNumber(hold.draft, this._host.hass()?.locale);
        // "20.000" can be 20 or 20,000 where there are no decimals.
        const isUnclear =
            range.step >= 1 && Math.abs(value ?? 0) < 1000 && /[.,]\d{3}$/.test(hold.draft.trim());
        if (value === undefined || value < range.min || value > range.max || isUnclear) {
            hold.invalid = true;
            this._host.requestUpdate();
            return;
        }
        this._hold = undefined;
        // The nearest step of the device.
        void this._send({ [field]: valueAtStep(field, range, value) });
    }

    // Choices

    private _chooseFilter(number: number): void {
        if (number !== this._number) {
            this._drop();
            this._aim = undefined;
            this._message = undefined;
            this._number = number;
        }
    }

    private _chooseChannel(channel: ChannelChoice): void {
        this._drop();
        this._aim = undefined;
        this._message = undefined;
        this._channel = channel;
    }

    /** Remember what a choice is about from the first touch, because a list can stay open for a long time. */
    private _takeAim = (event: Event): void => {
        const control = event.currentTarget as HTMLElement;
        // Where the browser cannot tell, a key can be one for the open list.
        const isKeyInList =
            event.type === "keydown" && !!this._aim && control.querySelector("select") !== null;
        if (!(isOpen(control) ?? isKeyInList)) {
            this._aim = this._takeNow();
        }
    };

    /** Send a choice, unless the filter became another one since the first touch. */
    private _sendChoice(changes: Filter): void {
        this.check();
        const aim = this._aim;
        this._aim = undefined;
        if (!aim?.over) {
            void this._send(changes);
        } else {
            this._host.requestUpdate();
        }
    }

    private _filterOf(slot: PeqSlot | undefined): Filter | undefined {
        return slot && slot[this._chosenChannel(slot) === "right" ? "right" : "left"][this._number];
    }

    private _requestedFilter(): Filter | undefined {
        return this._filterOf(this._requested());
    }

    /** Whether a value of the chosen filter waits for the device. */
    private _isPending(field: keyof Filter, slot: PeqSlot): boolean {
        return this._pending.some(
            ({ slot: name, channel, number, changes }) =>
                name === slot.slot &&
                number === this._number &&
                (channel === "both" || this._channel === "both" || channel === this._channel) &&
                (field in changes || (field === "gain" && "type" in changes)),
        );
    }

    // The parts of the page

    /** The editor. The card shows some reasons itself, so it can leave them out here. */
    render(ownReason = true): TemplateResult {
        this.check();
        const slot = this._shown();
        const limits = this._limits;
        const reason = this.reason();
        return html`<div class="editor">
            ${slot ? this._renderCurve(slot) : nothing}
            ${slot && limits
                ? html`${this._renderChannels(slot)} ${this._renderFilters(slot)}
                  ${this._renderFilter(slot, limits, reason === undefined)}
                  ${this._renderBoost(slot, limits)}`
                : nothing}
            ${this.renderStatus(
                reason !== undefined && (ownReason || !this._isNotice(reason)) ? reason : undefined,
            )}
        </div>`;
    }

    /** Whether the card explains it below everything else. */
    private _isNotice(reason: string): boolean {
        return !(
            [text.peqEditor.dacMode, text.peqEditor.outdated, text.peqEditor.unknown] as string[]
        ).includes(reason);
    }

    /** What happened to the last change, or why nothing can be changed. */
    renderStatus(reason?: string): TemplateResult {
        const shown = reason ?? this._message ?? (this.busy ? text.unconfirmed : undefined);
        return html`<div class="editor-status" role="status" aria-live="polite">
            ${shown ? html`<p>${shown}</p>` : nothing}
        </div>`;
    }

    private _renderCurve(slot: PeqSlot): TemplateResult | typeof nothing {
        const right = this._chosenChannel(slot) === "right";
        const [main, other] = right ? [slot.right, slot.left] : [slot.left, slot.right];
        const [response, second] = [responseOf(main), responseOf(other)];
        if (!response || !second) {
            return nothing;
        }
        const marks = main.flatMap((filter, number): Mark[] =>
            number > 0 && filter.frequency !== undefined && (filter.enabled || number === this._number)
                ? [
                      {
                          name: String(number),
                          frequency: filter.frequency,
                          level: levelAt(response, filter.frequency),
                          chosen: number === this._number,
                          choose: () => this._chooseFilter(number),
                      },
                  ]
                : [],
        );
        return renderCurve({
            channels: sameChannels(slot) ? [response] : [response, second],
            off: this._host.entity("peqControl")?.state === "off",
            locale: this._host.hass()?.locale,
            marks,
        });
    }

    private _renderChannels(slot: PeqSlot): TemplateResult {
        const chosen = this._chosenChannel(slot);
        const same = sameChannels(slot);
        const names: [ChannelChoice, string, string][] = [
            ["both", "L+R", text.peqEditor.both],
            ["left", "L", text.left],
            ["right", "R", text.right],
        ];
        return html`<div class="group channel">
            <div class="label" aria-hidden="true">${text.peqEditor.channel}</div>
            <div
                class="segments"
                style="--columns: 3"
                role="group"
                aria-label=${text.peqEditor.channel}
            >
                ${names.map(
                    ([channel, short, name]) =>
                        html`<button
                            type="button"
                            class=${channel}
                            aria-label="${short}: ${name}"
                            title=${name}
                            aria-pressed=${channel === chosen ? "true" : "false"}
                            ?disabled=${channel === "both" && !same}
                            @click=${() => this._chooseChannel(channel)}
                        >
                            ${short}
                        </button>`,
                )}
            </div>
            ${same ? nothing : html`<p class="subtitle">${text.peqEditor.differ}</p>`}
        </div>`;
    }

    private _nameOf(number: number): string {
        return number === 0
            ? text.peqEditor.preamp
            : fill(text.peqEditor.filterName, { number: this._format("frequency", number) });
    }

    private _renderFilters(slot: PeqSlot): TemplateResult {
        const filters = slot[this._chosenChannel(slot) === "right" ? "right" : "left"];
        const locale = this._host.hass()?.locale;
        return html`<div class="group">
            <div class="label" aria-hidden="true">${text.peqEditor.filters}</div>
            <div class="filters" role="group" aria-label=${text.peqEditor.filters}>
                ${filters.map((filter, number) => {
                    const { type, enabled } = filter;
                    const name = [
                        this._nameOf(number),
                        number === 0 ? "" : type ? text.peqEditor.types[type] : text.unknown,
                        enabled === undefined ? text.unknown : enabled ? text.on : text.off,
                    ].filter(Boolean);
                    return html`<button
                        type="button"
                        class="${number === 0 ? "preamp" : ""} ${enabled ? "" : "is-off"}"
                        aria-label=${name.join(", ")}
                        aria-pressed=${number === this._number ? "true" : "false"}
                        @click=${() => this._chooseFilter(number)}
                    >
                        ${number === 0
                            ? html`<span>${text.peqEditor.preamp}</span>`
                            : html`<span>${formatNumber(number, 0, 0, locale)}</span>
                                  <small>${type ? SHORT[type] : "?"}</small>`}
                    </button>`;
                })}
            </div>
        </div>`;
    }

    private _renderFilter(slot: PeqSlot, limits: Limits, usable: boolean): TemplateResult | typeof nothing {
        const filter = this._filterOf(slot);
        if (!filter) {
            return nothing;
        }
        const name = this._nameOf(this._number);
        const pending = this._isPending("enabled", slot);
        const on = filter.enabled;
        const values: Field[] =
            this._number === 0
                ? ["gain"]
                : hasGain(filter)
                  ? ["frequency", "gain", "q"]
                  : ["frequency", "q"];
        return html`<div class="panel stacked filter" role="group" aria-label=${name}>
            <div class="field-head">
                <span class="filter-name">${name}</span>
                <button
                    type="button"
                    role="switch"
                    class="switch filter-switch"
                    aria-label=${name}
                    title=${pending ? text.unconfirmed : name}
                    aria-checked=${on ? "true" : "false"}
                    aria-busy=${pending ? "true" : "false"}
                    ?disabled=${!usable || on === undefined}
                    @pointerdown=${this._takeAim}
                    @keydown=${this._takeAim}
                    @click=${() => this._sendChoice({ enabled: !on })}
                >
                    <span class="knob"></span>
                </button>
            </div>
            ${this._number > 0 ? this._renderType(filter, slot, limits, usable) : nothing}
            ${values.map((field) => this._renderValue(field, filter[field], slot, limits, usable))}
        </div>`;
    }

    private _renderType(filter: Filter, slot: PeqSlot, limits: Limits, usable: boolean): TemplateResult {
        const { type } = filter;
        const types = type && !limits.types.includes(type) ? [...limits.types, type] : limits.types;
        return html`<div
            class="value"
            @focusin=${this._takeAim}
            @pointerdown=${this._takeAim}
            @keydown=${this._takeAim}
        >
            <span class="panel-label" aria-hidden="true">${text.peqEditor.type}</span>
            ${this._host.renderList(
                "filterType",
                text.peqEditor.type,
                types.map((item) => [item, `${SHORT[item]} – ${text.peqEditor.types[item]}`]),
                type,
                usable,
                this._isPending("type", slot),
                (item) => {
                    if (limits.types.includes(item as FilterType)) {
                        this._sendChoice({ type: item as FilterType });
                    }
                },
            )}
        </div>`;
    }

    /** A slider, and a field for the exact number. */
    private _renderValue(
        field: Field,
        value: number | undefined,
        slot: PeqSlot,
        limits: Limits,
        usable: boolean,
    ): TemplateResult {
        const range = limits[field];
        const hold = this._hold?.field === field && !this._hold.over ? this._hold : undefined;
        const label = field === "q" ? "Q" : text.peqEditor[field];
        const unit = UNITS[field];
        const pending = this._isPending(field, slot) ? "true" : "false";
        const off = !usable || value === undefined;
        const typed = hold?.draft ?? (value === undefined ? "" : this._format(field, value));
        const shown = value === undefined ? text.unknown : this._withUnit(field, value);
        const position = value === undefined ? 0 : positionFor(field, range, value);
        return html`<div class="value ${field}">
                <span class="panel-label" aria-hidden="true">${label}</span>
                <span class="number">
                    <input
                        type="text"
                        inputmode=${range.min < 0 ? "text" : "decimal"}
                        autocomplete="off"
                        spellcheck="false"
                        dir="ltr"
                        class="exact"
                        aria-label=${unit ? `${label} (${unit})` : label}
                        aria-invalid=${hold?.invalid ? "true" : "false"}
                        aria-busy=${pending}
                        title=${pending === "true" ? text.unconfirmed : nothing}
                        .value=${live(typed)}
                        ?disabled=${off}
                        @focus=${() => this._enterNumber(field)}
                        @input=${(event: Event) => this._type(field, event)}
                        @keydown=${(event: KeyboardEvent) => this._pressInNumber(field, event)}
                        @blur=${(event: Event) =>
                            this._leaveNumber(field, event.target as HTMLInputElement)}
                    />
                    <span class="unit" aria-hidden="true">${unit}</span>
                </span>
                <input
                    type="range"
                    class="track"
                    style="--share: ${position / POSITIONS}"
                    aria-label=${label}
                    aria-valuetext=${shown}
                    aria-busy=${pending}
                    min="0"
                    max=${POSITIONS}
                    step="1"
                    .value=${live(String(position))}
                    ?disabled=${off}
                    @pointerdown=${(event: PointerEvent) => this._pressPointer(field, event)}
                    @keydown=${(event: KeyboardEvent) => this._pressKey(field, event)}
                    @keyup=${(event: KeyboardEvent) => this._liftKey(field, event)}
                    @blur=${() => this._leaveSlider(field)}
                    @input=${(event: Event) => this._moveSlider(field, event)}
                    @change=${() => this._releaseSlider(field)}
                    @pointercancel=${this._losePointer.bind(this)}
                    @touchcancel=${this._losePointer.bind(this)}
                />
            </div>
            ${hold?.invalid
                ? html`<p class="subtitle invalid" role="alert">
                      ${this._invalid(field)}
                  </p>`
                : nothing}`;
    }

    /** The boost with what is held, and whether it would be refused. */
    private _renderBoost(slot: PeqSlot, limits: Limits): TemplateResult {
        const boost = boostOfSlot(slot);
        const before = this._requested();
        const refused =
            this._hold?.value !== undefined &&
            !this._hold.over &&
            before !== undefined &&
            !isPermitted(before, slot, limits.maximumBoost);
        return html`<div class="boost ${refused ? "refused" : ""}">
            <p class="subtitle">
                ${fill(text.peqEditor.boost, {
                    boost: boost === undefined ? text.unknown : this._db(boost),
                    maximum: this._db(limits.maximumBoost),
                })}
            </p>
            <div aria-live="polite">
                ${refused ? html`<p class="refusal">${this._refusal(limits)}</p>` : nothing}
            </div>
        </div>`;
    }
}

/** Whether the control has a list that is open at the moment, if the browser can tell. */
function isOpen(control: HTMLElement): boolean | undefined {
    try {
        return control.querySelector("select:open") !== null;
    } catch {
        // An older browser does not know the selector.
        return undefined;
    }
}

function positionFor(field: Field, range: Limits[Field], value: number): number {
    return Math.round(positionOf(field, range, value) * POSITIONS);
}

function valueAtStep(field: Field, range: Limits[Field], value: number): number {
    return valueAt(field, range, positionOf(field, range, value));
}

function remove<T>(list: T[] | undefined, item: T): void {
    const index = list?.indexOf(item) ?? -1;
    if (index >= 0) {
        list?.splice(index, 1);
    }
}

/** The sensor also has attributes while its own value is unknown. */
function withValueOrUnknown(entity: HassEntity | undefined): HassEntity | undefined {
    return entity?.state === "unknown" ? entity : withValue(entity);
}

/** The own message of an error, which is English if it comes from the integration. */
export function messageOf(error: unknown): string | undefined {
    const message =
        typeof error === "object" && error !== null
            ? (error as { message?: unknown }).message
            : undefined;
    return typeof message === "string" && message.trim() ? message : undefined;
}

/** The error in the language of the user. Its own message is always English. */
export async function translatedMessage(
    hass: HomeAssistant | undefined,
    error: unknown,
): Promise<string | undefined> {
    const { translation_domain: domain, translation_key: key, translation_placeholders: values } =
        (typeof error === "object" && error !== null ? error : {}) as Record<string, unknown>;
    if (typeof domain === "string" && typeof key === "string") {
        try {
            const localize = await hass?.loadBackendTranslation?.("exceptions", domain);
            const message = localize?.(
                `component.${domain}.exceptions.${key}.message`,
                (values ?? {}) as Record<string, unknown>,
            );
            if (message) {
                return message;
            }
        } catch {
            // The English message is better than none.
        }
    }
    return messageOf(error);
}
