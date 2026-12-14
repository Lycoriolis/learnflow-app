<script context="module" lang="ts">
  export type FilterDropdownOption = string | { value: string; label: string };
</script>

<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import Icon from '@iconify/svelte';

  export let label: string;
  export let options: FilterDropdownOption[] = [];
  export let selected: string | null = null;
  export let placeholder = '';
  export let id: string | undefined = undefined;
  export let showLabel = false;
  export let className = '';
  export let selectClass = '';
  export let labelClass = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

  const dispatch = createEventDispatcher<{ change: string | null }>();

  function toSlug(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  $: selectId = id || `filter-${toSlug(label) || 'select'}`;
  $: normalizedOptions = options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option
  );

  function handleChange(event: Event) {
    const target = event.target as HTMLSelectElement;
    const value = target.value === '' ? null : target.value;
    selected = value;
    dispatch('change', value);
  }
</script>

<div class={className}>
  <label for={selectId} class={showLabel ? labelClass : 'sr-only'}>
    {label}
  </label>
  <div class="relative">
    <select
      id={selectId}
      value={selected ?? ''}
      on:change={handleChange}
      class={selectClass || 'block w-full appearance-none pl-3 pr-10 py-2 text-base border border-gray-300 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 dark:focus:ring-indigo-400 dark:focus:border-indigo-400 sm:text-sm rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white'}
    >
      {#if placeholder}
        <option value="">{placeholder}</option>
      {/if}
      {#each normalizedOptions as option}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
    <div class="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none" aria-hidden="true">
      <Icon icon="mdi:chevron-down" class="h-5 w-5 text-gray-400" aria-hidden="true" />
    </div>
  </div>
</div>