import { type TemplateResult, html, nothing } from "lit";

import type { EntityRole } from "./entities";
import type { PeqEditor } from "./peq-editor";
import { THEMED_ROLES, ThemedCard, checkPeqNames, withPeqNames } from "./themed-card";
import { text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";

/** Shows and edits the active PEQ slot. */
export class ToppingBlePeqCard extends ThemedCard {
    // Without the volume, mute and output, which would only bring their explanations along.
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES.filter((role) => !/^(volume|mute|output(Control)?$|enabled)/.test(role)),
        "peqControl",
        "peqSlotControl",
        "peqBoost",
        "enabledPeqSlots",
    ];

    private readonly _editor: PeqEditor = this._createEditor();
    static override getConfigForm(): ConfigForm {
        return withPeqNames(super.getConfigForm());
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
    }

    getCardSize(): number {
        return 14;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override _findEntities(): void {
        super._findEntities();
        this._editor.reset();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this._editor.letGo();
    }

    protected override renderContent(name: string): TemplateResult {
        const list = this._has("peqSlotControl");
        const power = this._has("peqControl");
        return html`${this._renderHeader(name)}
            ${list || power
                ? html`<div class="field">
                      <div class="field-head">
                          <span>${list ? text.peqProfile : text.peq}</span>
                          ${power ? this._renderSwitch("peqControl", text.peq) : nothing}
                      </div>
                      ${list ? this._renderPeqList(text.peqProfile) : nothing}
                  </div>`
                : nothing}
            ${this._editor.render(false)}`;
    }
}
