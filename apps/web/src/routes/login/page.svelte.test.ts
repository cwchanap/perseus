import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import LoginPage from './+page.svelte';
import '../layout.css';
import { getGoogleLoginUrl } from '$lib/services/api';

import { mockPage } from '$lib/testing/app-state-mock.svelte';

vi.mock('$app/state', async () => {
	const { mockPage: page } = await import('$lib/testing/app-state-mock.svelte');
	return { page };
});

vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) =>
		params ? path.replace(/\[(\w+)\]/g, (_, key) => params[key] ?? '') : path
}));

vi.mock('$lib/services/api', () => ({
	getGoogleLoginUrl: vi.fn(() => '/api/auth/google/start?returnTo=%2F')
}));

function setLoginUrl(search = '') {
	mockPage.set({
		url: new URL(`https://perseus.test/login${search}`),
		status: 200,
		error: null,
		params: {},
		route: { id: null }
	});
}

describe('Player Login Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		setLoginUrl();
		vi.mocked(getGoogleLoginUrl).mockReturnValue('/api/auth/google/start?returnTo=%2F');
	});

	it('shows not allowed errors and the Google sign in link', async () => {
		setLoginUrl('?error=not_allowed');

		render(LoginPage);

		await expect.element(page.getByRole('alert')).toBeVisible();
		await expect
			.element(page.getByText('This Google account is not on the player access list.'))
			.toBeVisible();
		await expect
			.element(page.getByRole('link', { name: /sign in with google/i }))
			.toHaveAttribute('href', '/api/auth/google/start?returnTo=%2F');
		expect(getGoogleLoginUrl).toHaveBeenCalledWith('/');
	});

	it('shows access_denied error when user cancels Google sign in', async () => {
		setLoginUrl('?error=access_denied');

		render(LoginPage);

		await expect.element(page.getByRole('alert')).toBeVisible();
		await expect
			.element(page.getByText('Google sign in was cancelled or denied. Try again.'))
			.toBeVisible();
	});

	it('does not show an alert when error is missing', async () => {
		render(LoginPage);

		await expect.poll(() => page.getByRole('alert').query()).toBeNull();
	});

	it('does not show an alert when error is unknown', async () => {
		setLoginUrl('?error=unknown');

		render(LoginPage);

		await expect.poll(() => page.getByRole('alert').query()).toBeNull();
	});

	it('does not show an alert for an inherited object key', async () => {
		setLoginUrl('?error=constructor');

		render(LoginPage);

		await expect.poll(() => page.getByRole('alert').query()).toBeNull();
	});

	it.each([
		['google_error', 'Google sign in failed. Try again.'],
		['session_expired', 'The sign in session expired. Start again.'],
		['server_error', 'The sign in service is unavailable right now.']
	] as const)('shows the %s sign in error', async (code, message) => {
		setLoginUrl(`?error=${code}`);

		render(LoginPage);

		await expect.element(page.getByRole('alert')).toBeVisible();
		await expect.element(page.getByText(message)).toBeVisible();
	});

	it('shows the sign in subtitle', async () => {
		render(LoginPage);

		await expect
			.element(page.getByText('Sign in to keep your progress and compete.'))
			.toBeVisible();
	});

	it('lists the three player benefits', async () => {
		render(LoginPage);

		await expect.element(page.getByRole('list')).toHaveAttribute('role', 'list');
		for (const benefit of ['Best times', 'Leaderboard', 'Uploads']) {
			await expect.element(page.getByText(benefit)).toBeVisible();
		}
	});

	it('links back to the arcade', async () => {
		render(LoginPage);

		await expect
			.element(page.getByRole('link', { name: /back to arcade/i }))
			.toHaveAttribute('href', '/');
	});

	it('gives the back link a touch-friendly target height', async () => {
		render(LoginPage);

		const backLink = await page.getByRole('link', { name: /back to arcade/i }).element();
		expect(backLink.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
	});

	it('clears the alert when the query changes to a normal sign in', async () => {
		setLoginUrl('?error=not_allowed');

		render(LoginPage);

		await expect
			.element(page.getByText('This Google account is not on the player access list.'))
			.toBeVisible();

		setLoginUrl();

		await expect.poll(() => page.getByRole('alert').query()).toBeNull();
	});
});
