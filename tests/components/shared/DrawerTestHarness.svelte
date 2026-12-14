<script lang="ts">
	import AccessibleDrawer from '$lib/components/shared/AccessibleDrawer.svelte';

	export let open = false;
	export let isMobile = true;
	export let closeOnBackdrop = true;
	export let closeOnEscape = true;

	function handleClose() {
		open = false;
	}
</script>

<div data-testid="page-wrapper">
	<button
		type="button"
		data-testid="drawer-toggle"
		aria-expanded={open}
		aria-controls="test-drawer"
		on:click={() => (open = !open)}
	>
		Toggle Drawer
	</button>

	<AccessibleDrawer
		id="test-drawer"
		{open}
		{isMobile}
		{closeOnBackdrop}
		{closeOnEscape}
		ariaLabelledBy="test-drawer-title"
		onClose={handleClose}
	>
		<h2 id="test-drawer-title">Drawer Heading</h2>
		<a href="#lesson-1" data-testid="drawer-link-1">Lesson 1</a>
		<button type="button" data-testid="drawer-close" on:click={handleClose}>
			Close Drawer
		</button>
	</AccessibleDrawer>

	<main data-testid="background-main">
		<button type="button" data-testid="background-button">Background Action</button>
	</main>
</div>
