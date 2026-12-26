import { type TemplateResult, html } from "lit";

import { ToppingControlCompactCard } from "./compact-card";
import { ToppingControlDialCard } from "./dial-card";
import { ToppingControlExpandedCard } from "./expanded-card";
import { ToppingControlMediumCard } from "./medium-card";
import { ToppingControlPeqCard } from "./peq-card";
import { ToppingControlSettingsCard } from "./settings-card";
import { ToppingControlRemoteCard } from "./remote-card";
import { text, useLanguage } from "./text";
import { ThemedCard } from "./themed-card";
import type { GridOptions } from "./types";

/** Power, volume with step buttons, mute, and lists for the input and output. */
export class ToppingControlCard extends ThemedCard {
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
    ["topping-control-card", ToppingControlCard, "card"],
    ["topping-control-compact-card", ToppingControlCompactCard, "compactCard"],
    ["topping-control-medium-card", ToppingControlMediumCard, "mediumCard"],
    ["topping-control-expanded-card", ToppingControlExpandedCard, "expandedCard"],
    ["topping-control-dial-card", ToppingControlDialCard, "dialCard"],
    ["topping-control-remote-card", ToppingControlRemoteCard, "remoteCard"],
    ["topping-control-peq-card", ToppingControlPeqCard, "peqCard"],
    ["topping-control-settings-card", ToppingControlSettingsCard, "settingsCard"],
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
            documentationURL: "https://github.com/RoniSeppala/ha-topping-control",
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
