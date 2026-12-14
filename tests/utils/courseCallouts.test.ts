import { describe, it, expect } from 'vitest';
import { processCourseCallouts } from '../../src/lib/utils/courseCallouts';
import {
	processCourseCallouts as reExportedProcessCourseCallouts,
	renderMarkdown
} from '../../src/lib/utils/markdown.ts';

describe('processCourseCallouts', () => {
	it('returns an empty string for empty input', () => {
		expect(processCourseCallouts('')).toBe('');
	});

	it('leaves plain lines unchanged', () => {
		const input = '# Introduction\n\nThis is a regular paragraph.\nAnother plain line.';
		expect(processCourseCallouts(input)).toBe(input);
	});

	it('wraps French callout keywords in container blocks', () => {
		const input = [
			'**Définition:** Un espace vectoriel est un ensemble muni de deux lois.',
			'Il vérifie huit axiomes.',
			'',
			'**Théorème:** Tout espace vectoriel admet une base.',
			'# Suite du cours',
			'**Exemple:** R^2 est un espace vectoriel.',
			'**Remarque:** Ce résultat utilise le lemme de Zorn.'
		].join('\n');

		const result = processCourseCallouts(input);

		expect(result).toContain(':::: callout-definition\n**Définition:** Un espace vectoriel est un ensemble muni de deux lois.\nIl vérifie huit axiomes.\n::::');
		expect(result).toContain(':::: callout-proposition\n**Théorème:** Tout espace vectoriel admet une base.\n::::\n# Suite du cours');
		expect(result).toContain(':::: callout-example\n**Exemple:** R^2 est un espace vectoriel.\n::::');
		expect(result).toContain(':::: callout-note\n**Remarque:** Ce résultat utilise le lemme de Zorn.\n::::');
	});

	it('wraps emphasis keywords in callout-generic-emphasis containers', () => {
		const input = '**Sommes géométriques:** Pour q != 1, la somme vaut (1 - q^(n+1)) / (1 - q).';
		const result = processCourseCallouts(input);

		expect(result).toBe(
			':::: callout-generic-emphasis\n**Sommes géométriques:** Pour q != 1, la somme vaut (1 - q^(n+1)) / (1 - q).\n::::'
		);
	});

	it('is re-exported from src/lib/utils/markdown.ts for backwards compatibility', () => {
		expect(reExportedProcessCourseCallouts).toBe(processCourseCallouts);
	});
});

describe('renderMarkdown syntax highlighting with highlight.js/lib/core', () => {
	it('highlights registered languages such as javascript and text/plaintext', () => {
		const jsHtml = renderMarkdown('```javascript\nconst x = 42;\n```');
		expect(jsHtml).toContain('data-language="javascript"');
		expect(jsHtml).toContain('class="language-javascript"');
		expect(jsHtml).toContain('hljs-keyword');

		const textHtml = renderMarkdown('```text\nplain output <tag>\n```');
		expect(textHtml).toContain('data-language="text"');
		expect(textHtml).toContain('class="language-text"');
		expect(textHtml).toContain('&lt;tag&gt;');
	});

	it('escapes HTML cleanly for unregistered languages', () => {
		const html = renderMarkdown('```unregisteredlang\n<script>alert("xss")</script>\n```');
		expect(html).toContain('<pre class="hljs"><code>');
		expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
		expect(html).not.toContain('<script>alert');
	});
});
