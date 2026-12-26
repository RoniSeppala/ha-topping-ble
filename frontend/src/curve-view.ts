/** Draws a calculated PEQ curve, small on the medium card, and large on the wide card and in the editor. */

import { type TemplateResult, html, nothing, svg } from "lit";

import { type PeqResponse, sample } from "./peq-curve";
import { type Locale, fill, formatDb, formatNumber, text } from "./text";

const WIDTH = 240;
const HEIGHT = 84;
/** Keeps the highest and lowest level clear of the edge. */
const MARGIN = 6;
const POINTS = 121;
/** A low-pass or high-pass has no lowest level, so the picture ends somewhere. */
const DEEPEST = 24;

type Tick = [hz: number, value: number, unit: string];

const FEW: Tick[] = [
    [20, 20, ""],
    [100, 100, ""],
    [1000, 1, "k"],
    [10_000, 10, "k"],
];
const MANY: Tick[] = [
    [20, 20, ""],
    [50, 50, ""],
    [100, 100, ""],
    [200, 200, ""],
    [500, 500, ""],
    [1000, 1, "k"],
    [2000, 2, "k"],
    [5000, 5, "k"],
    [10_000, 10, "k"],
    [20_000, 20, "k"],
];

/** A filter on the curve. */
export interface Mark {
    name: string;
    frequency: number;
    level: number;
    chosen: boolean;
    choose: () => void;
}

export interface CurveOptions {
    /** One channel, or the main one and then the other one. */
    channels: PeqResponse[];
    /** Whether the PEQ is off. */
    off: boolean;
    locale: Locale | undefined;
    /** Whether a curve without filters fills the height that it gets. */
    tall?: boolean;
    /** The filters, only for the large curve. */
    marks?: Mark[];
}

/** The place of a frequency on the logarithmic axis, from 0 to 1. */
function across(hz: number): number {
    return Math.min(1, Math.max(0, Math.log10(hz / 20) / 3));
}

export function renderCurve({ channels, off, locale, tall, marks }: CurveOptions): TemplateResult {
    const levels = channels.map((channel) => sample(channel, POINTS));
    const all = levels.flat();
    const highest = Math.max(...all);
    const lowest = Math.min(...all);
    // At least 6 dB in each direction, in steps of 3 dB, or of 6 dB if it is divided.
    const large = tall || marks !== undefined;
    const unit = large ? 6 : 3;
    const scale = Math.max(6, Math.ceil(Math.max(highest, Math.min(-lowest, DEEPEST)) / unit) * unit);
    const y = (level: number) =>
        Math.min(
            HEIGHT,
            Math.max(0, HEIGHT / 2 - (level / scale) * (HEIGHT / 2 - MARGIN)),
        );
    const db = (level: number) => formatDb(level, undefined, locale);
    const number = (value: number) => formatNumber(value, 0, 0, locale);
    const signed = (value: number) => `${value > 0 ? "+" : ""}${number(value)}`;
    const path = (points: number[]) =>
        points
            .map(
                (level, i) =>
                    `${i ? "L" : "M"}${((i / (POINTS - 1)) * WIDTH).toFixed(1)} ${y(level).toFixed(1)}`,
            )
            .join("");
    const first = path(levels[0] as number[]);
    const ticks = large ? MANY : FEW;
    const lines = large ? [scale / 2, 0, -scale / 2] : [0];
    const chosen = marks?.find((mark) => mark.chosen);
    return html`<figure class="curve ${large ? "large" : ""} ${tall ? "tall" : ""} ${off ? "dimmed" : ""}">
        <div class="plot">
            <svg
                viewBox="0 0 ${WIDTH} ${HEIGHT}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${off ? `${text.curve}: ${text.off}` : fill(text.curveOf, { highest: db(highest), lowest: db(lowest) })}
            >
                ${ticks.slice(1).map(
                    ([hz]) =>
                        svg`<line class="grid" x1=${across(hz) * WIDTH} x2=${across(hz) * WIDTH} y1="0" y2=${HEIGHT}></line>`,
                )}
                ${lines.map(
                    (level) =>
                        svg`<line class="grid" x1="0" x2=${WIDTH} y1=${y(level)} y2=${y(level)}></line>`,
                )}
                ${chosen
                    ? svg`<line class="chosen" x1=${across(chosen.frequency) * WIDTH} x2=${across(chosen.frequency) * WIDTH} y1="0" y2=${HEIGHT}></line>`
                    : nothing}
                <path class="area" d="${first}L${WIDTH} ${HEIGHT / 2}L0 ${HEIGHT / 2}Z"></path>
                ${levels[1] ? svg`<path class="line second" d=${path(levels[1])}></path>` : nothing}
                <path class="line" d=${first}></path>
            </svg>
            ${large
                ? [scale, scale / 2, 0, -scale / 2, -scale].map(
                      (level, i, { length }) =>
                          html`<span class="scale at" style="--y: ${y(level) / HEIGHT}" aria-hidden="true"
                              >${signed(level)}${i === length - 1 ? " dB" : ""}</span
                          >`,
                  )
                : nothing}
            ${marks?.map(
                (mark) =>
                    // A shortcut for the pointer. The buttons of the filters do the same.
                    html`<span
                        class="mark ${mark.chosen ? "chosen" : ""}"
                        style="--x: ${across(mark.frequency)}; --y: ${y(mark.level) / HEIGHT}"
                        aria-hidden="true"
                        @click=${mark.choose}
                        ><span>${mark.name}</span></span
                    >`,
            )}
        </div>
        ${large
            ? nothing
            : html`<span class="scale top" aria-hidden="true">+${number(scale)}</span>
                  <span class="scale bottom" aria-hidden="true">${number(-scale)} dB</span>`}
        <figcaption aria-hidden="true">
            ${ticks.map(
                ([hz, value, suffix]) =>
                    html`<span style="--at: ${across(hz)}">${number(value)}${suffix}</span>`,
            )}
        </figcaption>
    </figure>`;
}
