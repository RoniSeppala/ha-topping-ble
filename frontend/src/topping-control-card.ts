/** Every card, in the order of the picker: the general ones, and then the add-ons. */

import { ToppingControlButtonsCard } from "./buttons-card";
import { ToppingControlDialCard } from "./dial-card";
import { ToppingControlLargeCard } from "./large-card";
import { ToppingControlMediumCard } from "./medium-card";
import { ToppingControlPeqCard } from "./peq-card";
import { ToppingControlSettingsCard } from "./settings-card";
import { ToppingControlSmallCard } from "./small-card";
import { text, useLanguage } from "./text";
import { ToppingControlVisualiserCard } from "./visualiser-card";
import { ToppingControlWideCard } from "./wide-card";

// The module can be loaded more than once, for example after an update.
for (const [type, element, texts] of [
    ["topping-control-small-card", ToppingControlSmallCard, "smallCard"],
    ["topping-control-dial-card", ToppingControlDialCard, "dialCard"],
    ["topping-control-medium-card", ToppingControlMediumCard, "mediumCard"],
    ["topping-control-large-card", ToppingControlLargeCard, "largeCard"],
    ["topping-control-wide-card", ToppingControlWideCard, "wideCard"],
    ["topping-control-peq-card", ToppingControlPeqCard, "peqCard"],
    ["topping-control-visualiser-card", ToppingControlVisualiserCard, "visualiserCard"],
    ["topping-control-settings-card", ToppingControlSettingsCard, "settingsCard"],
    ["topping-control-buttons-card", ToppingControlButtonsCard, "buttonsCard"],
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
