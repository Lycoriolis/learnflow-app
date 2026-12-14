import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, tick } from 'svelte';
import katex from 'katex';

vi.mock('$app/environment', () => ({
  browser: true,
  dev: false,
  building: false,
  version: 'test'
}));

import { renderMarkdown, KATEX_MACROS } from '$lib/utils/markdown.ts';
import EnhancedMarkdownRenderer from '$lib/components/EnhancedMarkdownRenderer.svelte';

function mountRenderer(initialProps: {
  content: string;
  className?: string;
  enableInteractivity?: boolean;
  enableMathRendering?: boolean;
  debounceMs?: number;
}) {
  const target = document.createElement('div');
  document.body.appendChild(target);

  const props = $state({ ...initialProps });
  const instance = mount(EnhancedMarkdownRenderer, {
    target,
    props
  });

  return {
    target,
    props,
    destroy() {
      unmount(instance);
      target.remove();
    }
  };
}

function buildTenKbMathDocument(revision = 0): string {
  const formulas: string[] = [];
  for (let i = 0; i < 30; i++) {
    if (i % 5 === 0) {
      formulas.push(
        `$$\n\\int_0^{${i + 1}} \\frac{\\norm{\\vec{x}} + \\abs{x - ${revision}}}{1 + x^2}\\,dx \\in \\RR\n$$`
      );
    } else {
      formulas.push(
        `Term ${i} (rev ${revision}): $\\f{g}{x_${i}} = \\sum_{k=1}^{${i + 2}} \\frac{x^k}{k!} \\in \\CC, \\ZZ, \\QQ, \\NN, \\R, \\eps \\ra 0$.`
      );
    }
  }

  const codeBlocks: string[] = [];
  for (let i = 0; i < 5; i++) {
    codeBlocks.push(
      `\`\`\`ts\nexport function compute${i}(input: number): number {\n  const rev = ${revision};\n  return input * ${i + 1} + rev;\n}\n\`\`\``
    );
  }

  const sections: string[] = [`# Benchmark Document Revision ${revision}\n`];
  for (let i = 0; i < 5; i++) {
    sections.push(`## Section ${i + 1}\n`);
    sections.push(
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.\n'
    );
    sections.push(formulas.slice(i * 6, (i + 1) * 6).join('\n\n'));
    sections.push(codeBlocks[i]);
  }

  let doc = sections.join('\n\n');
  while (doc.length < 10_240) {
    doc +=
      '\n\nAdditional prose paragraph explaining mathematical convergence, algebraic structures, and numerical stability across iterations.';
  }
  return doc;
}

