<script lang="ts">
    let { path }: { path: string } = $props();

    const kairos = (
        window as Window & {
            kairos?: { openPath: (path: string) => Promise<string> };
        }
    ).kairos;
</script>

{#if kairos == null}
    {path}
{:else}
    <button onclick={() => kairos.openPath(path)}>{path}</button>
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
