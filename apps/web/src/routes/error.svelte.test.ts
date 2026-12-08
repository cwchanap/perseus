import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import ErrorPage from './+error.svelte';
import { goto } from '$app/navigation';

import { mockPage } from '$lib/testing/app-state-mock.svelte';

vi.mock('$app/state', async () => {
	const { mockPage: page } = await import('$lib/testing/app-state-mock.svelte');
	return { page };
});

vi.mock('$app/navigation', () => ({
	goto: vi.fn()
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) =>
		params ? path.replace(/\[(\w+)\]/g, (_, key) => params[key] ?? '') : path
}));

describe('+error.svelte', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockPage.set({ url: { pathname: '/missing' }, status: 404, error: null });
	});

	it('displays the HTTP status code', async () => {
		render(ErrorPage);
		await expect.element(page.getByText('404')).toBeVisible();
	});

	it('shows SECTOR NOT FOUND heading for 404 errors', async () => {
		render(ErrorPage);
		await expect.element(page.getByRole('heading', { name: /SECTOR NOT FOUND/i })).toBeVisible();
	});

	it('shows SYSTEM ERROR heading for non-404 errors', async () => {
		mockPage.set({ url: { pathname: '/error' }, status: 500, error: { status: 500 } });
		render(ErrorPage);
		await expect.element(page.getByRole('heading', { name: /SYSTEM ERROR/i })).toBeVisible();
	});

	it('displays the 500 status code', async () => {
		mockPage.set({ url: { pathname: '/error' }, status: 500, error: null });
		render(ErrorPage);
		await expect.element(page.getByText('500')).toBeVisible();
	});

	it('shows network error message for TypeError', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 500,
			error: { name: 'TypeError', status: 500 }
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('Network error. Please check your connection and try again.'))
			.toBeVisible();
	});

	it('shows session expired message for 401 error', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 401,
			error: { status: 401 }
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('Your session has expired. Please log in again.'))
			.toBeVisible();
	});

	it('shows permission denied message for 403 error', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 403,
			error: { status: 403 }
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('You do not have permission to view this page.'))
			.toBeVisible();
	});

	it('shows file too large message for 413 error', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 413,
			error: { status: 413 }
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('That file is too large. Please try a smaller one.'))
			.toBeVisible();
	});

	it('shows server error message for 503 error', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 503,
			error: { status: 503 }
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('The server encountered an error. Please try again later.'))
			.toBeVisible();
	});

	it('shows generic error message for 400-level errors', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 422,
			error: { status: 422 }
		});
		render(ErrorPage);
		await expect.element(page.getByText('Something went wrong. Please try again.')).toBeVisible();
	});

	it('shows fallback message when error has no recognized fields', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 500,
			error: {}
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('An unexpected error occurred. Please try again.'))
			.toBeVisible();
	});

	it('shows fallback message when error is null', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 500,
			error: null
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('An unexpected error occurred. Please try again.'))
			.toBeVisible();
	});

	it('shows fallback message when error is not an object', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 500,
			error: 'plain failure'
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('An unexpected error occurred. Please try again.'))
			.toBeVisible();
	});

	it('does not disclose raw error details', async () => {
		mockPage.set({
			url: { pathname: '/error' },
			status: 500,
			error: { status: 500, message: 'internal failure at db.ts:42', stack: 'Error: secret' }
		});
		render(ErrorPage);
		await expect
			.element(page.getByText('The server encountered an error. Please try again later.'))
			.toBeVisible();
		expect(page.getByText('internal failure at db.ts:42').query()).toBeNull();
		expect(page.getByText('Error: secret').query()).toBeNull();
	});

	it('renders return to arcade link', async () => {
		render(ErrorPage);
		await expect.element(page.getByRole('link', { name: /RETURN TO ARCADE/i })).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: /RETURN TO ARCADE/i }))
			.toHaveAttribute('href', '/');
	});

	it('does not show the go-back control when the referrer cannot be parsed', async () => {
		const referrerSpy = vi.spyOn(document, 'referrer', 'get').mockReturnValue('http://[');
		try {
			render(ErrorPage);
			await expect.element(page.getByRole('link', { name: /RETURN TO ARCADE/i })).toBeVisible();
			await expect.poll(() => page.getByRole('button', { name: /GO BACK/i }).query()).toBeNull();
		} finally {
			referrerSpy.mockRestore();
		}
	});

	it('does not show the go-back control without browser history', async () => {
		const referrerSpy = vi
			.spyOn(document, 'referrer', 'get')
			.mockReturnValue(`${window.location.origin}/previous`);
		const lengthSpy = vi.spyOn(window.history, 'length', 'get').mockReturnValue(1);
		try {
			render(ErrorPage);
			await expect.element(page.getByRole('link', { name: /RETURN TO ARCADE/i })).toBeVisible();
			await expect.poll(() => page.getByRole('button', { name: /GO BACK/i }).query()).toBeNull();
		} finally {
			referrerSpy.mockRestore();
			lengthSpy.mockRestore();
		}
	});

	it('does not show the go-back control for a cross-origin referrer', async () => {
		const referrerSpy = vi
			.spyOn(document, 'referrer', 'get')
			.mockReturnValue('https://evil.example/previous');
		const lengthSpy = vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
		try {
			render(ErrorPage);
			await expect.element(page.getByRole('link', { name: /RETURN TO ARCADE/i })).toBeVisible();
			await expect.poll(() => page.getByRole('button', { name: /GO BACK/i }).query()).toBeNull();
		} finally {
			referrerSpy.mockRestore();
			lengthSpy.mockRestore();
		}
	});

	it('uses browser history when the referrer is a safe previous page', async () => {
		const referrerSpy = vi
			.spyOn(document, 'referrer', 'get')
			.mockReturnValue(`${window.location.origin}/previous`);
		const lengthSpy = vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
		const backSpy = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
		try {
			render(ErrorPage);
			const goBack = page.getByRole('button', { name: /GO BACK/i });
			await expect.element(goBack).toHaveAttribute('type', 'button');
			await goBack.click();
			expect(backSpy).toHaveBeenCalledOnce();
			expect(goto).not.toHaveBeenCalled();
		} finally {
			referrerSpy.mockRestore();
			lengthSpy.mockRestore();
			backSpy.mockRestore();
		}
	});

	it('falls back to the gallery when a visible go-back control is no longer safe', async () => {
		let referrer = `${window.location.origin}/previous`;
		const referrerSpy = vi.spyOn(document, 'referrer', 'get').mockImplementation(() => referrer);
		const lengthSpy = vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
		try {
			render(ErrorPage);
			await expect.element(page.getByRole('button', { name: /GO BACK/i })).toBeVisible();
			referrer = '';
			await page.getByRole('button', { name: /GO BACK/i }).click();
			expect(goto).toHaveBeenCalledWith('/');
		} finally {
			referrerSpy.mockRestore();
			lengthSpy.mockRestore();
		}
	});
});
