/** The editor of the PEQ filters in a window, for the cards that have no room for it. */

import { type TemplateResult, html, nothing } from "lit";

import { DialCard } from "./dial";
import type { PeqEditor } from "./peq-editor";
import { text } from "./text";

export abstract class EditorDialogCard extends DialCard {
    private readonly _editor: PeqEditor = this._createEditor();
    /** Whether the dialog with the editor is open. */
    private _editing = false;

    protected override _findEntities(): void {
        const old = this._ids.peqBoost;
        super._findEntities();
        // Home Assistant also calls this when anything else in the home changed.
        if (this._ids.peqBoost !== old) {
            this._editor.reset();
            this._dialog?.close();
        }
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        // Home Assistant can move the card, for example to another column. The browser then
        // leaves the dialog open, but no longer above the page.
        this._dialog?.close();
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
    protected _renderEditorButton(): TemplateResult {
        return html`<div class="panel stacked edit-peq">
            <button type="button" class="open-editor" @click=${this._openEditor}>
                <ha-icon icon="mdi:tune-variant" aria-hidden="true"></ha-icon>
                <span>${text.peqEditor.open}</span>
            </button>
            ${this._editing ? nothing : this._editor.renderStatus()}
        </div>`;
    }

    protected _renderEditor(): TemplateResult {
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
}
