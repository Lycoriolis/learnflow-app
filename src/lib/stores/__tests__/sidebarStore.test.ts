import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { sidebarExpanded, sidebarCollapsed } from '../sidebarStore';

describe('sidebarStore', () => {
  beforeEach(() => {
    sidebarExpanded.set(false);
  });

  it('defaults to collapsed on desktop', () => {
    expect(get(sidebarExpanded)).toBe(false);
    expect(get(sidebarCollapsed)).toBe(true);
  });

  it('keeps sidebarCollapsed in sync when sidebarExpanded toggles', () => {
    sidebarExpanded.set(true);
    expect(get(sidebarExpanded)).toBe(true);
    expect(get(sidebarCollapsed)).toBe(false);

    sidebarExpanded.update((v) => !v);
    expect(get(sidebarExpanded)).toBe(false);
    expect(get(sidebarCollapsed)).toBe(true);
  });
});
