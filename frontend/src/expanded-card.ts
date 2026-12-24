import { type PropertyValues, type TemplateResult, html, nothing, svg } from "lit";

import { CROSSFEED_PRESETS } from "./crossfeed";
import { type EntityRole, isPending } from "./entities";
import {
    type Choice,
    THEMED_ROLES,
    ThemedCard,
    checkPeqNames,
    names,
    renderSwitch,
    withPeqNames,
} from "./themed-card";
import { fill, text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";
import { choiceName, isValue } from "./values";
import { type VolumeRange, clampLevel, stepTarget } from "./volume";

const CENTRE = 120;
const RADIUS = 92;
/** The dial starts at the lower left and is open at the bottom, in degrees. */
const START = 135;
const SWEEP = 270;
const TICKS = 46;

type ChoiceGroup = keyof typeof text.choiceGroups;
const GROUPS = Object.keys(text.choiceGroups) as ChoiceGroup[];

/** Where a finger is on the dial, and how far it has turned it. */
interface Turn {
    pointer: number;
    angle: number;
    /** The position from 0 to 1. It can go beyond the ends, so that a drag never wraps. */
    position: number;
}

/** A full control panel with a volume dial. */
export class ToppingBleExpandedCard extends ThemedCard {
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES,
        "peqControl",
        "peqSlotControl",
        "peqBoost",
        "gainControl",
        "filterControl",
        "crossfeedTypeControl",
        "crossfeedCControl",
        "crossfeedSControl",
        "brightnessControl",
        "themeControl",
        "enabledFilters",
        "enabledPeqSlots",
        "enabledCrossfeed",
    ];

    private _turn: Turn | undefined;
    /** Lists of enabled choices that were sent and not confirmed yet. */
    private _wantedChoices: Partial<Record<ChoiceGroup, string[]>> = {};

    static override getConfigForm(): ConfigForm {
        return withPeqNames(super.getConfigForm());
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
    }

    getCardSize(): number {
        return 14;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this._endTurn();
    }

    protected override updated(changed: PropertyValues): void {
        super.updated(changed);
        // The base can cancel a drag, for example because the maximum dropped.
        if (this._turn && !this._drag) {
            this._endTurn();
        }
    }

    protected override _findEntities(): void {
        super._findEntities();
        this._wantedChoices = {};
    }

    protected override contentClass(): string {
        return `${super.contentClass()} expanded`;
    }

    protected override renderContent(name: string): TemplateResult {
        return html`<div class="header">
                ${this._renderBadge()}
                <div class="titles">
                    <h2 class="name">${name}</h2>
                    <div class="status subtitle">${this._renderDot()}${this._status()}</div>
                </div>
                ${this._has("powerControl")
                    ? this._renderSwitch("powerControl", text.power)
                    : nothing}
            </div>
            ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input", text.input, "mdi:login-variant")}
            ${this._renderTiles("output", text.output, "mdi:export")} ${this._renderSound()}
            ${this._renderDisplay()} ${this._renderAvailableChoices()}`;
    }

    private _status(): string {
        const power = this._power;
        if (power !== "on") {
            return power === "off" ? text.powerOff : text.offline;
        }
        const mode = this._value("outputMode");
        const name = isValue(mode, "preamp")
            ? text.preamp
            : isValue(mode, "dac")
              ? text.dacMode
              : undefined;
        return [text.online, name].filter(Boolean).join(" · ");
    }

    private _renderDial(): TemplateResult {
        const { range, shown, level, muted, pending, mute } = this._volumeView();
        const top = range && (this._drag?.top ?? Math.max(range.ceiling, shown ?? range.min));
        const share = this._share();
        const [handleX, handleY] = pointAt(START + share * SWEEP, RADIUS);
        const busy = pending || isPending(mute);
        const dial = svg`
            ${Array.from({ length: TICKS }, (_, i) => {
                const at = i / (TICKS - 1);
                const [x1, y1] = pointAt(START + at * SWEEP, 108);
                const [x2, y2] = pointAt(START + at * SWEEP, i % 5 ? 112 : 116);
                const lit = range !== undefined && at <= share;
                return svg`<line class=${lit ? "tick lit" : "tick"}
                    x1=${x1} y1=${y1} x2=${x2} y2=${y2}></line>`;
            })}
            <path class="arc" d=${ARC}></path>
            ${share > 0
                ? svg`<path class="arc value" d=${ARC} pathLength="100"
                      stroke-dasharray="${share * 100} 200"></path>`
                : nothing}
            ${range
                ? svg`<circle class="handle" cx=${handleX} cy=${handleY} r="11"></circle>
                      <circle class="grip" cx=${handleX} cy=${handleY} r="24"
                          @pointerdown=${this._startTurn}></circle>`
                : nothing}`;
        const picture = html`<svg viewBox="0 0 240 240" aria-hidden="true">${dial}</svg>`;
        return html`<div class="dial ${range ? "" : "fixed"}" role="group" aria-label=${text.volume}>
            ${range && shown !== undefined
                ? html`<div
                      class="slider"
                      role="slider"
                      tabindex="0"
                      aria-label=${text.volume}
                      aria-valuemin=${range.min}
                      aria-valuemax=${top as number}
                      aria-valuenow=${shown}
                      aria-valuetext=${level}
                      aria-busy=${pending ? "true" : "false"}
                      @keydown=${this._pressKey}
                      @keyup=${this._releaseKey}
                      @blur=${this._leaveDial}
                  >
                      ${picture}
                  </div>`
                : picture}
            <div class="readout">
                <div
                    class="level ${muted ? "is-muted" : ""}"
                    aria-live=${this._drag ? "off" : "polite"}
                    aria-busy=${busy ? "true" : "false"}
                    title=${busy ? text.unconfirmed : nothing}
                >
                    ${muted ? text.muted : level}
                </div>
                <div class="caption">
                    ${muted ? html`<span class="muted-level">${level}</span>` : text.volume}
                </div>
            </div>
        </div>`;
    }

    /** Only the handle can be turned, so that a tap on the dial changes nothing. */
    private _startTurn(event: PointerEvent): void {
        const { range, shown } = this._volumeView();
        const angle = this._angleOf(event);
        if (this._turn || !range || shown === undefined || angle === undefined || event.button > 0) {
            return;
        }
        event.preventDefault();
        (event.currentTarget as Element).closest<HTMLElement>(".slider")?.focus();
        const top = Math.max(range.ceiling, shown);
        const position = top > range.min ? (shown - range.min) / (top - range.min) : 0;
        this._turn = { pointer: event.pointerId, angle, position };
        this._drag = { value: shown, top, range };
        window.addEventListener("pointermove", this._moveTurn);
        window.addEventListener("pointerup", this._finishTurn);
        window.addEventListener("pointercancel", this._abortTurn);
        window.addEventListener("pointerdown", this._abortTurn, { capture: true });
        window.addEventListener("blur", this._dropTurn);
    }

    private _moveTurn = (event: PointerEvent): void => {
        const turn = this._turn;
        const drag = this._drag;
        if (event.pointerId === turn?.pointer && event.buttons === 0) {
            // The release was lost, for example to a context menu.
            this._dropTurn();
            return;
        }
        const angle = this._angleOf(event);
        if (!turn || !drag || event.pointerId !== turn.pointer || angle === undefined) {
            return;
        }
        // The shorter way round.
        const change = ((angle - turn.angle + 540) % 360) - 180;
        if (Math.abs(change) > 90) {
            // Across the middle of the dial, which is no turn.
            return;
        }
        turn.angle = angle;
        turn.position += change / SWEEP;
        const { range, top } = drag;
        const share = Math.min(1, Math.max(0, turn.position));
        const value = clampLevel(range, range.min + share * (top - range.min) + range.step / 2);
        this._drag = { ...drag, value };
    };

    private _finishTurn = (event: PointerEvent): void => {
        if (event.pointerId === this._turn?.pointer) {
            this._endTurn();
            this._releaseVolume();
        }
    };

    private _abortTurn = (event: PointerEvent): void => {
        if (event.pointerId === this._turn?.pointer) {
            this._dropTurn();
        }
    };

    /** End the turn without sending anything. */
    private _dropTurn = (): void => {
        this._endTurn();
        this._forgetDrag();
    };

    private _endTurn(): void {
        this._turn = undefined;
        window.removeEventListener("pointermove", this._moveTurn);
        window.removeEventListener("pointerup", this._finishTurn);
        window.removeEventListener("pointercancel", this._abortTurn);
        window.removeEventListener("pointerdown", this._abortTurn, { capture: true });
        window.removeEventListener("blur", this._dropTurn);
    }

    /** The direction from the middle of the dial, in degrees. */
    private _angleOf(event: PointerEvent): number | undefined {
        const box = this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();
        if (!box) {
            return undefined;
        }
        const x = event.clientX - (box.left + box.width / 2);
        const y = event.clientY - (box.top + box.height / 2);
        // Close to the middle, a small movement would be a large turn.
        return Math.hypot(x, y) < box.width * 0.12 ? undefined : (Math.atan2(y, x) * 180) / Math.PI;
    }

    /** Keys move the handle, and the level is sent when the key is released. */
    private _pressKey(event: KeyboardEvent): void {
        const steps = {
            ArrowUp: 1,
            ArrowRight: 1,
            ArrowDown: -1,
            ArrowLeft: -1,
            PageUp: 5,
            PageDown: -5,
        }[event.key];
        const { range, shown } = this._volumeView();
        if (steps === undefined || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        event.preventDefault();
        if (this._turn || !range || shown === undefined) {
            return;
        }
        const direction = steps > 0 ? 1 : -1;
        let value = shown;
        for (let i = 0; i < Math.abs(steps); i++) {
            value = stepTarget(range, value, direction) ?? value;
        }
        const frozen: VolumeRange = this._drag?.range ?? range;
        const top = this._drag?.top ?? Math.max(range.ceiling, shown);
        this._drag = { value, top, range: frozen };
    }

    private _releaseKey(event: KeyboardEvent): void {
        if (!this._turn && this._drag && /^(Arrow|Page)/.test(event.key)) {
            this._releaseVolume();
        }
    }

    private _leaveDial(): void {
        if (!this._turn && this._drag) {
            this._forgetDrag();
        }
    }

    private _renderSteps(): TemplateResult {
        const { range, shown, mute } = this._volumeView();
        const step = (direction: 1 | -1, name: string, label: string) =>
            html`<button
                type="button"
                class="step ${name}"
                aria-label=${label}
                title=${label}
                ?disabled=${!range}
                aria-disabled=${!range ||
                shown === undefined ||
                stepTarget(range, shown, direction) === undefined
                    ? "true"
                    : "false"}
                @click=${() => this._stepVolume(direction)}
            >
                <ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>
            </button>`;
        return html`<div class="steps">
            ${this._has("volumeControl") ? step(-1, "minus", text.volumeDown) : nothing}
            ${this._has("muteControl")
                ? html`<button
                      type="button"
                      class="step muteControl"
                      aria-pressed=${mute?.state === "on" ? "true" : "false"}
                      aria-busy=${isPending(mute) ? "true" : "false"}
                      ?disabled=${!mute}
                      @click=${() => this._toggle("muteControl")}
                  >
                      <ha-icon
                          icon=${mute?.state === "on" ? "mdi:volume-off" : "mdi:volume-high"}
                          aria-hidden="true"
                      ></ha-icon
                      >${text.mute}
                  </button>`
                : nothing}
            ${this._has("volumeControl") ? step(1, "plus", text.volumeUp) : nothing}
        </div>`;
    }

    private _renderTiles(route: "input" | "output", label: string, icon: string): TemplateResult {
        return html`<div class="group ${route}">
            ${renderHead(icon, label)}
            ${this._renderChoices("tiles", label, this._routes(route))}
        </div>`;
    }

    private _renderSound(): TemplateResult | typeof nothing {
        const type = this._value("crossfeedTypeControl");
        const gain = this._value("gainControl");
        const top = [
            this._has("peqControl")
                ? html`<div class="panel peq-panel">
                      <span class="panel-label">${text.peq}</span>
                      ${this._renderSwitch("peqControl", text.peq)}
                  </div>`
                : nothing,
            this._has("peqSlotControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label">${text.preset}</span>
                      ${this._renderPeqList(text.preset)}
                  </div>`
                : nothing,
        ].filter((item) => item !== nothing);
        const bottom = [
            this._has("gainControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label">${text.gain}</span>
                      ${this._renderChoices(
                          "segments",
                          text.gain,
                          this._optionChoices("gainControl"),
                          `gain ${isValue(gain, "high") ? "high" : ""}`,
                      )}
                  </div>`
                : nothing,
            this._has("crossfeedTypeControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${text.crossfeed}
                          ${renderSwitch(
                              "crossfeed",
                              text.crossfeed,
                              type !== undefined && !isValue(type, "off"),
                              type === undefined ? undefined : this._entity("crossfeedTypeControl"),
                              () => this._toggleCrossfeed(),
                              this._crossfeedPending,
                          )}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`
                : nothing,
            this._has("filterControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label">${text.filter}</span>
                      ${this._renderFilterList()}
                  </div>`
                : nothing,
        ].filter((item) => item !== nothing);
        return top.length + bottom.length === 0
            ? nothing
            : html`<div class="group sound">
                  ${renderHead("mdi:equalizer", text.sound)}
                  ${top.length ? html`<div class="panels two">${top}</div>` : nothing}
                  ${bottom.length ? html`<div class="panels three">${bottom}</div>` : nothing}
              </div>`;
    }

    private _renderDisplay(): TemplateResult | typeof nothing {
        if (!this._has("brightnessControl")) {
            return nothing;
        }
        const theme = this._value("themeControl");
        return html`<div class="display">
            <ha-icon icon="mdi:brightness-6" aria-hidden="true"></ha-icon>
            <div class="titles">
                <div class="panel-label">${text.display}</div>
                ${theme ? html`<div class="subtitle">${fill(text.theme, { name: this._format("themeControl", theme) })}</div>` : nothing}
            </div>
            ${this._renderChoices(
                "segments",
                text.brightness,
                this._optionChoices("brightnessControl"),
            )}
        </div>`;
    }

    /** The menu for the choices that the device switches between. */
    private _renderAvailableChoices(): TemplateResult | typeof nothing {
        const groups = GROUPS.filter((group) => this._has(group));
        return groups.length === 0
            ? nothing
            : html`<details class="choices">
                  <summary>
                      <ha-icon icon="mdi:tune-vertical" aria-hidden="true"></ha-icon>
                      <span>${text.choices}</span>
                      <ha-icon class="arrow" icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
                  </summary>
                  <p class="subtitle">${text.choicesHint}</p>
                  ${groups.map((group) => this._renderChoiceGroup(group))}
              </details>`;
    }

    private _renderChoiceGroup(group: ChoiceGroup): TemplateResult {
        const entity = this._isLive() ? this._entity(group) : undefined;
        const enabled = this._wantedChoices[group] ?? names(entity, "enabled");
        const all = names(entity, "choices") ?? [];
        // Home Assistant can have the sensor disabled. The integration checks it anyway.
        const usable =
            enabled !== undefined &&
            (!this._has("controlState") || this._value("controlState") === "available");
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
        const label = text.choiceGroups[group];
        return html`<div class="choice-group ${group}">
            <div class="label" aria-hidden="true">${label}</div>
            ${this._renderChoices("pills", label, choices)}
        </div>`;
    }

    /** The name of the choice in use, which the device would leave at once. */
    private _present(group: ChoiceGroup): string | undefined {
        const roles: Record<ChoiceGroup, EntityRole> = {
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
    private async _setChoice(group: ChoiceGroup, name: string, on: boolean): Promise<void> {
        const entity = this._isLive() ? this._entity(group) : undefined;
        const enabled = this._wantedChoices[group] ?? names(entity, "enabled");
        const all = names(entity, "choices");
        const id = this._ids[group];
        if (!enabled || !all || id === undefined || (!on && name === this._present(group))) {
            return;
        }
        const wanted = this._wantedChoices;
        const list = all.filter((item) => (item === name ? on : enabled.includes(item)));
        wanted[group] = list;
        this.requestUpdate();
        try {
            await this.hass?.callService(
                "topping_ble",
                "set_enabled_choices",
                { choices: list },
                { entity_id: id },
            );
        } catch {
            // Home Assistant shows the error.
        }
        if (wanted[group] === list) {
            delete wanted[group];
        }
        this.requestUpdate();
    }
}

function renderHead(icon: string, label: string): TemplateResult {
    return html`<div class="head"><ha-icon icon=${icon} aria-hidden="true"></ha-icon>${label}</div>`;
}

function pointAt(degrees: number, radius: number): [number, number] {
    const angle = (degrees * Math.PI) / 180;
    const round = (value: number) => Math.round(value * 100) / 100;
    return [round(CENTRE + radius * Math.cos(angle)), round(CENTRE + radius * Math.sin(angle))];
}

const ARC = (() => {
    const [x1, y1] = pointAt(START, RADIUS);
    const [x2, y2] = pointAt(START + SWEEP, RADIUS);
    return `M${x1} ${y1}A${RADIUS} ${RADIUS} 0 1 1 ${x2} ${y2}`;
})();
