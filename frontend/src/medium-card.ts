import { type TemplateResult, html, nothing } from "lit";

import { renderCurve } from "./curve-view";
import { type EntityRole, isPending } from "./entities";
import { type PeqResponse, readResponse, sameResponse } from "./peq-curve";
import { THEMED_ROLES, ThemedCard, checkPeqNames, withPeqNames } from "./themed-card";
import { text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";
import { isValue } from "./values";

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
        return 8;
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
        const list = this._has("peqSlotControl");
        const power = this._has("peqControl");
        const curve = this._renderCurve();
        const chips = [this._renderGainChip(), this._renderCrossfeedChip()];
        if (!list && !power && curve === nothing && chips.every((chip) => chip === nothing)) {
            return nothing;
        }
        return html`<div class="group tuning">
            <div class="label">${text.tuning}</div>
            ${list || power || curve !== nothing
                ? html`<div class="peq">
                      ${list || power
                          ? html`<div class="field">
                                <div class="field-head">
                                    <span>${list ? text.peqProfile : text.peq}</span>
                                    ${power ? this._renderSwitch("peqControl", text.peq) : nothing}
                                </div>
                                ${list ? this._renderPeqList(text.peqProfile) : nothing}
                            </div>`
                          : nothing}
                      ${curve}
                  </div>`
                : nothing}
            ${chips.some((chip) => chip !== nothing)
                ? html`<div class="chips">${chips}</div>`
                : nothing}
        </div>`;
    }

    private _renderGainChip(): TemplateResult | typeof nothing {
        const gain = this._value("gainControl");
        return this._has("gainControl")
            ? this._renderChip(
                  "gain",
                  "mdi:lightning-bolt",
                  text.highGain,
                  // The gain stays visible while it cannot be changed.
                  isValue(gain ?? this._value("gain"), "high"),
                  gain !== undefined,
                  isPending(this._entity("gainControl")),
                  () => this._toggleGain(),
              )
            : nothing;
    }

    private _renderCrossfeedChip(): TemplateResult | typeof nothing {
        const type = this._value("crossfeedTypeControl");
        return this._has("crossfeedTypeControl")
            ? this._renderChip(
                  "crossfeed",
                  "mdi:headphones-settings",
                  text.crossfeed,
                  type !== undefined && !isValue(type, "off"),
                  type !== undefined,
                  this._crossfeedPending,
                  () => this._toggleCrossfeed(),
              )
            : nothing;
    }

    private _renderChip(
        name: string,
        icon: string,
        label: string,
        on: boolean,
        usable: boolean,
        pending: boolean,
        toggle: () => void,
    ): TemplateResult {
        return html`<button
            type="button"
            class="chip ${name}"
            aria-pressed=${on ? "true" : "false"}
            aria-busy=${pending ? "true" : "false"}
            title=${pending ? text.unconfirmed : nothing}
            ?disabled=${!usable}
            @click=${toggle}
        >
            <ha-icon icon=${icon} aria-hidden="true"></ha-icon>${label}
        </button>`;
    }

    private _renderCurve(): TemplateResult | typeof nothing {
        const attributes = this._entity("peqBoost")?.attributes;
        const left = readResponse(attributes?.["left"]);
        const right = readResponse(attributes?.["right"]);
        if (!left || !right) {
            return nothing;
        }
        const off = this._entity("peqControl")?.state === "off";
        const flat: PeqResponse = { gain: 0, filters: [] };
        const channels = off ? [flat] : sameResponse(left, right) ? [left] : [left, right];
        return renderCurve({ channels, off, locale: this.hass?.locale });
    }
}
