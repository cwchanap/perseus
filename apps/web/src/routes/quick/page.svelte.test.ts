import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
// Isolated page renders do not load the route's layout.css, so the Tailwind
// utilities (grid wrapper, truncation, thumbnail sizing) need it imported here.
import '../layout.css';
import { QUICK_PUZZLE_MAX_COUNT, type StoredQuickPuzzle } from '$lib/services/quickPuzzle/types';
import QuickPage from './+page.svelte';

const longName = 'x'.repeat(120);

function makeStored(): StoredQuickPuzzle {
	return {
		id: 'q-long',
		name: longName,
		pieceCount: 24,
		gridRows: 4,
		gridCols: 6,
		imageWidth: 100,
		imageHeight: 100,
		imageDataUrl: 'data:image/jpeg;base64,/9j/AAAA',
		pieces: [],
		createdAt: Date.now(),
		schemaVersion: 1
	};
}

vi.mock('$lib/services/quickPuzzle', () => ({
	createQuick: vi.fn(),
	listQuick: vi.fn(() => [makeStored()]),
	removeQuick: vi.fn()
}));

describe('Quick Page', () => {
	it('constrains grid items at 390px: long name truncates, controls stay on-screen, chip counts', async () => {
		const originalWidth = window.innerWidth;
		const originalHeight = window.innerHeight;
		try {
			await page.viewport(390, 844);
			render(QuickPage);
			const link = await page.getByTestId('quick-list-link-q-long').element();
			const nameEl = link.querySelector('.truncate') as HTMLElement;
			expect(nameEl.scrollWidth).toBeGreaterThan(nameEl.clientWidth);
			const play = link.querySelector('span[aria-hidden="true"]') as HTMLElement;
			const playRect = play.getBoundingClientRect();
			expect(playRect.right).toBeLessThanOrEqual(390);
			expect(playRect.left).toBeGreaterThanOrEqual(0);
			const del = await page.getByTestId('quick-list-delete-q-long').element();
			const delRect = del.getBoundingClientRect();
			expect(delRect.right).toBeLessThanOrEqual(390);
			expect(delRect.left).toBeGreaterThanOrEqual(0);
			const chip = await page.getByTestId('quick-count-chip').element();
			expect(chip.textContent).toBe(`1 / ${QUICK_PUZZLE_MAX_COUNT}`);
			expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
			await expect
				.element(page.getByRole('link', { name: `Play ${longName}` }))
				.toBeInTheDocument();
		} finally {
			await page.viewport(originalWidth, originalHeight);
		}
	});
});