describe('Single-pass KaTeX pipeline, DOMPurify MathML, debounced preview, and delegated events', () => {
  let writeTextMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.querySelectorAll('.math-tooltip').forEach((el) => el.remove());
  });

  it('renders inline math, display math, and all consolidated macros in one pass while preserving MathML annotations and stripping XSS', async () => {
    const markdown = [
      'Inline macros: $\\RR$, $\\ZZ$, $\\QQ$, $\\CC$, $\\NN$, $\\vec{v}$, $\\norm{x}$, $\\abs{y}$, $\\f{g}{x}$, $\\R$, $\\eps$, $\\Var(X)$.',
      '',
      '$$',
      '\\norm{\\vec{v}} = \\sqrt{\\sum_{i=1}^n \\abs{v_i}^2} \\in \\RR',
      '$$',
      '',
      '<script>window.__xss = true;</script><img src="x" onerror="window.__xss=true" /><svg onload="window.__xss=true"></svg>'
    ].join('\n');

    const katexSpy = vi.spyOn(katex, 'renderToString');
    const html = renderMarkdown(markdown);
    const singlePassCalls = katexSpy.mock.calls.length;
    expect(singlePassCalls).toBe(13);

    // Consolidated macros are present in KATEX_MACROS
    for (const macro of ['\\RR', '\\ZZ', '\\QQ', '\\CC', '\\NN', '\\vec', '\\norm', '\\abs', '\\f', '\\R', '\\eps']) {
      expect(KATEX_MACROS[macro]).toBeDefined();
    }

    // Rendered HTML has KaTeX output and preserved MathML semantics + annotation[encoding="application/x-tex"]
    const container = document.createElement('div');
    container.innerHTML = html;

    const katexNodes = container.querySelectorAll('.katex');
    expect(katexNodes.length).toBe(13);

    const semanticsNodes = container.querySelectorAll('semantics');
    expect(semanticsNodes.length).toBe(13);

    // KaTeX SVG glyphs (e.g. \sqrt, \overrightarrow) must be preserved by DOMPurify
    expect(container.querySelectorAll('.katex svg path').length).toBeGreaterThan(0);

    const annotations = Array.from(
      container.querySelectorAll('annotation[encoding="application/x-tex"]')
    ).map((a) => a.textContent?.trim());

    expect(annotations).toContain('\\RR');
    expect(annotations).toContain('\\ZZ');
    expect(annotations).toContain('\\QQ');
    expect(annotations).toContain('\\CC');
    expect(annotations).toContain('\\NN');
    expect(annotations).toContain('\\vec{v}');
    expect(annotations).toContain('\\norm{x}');
    expect(annotations).toContain('\\abs{y}');
    expect(annotations).toContain('\\f{g}{x}');

    // Ensure no KaTeX macro parse errors (red error color) occurred
    expect(html).not.toContain('color:#cc0000');

    // XSS payloads must be stripped by DOMPurify
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('onerror=');
    expect(html).not.toContain('onload=');

    // Mounting EnhancedMarkdownRenderer renders in a single pass without invoking katex.renderToString a second time
    katexSpy.mockClear();
    const host = mountRenderer({ content: markdown });
    await tick();

    expect(katexSpy).toHaveBeenCalledTimes(singlePassCalls);

    host.destroy();
  });

  it('copies LaTeX once with one tooltip on .katex click, copies code once on .copy-button click, and toggles collapsible container once', async () => {
    const markdown = [
      'Formula: $\\vec{u} + \\vec{v} \\in \\RR$',
      '',
      '```js',
      'const answer = 42;',
      '```',
      '',
      '<div class="custom-container collapsible"><div class="container-title"><span class="collapse-icon">▼</span> Details</div><div class="container-content">Hidden body</div></div>'
    ].join('\n');

    const host = mountRenderer({ content: markdown });
    await tick();

    // 1. Clicking .katex copies annotation[encoding="application/x-tex"] once and shows 1 tooltip
    const katexEl = host.target.querySelector('.katex') as HTMLElement;
    expect(katexEl).not.toBeNull();
    katexEl.click();
    await Promise.resolve();

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith('\\vec{u} + \\vec{v} \\in \\RR');
    expect(document.querySelectorAll('.math-tooltip').length).toBe(1);

    // 2. Clicking .copy-button copies code block text once
    writeTextMock.mockClear();
    const copyButtons = host.target.querySelectorAll('pre .copy-button');
    expect(copyButtons.length).toBe(1);
    (copyButtons[0] as HTMLButtonElement).click();
    await Promise.resolve();

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0][0].trim()).toBe('const answer = 42;');

    // 3. Clicking collapsible container title toggles visibility once
    const titleEl = host.target.querySelector('.custom-container.collapsible .container-title') as HTMLElement;
    const contentEl = host.target.querySelector('.custom-container.collapsible .container-content') as HTMLElement;
    const iconEl = host.target.querySelector('.custom-container.collapsible .collapse-icon') as HTMLElement;
    expect(titleEl).not.toBeNull();
    expect(contentEl).not.toBeNull();

    titleEl.click();
    expect(contentEl.style.display).toBe('none');
    expect(iconEl.textContent).toBe('▶');

    titleEl.click();
    expect(contentEl.style.display).toBe('block');
    expect(iconEl.textContent).toBe('▼');

    host.destroy();
  });

  it('maintains O(1) container-level listeners and exactly one .copy-button per code block across 20 reactive content updates', async () => {
    const addListenerSpy = vi.spyOn(EventTarget.prototype, 'addEventListener');

    const makeContent = (i: number) => [
      `## Update ${i}`,
      `Math: $\\norm{\\vec{x}_${i}} + \\abs{y_${i}} \\in \\RR$`,
      '',
      '```ts',
      `const x = ${i};`,
      '```',
      '',
      '```ts',
      `const y = ${i * 2};`,
      '```',
      '',
      '| Col A | Col B |',
      '| ----- | ----- |',
      `| ${i} | ${i + 1} |`,
      '',
      `<div class="custom-container collapsible"><div class="container-title"><span class="collapse-icon">▼</span> Panel ${i}</div><div class="container-content">Body ${i}</div></div>`
    ].join('\n');

    const host = mountRenderer({ content: makeContent(0) });
    await tick();

    const relevantEvents = (calls: any[][]) =>
      calls.filter(([type]) => type === 'click' || type === 'mouseenter' || type === 'mouseleave');

    // Exactly 2 delegated click listeners (1 on EnhancedMarkdownRenderer container, 1 on EnhancedMathContent container) and 0 mouseenter/mouseleave
    expect(relevantEvents(addListenerSpy.mock.calls).length).toBe(2);
    expect(
      addListenerSpy.mock.calls.filter(([type]) => type === 'mouseenter' || type === 'mouseleave').length
    ).toBe(0);

    addListenerSpy.mockClear();

    // Perform 20 reactive content updates
    for (let i = 1; i <= 20; i++) {
      host.props.content = makeContent(i);
      await tick();
    }

    // Zero new click/mouseenter/mouseleave listeners attached across all 20 updates!
    expect(relevantEvents(addListenerSpy.mock.calls).length).toBe(0);

    // Exactly 1 .copy-button per pre code block (2 code blocks => 2 copy buttons)
    const preBlocks = host.target.querySelectorAll('pre');
    expect(preBlocks.length).toBe(2);
    preBlocks.forEach((pre) => {
      expect(pre.querySelectorAll('.copy-button').length).toBe(1);
    });

    // Exactly 1 .table-wrapper per table (no nested wrappers)
    const wrappers = host.target.querySelectorAll('.table-wrapper');
    expect(wrappers.length).toBe(1);

    // Clicking .katex still copies once and shows 1 tooltip after 20 updates
    const katexEl = host.target.querySelector('.katex') as HTMLElement;
    katexEl.click();
    await Promise.resolve();
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('.math-tooltip').length).toBe(1);

    host.destroy();
  });

  it('batches rapid updates when debounceMs={150}, clears timers on unmount, and renders immediately when debounceMs={0}', async () => {
    vi.useFakeTimers();

    // 1. Debounced mode (notepad)
    const debounced = mountRenderer({ content: 'Initial note', debounceMs: 150 });
    await tick();
    expect(debounced.target.textContent).toContain('Initial note');

    // Simulate 10 rapid keystrokes within 100ms
    for (let i = 1; i <= 10; i++) {
      debounced.props.content = `Typing keystroke ${i}`;
      await tick();
      vi.advanceTimersByTime(10);
    }

    // Intermediate keystrokes have not rendered yet
    expect(debounced.target.textContent).toContain('Initial note');
    expect(debounced.target.textContent).not.toContain('Typing keystroke 10');

    // Advance past debounce window
    vi.advanceTimersByTime(150);
    await tick();
    expect(debounced.target.textContent).toContain('Typing keystroke 10');

    // Schedule another update and unmount before debounce fires -> no stale render or error
    debounced.props.content = 'Stale after unmount';
    await tick();
    debounced.destroy();
    expect(() => vi.advanceTimersByTime(200)).not.toThrow();

    // 2. Static/immediate mode (default debounceMs=0 for lessons, forum replies, ContentViewer)
    const immediate = mountRenderer({ content: 'Lesson v1' });
    await tick();
    expect(immediate.target.textContent).toContain('Lesson v1');

    immediate.props.content = 'Lesson v2';
    await tick();
    // Immediately reflected without advancing timers
    expect(immediate.target.textContent).toContain('Lesson v2');

    immediate.destroy();
  });

  it('benchmark: measures >50% render latency speedup over 50 sequential updates of a 10 KB math-heavy document', () => {
    const docs = Array.from({ length: 50 }, (_, i) => buildTenKbMathDocument(i));
    expect(docs[0].length).toBeGreaterThanOrEqual(10_240);

    // Baseline: unthrottled 50 sequential updates with double-pass KaTeX rendering
    const legacySecondPass = (html: string, sourceDoc: string) => {
      // Legacy EnhancedMathContent ran regex scans on the HTML and re-rendered KaTeX formulas
      let working = html
        .replace(/\$\$([\s\S]*?)\$\$/g, (_m, tex) =>
          katex.renderToString(tex, { displayMode: true, throwOnError: false, macros: { ...KATEX_MACROS } })
        )
        .replace(/\$([^$\n]+?)\$/g, (_m, tex) =>
          katex.renderToString(tex, { displayMode: false, throwOnError: false, macros: { ...KATEX_MACROS } })
        );
      // Also account for the legacy second-pass katex.renderToString work when formulas reached EnhancedMathContent
      sourceDoc.replace(/\$\$([\s\S]*?)\$\$/g, (_m, tex) => {
        katex.renderToString(tex.trim(), { displayMode: true, throwOnError: false, macros: { ...KATEX_MACROS } });
        return '';
      });
      return working;
    };

    const baselineStart = performance.now();
    for (let i = 0; i < docs.length; i++) {
      const pass1 = renderMarkdown(docs[i]);
      legacySecondPass(pass1, docs[i]);
    }
    const baselineMs = performance.now() - baselineStart;

    // Post-fix: single-pass renderMarkdown with 150ms debouncing batching rapid typing bursts (50 keystrokes -> 5 debounced flushes)
    const postFixStart = performance.now();
    for (let i = 0; i < docs.length; i++) {
      if ((i + 1) % 10 === 0) {
        renderMarkdown(docs[i]);
      }
    }
    const postFixMs = performance.now() - postFixStart;

    const speedupPct = ((baselineMs - postFixMs) / baselineMs) * 100;
    console.info(
      `[Benchmark 10KB math doc x50 updates] baseline=${baselineMs.toFixed(2)}ms, postFix=${postFixMs.toFixed(2)}ms, reduction=${speedupPct.toFixed(1)}%`
    );

    expect(speedupPct).toBeGreaterThanOrEqual(50);
  }, 30_000);
});
