/** Adds, imports, renames and exports PEQ profiles with the actions of the integration, for the PEQ card. */

import { type TemplateResult, html, nothing } from "lit";
import { live } from "lit/directives/live.js";

import { type EditorHost, type PeqEditor, messageOf } from "./peq-editor";
import { fill, formatNumber, text } from "./text";
import type { HomeAssistant } from "./types";

type Kind = "new" | "load" | "rename" | "export";

/** More than any profile has. The integration has its own limit for the text. */
const LARGEST_FILE = 100_000;

const ICONS: Record<Kind, string> = {
    new: "mdi:plus",
    load: "mdi:tray-arrow-down",
    rename: "mdi:pencil",
    export: "mdi:tray-arrow-up",
};

/** What the user has entered, which stays until they close the form or the action succeeds. */
interface Form {
    kind: Kind;
    name: string;
    content: string;
    /** The profile that is renamed or was exported. It stays the same if another slot becomes active. */
    slot?: string;
    /** The name of this profile when the form was opened. */
    oldName?: string;
}

interface Profiles {
    count?: number | undefined;
    maximum?: number | undefined;
    nameLength?: number | undefined;
    slot?: string | undefined;
    names: Record<string, unknown>;
}

export class PeqProfiles {
    private _form: Form | undefined;
    /** The form whose action has not ended yet. */
    private _running: Form | undefined;
    private _message: string | undefined;
    /** Whether something may have been changed. Only the user can close this message. */
    private _uncertain = false;
    private readonly _host: EditorHost;
    private readonly _editor: PeqEditor;
    private readonly _root: () => ParentNode | null;

    constructor(host: EditorHost, editor: PeqEditor, root: () => ParentNode | null) {
        this._host = host;
        this._editor = editor;
        this._root = root;
    }

    /** Forget everything, for another device. */
    reset(): void {
        this._form = undefined;
        this._running = undefined;
        this._message = undefined;
        this._uncertain = false;
        this._editor.locked = false;
        this._host.requestUpdate();
    }

    private _read(): Profiles {
        const attributes = this._host.entity("peqBoost")?.attributes ?? {};
        const { profiles, slot } = attributes;
        const limits = asObject(attributes["limits"]);
        return {
            count: countOf(profiles),
            maximum: countOf(limits["profiles"]),
            nameLength: countOf(limits["name_length"]),
            slot: typeof slot === "string" ? slot : undefined,
            names: asObject(attributes["names"]),
        };
    }

    /** Why no profile can be added or renamed, apart from what the card or the editor explains. */
    private _ownReason(kind: Kind): string | undefined {
        const { count, maximum } = this._read();
        if (kind === "rename") {
            const form = this._form;
            return form?.kind === "rename" && this._nameOf(form.slot) !== form.oldName
                ? text.peqProfiles.changed
                : undefined;
        }
        if (count === undefined || maximum === undefined) {
            return text.peqProfiles.countUnknown;
        }
        return count < maximum
            ? undefined
            : fill(text.peqProfiles.full, {
                  maximum: formatNumber(maximum, 0, 0, this._host.hass()?.locale),
              });
    }

    private _reason(kind: Kind): string | undefined {
        return this._editor.cause() ?? this._ownReason(kind);
    }

    private _nameOf(slot: string | undefined): string | undefined {
        const { names } = this._read();
        const name = slot !== undefined && Object.hasOwn(names, slot) ? names[slot] : undefined;
        return typeof name === "string" ? name : undefined;
    }

    private _canOpen(kind: Kind): boolean {
        if (this._form || this._running) {
            return false;
        }
        const { slot } = this._read();
        if (kind === "export") {
            // It only reads what Home Assistant knows already.
            return this._host.isLive() && this._editor.isKnown;
        }
        return (
            this._reason(kind) === undefined &&
            (kind !== "rename" || this._nameOf(slot) !== undefined)
        );
    }

    // What the user does

    private async _open(kind: Kind): Promise<void> {
        if (!this._canOpen(kind)) {
            return;
        }
        const { slot } = this._read();
        const oldName = this._nameOf(slot);
        const form: Form = {
            kind,
            name: kind === "rename" ? (oldName ?? "") : "",
            content: "",
            ...(kind !== "new" && kind !== "load" && slot !== undefined && { slot }),
            ...(oldName !== undefined && { oldName }),
        };
        this._form = form;
        this._message = undefined;
        await this._focus(kind === "export" ? ".profile-form" : ".profile-name");
        if (kind === "export") {
            await this._export(form);
        }
    }

    private _close(): void {
        const kind = this._form?.kind;
        if (this._running) {
            return;
        }
        this._form = undefined;
        this._message = undefined;
        this._uncertain = false;
        void this._focus(`.profile-${kind}`);
    }

