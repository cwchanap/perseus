import { expect, test, type Page } from '@playwright/test';

const anonymousSession = { authenticated: false, user: null };

const emptyFamilyList = {
	families: [],
	total: 0,
	offset: 0,
	limit: 20
};

function collectErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
	page.on('console', (message) => {
		if (message.type() !== 'error') return;
		const url = message.location().url;
		// The static preview may answer the missing document with HTTP 404 while
		// still serving the app shell; only that one request diagnostic is expected.
		if (
			message.text() ===
				'Failed to load resource: the server responded with a status of 404 (Not Found)' &&
			url.endsWith('/nonexistent-hpa-1344')
		) {
			return;
		}
		errors.push(`console: ${message.text()} @ ${url}`);
	});
	return errors;
}

async function mockAnonymousApp(page: Page) {
	await page.route('**/api/auth/session', (route) => route.fulfill({ json: anonymousSession }));
	await page.route(/\/api\/puzzle-families(?:\?.*)?$/, (route) =>
		route.fulfill({ json: emptyFamilyList })
	);
}

test.describe('sign-in and missing-route recovery @smoke', () => {
	test('direct missing route renders 404 and returns to the gallery', async ({ page }) => {
		const errors = collectErrors(page);
		await mockAnonymousApp(page);

		await page.goto('/nonexistent-hpa-1344');

		await expect(page.getByText('404', { exact: true })).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Sector not found' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Go back' })).toHaveCount(0);

		await page.getByRole('link', { name: 'Return to arcade' }).click();

		await expect(page).toHaveURL('/');
		await expect(page.getByTestId('empty-state')).toBeVisible();
		expect(errors).toEqual([]);
	});

	test('same-origin navigation shows Go back and recovers the previous page', async ({ page }) => {
		const errors = collectErrors(page);
		await mockAnonymousApp(page);

		await page.goto('/login');
		await expect(page.getByRole('heading', { name: 'Player sign in' })).toBeVisible();

		await page.evaluate(() => window.location.assign('/nonexistent-hpa-1344'));

		await expect(page).toHaveURL('/nonexistent-hpa-1344');
		await expect(page.getByRole('heading', { name: 'Sector not found' })).toBeVisible();
		expect(await page.evaluate(() => window.history.length)).toBeGreaterThan(1);
		expect(await page.evaluate(() => document.referrer)).toBe(new URL('/login', page.url()).href);

		const goBack = page.getByRole('button', { name: 'Go back' });
		await expect(goBack).toBeVisible();
		await goBack.click();

		await expect(page).toHaveURL('/login');
		await expect(page.getByRole('heading', { name: 'Player sign in' })).toBeVisible();
		expect(errors).toEqual([]);
	});
});
