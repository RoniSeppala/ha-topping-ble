import { type TemplateResult, html, nothing } from "lit";

import { ThemedCard } from "./themed-card";
import { text } from "./text";
import type { GridOptions } from "./types";

/** Power, volume, input and output in little space. */
export class ToppingBleCompactCard extends ThemedCard {
    getCardSize(): number {
        return 4;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 6 };
    }

    protected override contentClass(): string {
        return `${super.contentClass()} compact`;
    }

    protected override renderContent(name: string): TemplateResult {
        return html`<div class="header">
                ${this._renderBadge()}
                <div class="titles">
                    <h2 class="name">${name}</h2>
                    <span class="status pill">${this._renderDot()}${this._stream()}</span>
                </div>
                ${this._renderPowerButton()}
            </div>
            <div class="volume" role="group" aria-label=${text.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRow("input", text.input)} ${this._renderRow("output", text.output)}`;
    }

    private _renderBar(): TemplateResult {
        const { range, shown, level, pending } = this._volumeView();
        // The level is there twice, so that it can be read on and next to the filled part.
        return html`<div
            class="bar ${range ? "" : "fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${pending ? "true" : "false"}
        >
            ${this._renderLevel()}
            ${range && shown !== undefined
                ? html`<div class="fill" aria-hidden="true"><span>${level}</span></div>
                      ${this._renderRange(range, shown, level, pending)}`
                : nothing}
        </div>`;
    }

    private _renderRow(route: "input" | "output", label: string): TemplateResult {
        return html`<div class="line ${route}">
            <span class="label" aria-hidden="true">${label}</span>
            ${this._renderChoices("pills", label, this._routes(route))}
        </div>`;
    }
}
