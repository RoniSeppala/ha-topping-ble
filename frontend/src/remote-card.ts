import { type TemplateResult, html } from "lit";

import type { EntityRole } from "./entities";
import { text } from "./text";
import { ACTION_ROLES, THEMED_ROLES, ThemedCard } from "./themed-card";
import type { GridOptions } from "./types";

/** Works like a remote control: large volume buttons, and the buttons A, B, C1 and C2. */
export class ToppingBleRemoteCard extends ThemedCard {
    protected override readonly roles: readonly EntityRole[] = [...THEMED_ROLES, ...ACTION_ROLES];

    getCardSize(): number {
        return 8;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 6 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)}
            <div class="pad" role="group" aria-label=${text.volume}>
                ${this._renderLevel()} ${this._renderSteps()}
            </div>
            ${this._renderRow("input", text.input)} ${this._renderRow("output", text.output)}
            ${this._renderActions()}`;
    }
}
