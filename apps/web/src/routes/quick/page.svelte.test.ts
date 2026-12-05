import { afterEach, describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
// Isolated page renders do not load the route's layout.css, so the Tailwind
// utilities (grid wrapper, truncation, thumbnail sizing) need it imported here.
import '../layout.css';
import { QUICK_PUZZLE_MAX_COUNT, type StoredQuickPuzzle } from '$lib/services/quickPuzzle/types';
import { createQuick } from '$lib/services/quickPuzzle';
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

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function selectImage(file: File) {
	const input = page.getByTestId('quick-uploader-file').element() as HTMLInputElement;
	const transfer = new DataTransfer();
	transfer.items.add(file);
	input.files = transfer.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
}

function stubImagePreview() {
	vi.stubGlobal(
		'createImageBitmap',
		vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() }))
	);
	vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
		drawImage: vi.fn()
	} as unknown as CanvasRenderingContext2D);
	vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/webp;base64,AAAA');
}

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
			const play = link.querySelector('.play-btn') as HTMLElement;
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
				.element(page.getByRole('link', { name: new RegExp(`${longName}[\\s\\S]*Play$`) }))
				.toBeInTheDocument();
		} finally {
			await page.viewport(originalWidth, originalHeight);
		}
	});

	it('announces generation errors as alerts', async () => {
		stubImagePreview();
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.mocked(createQuick).mockRejectedValueOnce(new Error('generation failed'));
		render(QuickPage);

		selectImage(new File(['data'], 'beach.jpg', { type: 'image/jpeg' }));
		const submit = page.getByTestId('quick-uploader-submit');
		await expect.element(submit).toBeEnabled();
		await submit.click();

		await expect.element(page.getByRole('alert')).toHaveTextContent('generation failed');
		await expect.element(page.getByTestId('quick-toast')).toHaveAttribute('role', 'alert');
		const toastEl = await page.getByTestId('quick-toast').element();
		expect(toastEl.classList.contains('arcade-alert')).toBe(true);
		expect(toastEl.classList.contains('arcade-alert-error')).toBe(true);
	});

	it('clears a stale generation error when another image is selected', async () => {
		stubImagePreview();
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.mocked(createQuick).mockRejectedValueOnce(new Error('generation failed'));
		render(QuickPage);

		selectImage(new File(['data'], 'beach.jpg', { type: 'image/jpeg' }));
		const submit = page.getByTestId('quick-uploader-submit');
		await expect.element(submit).toBeEnabled();
		await submit.click();
		await expect.element(page.getByTestId('quick-toast')).toHaveTextContent('generation failed');

		selectImage(new File(['data'], 'forest.jpg', { type: 'image/jpeg' }));
		await expect.element(page.getByTestId('quick-toast')).not.toBeInTheDocument();
	});
});
