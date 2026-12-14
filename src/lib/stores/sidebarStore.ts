import { derived, writable } from 'svelte/store';

// false = collapsed (80px rail on desktop), true = expanded (280px on desktop)
export const sidebarExpanded = writable(false);

// true = collapsed (icons only), false = expanded (full width)
export const sidebarCollapsed = derived(sidebarExpanded, ($expanded) => !$expanded);
