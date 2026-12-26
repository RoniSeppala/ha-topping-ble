/** The live level of the input signal, for as long as somebody can see it. */

import { type ReactiveController, type ReactiveControllerHost, type TemplateResult, html, nothing } from "lit";

import { type Locale, formatDb, formatNumber, text } from "./text";
import type { HomeAssistant } from "./types";

const QUIETEST = -60;
/** As many bars as the device sends bands. */
const EMPTY_BANDS = 30;
/** How often it is drawn for somebody who asked for less motion. */
const CALM_MS = 500;

interface Frame {
    left: number;
    right: number;
    bands: number[];
    frequencies: number[];
}

/** What the card needs to tell. Nothing, if there is no level to show. */
export interface LevelSource {
    connection: NonNullable<HomeAssistant["connection"]>;
    entityId: string;
    /** Whether the integration has started. */
    isAvailable: boolean;
    locale: Locale | undefined;
}

type Host = ReactiveControllerHost & HTMLElement;

interface Listener {
    receive(event: unknown): void;
    /** The connection was lost and is there again, but the subscription is not. */
    restart(): void;
}

/** One subscription for all cards of a page that show the same input. */
interface Line {
    listeners: Set<Listener>;
    last: unknown;
    opened: Promise<() => unknown>;
    close(): void;
}

const lines = new WeakMap<object, Map<string, Line>>();

/**
 * Listen to an input, and return how to stop that. Home Assistant would skip events for a
 * browser that has too many of them waiting, for example with a subscription for each card.
 */
async function listen(
    connection: LevelSource["connection"],
    entityId: string,
    listener: Listener,
): Promise<() => void> {
    const ofConnection = lines.get(connection) ?? new Map<string, Line>();
    lines.set(connection, ofConnection);
    const present = ofConnection.get(entityId);
    const line = present ?? open(connection, entityId, ofConnection);
    line.listeners.add(listener);
    const leave = () => {
        line.listeners.delete(listener);
        if (line.listeners.size === 0 && ofConnection.get(entityId) === line) {
            line.close();
        }
    };
    try {
        await line.opened;
    } catch (error) {
        leave();
        throw error;
    }
    if (present && line.last !== undefined && line.listeners.has(listener)) {
        // The next event can take a while, for example if there is no level.
        listener.receive(line.last);
    }
    return leave;
}

function open(
    connection: LevelSource["connection"],
    entityId: string,
    ofConnection: Map<string, Line>,
): Line {
    /** The connection object stays the same, so nobody may join this line any more. */
    const lost = () => {
        line.close();
        [...line.listeners].forEach((listener) => listener.restart());
    };
    const line: Line = {
        listeners: new Set(),
        last: undefined,
        opened: connection.subscribeMessage(
            (event) => {
                line.last = event;
                line.listeners.forEach((listener) => listener.receive(event));
            },
            { type: "topping_control/subscribe_input_level", entity_id: entityId },
            // It starts again by itself, when the states are current again.
            { resubscribe: false },
        ),
        close: () => {
            connection.removeEventListener("ready", lost);
            ofConnection.delete(entityId);
            // Also after a loss, because it can still have been opened on the new connection.
            line.opened.then((close) => close()).catch(() => undefined);
        },
    };
    connection.addEventListener("ready", lost);
    ofConnection.set(entityId, line);
    return line;
}

export class InputLevel implements ReactiveController {
    private readonly _host: Host;
    private readonly _source: () => LevelSource | undefined;
    private _observer: IntersectionObserver | undefined;
    private _inView = false;
    /** The running subscription. A new object for each, so that an old one is recognised. */
    private _running: { connection: object; entityId: string } | undefined;
    /**
     * For what it does not work, for example in an older integration. After a restart of Home
     * Assistant, the page can also be faster than the integration, so its start counts too.
     */
    private _failed: { connection: object; entityId: string; isAvailable: boolean } | undefined;
    private _state: string | undefined;
    private _reason: string | undefined;
    private _frame: Frame | undefined;
    private _frequencies: number[] = [];
    private _request: number | undefined;
    private _timer: ReturnType<typeof setTimeout> | undefined;
    private _drawnAt = -Infinity;

    constructor(host: Host, source: () => LevelSource | undefined) {
        this._host = host;
        this._source = source;
        host.addController(this);
    }

    hostConnected(): void {
        this._observer = new IntersectionObserver((entries) => {
            this._inView = entries.at(-1)?.isIntersecting ?? false;
            this._follow();
        });
        this._observer.observe(this._host);
        document.addEventListener("visibilitychange", this._follow);
    }

