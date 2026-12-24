import { type TemplateResult, html } from "lit";

import { ToppingBleCompactCard } from "./compact-card";
import { ToppingBleDialCard } from "./dial-card";
import { ToppingBleExpandedCard } from "./expanded-card";
import { ToppingBleMediumCard } from "./medium-card";
import { ToppingBlePeqCard } from "./peq-card";
import { ToppingBleSettingsCard } from "./settings-card";
import { ToppingBleRemoteCard } from "./remote-card";
import { text, useLanguage } from "./text";
import { ThemedCard } from "./themed-card";
import type { GridOptions } from "./types";

/** Power, volume with step buttons, mute, and lists for the input and output. */
export class ToppingBleCard extends ThemedCard {
    getCardSize(): number {
        return 5;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderHeader(name)}
            <div class="volume" role="group" aria-label=${text.volume}>${this._renderBar()}</div>
            ${this._renderSteps()}
            <div class="routes">
                ${this._renderRoute("input", text.input)}
                ${this._renderRoute("output", text.output)}
            </div>`;
    }

    private _renderRoute(route: "input" | "output", label: string): TemplateResult {
        return html`<div class="group ${route}">
            <div class="label" aria-hidden="true">${label}</div>
            ${this._renderRouteList(route, label)}
        </div>`;
    }
}

// The module can be loaded more than once, for example after an update.
for (const [type, element, texts] of [
    ["topping-ble-card", ToppingBleCard, "card"],
    ["topping-ble-compact-card", ToppingBleCompactCard, "compactCard"],
    ["topping-ble-medium-card", ToppingBleMediumCard, "mediumCard"],
    ["topping-ble-expanded-card", ToppingBleExpandedCard, "expandedCard"],
    ["topping-ble-dial-card", ToppingBleDialCard, "dialCard"],
    ["topping-ble-remote-card", ToppingBleRemoteCard, "remoteCard"],
    ["topping-ble-peq-card", ToppingBlePeqCard, "peqCard"],
    ["topping-ble-settings-card", ToppingBleSettingsCard, "settingsCard"],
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
