import { type TemplateResult, html, nothing } from "lit";
import { live } from "lit/directives/live.js";

import { BaseCard, openWithKey, selectOptions, switchEntity } from "./base-card";
import { ToppingBleCompactCard } from "./compact-card";
import { isPending, withValue } from "./entities";
import { ToppingBleExpandedCard } from "./expanded-card";
import { ToppingBleMediumCard } from "./medium-card";
import { styles } from "./styles";
import { text, useLanguage } from "./text";
import type { GridOptions, HassEntity } from "./types";
import { type VolumeRange, stepTarget } from "./volume";

export class ToppingBleCard extends BaseCard {
    static override styles = styles;

    getCardSize(): number {
        return 6;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)} ${this._renderVolume()}
            <div class="routes">
                ${this._renderRoute("input", text.input)}
                ${this._renderRoute("output", text.output)}
            </div>`;
    }

    private _renderHeader(name: string): TemplateResult {
        const control = switchEntity(this._entity("powerControl"));
        const state = (control ?? this._entity("power"))?.state;
        const status =
            state === "on" ? text.powerOn : state === "off" ? text.powerOff : text.unknown;
        return html`<div class="row">
            <div class="grow">
                <h2 class="name">${name}</h2>
                <div class="status secondary">
                    <span class="visually-hidden">${text.power}: </span>${status}
                    ${renderUnconfirmed(isPending(control))}
                </div>
            </div>
            ${control
                ? this._renderToggle("powerControl", control, text.power, "mdi:power")
                : nothing}
        </div>`;
    }

    private _renderToggle(
        role: "powerControl" | "muteControl",
        control: HassEntity,
        label: string,
        icon: string,
    ): TemplateResult {
        return html`<button
            type="button"
            class=${role}
            aria-label=${label}
            title=${label}
            aria-pressed=${control.state === "on" ? "true" : "false"}
            aria-busy=${isPending(control) ? "true" : "false"}
            @click=${() => this._toggle(role)}
        >
            <ha-icon icon=${icon} aria-hidden="true"></ha-icon>
        </button>`;
    }

    private _renderVolume(): TemplateResult {
        const { range, shown, level, mute, muteState, muted, pending } = this._volumeView();
        return html`<div class="volume" role="group" aria-label=${text.volume}>
            <div class="row">
                <div class="grow">
                    <div class="secondary">
                        ${text.volume}${muted ? html` <span class="muted-level">${level}</span>` : nothing}
                        ${renderUnconfirmed(pending || isPending(mute))}
                    </div>
                    <div class="level" aria-live=${this._drag ? "off" : "polite"}>${
                        muted
                            ? html`<ha-icon icon="mdi:volume-off" aria-hidden="true"></ha-icon
                                  >${text.muted}`
                            : level
                    }</div>
                    ${muted || muteState === "off"
                        ? nothing
                        : html`<div class="mute-text secondary">${text.muteUnknown}</div>`}
                </div>
                ${mute
                    ? this._renderToggle(
                          "muteControl",
                          mute,
                          text.mute,
                          mute.state === "on" ? "mdi:volume-off" : "mdi:volume-high",
                      )
                    : nothing}
            </div>
            ${range && shown !== undefined
                ? this._renderSlider(range, shown, level, pending)
                : nothing}
        </div>`;
    }

    private _renderSlider(
        range: VolumeRange,
        shown: number,
        level: string,
        pending: boolean,
    ): TemplateResult {
        const button = (direction: 1 | -1, name: string, label: string) =>
            html`<button
                type="button"
                class=${name}
                aria-label=${label}
                title=${label}
                aria-disabled=${stepTarget(range, shown, direction) === undefined ? "true" : "false"}
                @click=${() => this._stepVolume(direction)}
            >
                <ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>
            </button>`;
        return html`<div class="row slider">
            ${button(-1, "minus", text.volumeDown)}
            ${this._renderRange(range, shown, level, pending)}
            ${button(1, "plus", text.volumeUp)}
        </div>`;
    }

    private _renderRoute(role: "input" | "output", label: string): TemplateResult {
        const controlRole = `${role}Control` as const;
        const control = this._entity(controlRole);
        const options = selectOptions(control);
        if (!options) {
            const value = withValue(this._entity(role))?.state;
            return html`<div class=${role}>
                <div class="secondary">${label}</div>
                <div class="value">
                    ${value === undefined ? text.unknown : this._format(role, value)}
                </div>
            </div>`;
        }
        const pending = isPending(control);
        return html`<div class=${role}>
            <div class="secondary">
                <label for=${role}>${label}</label> ${renderUnconfirmed(pending)}
            </div>
            <select
                id=${role}
                aria-busy=${pending ? "true" : "false"}
                @keydown=${openWithKey}
                @change=${(event: Event) =>
                    this._selectOption(
                        controlRole,
                        (event.currentTarget as HTMLSelectElement).value,
                    )}
            >
                ${options.map(
                    (option) =>
                        html`<option
                            value=${option}
                            .selected=${live(option === control?.state)}
                        >
                            ${this._format(controlRole, option)}
                        </option>`,
                )}
            </select>
        </div>`;
    }
}

/** On the line of a label, so that no button moves under a finger. */
function renderUnconfirmed(pending: boolean): TemplateResult | typeof nothing {
    return pending ? html`<span class="unconfirmed">${text.unconfirmed}</span>` : nothing;
}

// The module can be loaded more than once, for example after an update.
for (const [type, element, texts] of [
    ["topping-ble-card", ToppingBleCard, "card"],
    ["topping-ble-compact-card", ToppingBleCompactCard, "compactCard"],
    ["topping-ble-medium-card", ToppingBleMediumCard, "mediumCard"],
    ["topping-ble-expanded-card", ToppingBleExpandedCard, "expandedCard"],
] as const) {
    if (!customElements.get(type)) {
        customElements.define(type, element);
        window.customCards ??= [];
        window.customCards.push({
            type,
            // The picker reads these when it opens, in the language of that moment.
            get name() {
                return text[texts].name;
            },
            get description() {
                return text[texts].description;
            },
            documentationURL: "https://github.com/RoniSeppala/ha-topping-ble",
            // The picker shows the card with the configuration of getStubConfig().
            preview: true,
        });
    }
}

// Home Assistant marks the page with its language. Without a card on the dashboard,
// nothing else tells the picker which language to use.
const usePageLanguage = () => useLanguage(document.documentElement.lang);
new MutationObserver(usePageLanguage).observe(document.documentElement, {
    attributeFilter: ["lang"],
});
// The page can have its language already when this module loads.
usePageLanguage();
