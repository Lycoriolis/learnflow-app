<script lang="ts">
  import { createEventDispatcher, onMount } from 'svelte';
  import { browser } from '$app/environment';
  import SearchBar from '$lib/components/shared/SearchBar.svelte';
  import FilterDropdown from '$lib/components/shared/FilterDropdown.svelte';
  
  export let categories: Array<{id: string, name: string}> = [];
  export let filterCategory: string;
  export let searchQuery: string;
  export let sortOption: string;
  export let difficultyFilter: string;
  
  // Local state for SSR safety
  let initialRender = true;
  
  const dispatch = createEventDispatcher();

  const sortOptions = [
    { value: 'latest', label: 'Latest Activity' },
    { value: 'created', label: 'Created' },
    { value: 'popular', label: 'Most Viewed' },
    { value: 'most-replies', label: 'Most Replies' },
    { value: 'most-upvoted', label: 'Most Upvoted' }
  ];

  const difficultyOptions = [
    { value: 'all', label: 'All Levels' },
    { value: 'beginner', label: 'Beginner' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'advanced', label: 'Advanced' }
  ];

  $: categoryOptions = [
    { value: 'all', label: 'All Categories' },
    ...categories.map((category) => ({ value: category.id, label: category.name }))
  ];

  function handleSearch(e: CustomEvent<string>) {
    dispatch('search', e.detail);
  }
  
  function handleCategory(e: CustomEvent<string | null>) {
    dispatch('category', e.detail ?? 'all');
  }
  
  function handleSort(e: CustomEvent<string | null>) {
    dispatch('sort', e.detail ?? 'latest');
  }
  
  function handleDifficulty(e: CustomEvent<string | null>) {
    dispatch('difficulty', e.detail ?? 'all');
  }
  
  onMount(() => {
    // Component is now mounted, safe to use client-side features
    initialRender = false;
  });
</script>

<div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700 p-4 mb-8">
  <div class="flex flex-col md:flex-row gap-4">
    <SearchBar
      id="forum-search-topics"
      label="Search forum topics"
      placeholder="Search topics..."
      value={searchQuery}
      on:search={handleSearch}
      className="flex-grow"
      inputClass="w-full pl-10 pr-4 py-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
    />
    <div class="flex flex-col sm:flex-row gap-2 sm:gap-4">
      <FilterDropdown
        id="forum-filter-category"
        label="Filter by category"
        options={categoryOptions}
        selected={filterCategory}
        on:change={handleCategory}
        selectClass="appearance-none w-full pl-4 pr-10 py-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <FilterDropdown
        id="forum-sort-option"
        label="Sort forum topics"
        options={sortOptions}
        selected={sortOption}
        on:change={handleSort}
        selectClass="appearance-none w-full pl-4 pr-10 py-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <FilterDropdown
        id="forum-difficulty-filter"
        label="Filter by difficulty"
        options={difficultyOptions}
        selected={difficultyFilter}
        on:change={handleDifficulty}
        selectClass="appearance-none w-full pl-4 pr-10 py-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  </div>
</div>