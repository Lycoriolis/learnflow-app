<script lang="ts">
	import { createEventDispatcher, onMount } from 'svelte';
	import { applyBackgroundInert, backdropClick, focusTrap } from './focusTrap';

	export let open = false;
	export let onClose: (() => void) | undefined = undefined;
	export let id: string | undefined = undefined;
	export let ariaLabel: string | undefined = undefined;
	export let ariaLabelledBy: string | undefined = undefined;
	export let mobileBreakpoint = 1200;
	export let isMobile: boolean | undefined = undefined;
	export let drawerClass = '';
	export let openClass = 'open';
	export let backdropClass = 'drawer-backdrop';
	export let closeOnBackdrop = true;
	export let closeOnEscape = true;
	export let initialFocus: HTMLElement | string | null = null;

	const dispatch = createEventDispatcher<{ close: void; mobileChange: boolean }>();

	let detectedMobile = false;
	let drawerRoot: HTMLDivElement | null = null;

	$: resolvedIsMobile = isMobile !== undefined ? isMobile : detectedMobile;
	$: isModalActive = resolvedIsMobile && open;
	$: isHiddenOnMobile = resolvedIsMobile && !open;

	function requestClose() {
		onClose?.();
		dispatch('close');
	}

	function handleBackdropClick() {
		if (!closeOnBackdrop) return;
		requestClose();
	}

	interface DrawerBehaviorOptions {
		modalActive: boolean;
		hiddenOnMobile: boolean;
		closeOnEscape: boolean;
		initialFocus: HTMLElement | string | null;
	}

	function drawerBehavior(aside: HTMLElement, initialOptions: DrawerBehaviorOptions) {
		let releaseBackgroundInert: (() => void) | null = null;
		let isModalOpen = false;
		let previouslyFocused: HTMLElement | null = null;

		const applyAsideInert = (value: boolean) => {
			(aside as HTMLElement & { inert?: boolean }).inert = value;
			if (value) {
				aside.setAttribute('inert', '');
			} else {
				aside.removeAttribute('inert');
			}
		};

		const trap = focusTrap(aside, {
			active: false,
			onEscape: initialOptions.closeOnEscape ? requestClose : undefined,
			restoreFocus: true,
			initialFocus: initialOptions.initialFocus
		});

		const sync = (options: DrawerBehaviorOptions) => {
			applyAsideInert(options.hiddenOnMobile);

			if (options.modalActive && !isModalOpen) {
				isModalOpen = true;
				aside.setAttribute('tabindex', '-1');
				previouslyFocused =
					typeof document !== 'undefined' &&
					document.activeElement instanceof HTMLElement &&
					!aside.contains(document.activeElement)
						? document.activeElement
						: null;

				const root = drawerRoot ?? aside.parentElement ?? aside;
				releaseBackgroundInert = applyBackgroundInert(root);

				trap.update({
					active: true,
					onEscape: options.closeOnEscape ? requestClose : undefined,
					restoreFocus: true,
					initialFocus: options.initialFocus,
					returnFocusTo: previouslyFocused
				});
			} else if (!options.modalActive && isModalOpen) {
				isModalOpen = false;
				aside.removeAttribute('tabindex');
				// Release background inert BEFORE restoring focus so trigger is focusable
				releaseBackgroundInert?.();
				releaseBackgroundInert = null;

				trap.update({
					active: false,
					onEscape: options.closeOnEscape ? requestClose : undefined,
					restoreFocus: true,
					initialFocus: options.initialFocus,
					returnFocusTo: previouslyFocused
				});
				previouslyFocused = null;
			} else if (options.modalActive && isModalOpen) {
				trap.update({
					active: true,
					onEscape: options.closeOnEscape ? requestClose : undefined,
					restoreFocus: true,
					initialFocus: options.initialFocus,
					returnFocusTo: previouslyFocused
				});
			}
		};

		sync(initialOptions);

		return {
			update(nextOptions: DrawerBehaviorOptions) {
				sync(nextOptions);
			},
			destroy() {
				applyAsideInert(false);
				releaseBackgroundInert?.();
				releaseBackgroundInert = null;
				trap.destroy();
			}
		};
	}

	onMount(() => {
		if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
			return;
		}

		const query = window.matchMedia(`(max-width: ${mobileBreakpoint - 1}px)`);
		const updateViewport = () => {
			detectedMobile = query.matches;
			dispatch('mobileChange', detectedMobile);
		};

		updateViewport();
		query.addEventListener('change', updateViewport);

		return () => {
			query.removeEventListener('change', updateViewport);
		};
	});
</script>

<div class="accessible-drawer-root" bind:this={drawerRoot}>
	{#if isModalActive}
		<div
			class={backdropClass}
			aria-hidden="true"
			use:backdropClick={handleBackdropClick}
		></div>
	{/if}

	<aside
		{id}
		class={`${drawerClass} ${open ? openClass : ''}`.trim()}
		role={isModalActive ? 'dialog' : undefined}
		aria-modal={isModalActive ? 'true' : undefined}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledBy}
		aria-hidden={isHiddenOnMobile ? 'true' : undefined}
		use:drawerBehavior={{
			modalActive: isModalActive,
			hiddenOnMobile: isHiddenOnMobile,
			closeOnEscape,
			initialFocus
		}}
	>
		<slot isMobile={resolvedIsMobile} close={requestClose} />
	</aside>
</div>

<style>
	.accessible-drawer-root {
		display: contents;
	}
</style>
