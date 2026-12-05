<script lang="ts">
    let { path }: { path: string } = $props();

    const kairos = (
        window as Window & {
            kairos?: { openDirectory: (path: string) => void };
        }
    ).kairos;
</script>

{#if kairos == null}
    {path}
{:else}
    <button onclick={() => kairos.openDirectory(path)}>{path}</button>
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
