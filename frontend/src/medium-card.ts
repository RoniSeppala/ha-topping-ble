import { type TemplateResult, html, nothing, svg } from "lit";

import { type EntityRole, isPending } from "./entities";
import { type PeqResponse, readResponse, sameResponse, sample } from "./peq-curve";
import { THEMED_ROLES, ThemedCard, checkPeqNames, withPeqNames } from "./themed-card";
import { fill, formatDb, text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";
import { isValue } from "./values";

const WIDTH = 240;
const HEIGHT = 84;
const POINTS = 121;
const GRID = [
    [20, "20"],
    [100, "100"],
    [1000, "1k"],
    [10_000, "10k"],
] as const;

/** Adds the PEQ, high gain and crossfeed. */
export class ToppingBleMediumCard extends ThemedCard {
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES,
        "peqControl",
        "peqSlotControl",
        "peqBoost",
        "enabledPeqSlots",
        "gainControl",
        "gain",
        "crossfeedTypeControl",
        "crossfeedCControl",
        "crossfeedSControl",
        "enabledCrossfeed",
    ];

    static override getConfigForm(): ConfigForm {
        return withPeqNames(super.getConfigForm());
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
    }

    getCardSize(): number {
        return 8;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override contentClass(): string {
        return `${super.contentClass()} medium`;
    }

    protected override renderContent(name: string): TemplateResult {
        return html`<div class="header">
                ${this._renderBadge()}
                <div class="titles">
                    <h2 class="name">${name}</h2>
                    <div class="subtitle">${text.subtitle}</div>
                </div>
                <span class="status pill">${this._renderDot()}${this._stream()}</span>
                ${this._renderPowerButton()}
            </div>
            ${this._renderVolume()} ${this._renderSegments("input", text.input)}
            ${this._renderSegments("output", text.output)} ${this._renderTuning()}`;
    }

    private _renderVolume(): TemplateResult {
        const { range, shown, level, pending } = this._volumeView();
        const share = this._share();
        return html`<div
            class="volume"
            role="group"
            aria-label=${text.volume}
            style="--filled: calc(10px + (100% - 20px) * ${share})"
        >
            <ha-icon class="speaker" icon="mdi:volume-medium" aria-hidden="true"></ha-icon>
            ${range && shown !== undefined
                ? this._renderRange(range, shown, level, pending)
                : html`<div class="track"></div>`}
            ${this._renderLevel()} ${this._renderMuteButton()}
        </div>`;
    }

    private _renderSegments(route: "input" | "output", label: string): TemplateResult {
        return html`<div class="group ${route}">
            <div class="label" aria-hidden="true">${label}</div>
            ${this._renderChoices("segments", label, this._routes(route))}
        </div>`;
    }

    private _renderTuning(): TemplateResult | typeof nothing {
        const list = this._has("peqSlotControl");
        const power = this._has("peqControl");
        const curve = this._renderCurve();
        const chips = [this._renderGainChip(), this._renderCrossfeedChip()];
        if (!list && !power && curve === nothing && chips.every((chip) => chip === nothing)) {
            return nothing;
        }
        return html`<div class="group tuning">
            <div class="label">${text.tuning}</div>
            ${list || power || curve !== nothing
                ? html`<div class="peq">
                      ${list || power
                          ? html`<div class="field">
                                <div class="field-head">
                                    <span>${list ? text.peqProfile : text.peq}</span>
                                    ${power ? this._renderSwitch("peqControl", text.peq) : nothing}
                                </div>
                                ${list ? this._renderPeqList(text.peqProfile) : nothing}
                            </div>`
                          : nothing}
                      ${curve}
                  </div>`
                : nothing}
            ${chips.some((chip) => chip !== nothing)
                ? html`<div class="chips">${chips}</div>`
                : nothing}
        </div>`;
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
            ?disabled=${!usable}
            @click=${toggle}
        >
            <ha-icon icon=${icon} aria-hidden="true"></ha-icon>${label}
        </button>`;
    }

    private _renderCurve(): TemplateResult | typeof nothing {
        const attributes = this._entity("peqBoost")?.attributes;
        const left = readResponse(attributes?.["left"]);
        const right = readResponse(attributes?.["right"]);
        if (!left || !right) {
            return nothing;
        }
        const off = this._entity("peqControl")?.state === "off";
        const flat: PeqResponse = { gain: 0, filters: [] };
        const channels = off ? [flat] : sameResponse(left, right) ? [left] : [left, right];
        const levels = channels.map((channel) => sample(channel, POINTS));
        const all = levels.flat();
        const highest = Math.max(...all);
        const lowest = Math.min(...all);
        // At least 6 dB in each direction, in steps of 3 dB.
        const scale = Math.max(6, Math.ceil(Math.max(highest, -lowest) / 3) * 3);
        const y = (level: number) => HEIGHT / 2 - (level / scale) * (HEIGHT / 2 - 6);
        const x = (hz: number) => (Math.log10(hz / 20) / 3) * WIDTH;
        const db = (level: number) => formatDb(level, undefined, this.hass?.locale?.language);
        const path = (points: number[]) =>
            points
                .map(
                    (level, i) =>
                        `${i ? "L" : "M"}${((i / (POINTS - 1)) * WIDTH).toFixed(1)} ${y(level).toFixed(1)}`,
                )
                .join("");
        const first = path(levels[0] as number[]);
        return html`<figure class="curve ${off ? "dimmed" : ""}">
            <svg
                viewBox="0 0 ${WIDTH} ${HEIGHT}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${off ? `${text.curve}: ${text.off}` : fill(text.curveOf, { highest: db(highest), lowest: db(lowest) })}
            >
                ${GRID.slice(1).map(
                    ([hz]) =>
                        svg`<line class="grid" x1=${x(hz)} x2=${x(hz)} y1="0" y2=${HEIGHT}></line>`,
                )}
                <line class="grid" x1="0" x2=${WIDTH} y1=${HEIGHT / 2} y2=${HEIGHT / 2}></line>
                <path class="area" d="${first}L${WIDTH} ${HEIGHT / 2}L0 ${HEIGHT / 2}Z"></path>
                ${levels[1] ? svg`<path class="line second" d=${path(levels[1])}></path>` : nothing}
                <path class="line" d=${first}></path>
            </svg>
            <span class="scale top" aria-hidden="true">+${scale}</span>
            <span class="scale bottom" aria-hidden="true">−${scale} dB</span>
            <figcaption aria-hidden="true">
                ${GRID.map(([hz, name]) => html`<span style="--at: ${x(hz) / WIDTH}">${name}</span>`)}
            </figcaption>
        </figure>`;
    }
}
