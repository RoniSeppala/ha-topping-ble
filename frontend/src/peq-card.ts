import { type TemplateResult, html, nothing } from "lit";

import type { EntityRole } from "./entities";
import { InputLevel } from "./input-level";
import type { PeqEditor } from "./peq-editor";
import { THEMED_ROLES, ThemedCard, checkPeqNames, withPeqNames } from "./themed-card";
import { text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";

/** Shows and edits the active PEQ slot, and shows the level at the input. */
export class ToppingControlPeqCard extends ThemedCard {
    // Without the volume, mute and output, which would only bring their explanations along.
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES.filter((role) => !/^(volume|mute|output(Control)?$|enabled)/.test(role)),
        "peqControl",
        "peqSlotControl",
        "peqBoost",
        "enabledPeqSlots",
    ];

    private readonly _editor: PeqEditor = this._createEditor();
    private readonly _level = new InputLevel(this, () => {
        const connection = this.hass?.connection;
        const entityId = this._ids.input;
        const input = this._entity("input")?.state;
        return connection && entityId && this._isLive() && this._config?.["level"] !== false
            ? {
                  connection,
                  entityId,
                  isAvailable: input !== undefined && input !== "unavailable",
                  locale: this.hass?.locale,
              }
            : undefined;
    });

    static override getConfigForm(): ConfigForm {
        const form = withPeqNames(super.getConfigForm());
        const [device, name, ...rest] = form.schema;
        const level = { name: "level", default: true, selector: { boolean: {} } };
        return {
            ...form,
            schema: [device, name, level, ...rest].filter((field) => field !== undefined),
        };
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
        if (config["level"] !== undefined && typeof config["level"] !== "boolean") {
            throw new Error("The card option level must be true or false");
        }
    }

    getCardSize(): number {
        return 14;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override _findEntities(): void {
        const old = this._ids.peqBoost;
        super._findEntities();
        // Home Assistant also calls this when anything else in the home changed.
        if (this._ids.peqBoost !== old) {
            this._editor.reset();
        }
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
            ${this._editor.render(false)} ${this._level.render()}`;
    }
}
