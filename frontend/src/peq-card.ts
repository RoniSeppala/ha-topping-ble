import { type TemplateResult, html, nothing } from "lit";

import type { EntityRole } from "./entities";
import { InputLevel } from "./input-level";
import type { PeqEditor } from "./peq-editor";
import { PeqProfiles } from "./peq-profiles";
import {
    THEMED_ROLES,
    ThemedCard,
    checkInputLevel,
    checkPeqNames,
    withInputLevel,
    withPeqNames,
} from "./themed-card";
import { text } from "./text";
import type { CardConfig, ConfigForm, GridOptions } from "./types";

/** Shows and edits the active PEQ slot. An add-on, with the input level as an option. */
export class ToppingControlPeqCard extends ThemedCard {
    // Without the volume, mute and output, which would only bring their explanations along.
    protected override readonly roles: readonly EntityRole[] = [
        ...THEMED_ROLES.filter((role) => !/^(volume|mute|output(Control)?$|enabled)/.test(role)),
        "peqControl",
        "peqSlotControl",
        "peqBoost",
        "enabledPeqSlots",
    ];

    protected override readonly levelByDefault: boolean = false;
    private readonly _editor: PeqEditor = this._createEditor();
    private readonly _profiles = new PeqProfiles(
        this._editorHost(),
        this._editor,
        () => this.shadowRoot,
    );
    private readonly _level = new InputLevel(this, () => this._levelSource());

    static override getConfigForm(): ConfigForm {
        return withInputLevel(withPeqNames(super.getConfigForm()), false);
    }

    protected override checkConfig(config: CardConfig): void {
        checkPeqNames(config);
        checkInputLevel(config);
    }

    getCardSize(): number {
        return 21;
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
            this._profiles.reset();
        }
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this._editor.letGo();
    }

    protected override defaultName(): string {
        return text.peq;
    }

    protected override renderContent(name: string): TemplateResult {
        return html`${this._renderTitle(name)} ${this._renderProfile()}
            ${this._has("peqBoost") ? this._profiles.render() : nothing}
            ${this._editor.render(false)} ${this._level.render(this._notice())}`;
    }
}
