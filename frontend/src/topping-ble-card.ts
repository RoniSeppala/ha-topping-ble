import { LitElement, css, html } from "lit";

import type { CardConfig, GridOptions, HomeAssistant } from "./types";

const CARD_TYPE = "topping-ble-card";

export class ToppingBleCard extends LitElement {
    static override properties = {
        hass: { attribute: false },
        _config: { state: true },
    };

    static override styles = css`
        .content {
            padding: 16px;
        }
    `;

    declare hass: HomeAssistant | undefined;
    declare _config: CardConfig | undefined;

    setConfig(config: CardConfig): void {
        if (typeof config !== "object" || config === null || Array.isArray(config)) {
            throw new Error("The card configuration must be an object");
        }
        this._config = config;
    }

    getCardSize(): number {
        return 1;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 6 };
    }

    override render() {
        return html`<ha-card><div class="content">TOPPING DX5 II</div></ha-card>`;
    }
}

// The module can be loaded more than once, for example after an update.
if (!customElements.get(CARD_TYPE)) {
    customElements.define(CARD_TYPE, ToppingBleCard);
    window.customCards ??= [];
    window.customCards.push({
        type: CARD_TYPE,
        name: "TOPPING BLE",
        description: "Controls a TOPPING DX5 II.",
        documentationURL: "https://github.com/RoniSeppala/ha-topping-ble",
    });
}
