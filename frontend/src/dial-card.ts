import { type TemplateResult, html } from "lit";

import { DialCard } from "./dial";
import type { GridOptions } from "./types";

/** The volume dial, and little else. */
export class ToppingControlDialCard extends DialCard {
    getCardSize(): number {
        return 7;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 6 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)} ${this._renderDial()} ${this._renderSteps()}`;
    }
}
