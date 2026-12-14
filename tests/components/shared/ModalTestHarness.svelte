<script lang="ts">
	import AccessibleModal from '$lib/components/shared/AccessibleModal.svelte';

	export let open = false;
	export let title: string | undefined = undefined;
	export let ariaLabelledBy: string | undefined = undefined;
	export let closeOnBackdrop = true;
	export let closeOnEscape = true;
	export let onCloseCount = 0;

	function handleClose() {
		onCloseCount += 1;
		open = false;
	}
</script>

<div>
	<button type="button" data-testid="trigger" on:click={() => (open = true)}>
		Open Modal
	</button>

	<AccessibleModal
		{open}
		{title}
		{ariaLabelledBy}
		{closeOnBackdrop}
		{closeOnEscape}
		onClose={handleClose}
	>
		{#if ariaLabelledBy}
			<h2 id={ariaLabelledBy}>Custom Modal Heading</h2>
		{/if}
		<button type="button" data-testid="first-btn">First Action</button>
		<input type="text" data-testid="middle-input" aria-label="Name" />
		<button type="button" data-testid="last-btn" on:click={handleClose}>Close</button>
	</AccessibleModal>
</div>
