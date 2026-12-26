import { type TemplateResult, html } from "lit";

import { ThemedCard } from "./themed-card";
import { text } from "./text";
import type { GridOptions } from "./types";

/** Power, mute, volume, input and output in little space. */
export class ToppingControlSmallCard extends ThemedCard {
    getCardSize(): number {
        return 5;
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
            ${this._renderRouteLists()}`;
    }
}
