import { css } from "lit";

/** The look of the cards, built from the theme's own colours. */
export const themedStyles = css`
    :host {
        --accent: var(--primary-color, #03a9f4);
        --on-accent: var(--text-primary-color, #fff);
        --text: var(--primary-text-color, #212121);
        --text-secondary: var(--secondary-text-color, #727272);
        --warning: var(--warning-color, #ffa600);
        --tint: color-mix(in srgb, var(--accent) 18%, transparent);
        --surface: color-mix(in srgb, var(--text) 7%, transparent);
        --line: color-mix(in srgb, var(--text) 13%, transparent);
        --mdc-icon-size: 20px;
        display: block;
    }

    .content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 16px;
        color: var(--text);
        font-size: 14px;
        line-height: 20px;
        container-type: inline-size;
    }

    .compact {
        gap: 12px;
    }

    .header,
    .volume {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .titles {
        flex: 1;
        min-width: 0;
    }

    .name {
        margin: 0;
        overflow: hidden;
        font-size: 16px;
        font-weight: 500;
        line-height: 22px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* Alone in its row, so there is room for a second line. */
    .name.title {
        overflow-wrap: anywhere;
        white-space: normal;
    }

    .subtitle,
    .status {
        color: var(--text-secondary);
        font-size: 13px;
        line-height: 18px;
    }

    .status {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .hint,
    .secondary {
        margin: 8px 0 0;
        color: var(--text-secondary);
    }

    .badge {
        display: grid;
        flex: none;
        place-items: center;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: var(--tint);
        color: var(--accent);
        --mdc-icon-size: 24px;
    }

    .off .badge {
        background: var(--surface);
        color: var(--text-secondary);
    }

    .dot {
        display: inline-block;
        flex: none;
        width: 8px;
        height: 8px;
        margin-inline-end: 6px;
        border-radius: 50%;
        background: var(--success-color, #4caf50);
    }

    .off .dot {
        background: var(--disabled-text-color, #bdbdbd);
    }

    /* Titles of sections and of single controls */

    .label,
    .panel-label {
        color: var(--text-secondary);
        font-size: 13px;
        font-weight: 500;
        line-height: 18px;
    }

    :is(.group, .choice-group) > .label {
        margin-bottom: 6px;
    }

    /* Buttons */

    button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        box-sizing: border-box;
        min-width: 0;
        margin: 0;
        border: none;
        background: transparent;
        color: var(--text);
        font: inherit;
        cursor: pointer;
        touch-action: manipulation;
        transition:
            background-color 0.15s,
            color 0.15s;
    }

    button:disabled,
    button[aria-disabled="true"],
    select:disabled {
        cursor: default;
    }

    /* A choice in use stays readable, also if no other one can be made. */
    button:disabled:not(:is(.pills, .segments, .tiles) > [aria-pressed="true"]),
    button[aria-disabled="true"] {
        opacity: 0.45;
    }

    :is(button, select, input, .slider):focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    /* A change that the device has not confirmed yet. */
    [aria-busy="true"]:is(button, select, .level, .bar, .exact) {
        animation: unconfirmed 1.2s ease-in-out infinite alternate;
    }

    @keyframes unconfirmed {
        to {
            opacity: 0.55;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        [aria-busy="true"]:is(button, select, .level, .bar, .exact) {
            opacity: 0.65;
            animation: none;
        }
    }

    .round {
        flex: none;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: var(--surface);
        --mdc-icon-size: 22px;
    }

    .powerControl.round[aria-pressed="true"] {
        background: var(--tint);
        color: var(--accent);
    }

    .muteControl[aria-pressed="true"] {
        background: color-mix(in srgb, var(--warning) 22%, transparent);
    }

    .switch {
        flex: none;
        justify-content: flex-start;
        width: 44px;
        height: 24px;
        padding: 3px;
        border-radius: 12px;
        background: color-mix(in srgb, var(--text) 26%, transparent);
    }

    .switch .knob {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--on-accent);
        box-shadow: 0 1px 2px rgb(0 0 0 / 35%);
        transition: translate 0.15s;
    }

    .switch[aria-checked="true"] {
        background: var(--accent);
    }

    .switch[aria-checked="true"] .knob {
        translate: 20px 0;
    }

    .switch:dir(rtl)[aria-checked="true"] .knob {
        translate: -20px 0;
    }

    /* Groups of choices */

    .empty {
        color: var(--text-secondary);
    }

    .pills {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;
    }

    .pills button {
        height: 34px;
        padding: 0 12px;
        border-radius: 17px;
        background: var(--surface);
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
        --mdc-icon-size: 16px;
    }

    /* The selected choice of a group. What is only switched on is tinted instead. */
    :is(.pills, .segments, .tiles) button[aria-pressed="true"] {
        background: var(--accent);
        color: var(--on-accent);
    }

    .segments {
        display: grid;
        grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
        gap: 3px;
        box-sizing: border-box;
        padding: 3px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--surface);
    }

    .segments button {
        gap: 5px;
        height: 34px;
        padding: 0 4px;
        border-radius: 9px;
        color: var(--text-secondary);
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
        --mdc-icon-size: 16px;
    }

    .segments .empty {
        padding: 7px 8px;
        text-align: center;
    }

    .segments.small {
        display: inline-flex;
        flex: none;
        padding: 2px;
        border-radius: 9px;
    }

    .segments.small button {
        height: 24px;
        padding: 0 10px;
        border-radius: 7px;
        font-size: 12px;
    }

    .segments.high button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--warning) 24%, transparent);
        box-shadow: inset 0 0 0 1px var(--warning);
        color: var(--text);
    }

    .tiles {
        display: grid;
        grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
        gap: 8px;
    }

    .tiles button {
        position: relative;
        flex-direction: column;
        gap: 4px;
        height: 64px;
        padding: 6px 4px;
        border-radius: 14px;
        background: var(--surface);
        font-size: 12px;
        font-weight: 500;
        line-height: 16px;
        --mdc-icon-size: 22px;
    }

    .tiles .check {
        position: absolute;
        inset-block-start: 6px;
        inset-inline-end: 6px;
        display: grid;
        place-items: center;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: var(--on-accent);
        color: var(--accent);
        --mdc-icon-size: 12px;
    }

    .off :is(.pills, .segments, .tiles) button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--text) 16%, transparent);
        box-shadow: none;
        color: var(--text-secondary);
    }

    .off .tiles .check {
        display: none;
    }

    .off :is(.level, .chip ha-icon) {
        color: var(--text-secondary);
    }

    .off .curve {
        filter: grayscale(1);
        opacity: 0.6;
    }

    /* Lists */

    select {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        height: 38px;
        padding-block: 0;
        padding-inline: 12px 30px;
        border: 1px solid var(--line);
        border-radius: 10px;
        appearance: none;
        background:
            linear-gradient(45deg, transparent 50%, var(--text-secondary) 50%) calc(100% - 17px)
                16px / 5px 5px no-repeat,
            linear-gradient(-45deg, transparent 50%, var(--text-secondary) 50%) calc(100% - 12px)
                16px / 5px 5px no-repeat,
            var(--surface);
        color: var(--text);
        font: inherit;
        text-overflow: ellipsis;
        cursor: pointer;
    }

    select:dir(rtl) {
        background-position:
            12px 16px,
            17px 16px,
            0 0;
    }

    select:disabled {
        color: var(--text-secondary);
        opacity: 0.6;
    }

    option {
        background: var(--card-background-color, #fff);
        color: var(--text);
    }

    /* Volume */

    .level {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .muted-level {
        color: var(--text-secondary);
        font-size: 12px;
        font-weight: 400;
    }

    .fill .muted-level {
        color: inherit;
    }

    input {
        appearance: none;
        box-sizing: border-box;
        min-width: 0;
        margin: 0;
        background: transparent;
        cursor: pointer;
        /* Scrolling the page over the slider must not change the volume. */
        touch-action: pan-y;
    }

    .bar {
        --grip: 22px;
        position: relative;
        flex: 1;
        height: 42px;
        min-width: 0;
        overflow: hidden;
        border-radius: 14px;
        background: var(--tint);
    }

    .bar.fixed {
        background: var(--surface);
    }

    .bar:focus-within:has(:focus-visible) {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    .bar .level,
    .fill > span {
        position: absolute;
        inset-inline-start: 14px;
        font-size: 15px;
        font-weight: 500;
        line-height: 42px;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
    }

    .fill {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        width: calc(var(--grip) + (100% - var(--grip)) * var(--share));
        overflow: hidden;
        border-radius: 14px;
        background: var(--accent);
        color: var(--on-accent);
    }

    .bar input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        outline: none;
    }

    .bar input::-webkit-slider-runnable-track {
        height: 42px;
    }

    .bar input::-moz-range-track {
        height: 42px;
    }

    .bar input::-webkit-slider-thumb {
        appearance: none;
        width: var(--grip);
        height: 42px;
        border: none;
        background: linear-gradient(var(--on-accent), var(--on-accent)) center / 4px 20px no-repeat;
    }

    .bar input::-moz-range-thumb {
        width: var(--grip);
        height: 42px;
        border: none;
        border-radius: 0;
        background: linear-gradient(var(--on-accent), var(--on-accent)) center / 4px 20px no-repeat;
    }

    .routes {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr));
        gap: 12px;
    }

    /* PEQ and chips of the medium card */

    .peq {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
        gap: 12px;
        align-items: stretch;
    }

    .field {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 10px;
        min-width: 0;
    }

    .field-head,
    .with-switch {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 28px;
    }

    .curve {
        /* Frequencies rise from left to right in every language. */
        direction: ltr;
        position: relative;
        margin: 0;
        padding: 6px 8px 4px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--surface);
    }

    .curve svg {
        display: block;
        width: 100%;
        height: 76px;
        overflow: visible;
    }

    .curve .grid {
        stroke: var(--line);
        vector-effect: non-scaling-stroke;
    }

    .curve .line {
        /* Not like the rows of buttons with the same name. */
        display: inline;
        fill: none;
        stroke: var(--accent);
        stroke-linejoin: round;
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
    }

    .curve .second {
        stroke: var(--text-secondary);
        stroke-dasharray: 4 3;
        stroke-width: 1.5;
    }

    .curve .area {
        fill: color-mix(in srgb, var(--accent) 16%, transparent);
    }

    .curve.dimmed .line {
        stroke: var(--text-secondary);
    }

    .curve figcaption {
        position: relative;
        height: 14px;
    }

    .curve :is(figcaption span, .scale) {
        position: absolute;
        color: var(--text-secondary);
        font-size: 10px;
        line-height: 14px;
    }

    .curve figcaption span {
        inset-inline-start: calc(100% * var(--at));
        translate: calc(-100% * var(--at));
    }

    .curve .scale {
        inset-inline-start: 8px;
    }

    .curve .top {
        inset-block-start: 4px;
    }

    .curve .bottom {
        inset-block-end: 18px;
    }

    .plot {
        position: relative;
    }

    .curve.large svg {
        height: 190px;
        overflow: hidden;
    }

    .curve .scale.at {
        inset-inline-start: 0;
        inset-block-start: calc(100% * var(--y));
        translate: 0 -50%;
        pointer-events: none;
    }

    .curve line.chosen {
        stroke: var(--accent);
        stroke-dasharray: 2 3;
        vector-effect: non-scaling-stroke;
    }

    /* The finger needs more room than the point that it touches. */
    .mark {
        position: absolute;
        inset-inline-start: calc(100% * var(--x));
        inset-block-start: calc(100% * var(--y));
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        translate: -50% -50%;
        cursor: pointer;
    }

    .mark span {
        display: grid;
        place-items: center;
        width: 16px;
        height: 16px;
        border: 1px solid var(--accent);
        border-radius: 50%;
        background: var(--card-background-color, #fff);
        color: var(--text);
        font-size: 10px;
        line-height: 1;
    }

    .mark.chosen {
        z-index: 1;
    }

    .mark.chosen span {
        width: 20px;
        height: 20px;
        background: var(--accent);
        color: var(--on-accent);
    }

    /* The editor of the PEQ filters */

    .editor {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .editor p {
        margin: 0;
    }

    /* It stays on the page for screen readers, but takes no room without a text. */
    .editor-status:not(:has(p)) {
        margin-top: -14px;
    }

    .open-editor + .editor-status:not(:has(p)) {
        margin-top: 0;
    }

    .editor-status p {
        overflow-wrap: anywhere;
        margin: 0;
        padding: 8px 12px;
        border-inline-start: 4px solid var(--accent);
        font-size: 13px;
        line-height: 18px;
    }

    .channel .subtitle {
        margin-top: 6px;
    }

    .filters {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 6px;
    }

    .filters button {
        gap: 4px;
        height: 34px;
        padding: 0 4px;
        border-radius: 10px;
        background: var(--surface);
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
    }

    .filters .preamp {
        grid-column: 1 / -1;
    }

    .filters small {
        font-size: 11px;
        font-weight: 400;
    }

    .filters .is-off {
        color: var(--text-secondary);
        text-decoration: line-through;
    }

    .filters button[aria-pressed="true"] {
        background: var(--accent);
        color: var(--on-accent);
    }

    .panel.filter {
        gap: 12px;
    }

    .filter-name {
        font-weight: 500;
    }

    .value {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 4px 12px;
    }

    .value > select {
        width: auto;
        max-width: 100%;
    }

    .number {
        display: flex;
        align-items: center;
        gap: 6px;
        /* The unit is behind the number in every language, as on the device. */
        direction: ltr;
    }

    .exact {
        width: 84px;
        height: 34px;
        padding: 0 8px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--surface);
        color: var(--text);
        font: inherit;
        font-variant-numeric: tabular-nums;
        text-align: end;
        cursor: text;
    }

    .exact[aria-invalid="true"] {
        border-color: var(--error-color, #db4437);
    }

    .unit {
        width: 18px;
        color: var(--text-secondary);
        font-size: 12px;
    }

    .invalid {
        color: var(--error-color, #db4437);
    }

    .track {
        --grip: 20px;
        grid-column: 1 / -1;
        width: 100%;
        height: 28px;
        border-radius: 14px;
        /* Values rise from left to right in every language, like the curve. */
        direction: ltr;
    }

    .track::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 3px;
        background: linear-gradient(var(--accent), var(--accent)) no-repeat
            color-mix(in srgb, var(--text) 18%, transparent);
        background-size: calc(var(--grip) / 2 + (100% - var(--grip)) * var(--share)) 100%;
    }

    .track::-moz-range-track {
        height: 6px;
        border-radius: 3px;
        background: linear-gradient(var(--accent), var(--accent)) no-repeat
            color-mix(in srgb, var(--text) 18%, transparent);
        background-size: calc(var(--grip) / 2 + (100% - var(--grip)) * var(--share)) 100%;
    }

    .track::-webkit-slider-thumb {
        appearance: none;
        box-sizing: border-box;
        width: var(--grip);
        height: var(--grip);
        margin-top: -7px;
        border: 3px solid var(--accent);
        border-radius: 50%;
        background: var(--card-background-color, #fff);
    }

    .track::-moz-range-thumb {
        box-sizing: border-box;
        width: var(--grip);
        height: var(--grip);
        border: 3px solid var(--accent);
        border-radius: 50%;
        background: var(--card-background-color, #fff);
    }

    input:disabled {
        opacity: 0.5;
        cursor: default;
    }

    .boost.refused .subtitle {
        color: var(--text);
        font-weight: 500;
    }

    .refusal {
        padding: 6px 12px;
        border-inline-start: 4px solid var(--warning);
        font-size: 13px;
        line-height: 18px;
    }

    /* The PEQ profiles */

    .profiles {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
        margin-top: -6px;
    }

    .profiles p {
        margin: 0;
        overflow-wrap: anywhere;
    }

    .profiles:focus,
    .profile-form:focus {
        outline: none;
    }

    :is(.profiles, .profile-form):focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 4px;
    }

    .profiles .pills {
        flex: none;
    }

    .profiles .pills button[aria-expanded="true"] {
        background: var(--tint);
        opacity: 1;
    }

    .panel.profile-form {
        gap: 12px;
        padding: 12px;
    }

    .profile-form > .filter-name {
        overflow-wrap: anywhere;
    }

    .profile-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    .entry {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        min-height: 38px;
        margin: 0;
        padding: 8px 12px;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--card-background-color, #fff);
        color: var(--text);
        font: inherit;
        /* Safari on a phone zooms into a field with smaller letters. */
        font-size: 16px;
        cursor: text;
        touch-action: auto;
    }

    textarea.entry {
        resize: vertical;
        font-family: var(--ha-font-family-code, monospace);
        font-size: 13px;
        white-space: pre;
    }

    .entry:read-only {
        color: var(--text-secondary);
    }

    .entry:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    .profile-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .profile-button {
        min-height: 38px;
        padding: 6px 16px;
        border-radius: 10px;
        background: color-mix(in srgb, var(--text) 9%, transparent);
        font-weight: 500;
    }

    .profile-button.main {
        background: var(--accent);
        color: var(--on-accent);
    }

    .profile-status:not(:has(p)) {
        margin-top: -10px;
    }

    .profile-status p {
        padding: 8px 12px;
        border-inline-start: 4px solid var(--accent);
        font-size: 13px;
        line-height: 18px;
    }

    .profile-status .uncertain {
        margin-bottom: 8px;
        border-color: var(--warning);
    }

    .open-editor {
        width: 100%;
        min-height: 32px;
        font-weight: 500;
    }

    .panels + .edit-peq,
    .edit-peq + .panels {
        margin-top: 8px;
    }

    dialog {
        box-sizing: border-box;
        width: min(560px, calc(100vw - 16px));
        max-width: none;
        max-height: calc(100dvh - 32px);
        padding: 0;
        overflow: auto;
        border: none;
        border-radius: var(--ha-card-border-radius, 12px);
        background: var(--ha-card-background, var(--card-background-color, #fff));
        color: var(--text);
    }

    dialog::backdrop {
        background: rgb(0 0 0 / 50%);
    }

    /* The settings card */

    /* As wide as their names, and in two rows where these are long. */
    .tabs {
        display: flex;
        flex-wrap: wrap;
    }

    .tabs button {
        flex: 1 1 auto;
        padding: 0 8px;
        white-space: nowrap;
    }

    .tabs button[aria-selected="true"] {
        background: var(--accent);
        color: var(--on-accent);
    }

    [role="tabpanel"] {
        display: flex;
        flex-direction: column;
        gap: 14px;
        border-radius: 14px;
    }

    [role="tabpanel"]:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 4px;
    }

    [role="tabpanel"] p {
        margin: 0;
    }

    [role="tabpanel"] > .choice-group {
        padding: 0;
    }

    .setting {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        align-items: center;
        gap: 4px 12px;
        min-height: 38px;
    }

    .setting .switch {
        justify-self: end;
    }

    .setting .panel-label {
        overflow-wrap: anywhere;
    }

    /* The input level */

    .input-level .subtitle,
    .meter-state {
        margin: 0 0 8px;
    }

    .meters {
        /* Frequencies rise from left to right in every language. */
        direction: ltr;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .idle .meters {
        opacity: 0.45;
    }

    .meter-row {
        display: grid;
        grid-template-columns: 14px minmax(0, 1fr) 68px;
        align-items: center;
        gap: 8px;
        color: var(--text-secondary);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
        line-height: 16px;
    }

    .meter-value {
        text-align: end;
        white-space: nowrap;
    }

    .meter {
        --level: 0;
        overflow: hidden;
        border-radius: 3px;
        background: var(--surface);
    }

    .meter > div {
        height: 8px;
        background: var(--accent);
        transform: scaleX(var(--level));
        transform-origin: left;
    }

    .bands {
        display: flex;
        gap: 2px;
        height: 64px;
    }

    .bands .meter {
        flex: 1;
        border-radius: 2px;
    }

    .bands .meter > div {
        height: 100%;
        transform: scaleY(var(--level));
        transform-origin: bottom;
    }

    .band-names {
        position: relative;
        height: 14px;
        color: var(--text-secondary);
        font-size: 10px;
        line-height: 14px;
    }

    .band-names span {
        position: absolute;
        left: calc(100% * var(--at));
        translate: calc(-100% * var(--at));
    }

    /* The level card */

    .large.input-level .meters {
        gap: 8px;
    }

    .large .meter-row .meter > div {
        height: 14px;
    }

    .spectrum {
        display: grid;
        grid-template-columns: 26px minmax(0, 1fr);
        gap: 4px 8px;
        margin-top: 10px;
    }

    .spectrum .bands {
        gap: clamp(2px, 0.5cqi, 6px);
        height: clamp(180px, 34cqi, 300px);
    }

    .spectrum .band-names {
        grid-column: 2;
    }

    .levels {
        position: relative;
        color: var(--text-secondary);
        font-size: 10px;
        line-height: 14px;
    }

    .levels span {
        position: absolute;
        inset-block-start: calc(100% * var(--y));
        right: 0;
        translate: 0 calc(-100% * var(--y));
        white-space: nowrap;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 12px;
    }

    .chip {
        height: 34px;
        padding-block: 0;
        padding-inline: 10px 14px;
        border-radius: 17px;
        background: var(--surface);
        font-size: 13px;
        font-weight: 500;
        --mdc-icon-size: 18px;
    }

    .chip[aria-pressed="true"] {
        background: var(--tint);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent);
    }

    .chip[aria-pressed="true"] ha-icon {
        color: var(--accent);
    }

    .chip.gain[aria-pressed="true"] {
        background: color-mix(in srgb, var(--warning) 22%, transparent);
        box-shadow: inset 0 0 0 1px var(--warning);
    }

    .chip.gain[aria-pressed="true"] ha-icon {
        color: var(--warning);
    }

    .chip:disabled {
        opacity: 0.55;
    }

    /* Volume dial */

    .dial {
        position: relative;
        width: min(100%, 260px);
        margin: -4px auto -34px;
    }

    .dial svg {
        display: block;
        width: 100%;
    }

    .slider {
        border-radius: 50%;
    }

    .tick {
        stroke: color-mix(in srgb, var(--text) 24%, transparent);
        stroke-width: 1.5;
    }

    .tick.lit {
        stroke: var(--accent);
    }

    .arc {
        fill: none;
        stroke: var(--surface);
        stroke-linecap: round;
        stroke-width: 14;
    }

    .arc.value {
        stroke: var(--accent);
    }

    .handle {
        fill: var(--card-background-color, #fff);
        stroke: var(--accent);
        stroke-width: 4;
        pointer-events: none;
    }

    .grip {
        position: absolute;
        /* The drawing is the same in every writing direction. */
        left: calc(100% * var(--x));
        top: calc(100% * var(--y));
        width: 20%;
        aspect-ratio: 1;
        border-radius: 50%;
        translate: -50% -50%;
        cursor: grab;
        /* The finger turns the handle, so the page must not scroll. */
        touch-action: none;
    }

    .grip:active {
        cursor: grabbing;
    }

    .readout {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        pointer-events: none;
    }

    .readout .level {
        font-size: 34px;
        font-weight: 400;
        line-height: 40px;
    }

    /* “Muted” or “Unknown”. Long in some languages, and must stay inside the ring. */
    .readout .words {
        max-width: 66%;
        font-size: 22px;
        line-height: 28px;
        text-align: center;
        text-wrap: balance;
        white-space: normal;
        overflow-wrap: anywhere;
    }

    .caption {
        color: var(--text-secondary);
        font-size: 11px;
        font-weight: 500;
        letter-spacing: 0.1em;
        line-height: 16px;
        text-transform: uppercase;
    }

    .caption .muted-level {
        font-size: 14px;
        letter-spacing: 0;
        text-transform: none;
    }

    .steps {
        position: relative;
        display: flex;
        justify-content: center;
        gap: 10px;
    }

    /* The buttons of the remote control */

    .keys {
        display: grid;
        /* One row, or two by two on a narrow card, but never three and one. */
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        gap: 8px;
    }

    .key {
        flex-direction: column;
        justify-content: flex-start;
        gap: 0;
        min-height: 56px;
        padding: 8px 6px;
        border-radius: 12px;
        background: var(--surface);
    }

    .key-name {
        font-size: 16px;
        font-weight: 500;
        line-height: 22px;
    }

    .key-label {
        color: var(--text-secondary);
        font-size: 12px;
        line-height: 16px;
        overflow-wrap: anywhere;
    }

    .actions .subtitle {
        margin: 6px 0 0;
    }

    /* Panels of the large card */

    .panels {
        display: grid;
        gap: 8px;
    }

    .panels + .panels {
        margin-top: 8px;
    }

    .panels.two {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    }

    .panels.three {
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
    }

    .panel {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        box-sizing: border-box;
        min-width: 0;
        padding: 10px 12px;
        border-radius: 14px;
        background: var(--surface);
    }

    .panel.stacked {
        flex-direction: column;
        align-items: stretch;
        justify-content: flex-start;
        gap: 6px;
    }

    .three .panel-label {
        display: flex;
        align-items: center;
        min-height: 24px;
    }

    .panel .segments:not(.small) {
        padding: 2px;
        border-radius: 10px;
    }

    .panel .segments:not(.small) button {
        height: 32px;
        border-radius: 8px;
    }

    /* The enabled choices */

    .choice-group {
        padding: 8px 12px;
    }

    .choice-group:last-child {
        padding-bottom: 14px;
    }

    [role="tabpanel"] .pills button {
        height: 32px;
        box-shadow: inset 0 0 0 1px var(--line);
        background: transparent;
    }

    [role="tabpanel"] .pills button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--accent) 22%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent);
        color: var(--text);
    }

    .off [role="tabpanel"] .pills button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--text) 16%, transparent);
        box-shadow: none;
    }

    /* The explanation of what cannot be controlled */

    .notice:not(:has(p)) {
        display: none;
    }

    .notice p {
        margin: 0;
        padding: 6px 12px;
        border-inline-start: 4px solid var(--warning);
        font-size: 13px;
        line-height: 18px;
        overflow-wrap: anywhere;
    }

    .off .notice p {
        border-color: var(--line);
        color: var(--text-secondary);
    }

    /* The wide card: one, two or three columns */

    .areas,
    .area {
        display: flex;
        flex-direction: column;
        gap: 16px;
        min-width: 0;
    }

    .area.sound {
        gap: 12px;
    }

    .area .field {
        justify-content: flex-start;
    }

    .area .chips {
        margin-top: 0;
    }

    /* The bars take the height that the other columns leave. */
    .side :is(.input-level, .meters) {
        display: flex;
        flex: 1;
        flex-direction: column;
    }

    .side .bands {
        flex: 1 0 64px;
    }

    .curve.tall {
        display: flex;
        flex: 1;
        flex-direction: column;
    }

    .curve.tall .plot {
        flex: 1;
        min-height: 170px;
    }

    .curve.tall svg {
        position: absolute;
        height: 100%;
    }

    @container (min-width: 600px) {
        .areas {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
            gap: 20px;
        }

        .side {
            display: grid;
            grid-column: 1 / -1;
            grid-template-columns: subgrid;
            gap: inherit;
        }

        .side > :only-child,
        .areas > .area:first-child:nth-last-child(2) {
            grid-column: 1 / -1;
        }
    }

    @container (min-width: 960px) {
        .areas {
            grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.5fr) minmax(0, 1.1fr);
            gap: 28px;
        }

        .areas > .area:first-child:nth-last-child(2) {
            grid-column: 1 / 3;
        }

        .side {
            display: flex;
            grid-column: 3;
        }
    }

    /* Narrow cards */

    @container (max-width: 400px) {
        .setting:not(:has(.switch)) {
            grid-template-columns: minmax(0, 1fr);
        }

        .segments.tight ha-icon {
            display: none;
        }

        .panels.three {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            grid-auto-flow: row;
        }

        .panels.three > :last-child:nth-child(odd) {
            grid-column: 1 / -1;
        }
    }

    @container (max-width: 240px) {
        .keys {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            grid-auto-flow: row;
        }

        .readout .level {
            font-size: 26px;
        }

        .readout .words {
            font-size: 16px;
            line-height: 20px;
        }

        .band-names span:is(:nth-child(2), :nth-last-child(2)) {
            display: none;
        }
    }

    @container (max-width: 300px) {
        .tabs button {
            flex-basis: 40%;
        }

        .panels.three {
            grid-template-columns: minmax(0, 1fr);
        }
    }
`;
