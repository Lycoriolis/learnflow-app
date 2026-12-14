<script lang="ts">
  export let label: string;
  export let id: string | undefined = undefined;
  export let group = false;
  export let required = false;
  export let hint: string | undefined = undefined;
  export let error: string | undefined = undefined;
  export let className = '';
  export let labelClass = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

  function toSlug(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  $: fieldId = id || `field-${toSlug(label) || 'control'}`;
</script>

{#if group}
  <fieldset class="border-0 p-0 m-0 min-w-0 {className}">
    <legend class={labelClass}>
      {label}{#if required}<span class="text-red-500 ml-0.5" aria-hidden="true">*</span>{/if}
    </legend>
    <slot id={fieldId} />
    {#if hint}
      <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
    {/if}
    {#if error}
      <p class="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
    {/if}
  </fieldset>
{:else}
  <div class={className}>
    <label for={fieldId} class={labelClass}>
      {label}{#if required}<span class="text-red-500 ml-0.5" aria-hidden="true">*</span>{/if}
    </label>
    <slot id={fieldId} />
    {#if hint}
      <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
    {/if}
    {#if error}
      <p class="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
    {/if}
  </div>
{/if}
