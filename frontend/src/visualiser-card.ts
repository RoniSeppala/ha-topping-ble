import { type TemplateResult, html } from "lit";

import type { EntityRole } from "./entities";
import { InputLevel } from "./input-level";
import { ThemedCard } from "./themed-card";
import { text } from "./text";
import type { GridOptions } from "./types";

/** The level and the spectrum of the input signal in large. An add-on. */
export class ToppingControlVisualiserCard extends ThemedCard {
    // It controls nothing, so the state of the controls does not matter here.
    protected override readonly roles: readonly EntityRole[] = ["input", "power"];

    private readonly _level: InputLevel = new InputLevel(this, () => this._levelSource());

    getCardSize(): number {
        return 8;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 6 };
    }

    protected override defaultName(): string {
        return text.inputLevel.title;
    }

    /** The level says itself why there is none. */
    protected override _notice(): undefined {
        return undefined;
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderTitle(name)} ${this._level.renderLarge()}`;
    }
}
