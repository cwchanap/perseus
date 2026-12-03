import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import BookmarksPage from './+page.svelte';
import * as pageConfig from './+page';
import type { PuzzleFamilySummary } from '@perseus/types';

vi.mock('$lib/services/api', () => ({
	getFamilyThumbnailUrl: vi.fn((id: string) => `/api/puzzle-families/${id}/thumbnail`)
}));

const statsSpies = vi.hoisted(() => ({
	getBestTime: vi.fn<() => number | null>(),
	getStats: vi.fn<(puzzleId: string) => { totalCompletions: number } | null>()
}));

const mockStatsRevision = vi.hoisted(() => {
	const subscribers = new Set<(value: number) => void>();
	let value = 0;

	return {
		subscribe(fn: (value: number) => void) {
			fn(value);
			subscribers.add(fn);
			return () => {
				subscribers.delete(fn);
			};
		},
		set(nextValue: number) {
			value = nextValue;
			subscribers.forEach((fn) => fn(value));
		}
	};
});

vi.mock('$lib/services/stats', () => ({
	getBestTime: statsSpies.getBestTime,
	getStats: statsSpies.getStats,
	statsRevision: mockStatsRevision
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) =>
		params ? path.replace(/\[(\w+)\]/g, (_, key) => params[key] ?? '') : path
}));

const mockPlayerAuth = vi.hoisted(() => {
	const subscribers = new Set<(value: unknown) => void>();
	let value: unknown = {
		status: 'anonymous',
		user: null,
		error: null
	};

	return {
		subscribe(fn: (value: unknown) => void) {
			fn(value);
			subscribers.add(fn);
			return () => {
				subscribers.delete(fn);
			};
		},
		set(nextValue: unknown) {
			value = nextValue;
			subscribers.forEach((fn) => fn(value));
		}
	};
});

const mockBookmarks = vi.hoisted(() => {
	const subscribers = new Set<(value: unknown) => void>();
	const initial = {
		accountId: null,
		status: 'idle',
		families: [] as unknown[],
		ids: [] as string[],
		error: null,
		pendingIds: [] as string[]
	};
	let value: unknown = initial;

	return {
		subscribe(fn: (value: unknown) => void) {
			fn(value);
			subscribers.add(fn);
			return () => {
				subscribers.delete(fn);
			};
		},
		set(nextValue: unknown) {
			value = nextValue;
			subscribers.forEach((fn) => fn(value));
		},
		load: vi.fn().mockResolvedValue(undefined),
		toggle: vi.fn().mockResolvedValue(undefined),
		clear: vi.fn()
	};
});

vi.mock('$lib/stores/playerAuth', () => ({
	playerAuth: mockPlayerAuth
}));

vi.mock('$lib/stores/bookmarks', () => ({
	bookmarks: mockBookmarks
}));

const mockClearedDifficulties = vi.hoisted(() => {
	const subscribers = new Set<(value: unknown) => void>();
	let value: unknown = new Map();

	return {
		subscribe(fn: (value: unknown) => void) {
			fn(value);
			subscribers.add(fn);
			return () => {
				subscribers.delete(fn);
			};
		},
		set(nextValue: unknown) {
			value = nextValue;
			subscribers.forEach((fn) => fn(value));
		},
		load: vi.fn().mockResolvedValue(undefined)
	};
});

vi.mock('$lib/stores/clearedDifficulties', () => ({
	clearedDifficulties: mockClearedDifficulties
}));

const authenticatedAuth = {
	status: 'authenticated' as const,
	user: {
		id: 'player-1',
		email: 'player-1@example.com',
		name: 'Player One',
		createdAt: 1716500000000,
		lastLoginAt: 1716500000000
	},
	error: null
};

const makeFamily = (id: string): PuzzleFamilySummary => ({
	id,
	name: `Puzzle ${id}`,
	aspectRatio: '1:1',
	status: 'ready',
	createdAt: 1000,
	variants: {
		easy: { id: `${id}-e`, difficulty: 'easy', pieceCount: 16, status: 'ready' },
		normal: { id: `${id}-n`, difficulty: 'normal', pieceCount: 169, status: 'ready' },
		hard: { id: `${id}-h`, difficulty: 'hard', pieceCount: 100, status: 'ready' }
	}
});