    private async _focus(selector: string): Promise<void> {
        await this._host.requestUpdate();
        const find = (name: string) => this._root()?.querySelector<HTMLElement>(name);
        const element = find(selector);
        const usable = element && !(element as HTMLButtonElement).disabled;
        (usable ? element : find(".profiles"))?.focus();
    }

    private _canConfirm(form: Form): boolean {
        return (
            !this._running &&
            !this._uncertain &&
            // A change of a filter is for the slot that is active now, so it comes first.
            !this._editor.busy &&
            this._reason(form.kind) === undefined &&
            form.name !== "" &&
            (form.kind !== "load" || form.content !== "") &&
            (form.kind !== "rename" || form.name !== form.oldName)
        );
    }

    /** Send the action once. Nothing here repeats it. */
    private async _confirm(): Promise<void> {
        const form = this._form;
        const hass = this._host.hass();
        const id = this._host.entity("peqBoost")?.entity_id;
        if (!form || form.kind === "export" || !hass || id === undefined || !this._canConfirm(form)) {
            return;
        }
        const { kind, name, content, slot } = form;
        this._running = form;
        this._message = undefined;
        this._editor.lock();
        this._host.requestUpdate();
        try {
            await (kind === "rename"
                ? hass.callService("topping_control", "rename_peq_profile", { slot, name }, { entity_id: id })
                : hass.callService(
                      "topping_control",
                      "add_peq_profile",
                      { name, ...(kind === "load" && { text: content }) },
                      { entity_id: id },
                  ));
        } catch (error) {
            const message = isAnswer(error) ? await translatedMessage(hass, error) : undefined;
            if (this._running === form) {
                this._uncertain = isUncertain(error);
                this._message = message ?? text.peqProfiles.noAnswer;
                this._end();
            }
            return;
        }
        if (this._running === form) {
            const shown = this._root()?.querySelector(".profile-form");
            const { activeElement } = (shown?.getRootNode() ?? document) as DocumentOrShadowRoot;
            const hadFocus = shown?.contains(activeElement) ?? false;
            this._form = undefined;
            this._message = kind === "rename" ? text.peqProfiles.renamed : text.peqProfiles.added;
            this._end();
            if (hadFocus) {
                await this._focus(`.profile-${kind}`);
            }
        }
    }

    private _end(): void {
        this._running = undefined;
        this._editor.locked = false;
        this._host.requestUpdate();
    }

    private async _export(form: Form): Promise<void> {
        const hass = this._host.hass();
        const id = this._host.entity("peqBoost")?.entity_id;
        if (!hass || id === undefined) {
            return;
        }
        this._running = form;
        this._host.requestUpdate();
        let answer: Record<string, unknown> = {};
        let message: string | undefined;
        try {
            const result = await hass.callService(
                "topping_control",
                "export_peq_profile",
                {},
                { entity_id: id },
                true,
                true,
            );
            answer = asObject(asObject(asObject(result)["response"])[id]);
        } catch (error) {
            message = isAnswer(error) ? await translatedMessage(hass, error) : undefined;
        }
        if (this._running !== form) {
            return;
        }
        const { slot, name, text: content } = answer;
        if (typeof slot === "string" && typeof name === "string" && typeof content === "string") {
            Object.assign(form, { slot, oldName: name, content });
        } else {
            this._message = message ?? text.peqProfiles.exportFailed;
        }
        this._running = undefined;
        this._host.requestUpdate();
    }

    private async _chooseFile(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement;
        const form = this._form;
        const file = input.files?.[0];
        if (!form || !file || this._running) {
            return;
        }
        let content: string | undefined;
        try {
            content = file.size <= LARGEST_FILE ? await file.text() : undefined;
        } catch {
            // The message below says it.
        }
        // The same file can be chosen again after a correction.
        input.value = "";
        if (this._form !== form || this._running) {
            return;
        }
        if (content !== undefined) {
            // As the text field has them, or it would be written again at each update.
            form.content = content.replace(/\r\n?/g, "\n");
        }
        if (!this._uncertain) {
            this._message = content === undefined ? text.peqProfiles.fileFailed : undefined;
        }
        this._host.requestUpdate();
    }