    hostDisconnected(): void {
        this._observer?.disconnect();
        this._inView = false;
        document.removeEventListener("visibilitychange", this._follow);
        this._stop();
    }

    hostUpdated(): void {
        this._follow();
        this._draw();
    }

    /** Subscribe or unsubscribe, whichever fits what can be seen now. */
    private _follow = (): void => {
        const source = this._host.isConnected && this._inView && !document.hidden ? this._source() : undefined;
        if (!source) {
            this._stop();
            if (!this._source()) {
                // Without a connection, it can also be another version afterwards.
                this._failed = undefined;
            }
            return;
        }
        if (isFor(this._running, source) ||
            (isFor(this._failed, source) && this._failed?.isAvailable === source.isAvailable)) {
            return;
        }
        this._stop();
        void this._start(source);
    };

    private async _start({ connection, entityId, isAvailable }: LevelSource): Promise<void> {
        const running = { connection, entityId };
        this._running = running;
        try {
            const leave = await listen(connection, entityId, {
                receive: (event) => {
                    if (this._running === running) {
                        this._receive(event);
                    }
                },
                restart: () => {
                    if (this._running === running) {
                        this._stop();
                        // It subscribes again once the states are current.
                        this._host.requestUpdate();
                    }
                },
            });
            if (this._running === running) {
                this._unsubscribe = leave;
            } else {
                // It was no longer wanted before it existed.
                leave();
            }
        } catch {
            if (this._running === running) {
                this._running = undefined;
                this._failed = { ...running, isAvailable };
                this._state = this._reason = undefined;
                // Also without an earlier state, because the large one says that it failed.
                this._host.requestUpdate();
            }
        }
    }

    private _unsubscribe: (() => unknown) | undefined;

    private _stop(): void {
        if (!this._running) {
            return;
        }
        this._running = undefined;
        this._unsubscribe?.();
        this._unsubscribe = undefined;
        this._frame = undefined;
        clearTimeout(this._timer);
        this._timer = undefined;
        if (this._request !== undefined) {
            cancelAnimationFrame(this._request);
            this._request = undefined;
        }
        if (this._state !== undefined) {
            this._show("waiting", undefined);
        }
    }

    private _receive(event: unknown): void {
        const { state, reason, ...rest } = (event ?? {}) as Record<string, unknown>;
        const frame = state === "running" ? readFrame(rest) : undefined;
        if (typeof state !== "string" || (state === "running" && !frame)) {
            return;
        }
        this._frame = frame;
        if (frame && frame.frequencies.join() !== this._frequencies.join()) {
            this._frequencies = frame.frequencies;
            this._host.requestUpdate();
        }
        this._show(state, typeof reason === "string" ? reason : undefined);
        this._schedule();
    }

    /** Render the card, but only if the words change. */
    private _show(state: string | undefined, reason: string | undefined): void {
        if (state !== this._state || reason !== this._reason) {
            this._state = state;
            this._reason = reason;
            this._host.requestUpdate();
        }
    }

    private _schedule(): void {
        if (this._request !== undefined || this._timer !== undefined) {
            return;
        }
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const wait = calm ? this._drawnAt + CALM_MS - performance.now() : 0;
        if (wait > 0) {
            this._timer = setTimeout(() => {
                this._timer = undefined;
                this._requestFrame();
            }, wait);
        } else {
            this._requestFrame();
        }
    }

    private _requestFrame(): void {
        this._request = requestAnimationFrame(() => {
            this._request = undefined;
            this._drawnAt = performance.now();
            this._draw();
        });
    }

    /** Move the bars, without rendering the card. */
    private _draw(): void {
        const root = this._host.shadowRoot?.querySelector(".input-level");
        if (!root) {
            return;
        }
        const frame = this._frame;
        const locale = this._source()?.locale;
        const levels = [frame?.left, frame?.right, ...(frame?.bands ?? [])];
        root.querySelectorAll<HTMLElement>(".meter").forEach((bar, i) => {
            const level = levels[i] ?? QUIETEST;
            bar.style.setProperty("--level", String((level - QUIETEST) / -QUIETEST));
        });
        root.querySelectorAll<HTMLElement>(".meter-value").forEach((element, i) => {
            const level = levels[i];
            element.textContent =
                level === undefined
                    ? ""
                    : `${level <= QUIETEST ? "≤\u00a0" : ""}${formatDb(level, 1, locale)}`;
        });
    }

