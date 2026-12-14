const FOCUSABLE_SELECTOR = [
	'a[href]',
	'area[href]',
	'button:not([disabled])',
	'input:not([disabled]):not([type="hidden"])',
	'select:not([disabled])',
	'textarea:not([disabled])',
	'iframe',
	'object',
	'embed',
	'[contenteditable="true"]',
	'[tabindex]:not([tabindex="-1"])'
].join(', ');

export interface FocusTrapOptions {
	active: boolean;
	onEscape?: () => void;
	restoreFocus?: boolean;
	initialFocus?: HTMLElement | string | null;
	returnFocusTo?: HTMLElement | null;
}

function isElementHidden(element: HTMLElement): boolean {
	if (element.hidden) return true;
	if (element.hasAttribute('inert') || element.closest('[inert]')) return true;
	if (element.getAttribute('aria-hidden') === 'true') return true;

	if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
		const style = window.getComputedStyle(element);
		if (style.display === 'none' || style.visibility === 'hidden') {
			return true;
		}
	}

	return false;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
	if (!container || isElementHidden(container)) {
		return [];
	}

	const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
	return candidates.filter((el) => {
		if (el.hasAttribute('disabled')) return false;
		if (el.tabIndex < 0) return false;
		let current: HTMLElement | null = el;
		while (current && current !== container.parentElement) {
			if (isElementHidden(current)) return false;
			current = current.parentElement;
		}
		return true;
	});
}

function resolveInitialFocusTarget(
	node: HTMLElement,
	initialFocus?: HTMLElement | string | null
): HTMLElement | null {
	if (initialFocus instanceof HTMLElement && node.contains(initialFocus)) {
		return initialFocus;
	}
	if (typeof initialFocus === 'string' && initialFocus.trim()) {
		const matched = node.querySelector<HTMLElement>(initialFocus);
		if (matched) return matched;
	}

	const focusables = getFocusableElements(node);
	if (focusables.length > 0) {
		return focusables[0];
	}

	if (!node.hasAttribute('tabindex')) {
		node.setAttribute('tabindex', '-1');
	}
	return node;
}

export function focusTrap(node: HTMLElement, initialOptions: FocusTrapOptions) {
	let options: FocusTrapOptions = {
		restoreFocus: true,
		...initialOptions
	};
	let isActive = false;
	let previouslyFocused: HTMLElement | null = null;

	function handleKeydown(event: KeyboardEvent) {
		if (!isActive) return;

		if (event.key === 'Escape') {
			if (options.onEscape) {
				event.preventDefault();
				event.stopPropagation();
				options.onEscape();
			}
			return;
		}

		if (event.key !== 'Tab') return;

		const focusables = getFocusableElements(node);
		if (focusables.length === 0) {
			event.preventDefault();
			if (!node.hasAttribute('tabindex')) {
				node.setAttribute('tabindex', '-1');
			}
			node.focus();
			return;
		}

		const first = focusables[0];
		const last = focusables[focusables.length - 1];
		const activeEl = document.activeElement as HTMLElement | null;

		if (event.shiftKey) {
			if (!activeEl || activeEl === first || !node.contains(activeEl)) {
				event.preventDefault();
				last.focus();
			}
		} else if (!activeEl || activeEl === last || !node.contains(activeEl)) {
			event.preventDefault();
			first.focus();
		}
	}

	function activate() {
		if (isActive || typeof document === 'undefined') return;
		isActive = true;

		previouslyFocused =
			options.returnFocusTo ??
			(document.activeElement instanceof HTMLElement && !node.contains(document.activeElement)
				? document.activeElement
				: null);

		document.addEventListener('keydown', handleKeydown, true);

		const target = resolveInitialFocusTarget(node, options.initialFocus);
		if (target && typeof target.focus === 'function') {
			target.focus();
		}

		if (typeof requestAnimationFrame === 'function') {
			requestAnimationFrame(() => {
				if (!isActive || node.contains(document.activeElement)) return;
				const deferredTarget = resolveInitialFocusTarget(node, options.initialFocus);
				if (deferredTarget && typeof deferredTarget.focus === 'function') {
					deferredTarget.focus();
				}
			});
		}
	}

	function deactivate() {
		if (!isActive || typeof document === 'undefined') return;
		isActive = false;

		document.removeEventListener('keydown', handleKeydown, true);

		const restoreTarget = options.returnFocusTo ?? previouslyFocused;
		previouslyFocused = null;

		if (
			options.restoreFocus !== false &&
			restoreTarget &&
			restoreTarget.isConnected &&
			typeof restoreTarget.focus === 'function'
		) {
			restoreTarget.focus();
		}
	}

	if (options.active) {
		activate();
	}

	return {
		update(nextOptions: FocusTrapOptions) {
			options = {
				restoreFocus: true,
				...nextOptions
			};

			if (options.active && !isActive) {
				activate();
			} else if (!options.active && isActive) {
				deactivate();
			}
		},
		destroy() {
			deactivate();
		}
	};
}

interface InertRecord {
	element: HTMLElement;
	hadInertAttr: boolean;
	previousAriaHidden: string | null;
}

const SKIP_INERT_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'META', 'NOSCRIPT']);

export function applyBackgroundInert(activeContainer: HTMLElement): () => void {
	if (typeof document === 'undefined' || !activeContainer) {
		return () => {};
	}

	const modified: InertRecord[] = [];
	let current: HTMLElement | null = activeContainer;

	while (current && current !== document.body && current.parentElement) {
		const parent: HTMLElement = current.parentElement;
		for (const child of Array.from(parent.children)) {
			if (child === current || !(child instanceof HTMLElement)) continue;
			if (SKIP_INERT_TAGS.has(child.tagName)) continue;

			const alreadyInert = child.hasAttribute('inert') || (child as HTMLElement & { inert?: boolean }).inert === true;
			if (alreadyInert) continue;

			modified.push({
				element: child,
				hadInertAttr: child.hasAttribute('inert'),
				previousAriaHidden: child.getAttribute('aria-hidden')
			});

			(child as HTMLElement & { inert?: boolean }).inert = true;
			child.setAttribute('inert', '');
			child.setAttribute('aria-hidden', 'true');
		}
		current = parent;
	}

	return () => {
		for (const record of modified) {
			const { element, hadInertAttr, previousAriaHidden } = record;
			(element as HTMLElement & { inert?: boolean }).inert = hadInertAttr;
			if (!hadInertAttr) {
				element.removeAttribute('inert');
			}
			if (previousAriaHidden === null) {
				element.removeAttribute('aria-hidden');
			} else {
				element.setAttribute('aria-hidden', previousAriaHidden);
			}
		}
	};
}

export function backdropClick(node: HTMLElement, handler?: (event: MouseEvent) => void) {
	let currentHandler = handler;

	function onClick(event: MouseEvent) {
		if (currentHandler) {
			currentHandler(event);
		}
	}

	node.addEventListener('click', onClick);

	return {
		update(nextHandler?: (event: MouseEvent) => void) {
			currentHandler = nextHandler;
		},
		destroy() {
			node.removeEventListener('click', onClick);
		}
	};
}
