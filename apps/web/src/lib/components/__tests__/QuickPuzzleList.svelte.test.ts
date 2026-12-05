import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import QuickPuzzleList from '../QuickPuzzleList.svelte';
// Isolated component renders do not load the route's layout.css, so the
// Tailwind utilities (thumbnail sizing, truncation) need it imported here.
import '../../../routes/layout.css';
import {
	QUICK_PUZZLE_MAX_COUNT,
	QUICK_PUZZLE_RETENTION_DAYS,
	type StoredQuickPuzzle
} from '$lib/services/quickPuzzle/types';

function makeStored(overrides: Partial<StoredQuickPuzzle> = {}): StoredQuickPuzzle {
	return {
		id: 'q-a',
		name: 'Test',
		pieceCount: 24,
		gridRows: 4,
		gridCols: 6,
		imageWidth: 100,
		imageHeight: 100,
		imageDataUrl: 'data:image/jpeg;base64,/9j/AAAA',
		pieces: [],
		createdAt: Date.now(),
		schemaVersion: 1,
		...overrides
	};
}

describe('QuickPuzzleList', () => {
	it('renders empty state when list is empty', async () => {
		render(QuickPuzzleList, { puzzles: [], onDelete: vi.fn() });
		const empty = await page.getByTestId('quick-list-empty').element();
		expect(empty).toBeInTheDocument();
		await expect.element(page.getByText('No quick puzzles yet')).toBeVisible();
		expect(empty.textContent).toContain(
			`Stays on your device for ${QUICK_PUZZLE_RETENTION_DAYS} days, max ${QUICK_PUZZLE_MAX_COUNT}.`
		);
	});

	it('renders one row per puzzle with name and piece count', async () => {
		render(QuickPuzzleList, {
			puzzles: [
				makeStored({ id: 'q-a', name: 'Beach' }),
				makeStored({ id: 'q-b', name: 'Forest', pieceCount: 48 })
			],
			onDelete: vi.fn()
		});
		await expect.element(page.getByText('Beach')).toBeInTheDocument();
		await expect.element(page.getByText('Forest')).toBeInTheDocument();
		await expect.element(page.getByText(/24 pieces/)).toBeInTheDocument();
		await expect.element(page.getByText(/48 pieces/)).toBeInTheDocument();
		await expect.element(page.getByTestId('quick-list-link-q-a').getByText('Play')).toBeVisible();
		await expect.element(page.getByTestId('quick-list-link-q-b').getByText('Play')).toBeVisible();
		await expect.element(page.getByRole('link', { name: /Beach/ })).toBeInTheDocument();
		await expect.element(page.getByRole('link', { name: /Forest/ })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Delete Beach' })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Delete Forest' })).toBeInTheDocument();
	});

	it('keeps the piece count and age in the play link accessible name', async () => {
		render(QuickPuzzleList, {
			puzzles: [makeStored({ id: 'q-a', name: 'Beach', createdAt: Date.now() - 2 * 86_400_000 })],
			onDelete: vi.fn()
		});

		await expect
			.element(page.getByRole('link', { name: /Beach[\s\S]*24 pieces[\s\S]*ago[\s\S]*Play/ }))
			.toBeInTheDocument();
	});

	it('uses imageDataUrl for the thumbnail', async () => {
		render(QuickPuzzleList, {
			puzzles: [makeStored({ imageDataUrl: 'data:image/jpeg;base64,XYZ' })],
			onDelete: vi.fn()
		});
		const thumbnail = await page.getByTestId('quick-list-thumb-q-a').element();
		expect((thumbnail as HTMLImageElement).src).toContain('data:image/jpeg;base64,XYZ');
		const rect = (thumbnail as HTMLElement).getBoundingClientRect();
		expect(rect.width).toBe(54);
		expect(rect.height).toBe(54);
	});

	it('calls onDelete when the delete button is clicked', async () => {
		const onDelete = vi.fn();
		render(QuickPuzzleList, { puzzles: [makeStored({ id: 'q-x' })], onDelete });
		await page.getByTestId('quick-list-delete-q-x').click();
		expect(onDelete).toHaveBeenCalledWith('q-x');
	});

	it('gives row controls pointer and keyboard focus styling', async () => {
		render(QuickPuzzleList, { puzzles: [makeStored({ id: 'q-a' })], onDelete: vi.fn() });
		const link = (await page.getByTestId('quick-list-link-q-a').element()) as HTMLAnchorElement;
		const deleteButton = (await page
			.getByTestId('quick-list-delete-q-a')
			.element()) as HTMLButtonElement;
		expect(getComputedStyle(deleteButton).cursor).toBe('pointer');

		await userEvent.tab();
		expect(document.activeElement).toBe(link);
		expect(link.matches(':focus-visible')).toBe(true);
		expect(getComputedStyle(link).outlineStyle).toBe('solid');
		expect(getComputedStyle(link).outlineWidth).toBe('2px');

		await userEvent.tab();
		expect(document.activeElement).toBe(deleteButton);
		expect(deleteButton.matches(':focus-visible')).toBe(true);
		expect(getComputedStyle(deleteButton).outlineStyle).toBe('solid');
		expect(getComputedStyle(deleteButton).outlineWidth).toBe('2px');
	});

	it('row has a link to /puzzle/<id>', async () => {
		render(QuickPuzzleList, { puzzles: [makeStored({ id: 'q-link' })], onDelete: vi.fn() });
		const link = await page.getByTestId('quick-list-link-q-link').element();
		expect((link as HTMLAnchorElement).getAttribute('href')).toContain('/puzzle/q-link');
		expect(link.querySelector('button, a, input, select, textarea')).toBeNull();
		await expect.element(page.getByRole('link', { name: /Test[\s\S]*Play$/ })).toBeInTheDocument();
	});

	it('truncates a long name at 390px and keeps Play and Delete fully on-screen', async () => {
		const originalWidth = window.innerWidth;
		const originalHeight = window.innerHeight;
		try {
			await page.viewport(390, 844);
			render(QuickPuzzleList, {
				puzzles: [makeStored({ id: 'q-long', name: 'x'.repeat(120) })],
				onDelete: vi.fn()
			});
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
		} finally {
			await page.viewport(originalWidth, originalHeight);
		}
	});
});