    /**
     * Nothing until the integration has answered, and nothing if it does not know the level.
     * The notice is what the card itself says, which is not repeated here.
     */
    render(notice?: string): TemplateResult | typeof nothing {
        if (!this._source() || this._state === undefined) {
            return nothing;
        }
        return html`<div class="group input-level ${this._isRunning ? "" : "idle"}">
            <div class="label">${text.inputLevel.title}</div>
            ${this._renderWords(notice)}
            <div class="meters" aria-hidden="true">
                ${this._renderSides()} ${this._renderBands()} ${this._renderNames()}
            </div>
        </div>`;
    }

    /** The whole content of a card. It has a scale, and stays there without a level. */
    renderLarge(): TemplateResult {
        return html`<div class="input-level large ${this._isRunning ? "" : "idle"}">
            ${this._renderWords()}
            <div class="meters" aria-hidden="true">
                ${this._renderSides()}
                <div class="spectrum">
                    <div class="levels">
                        ${[0, -20, -40, QUIETEST].map(
                            (level) =>
                                html`<span style="--y: ${level / QUIETEST}"
                                    >${formatNumber(level, 0, 0, this._source()?.locale)}</span
                                >`,
                        )}
                    </div>
                    ${this._renderBands()} ${this._renderNames()}
                </div>
            </div>
        </div>`;
    }

    private get _isRunning(): boolean {
        return this._state === "running";
    }

    private _renderWords(notice?: string): TemplateResult {
        const reason = this._isRunning ? undefined : this._explain();
        return html`<p class="subtitle">${text.inputLevel.hint}</p>
            ${reason === undefined || reason === notice
                ? nothing
                : html`<p class="meter-state" role="status">${reason}</p>`}`;
    }

    private _renderSides(): TemplateResult[] {
        return ["L", "R"].map(
            (short) => html`<div class="meter-row">
                <span>${short}</span>
                <div class="meter"><div></div></div>
                <span class="meter-value"></span>
            </div>`,
        );
    }

    private _renderBands(): TemplateResult {
        const locale = this._source()?.locale;
        // Without a frame, the frequencies are not known yet. Empty bars keep the place.
        const bands: (number | undefined)[] = this._frequencies.length
            ? this._frequencies
            : Array.from({ length: EMPTY_BANDS });
        return html`<div class="bands">
            ${bands.map(
                (hz) =>
                    html`<div
                        class="meter"
                        title=${hz === undefined ? nothing : `${formatNumber(hz, 0, 0, locale)} Hz`}
                    >
                        <div></div>
                    </div>`,
            )}
        </div>`;
    }

    private _renderNames(): TemplateResult {
        const last = this._frequencies.length - 1;
        return html`<div class="band-names">
            ${this._frequencies.map((hz, i) =>
                i % 6 === 0 || i === last
                    ? html`<span style="--at: ${i / last}"
                          >${shortHz(hz, this._source()?.locale)}</span
                      >`
                    : nothing,
            )}
        </div>`;
    }

    private _explain(): string {
        if (this._state === undefined && (!this._source() || this._failed)) {
            // The entity of the input is disabled, or the integration does not know the level.
            return text.unavailable;
        }
        if (this._state === undefined || this._state === "waiting") {
            return text.inputLevel.waiting;
        }
        switch (this._reason) {
            case "fresh_connection":
                return text.inputLevel.freshConnection;
            case "no_data":
                return text.inputLevel.noData;
            case "standby":
            case "no_connection":
                return text.controlState[this._reason] ?? text.unavailable;
            default:
                return text.unavailable;
        }
    }
}

function isFor(one: { connection: object; entityId: string } | undefined, source: LevelSource): boolean {
    return one?.connection === source.connection && one.entityId === source.entityId;
}

function shortHz(hz: number, locale: Locale | undefined): string {
    return hz < 1000
        ? formatNumber(hz, 0, 0, locale)
        : `${formatNumber(hz / 1000, 0, hz < 10_000 ? 1 : 0, locale)}k`;
}

function readFrame({ left, right, bands, frequencies }: Record<string, unknown>): Frame | undefined {
    if (!isLevel(left) || !isLevel(right) || !Array.isArray(bands) || !Array.isArray(frequencies)) {
        return undefined;
    }
    if (bands.length !== frequencies.length || bands.length < 2 || bands.length > 64) {
        return undefined;
    }
    if (!bands.every(isLevel) || !frequencies.every((hz) => isLevel(hz) && hz > 0)) {
        return undefined;
    }
    return { left: fit(left), right: fit(right), bands: bands.map(fit), frequencies };
}

function isLevel(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

function fit(level: number): number {
    return Math.min(0, Math.max(QUIETEST, level));
}
