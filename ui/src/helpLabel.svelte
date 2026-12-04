<script lang="ts">
    import * as utilities from "./utilities";

    const {
        label,
        description,
        rightSide,
    }: {
        label: string;
        description: string;
        rightSide: boolean;
    } = $props();

    let showHelp: boolean = $state(false);
    let helpPopover: HTMLDivElement;
    let helpPopoverArrow: HTMLDivElement;

    const verticalOffset: number = 14.0;
</script>

<span
    class="help-label"
    onmouseenter={event => {
        const labelBoundingClientRect =
            event.currentTarget.getBoundingClientRect();
        const popoverBoundingClientRect = helpPopover.getBoundingClientRect();
        const x =
            (labelBoundingClientRect.left + labelBoundingClientRect.right) / 2;
        if (rightSide) {
            if (
                x - 6 - 25 + popoverBoundingClientRect.width <
                window.innerWidth - 20
            ) {
                helpPopover.style.left = `${x - 6 - 25}px`;
            } else {
                helpPopover.style.left = `${window.innerWidth - 20 - popoverBoundingClientRect.width}px`;
            }
        } else {
            if (x + 6 + 25 - popoverBoundingClientRect.width > 20) {
                helpPopover.style.left = `${x + 6 + 25 - popoverBoundingClientRect.width}px`;
            } else {
                helpPopover.style.left = "20px";
            }
        }
        helpPopoverArrow.style.left = `${utilities.clamp(x - 25, 20 + 6, window.innerWidth - 50 - 6)}px`;
        if (
            labelBoundingClientRect.bottom +
                verticalOffset +
                popoverBoundingClientRect.height <
            window.innerHeight - 8
        ) {
            helpPopover.style.top = `${labelBoundingClientRect.bottom + verticalOffset}px`;
            helpPopoverArrow.style.top = `${labelBoundingClientRect.bottom + verticalOffset - 14}px`;
            helpPopoverArrow.style.transform = "none";
        } else {
            helpPopover.style.top = `${labelBoundingClientRect.top - verticalOffset - popoverBoundingClientRect.height}px`;
            helpPopoverArrow.style.top = `${labelBoundingClientRect.top - verticalOffset - 7}px`;
            helpPopoverArrow.style.transform = "rotate(180deg)";
        }
        showHelp = true;
    }}
    onmouseleave={() => {
        showHelp = false;
    }}
    role="none">{@html label}</span
>
<div class="help-popover {showHelp ? '' : 'hidden'}" bind:this={helpPopover}>
    <div class="description">
        {@html description}
    </div>
    <div class="arrow" bind:this={helpPopoverArrow}>
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="50"
            height="17"
            viewBox="0 0 50 17"
            ><path
                fill="#333333"
                fill-rule="evenodd"
                stroke="#555555"
                d="M-35,17 L-35,14.5 L9.58334938,14.5 C11.1339256,14.5 12.6242951,13.8997163 13.7420017,12.8249984 L23.6137826,3.33290138 C24.3880055,2.58845622 25.6119945,2.58845622 26.3862174,3.33290138 L36.2579983,12.8249984 C37.3757049,13.8997163 38.8660744,14.5 40.4166506,14.5 L80,14.5 L80,14.5 L80,17"
            /></svg
        >
    </div>
</div>

<style>
    .help-label {
        cursor: default;
    }

    .help-label:hover {
        color: var(--content-2);
    }

    .help-popover {
        pointer-events: none;
        position: fixed;
        background-color: var(--background-3);
        border: 1px solid var(--border);
        border-radius: 6px;
        z-index: 11;
        padding: 10px;
        box-shadow: 0 0 8px 0 #00000080;
        top: 0;
        left: 0;
        font-weight: 400;
    }

    .description {
        font-size: 14px;
        color: var(--content-3);
        max-width: 350px;
        text-align: justify;
    }

    .arrow {
        position: fixed;
        top: 0;
        left: 0;
        z-index: 12;
    }

    .hidden {
        visibility: hidden;
    }

    .description :global(i) {
        font-style: normal;
        margin-right: 10px;
        color: var(--content-0);
        font-size: 14px;
        font-weight: 400;
    }

    .description :global(code) {
        font-family: "RobotoMono", monospace;
        font-size: 12px;
    }

    .description :global(p) {
        margin: 0;
    }

    .description :global(p:not(:first-of-type)) {
        padding-top: 10px;
    }
</style>
