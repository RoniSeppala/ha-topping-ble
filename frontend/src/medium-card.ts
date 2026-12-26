import { type TemplateResult, html, nothing } from "lit";

import type { EntityRole } from "./entities";
import { THEMED_ROLES, ThemedCard, checkPeqNames, withPeqNames } from "./themed-card";
import { text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";

/** Adds the PEQ, high gain and crossfeed. */
export class ToppingControlMediumCard extends ThemedCard {
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES,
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

    static override getConfigForm(): ConfigForm {
        return withPeqNames(super.getConfigForm());
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
    }

    getCardSize(): number {
        return 11;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)}
            <div class="volume" role="group" aria-label=${text.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderSegments("input", text.input)}
            ${this._renderSegments("output", text.output)} ${this._renderTuning()}`;
    }

    private _renderSegments(route: "input" | "output", label: string): TemplateResult {
        return html`<div class="group ${route}">
            <div class="label" aria-hidden="true">${label}</div>
            ${this._renderChoices("segments", label, this._routes(route))}
        </div>`;
    }

    private _renderTuning(): TemplateResult | typeof nothing {
        const profile = this._renderProfile();
        const curve = this._renderCurve();
        const chips = this._renderChips();
        if (profile === nothing && curve === nothing && chips === nothing) {
            return nothing;
        }
        return html`<div class="group tuning">
            <div class="label">${text.tuning}</div>
            ${profile !== nothing || curve !== nothing
                ? html`<div class="peq">${profile} ${curve}</div>`
                : nothing}
            ${chips}
        </div>`;
    }
}
