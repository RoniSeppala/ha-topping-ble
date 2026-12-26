import { type TemplateResult, html, nothing } from "lit";

import type { EntityRole } from "./entities";
import { EditorDialogCard } from "./editor-dialog";
import {
    ACTION_ROLES,
    THEMED_ROLES,
    checkPeqNames,
    renderSwitch,
    withPeqNames,
} from "./themed-card";
import { text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";
import { isValue } from "./values";

/** Everything for listening in one column, with a volume dial. */
export class ToppingControlLargeCard extends EditorDialogCard {
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES,
        ...ACTION_ROLES,
        "peqControl",
        "peqSlotControl",
        "peqBoost",
        "gainControl",
        "filterControl",
        "crossfeedTypeControl",
        "crossfeedCControl",
        "crossfeedSControl",
        "enabledFilters",
        "enabledPeqSlots",
        "enabledCrossfeed",
    ];

    static override getConfigForm(): ConfigForm {
        return withPeqNames(super.getConfigForm());
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
    }

    getCardSize(): number {
        return 22;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input", text.input)} ${this._renderTiles("output", text.output)}
            ${this._renderSound()} ${this._renderActions()}
            ${this._has("peqBoost") ? this._renderEditor() : nothing}`;
    }

    private _renderTiles(route: "input" | "output", label: string): TemplateResult {
        return html`<div class="group ${route}">
            <div class="label" aria-hidden="true">${label}</div>
            ${this._renderChoices("tiles", label, this._routes(route))}
        </div>`;
    }

    private _renderSound(): TemplateResult | typeof nothing {
        const type = this._value("crossfeedTypeControl");
        const gain = this._value("gainControl");
        const top = [
            this._has("peqControl")
                ? html`<div class="panel peq-panel">
                      <span class="panel-label">${text.peq}</span>
                      ${this._renderSwitch("peqControl", text.peq)}
                  </div>`
                : nothing,
            this._has("peqSlotControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label">${text.preset}</span>
                      ${this._renderPeqList(text.preset)}
                  </div>`
                : nothing,
        ].filter((item) => item !== nothing);
        const bottom = [
            this._has("gainControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label">${text.gain}</span>
                      ${this._renderChoices(
                          "segments",
                          text.gain,
                          this._optionChoices("gainControl"),
                          `gain ${isValue(gain, "high") ? "high" : ""}`,
                      )}
                  </div>`
                : nothing,
            this._has("crossfeedTypeControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${text.crossfeed}
                          ${renderSwitch(
                              "crossfeed",
                              text.crossfeed,
                              type !== undefined && !isValue(type, "off"),
                              type === undefined ? undefined : this._entity("crossfeedTypeControl"),
                              () => this._toggleCrossfeed(),
                              this._crossfeedPending,
                          )}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`
                : nothing,
            this._has("filterControl")
                ? html`<div class="panel stacked">
                      <span class="panel-label">${text.filter}</span>
                      ${this._renderFilterList()}
                  </div>`
                : nothing,
        ].filter((item) => item !== nothing);
        return top.length + bottom.length === 0 && !this._has("peqBoost")
            ? nothing
            : html`<div class="group sound">
                  <div class="label">${text.sound}</div>
                  ${top.length ? html`<div class="panels two">${top}</div>` : nothing}
                  ${this._has("peqBoost") ? this._renderEditorButton() : nothing}
                  ${bottom.length ? html`<div class="panels three">${bottom}</div>` : nothing}
              </div>`;
    }
}
