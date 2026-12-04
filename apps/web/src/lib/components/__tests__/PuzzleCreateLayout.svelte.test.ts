import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { createRawSnippet } from 'svelte';
import PuzzleCreateLayout from '../PuzzleCreateLayout.svelte';

function slotSnippet(testId: string) {
	return createRawSnippet(() => ({
		render: () => `<p data-testid="${testId}">${testId}</p>`,
		setup: () => {}
	}));
}

describe('PuzzleCreateLayout', () => {
	it('renders the image snippet before the fields snippet in DOM order', async () => {
		render(PuzzleCreateLayout, {
			image: slotSnippet('layout-image'),
			fields: slotSnippet('layout-fields')
		});

		const image = (await page.getByTestId('layout-image').element()) as HTMLElement;
		const fields = (await page.getByTestId('layout-fields').element()) as HTMLElement;
		expect(image.compareDocumentPosition(fields) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('renders no form and carries the arcade-panel class on the fields wrapper', async () => {
		render(PuzzleCreateLayout, {
			image: slotSnippet('layout-image'),
			fields: slotSnippet('layout-fields')
		});

		expect(document.querySelector('form')).toBeNull();
		const fields = (await page.getByTestId('layout-fields').element()) as HTMLElement;
		expect(fields.parentElement?.classList.contains('arcade-panel')).toBe(true);
	});
});
