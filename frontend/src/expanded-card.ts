import { type TemplateResult, html, nothing } from "lit";

import { CROSSFEED_PRESETS } from "./crossfeed";
import type { EntityRole } from "./entities";
import { DialCard } from "./dial";
import type { PeqEditor } from "./peq-editor";
import {
    ACTION_ROLES,
    type Choice,
    THEMED_ROLES,
    checkPeqNames,
    names,
    renderSwitch,
    withPeqNames,
} from "./themed-card";
import { fill, text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";
import { choiceName, isValue } from "./values";

type ChoiceGroup = keyof typeof text.choiceGroups;
const GROUPS = Object.keys(text.choiceGroups) as ChoiceGroup[];

/** A full control panel with a volume dial. */
export class ToppingBleExpandedCard extends DialCard {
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
        "brightnessControl",
        "themeControl",
        "enabledFilters",
        "enabledPeqSlots",
        "enabledCrossfeed",
    ];

    /** Lists of enabled choices that were sent and not confirmed yet. */
    private _wantedChoices: Partial<Record<ChoiceGroup, string[]>> = {};

    private readonly _editor: PeqEditor = this._createEditor();
    /** Whether the dialog with the editor is open. */
    private _editing = false;

    static override getConfigForm(): ConfigForm {
        return withPeqNames(super.getConfigForm());
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
    }

    getCardSize(): number {
        return 16;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override _findEntities(): void {
        const old = this._ids.peqBoost;
        super._findEntities();
        this._wantedChoices = {};
        // Home Assistant also calls this when anything else in the home changed.
        if (this._ids.peqBoost !== old) {
            this._editor.reset();
            this._dialog?.close();
        }
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this._closed();
    }

    private get _dialog(): HTMLDialogElement | null | undefined {
        return this.shadowRoot?.querySelector("dialog");
    }

    private async _openEditor(): Promise<void> {
        this._editing = true;
        this.requestUpdate();
        await this.updateComplete;
        const dialog = this._dialog;
        if (dialog?.isConnected && !dialog.open) {
            // The browser moves the focus into it, keeps it there, and returns it afterwards.
            dialog.showModal();
        }
    }

    private _closed(): void {
        this._editing = false;
        this._editor.letGo();
    }

    /** The button, and below it what became of a change that was running when the dialog closed. */
    private _renderEditorButton(): TemplateResult {
        return html`<div class="panel stacked edit-peq">
            <button type="button" class="open-editor" @click=${this._openEditor}>
                <ha-icon icon="mdi:tune-variant" aria-hidden="true"></ha-icon>
                <span>${text.peqEditor.open}</span>
            </button>
            ${this._editing ? nothing : this._editor.renderStatus()}
        </div>`;
    }

    private _renderEditor(): TemplateResult {
        const slot = this._value("peqSlotControl");
        return html`<dialog
            aria-label=${text.peqEditor.open}
            @cancel=${() => this._editor.letGo()}
            @close=${this._closed}
        >
            ${this._editing
                ? html`<div class="${this.contentClass()} editor-content">
                      <div class="header">
                          <div class="titles">
                              <h2 class="name">${text.peqEditor.open}</h2>
                              ${slot === undefined
                                  ? nothing
                                  : html`<div class="status">${this._slotName(slot)}</div>`}
                          </div>
                          <button
                              type="button"
                              class="round close"
                              aria-label=${text.close}
                              title=${text.close}
                              @click=${() => this._dialog?.close()}
                          >
                              <ha-icon icon="mdi:close" aria-hidden="true"></ha-icon>
                          </button>
                      </div>
                      ${this._editor.render()}
                  </div>`
                : nothing}
        </dialog>`;
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input", text.input)} ${this._renderTiles("output", text.output)}
            ${this._renderSound()} ${this._renderActions()} ${this._renderDisplay()}
            ${this._renderAvailableChoices()}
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

    private _renderDisplay(): TemplateResult | typeof nothing {
        if (!this._has("brightnessControl")) {
            return nothing;
        }
        const theme = this._value("themeControl");
        return html`<div class="display">
            <ha-icon icon="mdi:brightness-6" aria-hidden="true"></ha-icon>
            <div class="titles">
                <div class="panel-label">${text.display}</div>
                ${theme ? html`<div class="subtitle">${fill(text.theme, { name: this._format("themeControl", theme) })}</div>` : nothing}
            </div>
            ${this._renderChoices(
                "segments",
                text.brightness,
                this._optionChoices("brightnessControl"),
            )}
        </div>`;
    }

    /** The menu for the choices that the device switches between. */
    private _renderAvailableChoices(): TemplateResult | typeof nothing {
        const groups = GROUPS.filter((group) => this._has(group));
        return groups.length === 0
            ? nothing
            : html`<details class="choices">
                  <summary>
                      <ha-icon icon="mdi:tune-vertical" aria-hidden="true"></ha-icon>
                      <span>${text.choices}</span>
                      <ha-icon class="arrow" icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
                  </summary>
                  <p class="subtitle">${text.choicesHint}</p>
                  ${groups.map((group) => this._renderChoiceGroup(group))}
              </details>`;
    }

    private _renderChoiceGroup(group: ChoiceGroup): TemplateResult {
        const entity = this._isLive() ? this._entity(group) : undefined;
        const enabled = this._wantedChoices[group] ?? names(entity, "enabled");
        const all = names(entity, "choices") ?? [];
        const usable = enabled !== undefined && this._choicesUsable;
        const present = this._present(group);
        const choices = all.map((name): Choice => {
            const active = enabled?.includes(name) ?? false;
            const locked = active && name === present;
            return {
                label: name,
                active,
                pending: this._wantedChoices[group] !== undefined,
                usable: usable && !locked,
                ...(locked ? { title: text.choiceInUse, icon: "mdi:check" } : {}),
                choose: () => void this._setChoice(group, name, !active),
            };
        });
        const label = text.choiceGroups[group];
        return html`<div class="choice-group ${group}">
            <div class="label" aria-hidden="true">${label}</div>
            ${this._renderChoices("pills", label, choices)}
        </div>`;
    }

    /** Home Assistant can have the sensor disabled. The integration checks it anyway. */
    private get _choicesUsable(): boolean {
        return !this._has("controlState") || this._value("controlState") === "available";
    }

    /** The name of the choice in use, which the device would leave at once. */
    private _present(group: ChoiceGroup): string | undefined {
        const roles: Record<ChoiceGroup, EntityRole> = {
            enabledInputs: "input",
            enabledOutputs: "output",
            enabledPeqSlots: "peqSlotControl",
            enabledFilters: "filterControl",
            enabledCrossfeed: "crossfeedTypeControl",
        };
        if (group === "enabledCrossfeed") {
            const name = this._crossfeed();
            return CROSSFEED_PRESETS.some((preset) => preset.name === name) ? name : undefined;
        }
        const value = this._value(roles[group]);
        return value === undefined ? undefined : choiceName(value);
    }

    /** The device keeps one list for each group, so the whole list is sent. */
    private async _setChoice(group: ChoiceGroup, name: string, on: boolean): Promise<void> {
        const entity = this._isLive() ? this._entity(group) : undefined;
        const enabled = this._wantedChoices[group] ?? names(entity, "enabled");
        const all = names(entity, "choices");
        const id = this._ids[group];
        const locked = !on && name === this._present(group);
        if (!enabled || !all || id === undefined || locked || !this._choicesUsable) {
            return;
        }
        const wanted = this._wantedChoices;
        const list = all.filter((item) => (item === name ? on : enabled.includes(item)));
        wanted[group] = list;
        this.requestUpdate();
        try {
            await this.hass?.callService(
                "topping_ble",
                "set_enabled_choices",
                { choices: list },
                { entity_id: id },
            );
        } catch {
            // Home Assistant shows the error.
        }
        if (wanted[group] === list) {
            delete wanted[group];
        }
        this.requestUpdate();
    }
}