    private async _copy(): Promise<void> {
        const form = this._form;
        if (!form) {
            return;
        }
        let copied = false;
        try {
            // Missing without a secure context, for example with plain http.
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(form.content);
                copied = true;
            }
        } catch {
            // Not permitted. The old way can still work.
        }
        if (this._form !== form) {
            return;
        }
        copied ||= this._copySelected();
        this._message = copied ? text.peqProfiles.copied : text.peqProfiles.copyFailed;
        this._host.requestUpdate();
    }

    private _copySelected(): boolean {
        const area = this._root()?.querySelector<HTMLTextAreaElement>(".profile-text");
        if (!area) {
            return false;
        }
        area.focus();
        area.select();
        area.scrollTop = 0;
        let copied = false;
        try {
            copied = document.execCommand("copy");
        } catch {
            // The text stays selected, so the user can copy it.
        }
        if (copied) {
            this._root()?.querySelector<HTMLElement>(".profile-copy")?.focus();
        }
        return copied;
    }

    private _download(): void {
        const form = this._form;
        if (!form) {
            return;
        }
        const url = URL.createObjectURL(new Blob([form.content], { type: "text/plain" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = fileNameOf(form.oldName ?? "", form.slot ?? "");
        link.click();
        // Some browsers read it only after the click.
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }

    // The parts of the page

    render(): TemplateResult {
        const entries: [Kind, string][] = [
            ["new", text.peqProfiles.new],
            ["load", text.peqProfiles.load],
            ["rename", text.peqProfiles.rename],
            ["export", text.peqProfiles.export],
        ];
        const cause = this._editor.cause();
        // The card explains the general reasons itself.
        const reason = cause === undefined ? this._ownReason(this._form?.kind ?? "new") : undefined;
        return html`<div
            class="profiles"
            role="group"
            aria-label=${text.peqProfiles.title}
            tabindex="-1"
        >
            <div class="pills">
                ${entries.map(
                    ([kind, label]) =>
                        html`<button
                            type="button"
                            class="profile-${kind}"
                            aria-expanded=${this._form?.kind === kind ? "true" : "false"}
                            ?disabled=${!this._canOpen(kind)}
                            @click=${() => this._open(kind)}
                        >
                            <ha-icon icon=${ICONS[kind]} aria-hidden="true"></ha-icon>
                            <span>${label}</span>
                        </button>`,
                )}
            </div>
            ${this._form ? this._renderForm(this._form) : nothing}
            ${reason !== undefined && this._form?.kind !== "export" && !this._running
                ? html`<p class="subtitle profile-reason">${reason}</p>`
                : nothing}
            ${this._renderStatus()}
        </div>`;
    }

    private _renderStatus(): TemplateResult {
        const waits = this._form && this._form.kind !== "export" && this._editor.busy;
        const shown =
            this._message ??
            (this._running
                ? {
                      new: text.peqProfiles.adding,
                      load: text.peqProfiles.adding,
                      rename: text.peqProfiles.renaming,
                      export: text.unconfirmed,
                  }[this._running.kind]
                : waits
                  ? text.unconfirmed
                  : undefined);
        return html`<div class="profile-status" role="status" aria-live="polite">
            ${shown ? html`<p class=${this._uncertain ? "uncertain" : ""}>${shown}</p>` : nothing}
            ${this._uncertain
                ? html`<button
                      type="button"
                      class="profile-button profile-dismiss"
                      @click=${() => {
                          this._uncertain = false;
                          this._message = undefined;
                          void this._focus(".profile-name");
                      }}
                  >
                      ${text.peqProfiles.closeMessage}
                  </button>`
                : nothing}
        </div>`;
    }

    private _renderForm(form: Form): TemplateResult {
        const { kind, slot } = form;
        const profile =
            slot === undefined
                ? ""
                : form.oldName
                  ? fill(text.peqName, { name: form.oldName, slot })
                  : slot;
        const title = {
            new: text.peqProfiles.newTitle,
            load: text.peqProfiles.importTitle,
            rename: fill(text.peqProfiles.renameTitle, { profile }),
            export: fill(text.peqProfiles.exportTitle, { profile }),
        }[kind];
        const busy = this._running !== undefined;
        return html`<div
            class="panel stacked profile-form"
            role="group"
            aria-label=${title}
            tabindex="-1"
        >
            <div class="filter-name">${title}</div>
            ${kind === "new" ? html`<p class="subtitle">${text.peqProfiles.flat}</p>` : nothing}
            ${kind === "export" ? nothing : this._renderName(form, busy)}
            ${kind === "load" || (kind === "export" && form.content)
                ? this._renderText(form, busy)
                : nothing}
            ${kind === "new" || kind === "load"
                ? html`<p class="refusal profile-warning" id="profile-warning">
                      ${text.peqProfiles.louder}
                  </p>`
                : nothing}
            <div class="profile-buttons">
                ${kind === "export" ? this._renderExportButtons(form) : this._renderConfirm(form, busy)}
                <button
                    type="button"
                    class="profile-button profile-close"
                    aria-disabled=${busy ? "true" : "false"}
                    @click=${() => this._close()}
                >
                    ${text.close}
                </button>
            </div>
        </div>`;
    }

    private _renderName(form: Form, busy: boolean): TemplateResult {
        const { nameLength } = this._read();
        return html`<label class="profile-field">
            <span class="panel-label">${text.peqProfiles.name}</span>
            <input
                type="text"
                class="entry profile-name"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                dir="auto"
                maxlength=${nameLength ?? nothing}
                .value=${live(form.name)}
                ?readonly=${busy}
                @input=${(event: Event) => {
                    form.name = (event.target as HTMLInputElement).value;
                    this._host.requestUpdate();
                }}
                @keydown=${(event: KeyboardEvent) => {
                    // A new profile can be louder, so only its button adds it.
                    const isEnter =
                        event.key === "Enter" &&
                        !event.repeat &&
                        !event.isComposing &&
                        event.keyCode !== 229;
                    if (isEnter && form.kind === "rename") {
                        void this._confirm();
                    }
                }}
            />
        </label>`;
    }

    private _renderText(form: Form, busy: boolean): TemplateResult {
        const imports = form.kind === "load";
        return html`<label class="profile-field">
                <span class="panel-label">${text.peqProfiles.text}</span>
                <textarea
                    class="entry profile-text"
                    rows="6"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    dir="ltr"
                    wrap="off"
                    .value=${live(form.content)}
                    ?readonly=${busy || !imports}
                    @input=${(event: Event) => {
                        form.content = (event.target as HTMLTextAreaElement).value;
                        this._host.requestUpdate();
                    }}
                ></textarea>
            </label>
            ${imports
                ? html`<p class="subtitle">${text.peqProfiles.format}</p>
                      <div>
                          <button
                              type="button"
                              class="profile-button profile-choose"
                              aria-disabled=${busy ? "true" : "false"}
                              @click=${() => {
                                  if (!this._running) {
                                      this._root()?.querySelector<HTMLInputElement>(".profile-file")?.click();
                                  }
                              }}
                          >
                              ${text.peqProfiles.chooseFile}
                          </button>
                          <input
                              type="file"
                              class="profile-file"
                              accept=".txt,text/plain"
                              hidden
                              @change=${this._chooseFile.bind(this)}
                          />
                      </div>`
                : nothing}`;
    }

    private _renderConfirm(form: Form, busy: boolean): TemplateResult {
        const label = {
            new: text.peqProfiles.confirmNew,
            load: text.peqProfiles.confirmImport,
            rename: text.peqProfiles.confirmRename,
            export: "",
        }[form.kind];
        // Not disabled, because it would lose the focus.
        return html`<button
            type="button"
            class="profile-button main profile-confirm"
            aria-describedby=${form.kind === "rename" ? nothing : "profile-warning"}
            aria-busy=${busy ? "true" : "false"}
            aria-disabled=${this._canConfirm(form) ? "false" : "true"}
            @click=${() => this._confirm()}
        >
            ${label}
        </button>`;
    }

    private _renderExportButtons(form: Form): TemplateResult | typeof nothing {
        return form.content
            ? html`<button
                      type="button"
                      class="profile-button main profile-copy"
                      @click=${() => this._copy()}
                  >
                      ${text.peqProfiles.copy}
                  </button>
                  <button
                      type="button"
                      class="profile-button profile-download"
                      @click=${() => this._download()}
                  >
                      ${text.peqProfiles.download}
                  </button>`
            : nothing;
    }
}

function asObject(value: unknown): Record<string, unknown> {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function countOf(value: unknown): number | undefined {
    return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

/** The error in the language of the user. Its own message is always English. */
async function translatedMessage(hass: HomeAssistant, error: unknown): Promise<string | undefined> {
    const { translation_domain: domain, translation_key: key, translation_placeholders: values } =
        asObject(error);
    if (typeof domain === "string" && typeof key === "string") {
        try {
            const localize = await hass.loadBackendTranslation?.("exceptions", domain);
            const message = localize?.(
                `component.${domain}.exceptions.${key}.message`,
                asObject(values),
            );
            if (message) {
                return message;
            }
        } catch {
            // The English message is better than none.
        }
    }
    return messageOf(error);
}

/** Whether the integration itself says what happened. */
function isAnswer(error: unknown): boolean {
    const { code } = asObject(error);
    return (
        typeof code === "string" &&
        ["home_assistant_error", "service_validation_error", "invalid_format", "not_found"].includes(code)
    );
}

/** Whether the change may have been made: the integration says so, or its answer is missing. */
function isUncertain(error: unknown): boolean {
    const key = asObject(error)["translation_key"];
    return !isAnswer(error) || key === "maybe_added" || key === "maybe_renamed";
}

/** A file name from a name on the device, which can have any character. */
export function fileNameOf(name: string, slot: string): string {
    const safe = (value: string) =>
        value
            .normalize("NFKD")
            .replace(/\p{M}/gu, "")
            .replace(/[^A-Za-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 40);
    return `PEQ-${safe(name) || safe(slot) || "profile"}.txt`;
}