describe('Bookmarks Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		statsSpies.getBestTime.mockReturnValue(null);
		statsSpies.getStats.mockReturnValue(null);
		mockStatsRevision.set(0);
		mockPlayerAuth.set({
			status: 'anonymous',
			user: null,
			error: null
		});
		mockBookmarks.set({
			accountId: null,
			status: 'idle',
			families: [],
			ids: [],
			error: null,
			pendingIds: []
		});
		mockClearedDifficulties.set(new Map());
	});

	it('declares the static-adapter prerender contract', () => {
		expect(pageConfig.prerender).toBe(false);
	});

	it('shows a pending state while auth is loading', async () => {
		mockPlayerAuth.set({
			status: 'loading',
			user: null,
			error: null
		});
		// A mid-session auth refresh keeps the loaded snapshot (same account),
		// so the hidden count must not be gated by families alone.
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await expect.element(page.getByTestId('bookmarks-auth-loading')).toBeVisible();
		expect(page.getByTestId('bookmarks-count').query()).toBeNull();
		expect(page.getByTestId('bookmarks-empty').query()).toBeNull();
		expect(page.getByTestId('bookmarks-sign-in').query()).toBeNull();
		expect(page.getByRole('link', { name: 'Browse the arcade' }).query()).toBeNull();
		expect(page.getByRole('link', { name: 'Sign in' }).query()).toBeNull();
		expect(mockBookmarks.load).not.toHaveBeenCalled();
	});

	it('shows a sign-in prompt for anonymous players without loading bookmarks', async () => {
		render(BookmarksPage);

		const signInPanel = page.getByTestId('bookmarks-sign-in');
		await expect.element(signInPanel).toBeVisible();
		await expect
			.element(signInPanel.getByText('Sign in to see bookmarks', { exact: true }))
			.toBeVisible();
		await expect
			.element(
				signInPanel.getByText('Your saved puzzles follow your account across devices.', {
					exact: true
				})
			)
			.toBeVisible();
		await expect
			.element(signInPanel.getByRole('link', { name: 'Sign in' }))
			.toHaveAttribute('href', '/login');
		expect(page.getByTestId('bookmarks-count').query()).toBeNull();
		expect(mockBookmarks.load).not.toHaveBeenCalled();
	});

	it.each(['idle', 'loading'] as const)(
		'shows a loading state while bookmarks load (%s)',
		async (status) => {
			mockPlayerAuth.set(authenticatedAuth);
			// A refresh keeps the previous loaded snapshot while status is loading.
			mockBookmarks.set({
				accountId: 'player-1',
				status,
				families: [makeFamily('f1')],
				ids: ['f1'],
				error: null,
				pendingIds: []
			});

			render(BookmarksPage);

			await expect.element(page.getByTestId('bookmarks-loading')).toBeVisible();
			expect(page.getByTestId('bookmarks-count').query()).toBeNull();
			expect(page.getByTestId('bookmarks-empty').query()).toBeNull();
			expect(page.getByTestId('bookmarks-sign-in').query()).toBeNull();
			expect(page.getByRole('link', { name: 'Browse the arcade' }).query()).toBeNull();
			expect(page.getByRole('link', { name: 'Sign in' }).query()).toBeNull();
			await vi.waitFor(() => expect(mockBookmarks.load).toHaveBeenCalledOnce());
		}
	);

	it('shows an empty state for a player with no bookmarks', async () => {
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [],
			ids: [],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		const emptyPanel = page.getByTestId('bookmarks-empty');
		await expect.element(emptyPanel).toBeVisible();
		await expect.element(emptyPanel.getByText('No bookmarks yet', { exact: true })).toBeVisible();
		await expect
			.element(
				emptyPanel.getByText('Tap the bookmark icon on any puzzle to save it here.', {
					exact: true
				})
			)
			.toBeVisible();
		await expect
			.element(emptyPanel.getByRole('link', { name: 'Browse the arcade' }))
			.toHaveAttribute('href', '/');
		expect(page.getByTestId('bookmarks-count').query()).toBeNull();
	});

	it('renders bookmarked families with the header, saved count and store-driven cards', async () => {
		const families = [makeFamily('f1'), makeFamily('f2'), makeFamily('f3')];
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families,
			ids: families.map((family) => family.id),
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await expect
			.element(page.getByRole('heading', { name: 'Bookmarks', level: 1, exact: true }))
			.toBeVisible();
		await expect.element(page.getByText('Saved for later', { exact: true })).toBeVisible();
		await expect
			.element(page.getByText("Puzzles you've bookmarked from the arcade.", { exact: true }))
			.toBeVisible();
		// Count is saved families, not their three variants each.
		const count = page.getByTestId('bookmarks-count');
		await expect.element(count).toBeVisible();
		await expect.element(count).toHaveTextContent('3 SAVED');

		const grid = page.getByTestId('bookmarks-grid');
		await expect.element(grid).toBeVisible();
		await expect.element(grid.getByTestId('puzzle-card')).toHaveLength(3);
		for (const family of families) {
			await expect
				.element(grid.getByRole('heading', { name: family.name, level: 3 }))
				.toBeVisible();
			await expect
				.element(grid.getByRole('button', { name: `Remove bookmark: ${family.name}` }))
				.toBeVisible();
		}

		// The store clears families and IDs together after the last successful
		// removal; the chip and grid disappear and the empty CTA replaces them.
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [],
			ids: [],
			error: null,
			pendingIds: []
		});

		await expect.poll(() => page.getByTestId('bookmarks-count').query()).toBeNull();
		await expect.poll(() => page.getByTestId('bookmarks-grid').query()).toBeNull();
		const emptyPanel = page.getByTestId('bookmarks-empty');
		await expect.element(emptyPanel).toBeVisible();
		await expect
			.element(emptyPanel.getByRole('link', { name: 'Browse the arcade' }))
			.toHaveAttribute('href', '/');
	});

	it('shows a mutation error banner even when bookmarks are loaded', async () => {
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: 'bookmark_limit_reached',
			pendingIds: []
		});

		render(BookmarksPage);

		// Mutation errors surface independently of load status so a failed
		// toggle (e.g. the 409 quota response) is still visible.
		await expect
			.element(page.getByTestId('bookmarks-mutation-error'))
			.toMatchTextContent('bookmark_limit_reached');
		await expect
			.element(page.getByTestId('bookmarks-mutation-error'))
			.toHaveAttribute('role', 'alert');
		await expect.element(page.getByTestId('bookmarks-grid')).toBeVisible();
		await expect.element(page.getByTestId('bookmarks-count')).toHaveTextContent('1 SAVED');
	});

	it('shows the store error with a retry that reloads', async () => {
		mockPlayerAuth.set(authenticatedAuth);
		// A failed refresh preserves the previous families, so hiding the count
		// must not depend on an empty families array.
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'error',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: 'Failed to load bookmarks',
			pendingIds: []
		});

		render(BookmarksPage);

		await expect
			.element(page.getByTestId('bookmarks-error'))
			.toMatchTextContent('Failed to load bookmarks');
		// The load failure renders once: no duplicate mutation-error banner.
		expect(page.getByTestId('bookmarks-mutation-error').query()).toBeNull();
		await expect.element(page.getByTestId('bookmarks-error')).toHaveAttribute('role', 'alert');
		expect(page.getByTestId('bookmarks-count').query()).toBeNull();
		expect(page.getByTestId('bookmarks-empty').query()).toBeNull();
		expect(page.getByTestId('bookmarks-sign-in').query()).toBeNull();
		expect(page.getByRole('link', { name: 'Browse the arcade' }).query()).toBeNull();
		expect(page.getByRole('link', { name: 'Sign in' }).query()).toBeNull();
		await page.getByTestId('bookmarks-retry').click();
		expect(mockBookmarks.load).toHaveBeenCalledTimes(2);
	});

	it('removes a bookmark through the shared store toggle', async () => {
		const family = makeFamily('f1');
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [family],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await page.getByRole('button', { name: 'Remove bookmark' }).click();
		expect(mockBookmarks.toggle).toHaveBeenCalledExactlyOnceWith(family);
	});

	it('authenticated bookmarks load cleared difficulties alongside bookmarks', async () => {
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await expect.element(page.getByTestId('bookmarks-grid')).toBeVisible();
		await vi.waitFor(() => {
			expect(mockBookmarks.load).toHaveBeenCalledOnce();
			expect(mockClearedDifficulties.load).toHaveBeenCalledOnce();
		});
	});

	it('bookmarked family shows the local clear badge', async () => {
		statsSpies.getStats.mockImplementation((puzzleId: string) =>
			puzzleId === 'f1-h' ? { totalCompletions: 3 } : null
		);
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await expect
			.element(page.getByRole('img', { name: 'Highest cleared difficulty: Hard' }))
			.toBeVisible();
	});

	it('bookmarked family shows the account clear badge', async () => {
		mockClearedDifficulties.set(new Map([['f1', new Set(['normal'])]]));
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await expect
			.element(page.getByRole('img', { name: 'Highest cleared difficulty: Normal' }))
			.toBeVisible();
	});

	it('resolves the same badge as gallery for equivalent local and account clears', async () => {
		// Local Easy + account Hard must show Hard — the same composition the
		// Gallery renders for identical inputs.
		statsSpies.getStats.mockImplementation((puzzleId: string) =>
			puzzleId === 'f1-e' ? { totalCompletions: 1 } : null
		);
		mockClearedDifficulties.set(new Map([['f1', new Set(['hard'])]]));
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await expect
			.element(page.getByRole('img', { name: 'Highest cleared difficulty: Hard' }))
			.toBeVisible();
		expect(page.getByRole('img', { name: 'Highest cleared difficulty: Easy' }).query()).toBeNull();
	});

	it('renders bookmark cards even when the account stats load fails', async () => {
		// A failed account load publishes an empty map; bookmarked cards must
		// still render with their local clear state intact.
		statsSpies.getStats.mockImplementation((puzzleId: string) =>
			puzzleId === 'f1-n' ? { totalCompletions: 1 } : null
		);
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);

		await expect.element(page.getByTestId('bookmarks-grid')).toBeVisible();
		await expect
			.element(page.getByRole('img', { name: 'Highest cleared difficulty: Normal' }))
			.toBeVisible();
	});

	it('shows the clear badge when a pending local stats write lands after mount', async () => {
		// recordLocalCompletion() resolves through a Web Lock and navigation
		// never awaits it, so Bookmarks can mount while the write is still in
		// flight. The stats revision bump must re-run local discovery without
		// a remount — the same coverage the Gallery route has.
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);
		await expect.element(page.getByTestId('bookmarks-grid')).toBeVisible();
		expect(page.getByTestId('card-cleared-difficulty').query()).toBeNull();

		// The write lands: getStats now reports the completion and the store
		// revision bumps.
		statsSpies.getStats.mockImplementation((puzzleId: string) =>
			puzzleId === 'f1-h' ? { totalCompletions: 1 } : null
		);
		mockStatsRevision.set(1);

		await expect
			.element(page.getByRole('img', { name: 'Highest cleared difficulty: Hard' }))
			.toBeVisible();
	});

	it('drops clear badges after the shared store identity reset', async () => {
		// The real cleared-difficulties store publishes an empty map on
		// logout/account switch; badges must disappear with it.
		mockClearedDifficulties.set(new Map([['f1', new Set(['hard'])]]));
		mockPlayerAuth.set(authenticatedAuth);
		mockBookmarks.set({
			accountId: 'player-1',
			status: 'loaded',
			families: [makeFamily('f1')],
			ids: ['f1'],
			error: null,
			pendingIds: []
		});

		render(BookmarksPage);
		await expect
			.element(page.getByRole('img', { name: 'Highest cleared difficulty: Hard' }))
			.toBeVisible();

		mockClearedDifficulties.set(new Map());

		await expect.poll(() => page.getByTestId('card-cleared-difficulty').query()).toBeNull();
		await expect.element(page.getByTestId('puzzle-card')).toBeVisible();
	});
});
