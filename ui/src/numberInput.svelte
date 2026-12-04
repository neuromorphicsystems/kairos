<script lang="ts">
    import HelpLabel from "./helpLabel.svelte";

    let {
        label,
        description,
        rightSide,
        value = $bindable(),
        units,
        step,
        min,
        max,
        labelWidth,
        labelBold,
        inputWidth,
        digits,
        paddingTop,
        onChange,
    }: {
        label: string;
        description: string;
        rightSide: boolean;
        value: number;
        units: string | null;
        step: number | "any";
        min: number | null;
        max: number | null;
        labelWidth: number;
        labelBold: boolean;
        inputWidth: number;
        digits: number;
        paddingTop: number;
        onChange?: (number) => void;
    } = $props();
</script>

<div class="number-input" style="padding-top: {paddingTop}px">
    <div
        class="label {labelBold ? 'bold' : ''}"
        style="width: {labelWidth -
            (rightSide ? 0 : 10)}px; text-align: {rightSide
            ? 'left'
            : 'right'}; margin-right: {rightSide ? 0 : 10}px"
    >
        <HelpLabel {label} {description} {rightSide}></HelpLabel>
    </div>
    <input
        type="number"
        style="width: {inputWidth}px"
        value={value.toFixed(digits)}
        onchange={event => {
            let newValue = parseFloat(event.currentTarget.value);
            if (step !== "any") {
                newValue = Math.round(newValue / step) * step;
            }
            if (min != null && newValue < min) {
                newValue = min;
            }
            if (max != null && newValue > max) {
                newValue = max;
            }
            if (onChange) {
                onChange(newValue);
            }
            if (value === newValue) {
                event.currentTarget.value = newValue.toFixed(digits);
            } else {
                value = newValue;
            }
        }}
        {min}
        {max}
        {step}
    />
    {#if units != null}
        {#if rightSide}
            <div
                class="units"
                style="left: {labelWidth +
                    inputWidth -
                    8}px; transform: translateX(-100%)"
            >
                {units}
            </div>
        {:else}
            <div
                class="units"
                style="right: calc(var(--display-pane-width) - 40px - {labelWidth +
                    inputWidth -
                    8}px)"
            >
                {units}
            </div>
        {/if}
    {/if}
</div>

<style>
    .number-input {
        display: flex;
        align-items: center;
        position: relative;
    }

    .label {
        flex-grow: 0;
        flex-shrink: 1;
        font-size: 14px;
        color: var(--content-0);
    }

    .label.bold {
        font-weight: 700;
        color: var(--content-2);
    }

    .label.bold :global(.help-label:hover) {
        color: var(--content-3);
    }

    input {
        flex-grow: 0;
        flex-shrink: 0;
        height: 34px;
        padding-top: 4px;
        padding-bottom: 4px;
        padding-left: 8px;
        padding-right: 8px;
        background-color: var(--button-background);
        border-radius: 6px;
        font-size: 14px;
        color: var(--content-3);
        appearance: none;
        border: none;
        border: 1px solid var(--button-background);
    }

    input:focus,
    input:focus-visible {
        border: 1px solid var(--blue-1);
        outline: none;
    }

    input[type="number"]::-webkit-inner-spin-button {
        appearance: none;
    }

    input[type="number"] {
        appearance: textfield;
        -moz-appearance: textfield;
    }

    .units {
        position: absolute;
        font-size: 14px;
        color: var(--content-1);
    }
</style>
