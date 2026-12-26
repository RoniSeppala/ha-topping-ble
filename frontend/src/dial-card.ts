import { type TemplateResult, html } from "lit";

import { DialCard } from "./dial";
import type { GridOptions } from "./types";

/** A large volume dial, with the input and output below it. */
export class ToppingControlDialCard extends DialCard {
    getCardSize(): number {
        return 9;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 6 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderRouteLists()}`;
    }
}
