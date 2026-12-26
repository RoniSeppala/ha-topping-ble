import { type TemplateResult, html, nothing } from "lit";

import { EditorDialogCard } from "./editor-dialog";
import type { EntityRole } from "./entities";
import { InputLevel } from "./input-level";
import {
    ACTION_ROLES,
    THEMED_ROLES,
    checkInputLevel,
    checkPeqNames,
    withInputLevel,
    withPeqNames,
} from "./themed-card";
import type { CardConfig, ConfigForm, GridOptions } from "./types";

/** Volume and routes, the PEQ, and the input level with the buttons, next to each other. */
export class ToppingControlWideCard extends EditorDialogCard {
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES,
        ...ACTION_ROLES,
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

    private readonly _level = new InputLevel(this, () => this._levelSource());

    static override getConfigForm(): ConfigForm {
        return withInputLevel(withPeqNames(super.getConfigForm()), true);
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
        checkInputLevel(config);
    }

    getCardSize(): number {
        return 25;
    }

    getGridOptions(): GridOptions {
        // The whole section, which can be more than one unit wide.
        return { columns: "full", min_columns: 9 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)}
            <div class="areas">
                <div class="area">
                    ${this._renderDial()} ${this._renderSteps()} ${this._renderRouteLists()}
                </div>
                ${this._renderPeq()}
                <div class="area side">${this._level.render(this._notice())} ${this._renderActions()}</div>
            </div>
            ${this._has("peqBoost") ? this._renderEditor() : nothing}`;
    }

    private _renderPeq(): TemplateResult | typeof nothing {
        const parts = [
            this._renderProfile(),
            this._renderCurve(true),
            this._has("peqBoost") ? this._renderEditorButton() : nothing,
            this._renderChips(),
        ].filter((part) => part !== nothing);
        return parts.length ? html`<div class="area sound">${parts}</div>` : nothing;
    }
}
