<script lang="ts">
    let { path }: { path: string } = $props();

    const kairos = (
        window as Window & {
            kairos?: { showItemInFolder: (path: string) => Promise<void> };
        }
    ).kairos;
</script>

{#if kairos == null}
    {path}
{:else}
    <button onclick={() => kairos.showItemInFolder(path)}>{path}</button>
{/if}

<style>
    button {
        all: unset;
        cursor: pointer;
        text-decoration: underline;
    }

    button:hover {
        color: var(--content-3);
    }

    button:focus-visible {
        outline: 1px solid var(--blue-0);
    }
</style>
