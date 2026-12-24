import { type TemplateResult, html } from "lit";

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
        return html`${this._renderHeader(name)}
            <div class="volume" role="group" aria-label=${text.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRow("input", text.input)} ${this._renderRow("output", text.output)}`;
    }

    private _renderRow(route: "input" | "output", label: string): TemplateResult {
        return html`<div class="line ${route}">
            <span class="label" aria-hidden="true">${label}</span>
            ${this._renderChoices("pills", label, this._routes(route))}
        </div>`;
    }
}
