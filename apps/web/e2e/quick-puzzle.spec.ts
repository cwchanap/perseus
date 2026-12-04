import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(__dirname, 'fixtures', 'test-image.jpg');

test.describe('Quick puzzle', () => {
	test.beforeEach(async ({ page }) => {
		// Pristine localStorage per test. Visiting any same-origin page first lets
		// us call clear() before the route under test runs.
		await page.goto('/');
		await page.evaluate(() => localStorage.clear());
	});

	test('upload → redirect → play → list → delete → 404 @smoke', async ({ page }) => {
		await page.goto('/quick');

		// 1. Empty state on first visit
		await expect(page.getByTestId('quick-list-empty')).toBeVisible();
		await expect(page.getByTestId('quick-count-chip')).toHaveText('0/5');

		// 2. Upload + submit
		await page.getByTestId('quick-uploader-file').setInputFiles(FIXTURE);
		// The picker renders the preview only after it decodes the image (async).
		const preview = page.getByAltText('Preview');
		await expect(preview).toBeVisible();
		await expect
			.poll(() => preview.evaluate((el) => (el as HTMLImageElement).naturalWidth))
			.toBeGreaterThan(0);
		await expect(page.getByTestId('quick-uploader-name')).toHaveValue('test-image');
		await page.getByTestId('quick-uploader-pieces').selectOption('4');
		await page.getByTestId('quick-uploader-submit').click();

		// 3. Redirect to play page
		await page.waitForURL(/\/puzzle\/q-/, { timeout: 10_000 });
		const url = page.url();
		const id = url.match(/\/puzzle\/(q-[\w-]+)/)![1];
		// Fresh puzzle routes intentionally require Mission Setup by default;
		// relaxed mode also remains active across reloads without a timed resume dialog.
		const missionSetup = page.getByRole('dialog', { name: 'Mission Setup' });
		await expect(missionSetup).toBeVisible();
		await missionSetup.getByLabel('Relaxed').check();
		await missionSetup.getByRole('button', { name: 'Start Mission' }).click();
		await expect(missionSetup).not.toBeVisible();
		await expect(page.getByTestId('puzzle-board')).toBeVisible();

		// Inventory has 4 pieces
		const inventoryPieces = page.getByTestId('puzzle-piece');
		await expect(inventoryPieces).toHaveCount(4);

		// 4. Reload still works (pieces re-render)
		await page.reload();
		await expect(page.getByTestId('puzzle-board')).toBeVisible();
		await expect(page.getByTestId('puzzle-piece')).toHaveCount(4);

		// 5. Back to /quick: list shows the puzzle, no mobile overflow
		await page.goto('/quick');
		await expect(page.getByTestId('quick-count-chip')).toHaveText('1/5');
		const link = page.getByTestId(`quick-list-link-${id}`);
		await expect(link).toBeVisible();
		const play = link.getByText('Play');
		await expect(play).toBeVisible();
		const del = page.getByTestId(`quick-list-delete-${id}`);
		await expect(del).toBeVisible();

		const { scrollWidth, innerWidth } = await page.evaluate(() => ({
			scrollWidth: document.documentElement.scrollWidth,
			innerWidth: window.innerWidth
		}));
		expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
		for (const locator of [play, del]) {
			const box = await locator.boundingBox();
			expect(box).not.toBeNull();
			expect(box!.x).toBeGreaterThanOrEqual(0);
			expect(box!.x + box!.width).toBeLessThanOrEqual(innerWidth);
		}

		// 6. Real Play navigation back into the puzzle. Relaxed mode persists, so
		// either the Mission Setup dialog or the board may greet us — accept both.
		await link.click();
		await page.waitForURL(/\/puzzle\/q-/, { timeout: 10_000 });
		await expect(missionSetup.or(page.getByTestId('puzzle-board'))).toBeVisible();
		if (await missionSetup.isVisible()) {
			await missionSetup.getByLabel('Relaxed').check();
			await missionSetup.getByRole('button', { name: 'Start Mission' }).click();
			await expect(missionSetup).not.toBeVisible();
		}
		await expect(page.getByTestId('puzzle-board')).toBeVisible();

		// 7. Delete it
		await page.goto('/quick');
		await del.click();
		await expect(page.getByTestId(`quick-list-row-${id}`)).toHaveCount(0);
		await expect(page.getByTestId('quick-list-empty')).toBeVisible();
		await expect(page.getByTestId('quick-count-chip')).toHaveText('0/5');

		// 8. Navigating back to /puzzle/<id> shows error UI
		await page.goto(`/puzzle/${id}`);
		await expect(
			page.getByText(/Mission no longer available|Failed to load mission/i)
		).toBeVisible();
	});
});
