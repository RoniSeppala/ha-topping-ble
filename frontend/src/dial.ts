/** The volume dial, for every card that has one. */

import { type PropertyValues, type TemplateResult, html, nothing, svg } from "lit";

import { isPending } from "./entities";
import { text } from "./text";
import { ThemedCard } from "./themed-card";
import { type VolumeRange, clampLevel, stepTarget } from "./volume";

const SIZE = 240;
const CENTRE = SIZE / 2;
const RADIUS = 92;
/** The dial starts at the lower left and is open at the bottom, in degrees. */
const START = 135;
const SWEEP = 270;
const TICKS = 46;

/** Where a finger is on the dial, and how far it has turned it. */
interface Turn {
    pointer: number;
    angle: number;
    /** The position from 0 to 1. It can go beyond the ends, so that a drag never wraps. */
    position: number;
}

export abstract class DialCard extends ThemedCard {
    private _turn: Turn | undefined;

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

    protected _renderDial(): TemplateResult {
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
                ? svg`<circle class="handle" cx=${handleX} cy=${handleY} r="11"></circle>`
                : nothing}`;
        // The grip is no part of the drawing, because Chromium ignores touch-action on shapes in it.
        const picture = html`<svg viewBox="0 0 ${SIZE} ${SIZE}" aria-hidden="true">${dial}</svg>
            ${range
                ? html`<div
                      class="grip"
                      style="--x: ${handleX / SIZE}; --y: ${handleY / SIZE}"
                      @pointerdown=${this._startTurn}
                  ></div>`
                : nothing}`;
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
                      @keydown=${this._turnByKey}
                      @keyup=${this._releaseTurnKey}
                      @blur=${this._leaveDial}
                  >
                      ${picture}
                  </div>`
                : picture}
            <div class="readout">
                <div
                    class="level ${muted || shown === undefined ? "words" : ""}"
                    aria-live=${this._drag ? "off" : "polite"}
                    aria-busy=${busy ? "true" : "false"}
                    title=${busy ? text.unconfirmed : nothing}
                >
                    ${muted ? text.muted : level}
                </div>
                <div class="caption">
                    ${muted
                        ? html`<span class="muted-level">${level}</span>`
                        : this._muteUnknown
                          ? html`<span class="muted-level">${text.muteUnknown}</span>`
                          : text.volume}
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
        this._takeHold();
        this._drag = { value: shown, top, range, start: this._drag?.start ?? shown };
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
    private _turnByKey(event: KeyboardEvent): void {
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
        if (!this._drag) {
            if (event.repeat) {
                // The dial let go, or the key was pressed somewhere else.
                return;
            }
            this._takeHold();
        }
        const direction = steps > 0 ? 1 : -1;
        let value = shown;
        for (let i = 0; i < Math.abs(steps); i++) {
            value = stepTarget(range, value, direction) ?? value;
        }
        const frozen: VolumeRange = this._drag?.range ?? range;
        const top = this._drag?.top ?? Math.max(range.ceiling, shown);
        const start = this._drag?.start ?? shown;
        this._drag = { value, top, range: frozen, start };
    }

    private _releaseTurnKey(event: KeyboardEvent): void {
        if (!this._turn && this._drag && /^(Arrow|Page)/.test(event.key)) {
            this._releaseVolume();
        }
    }

    private _leaveDial(): void {
        if (!this._turn && this._drag) {
            this._forgetDrag();
        }
    }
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
