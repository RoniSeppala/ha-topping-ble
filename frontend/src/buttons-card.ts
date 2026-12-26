import { type TemplateResult, html } from "lit";

import type { EntityRole } from "./entities";
import { text } from "./text";
import { ACTION_ROLES, THEMED_ROLES, ThemedCard } from "./themed-card";
import type { GridOptions } from "./types";

/** The buttons A, B, C1 and C2 of the remote control, next to a card with the volume. */
export class ToppingControlButtonsCard extends ThemedCard {
    // Without the volume, mute and routes, which would only bring their explanations along.
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES.filter((role) => !/^(volume|mute|input|output(Control)?$|enabled)/.test(role)),
        ...ACTION_ROLES,
    ];

    getCardSize(): number {
        return 4;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 6 };
    }

    protected override defaultName(): string {
        return text.actions.title;
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderTitle(name)} ${this._renderActions(false)}`;
    }
}
