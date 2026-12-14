<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { backdropClick, focusTrap } from './focusTrap';

	let uidCounter = 0;

	export let open = false;
	export let title: string | undefined = undefined;
	export let ariaLabelledBy: string | undefined = undefined;
	export let hideTitle = false;
	export let onClose: (() => void) | undefined = undefined;
	export let closeOnBackdrop = true;
	export let closeOnEscape = true;
	export let initialFocus: HTMLElement | string | null = null;
	export let dialogClass = '';
	export let panelClass = '';
	export let titleClass = 'text-lg font-medium text-gray-900 dark:text-white';

	const dispatch = createEventDispatcher<{ close: void }>();
	const fallbackTitleId = `accessible-modal-title-${++uidCounter}-${Math.random().toString(36).slice(2, 7)}`;

	$: resolvedAriaLabelledBy = ariaLabelledBy || (title ? fallbackTitleId : undefined);
	$: if (open && !ariaLabelledBy && !title && typeof console !== 'undefined') {
		console.warn(
			'AccessibleModal requires either a `title` prop or an `ariaLabelledBy` ID for WCAG 2.2 SC 4.1.2 compliance.'
		);
	}

	function requestClose() {
		onClose?.();
		dispatch('close');
	}

	function handleCancel(event: Event) {
		event.preventDefault();
		if (closeOnEscape) {
			requestClose();
		}
	}

	function handleDialogClick(event: MouseEvent) {
		if (!closeOnBackdrop) return;
		if (event.target === event.currentTarget) {
			requestClose();
		}
	}

	interface ModalDialogOptions {
		closeOnEscape: boolean;
		initialFocus: HTMLElement | string | null;
	}

	function modalDialog(dialog: HTMLDialogElement, options: ModalDialogOptions) {
		const previouslyFocused =
			typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
				? document.activeElement
				: null;

		if (typeof dialog.showModal === 'function') {
			if (!dialog.open) {
				try {
					dialog.showModal();
				} catch {
					dialog.setAttribute('open', '');
				}
			}
		} else {
			dialog.setAttribute('open', '');
		}

		const trap = focusTrap(dialog, {
			active: true,
			onEscape: options.closeOnEscape ? requestClose : undefined,
			restoreFocus: true,
			initialFocus: options.initialFocus,
			returnFocusTo: previouslyFocused
		});

		return {
			update(nextOptions: ModalDialogOptions) {
				trap.update({
					active: true,
					onEscape: nextOptions.closeOnEscape ? requestClose : undefined,
					restoreFocus: true,
					initialFocus: nextOptions.initialFocus,
					returnFocusTo: previouslyFocused
				});
			},
			destroy() {
				if (typeof dialog.close === 'function') {
					if (dialog.open) {
						try {
							dialog.close();
						} catch {
							dialog.removeAttribute('open');
						}
					}
				} else {
					dialog.removeAttribute('open');
				}
				trap.destroy();
			}
		};
	}
</script>

{#if open}
	<dialog
		class={`accessible-modal-dialog ${dialogClass}`.trim()}
		aria-modal="true"
		aria-labelledby={resolvedAriaLabelledBy}
		aria-label={!resolvedAriaLabelledBy ? 'Dialog' : undefined}
		on:cancel={handleCancel}
		use:modalDialog={{ closeOnEscape, initialFocus }}
		use:backdropClick={handleDialogClick}
	>
		<div class={`accessible-modal-panel ${panelClass}`.trim()}>
			{#if title && !ariaLabelledBy}
				<h2 id={fallbackTitleId} class={hideTitle ? 'sr-only' : titleClass}>
					{title}
				</h2>
			{/if}
			<slot titleId={resolvedAriaLabelledBy} close={requestClose} />
		</div>
	</dialog>
{/if}

<style>
	.accessible-modal-dialog {
		margin: auto;
		padding: 0;
		border: none;
		background: transparent;
		max-width: calc(100vw - 2rem);
		max-height: calc(100vh - 2rem);
		overflow: visible;
		color: inherit;
	}

	.accessible-modal-dialog::backdrop {
		background: rgba(0, 0, 0, 0.55);
		backdrop-filter: blur(2px);
	}

	.accessible-modal-panel {
		position: relative;
		width: 100%;
	}
</style>
