import { css } from "lit";

export const styles = css`
    :host {
        --accent: var(--primary-color, #03a9f4);
        --text: var(--primary-text-color, #212121);
        --text-secondary: var(--secondary-text-color, #727272);
        --line: var(--divider-color, #e0e0e0);
        --surface: var(--ha-card-background, var(--card-background-color, #fff));
        --mdc-icon-size: 24px;
        display: block;
    }

    .content {
        padding: 16px;
        color: var(--text);
    }

    .row {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .grow {
        flex: 1;
        min-width: 0;
    }

    .name {
        margin: 0;
        font-size: 16px;
        font-weight: 500;
        line-height: 24px;
        overflow-wrap: anywhere;
    }

    .secondary {
        color: var(--text-secondary);
        font-size: 14px;
        line-height: 20px;
    }

    .unconfirmed {
        margin-inline-start: 4px;
        font-size: 12px;
        font-style: italic;
        line-height: 1;
        white-space: nowrap;
    }

    .volume,
    .routes {
        margin-top: 16px;
    }

    .level {
        font-size: 32px;
        font-variant-numeric: tabular-nums;
        line-height: 40px;
    }

    .level ha-icon {
        --mdc-icon-size: 32px;
        margin-inline-end: 8px;
        vertical-align: top;
    }

    .slider {
        margin-top: 8px;
    }

    .routes {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
        gap: 12px;
    }

    .value {
        font-size: 16px;
        line-height: 24px;
        overflow-wrap: anywhere;
    }

    .notice p {
        margin: 16px 0 0;
        padding: 8px 12px;
        border-inline-start: 4px solid var(--warning-color, #ffa600);
        font-size: 14px;
        line-height: 20px;
        overflow-wrap: anywhere;
    }

    .hint {
        margin: 8px 0 0;
    }

    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    button {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 44px;
        height: 44px;
        padding: 0;
        border: 1px solid var(--line);
        border-radius: 50%;
        background: transparent;
        color: var(--text);
        cursor: pointer;
        touch-action: manipulation;
    }

    button[aria-pressed="true"] {
        border-color: var(--accent);
        background: var(--accent);
        color: var(--surface);
    }

    button[aria-disabled="true"] {
        opacity: 0.4;
        cursor: default;
    }

    [aria-busy="true"]:is(button, select) {
        border-style: dashed;
        border-color: var(--text-secondary);
    }

    :is(button, select, input):focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    select {
        box-sizing: border-box;
        width: 100%;
        height: 44px;
        margin-top: 4px;
        padding: 0 8px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--surface);
        color: var(--text);
        font: inherit;
        font-size: 16px;
        text-overflow: ellipsis;
        cursor: pointer;
    }

    option {
        background: var(--card-background-color, #fff);
        color: var(--text);
    }

    input {
        appearance: none;
        width: 100%;
        min-width: 0;
        height: 44px;
        margin: 0;
        border-radius: 8px;
        background: transparent;
        cursor: pointer;
        /* Scrolling the page over the slider must not change the volume. */
        touch-action: pan-y;
    }

    input::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 3px;
        background: var(--line);
    }

    input::-moz-range-track {
        height: 6px;
        border-radius: 3px;
        background: var(--line);
    }

    input::-webkit-slider-thumb {
        appearance: none;
        width: 24px;
        height: 24px;
        margin-top: -9px;
        border: none;
        border-radius: 50%;
        background: var(--accent);
    }

    input::-moz-range-thumb {
        width: 24px;
        height: 24px;
        border: none;
        border-radius: 50%;
        background: var(--accent);
    }
`;
