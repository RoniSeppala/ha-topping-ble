/** The settings of the device, in the same four tabs as in the TOPPING app. */

import { type TemplateResult, html, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";

import { switchEntity } from "./base-card";
import { type EntityRole, isPending, translationKey, withValue } from "./entities";
import { describeNotice } from "./notice";
import { messageOf } from "./peq-editor";
import { type EnabledRole, THEMED_ROLES, ThemedCard, names, renderSwitch } from "./themed-card";
import { formatDb, text } from "./text";
import type { CardConfig, GridOptions } from "./types";
import { isValue } from "./values";

type Tab = "input" | "output" | "display" | "advanced";

/** What each tab has, in this order. */
const TABS: Record<Tab, readonly EntityRole[]> = {
    input: [
        "inputOptionControl",
        "enabledInputs",
        "usbModeControl",
        "bluetoothAudioControl",
        "aptxControl",
        "spdifControl",
    ],
    output: [
        "enabledOutputs",
        "filterControl",
        "gainControl",
        "balanceControl",
        "stepControl",
        "polarityControl",
        "modeControl",
    ],
    display: [
        "languageControl",
        "themeControl",
        "displayModeControl",
        "brightnessControl",
        "dimTimeoutControl",
        "dimTypeControl",
        "vuLevelControl",
        "vuDisplayControl",
    ],
    advanced: [
        "powerTriggerControl",
        "triggerOutControl",
        "volumeMemoryControl",
        "peqMemoryControl",
        "crossfeedMemoryControl",
        "remoteEnableControl",
        "knobControl",
        "knobDoubleControl",
        "remoteMuteControl",
        "buttonAFunction",
        "buttonBFunction",
        "enabledFilters",
        "enabledPeqSlots",
        "enabledCrossfeed",
    ],
};
const NAMES = Object.keys(TABS) as Tab[];
/** More values than any number of the device has. */
const MOST_VALUES = 200;

function isTab(value: unknown): value is Tab {
    return NAMES.some((name) => name === value);
}

export class ToppingBleSettingsCard extends ThemedCard {
    protected override readonly roles: readonly EntityRole[] = [
        // Without what this card does not show, which would only bring its explanations along.
        ...THEMED_ROLES.filter((role) => !/^(volume|mute|(input|output)Control$)/.test(role)),
        ...NAMES.flatMap((tab) => TABS[tab]).filter(
            (role) => !(THEMED_ROLES as readonly EntityRole[]).includes(role),
        ),
        // The choices in use, which cannot be turned off.
        "peqSlotControl",
        "crossfeedTypeControl",
        "crossfeedCControl",
        "crossfeedSControl",
    ];

    /** The tab that the user opened. */
    private _tab: Tab | undefined;
    /** Why the last change was refused. */
    private _refusal: string | undefined;

    protected override checkConfig(config: CardConfig): void {
        if (config["tab"] !== undefined && !isTab(config["tab"])) {
            throw new Error(`The card option tab must be one of: ${NAMES.join(", ")}`);
        }
    }

    override setConfig(config: CardConfig): void {
        const old = this._config;
        super.setConfig(config);
        if (old?.["tab"] !== config["tab"] || old?.device_id !== config.device_id) {
            this._tab = undefined;
            this._refusal = undefined;
        }
    }

    getCardSize(): number {
        return 10;
    }

    getGridOptions(): GridOptions {
        return { columns: 12, min_columns: 9 };
    }

    protected override _onAction(): void {
        this._refusal = undefined;
    }

    protected override _onRefusal(error: unknown): void {
        // Home Assistant shows it too, but only for a moment.
        this._refusal = messageOf(error) ?? text.peqEditor.failed;
        this.requestUpdate();
    }

    protected override renderContent(name: string): TemplateResult {
        const tabs = NAMES.filter((tab) => TABS[tab].some((role) => this._has(role)));
        const first = this._config?.["tab"];
        const wanted = this._tab ?? (isTab(first) ? first : undefined);
        const active = tabs.find((tab) => tab === wanted) ?? tabs[0];
        return html`${this._renderHeader(name)}
        ${active === undefined
            ? nothing
            : html`<div
                      class="segments tabs"
                      role="tablist"
                      aria-label=${name}
                      @keydown=${(event: KeyboardEvent) => this._pressTab(event, tabs, active)}
                  >
                      ${tabs.map(
                          (tab) =>
                              html`<button
                                  type="button"
                                  role="tab"
                                  id="tab-${tab}"
                                  title=${text[tab]}
                                  aria-controls="panel"
                                  aria-selected=${tab === active ? "true" : "false"}
                                  tabindex=${tab === active ? 0 : -1}
                                  @click=${() => this._openTab(tab)}
                              >
                                  ${text[tab]}
                              </button>`,
                      )}
                  </div>
                  <div role="tabpanel" id="panel" aria-labelledby="tab-${active}">
                      ${this._renderTab(active)}
                  </div>`}`;
    }

    /** Only show another tab. Nothing is sent. */
    private _openTab(tab: Tab): void {
        this._tab = tab;
        this._refusal = undefined;
        this.requestUpdate();
    }

    private _pressTab(event: KeyboardEvent, tabs: Tab[], active: Tab): void {
        const list = event.currentTarget as HTMLElement;
        const forward = getComputedStyle(list).direction === "rtl" ? -1 : 1;
        const index = tabs.indexOf(active);
        const next = {
            ArrowRight: index + forward,
            ArrowLeft: index - forward,
            Home: 0,
            End: tabs.length - 1,
        }[event.key];
        if (next === undefined || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        event.preventDefault();
        const tab = tabs[(next + tabs.length) % tabs.length] as Tab;
        this._openTab(tab);
        list.querySelector<HTMLElement>(`#tab-${tab}`)?.focus();
    }

    private _renderTab(tab: Tab): TemplateResult {
        const roles = TABS[tab].filter((role) => this._has(role));
        const isBlocked = roles.some((role) => !withValue(this._setting(role)));
        // The card explains everything else below the tabs.
        const reason =
            this._isLive() && isBlocked && !describeNotice((role) => this._entity(role))
                ? text.notice.unavailable
                : undefined;
        const shown = this._refusal ?? reason;
        // An own element for each setting, so that no list becomes one for another setting.
        return html`${repeat(
                roles,
                (role) => role,
                (role) =>
                    isEnabledRole(role)
                        ? this._renderChoiceGroup(role, this._nameOf(role))
                        : this._renderSetting(role),
            )}
            <div class="editor-status" role="status" aria-live="polite">
                ${shown ? html`<p>${shown}</p>` : nothing}
            </div>`;
    }

    /** The entity, but not with a value from before a lost connection. */
    private _setting(role: EntityRole) {
        return this._isLive() ? this._entity(role) : undefined;
    }

    /** As Home Assistant calls the entity. */
    private _nameOf(role: EntityRole): string {
        const { hass } = this;
        const own = hass?.entities[this._ids[role] ?? ""]?.name ?? undefined;
        // The name in the registry has the language of the server, but also includes a new
        // name from the user. In another language, the translation is the better one.
        const isOwnLanguage = hass?.locale?.language === hass?.config?.language;
        const translated = hass?.localize?.(translationKey(role)) || undefined;
        return (isOwnLanguage ? (own ?? translated) : (translated ?? own)) ?? role;
    }

    private _renderSetting(role: EntityRole): TemplateResult {
        const label = this._nameOf(role);
        return html`<div class="setting ${role}">
            <span class="panel-label" aria-hidden="true">${label}</span>
            ${this._renderControl(role, label)}
        </div>`;
    }

    private _renderControl(role: EntityRole, label: string): TemplateResult {
        const entity = this._setting(role);
        const value = withValue(entity)?.state;
        if (role === "aptxControl" || role === "remoteEnableControl") {
            const control = switchEntity(entity);
            return renderSwitch(role, label, value === "on", control, () => this._toggle(role));
        }
        if (role === "balanceControl") {
            return this._renderBalance(label);
        }
        if (role === "gainControl") {
            const choices = this._isLive() ? this._optionChoices(role) : [];
            return this._renderChoices(
                "segments",
                label,
                choices,
                `gain ${isValue(value, "high") ? "high" : ""}`,
            );
        }
        const all = names(entity, "options");
        const options =
            all && role === "filterControl" ? this._offered(all, "enabledFilters", value) : all;
        return this._renderList(
            role,
            label,
            (options ?? []).map((option) => [option, this._format(role, option)]),
            value,
            value !== undefined && options !== undefined,
            isPending(entity),
            (option) => void this._selectOption(role, option),
        );
    }

    /** A list, so that no value is sent on the way to the wanted one. */
    private _renderBalance(label: string): TemplateResult {
        const entity = withValue(this._setting("balanceControl"));
        const { min, max, step } = (entity?.attributes ?? {}) as Record<string, unknown>;
        const values: number[] = [];
        if (typeof min === "number" && typeof max === "number" && typeof step === "number") {
            const count = Math.round((max - min) / step);
            for (let i = 0; count <= MOST_VALUES && i <= count; i++) {
                values.push(Math.round((min + i * step) * 1000) / 1000);
            }
        }
        const present = entity && Number(entity.state);
        return this._renderList(
            "balanceControl",
            label,
            values.map((value) => [
                String(value),
                `${value > 0 ? "+" : ""}${formatDb(value, step as number, this.hass?.locale)}`,
            ]),
            present === undefined ? undefined : String(present),
            entity !== undefined && values.length > 0,
            isPending(entity),
            (option) => {
                const value = Number(option);
                if (this._setting("balanceControl") === entity && value !== present) {
                    void this._call("balanceControl", "set_value", { value });
                }
            },
        );
    }
}

function isEnabledRole(role: EntityRole): role is EnabledRole {
    return Object.hasOwn(text.choiceGroups, role);
}
