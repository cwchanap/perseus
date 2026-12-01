import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import type { OverallLeaderboardEntry, OverallLeaderboardResponse } from '@perseus/types';
import LeaderboardPage from './+page.svelte';

vi.mock('$lib/services/api', () => ({
	fetchOverallLeaderboard: vi.fn()
}));

import { fetchOverallLeaderboard } from '$lib/services/api';

// Valid 1x1 transparent PNG data URL for decodable avatar testing without network requests.
const TRANSPARENT_PNG_DATA_URL =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const MOCKUP_ENTRIES: OverallLeaderboardEntry[] = [
	{
		rank: 1,
		player: { id: 'p1', name: 'Orion Vega', avatarUrl: TRANSPARENT_PNG_DATA_URL },
		score: 5200,
		easyClears: 12,
		normalClears: 9,
		hardClears: 6
	},
	{
		rank: 2,
		player: { id: 'p2', name: 'Lyra Quill', avatarUrl: null },
		score: 4820,
		easyClears: 11,
		normalClears: 8,
		hardClears: 5
	},
	{
		rank: 3,
		player: { id: 'p3', name: 'Kai Nebula', avatarUrl: null },
		score: 4440,
		easyClears: 10,
		normalClears: 7,
		hardClears: 4
	},
	{
		rank: 4,
		player: { id: 'p4', name: 'Mira Flux', avatarUrl: null },
		score: 4060,
		easyClears: 9,
		normalClears: 6,
		hardClears: 3
	},
	{
		rank: 5,
		player: { id: 'p5', name: 'Juno Arc', avatarUrl: null },
		score: 3680,
		easyClears: 8,
		normalClears: 5,
		hardClears: 2
	},
	{
		rank: 6,
		player: { id: 'p6', name: 'Rex Pulse', avatarUrl: null },
		score: 3300,
		easyClears: 7,
		normalClears: 4,
		hardClears: 1
	},
	{
		rank: 7,
		player: { id: 'p7', name: 'Nova Starling', avatarUrl: null },
		score: 2650,
		easyClears: 6,
		normalClears: 4,
		hardClears: 1
	},
	{
		rank: 8,
		player: { id: 'p8', name: 'Zed Prism', avatarUrl: null },
		score: 2540,
		easyClears: 5,
		normalClears: 2,
		hardClears: 0
	}
];

describe('Leaderboard page', () => {
	beforeEach(() => {
		vi.mocked(fetchOverallLeaderboard).mockResolvedValue({
			entries: [
				{
					rank: 1,
					player: { id: 'p1', name: 'Ace', avatarUrl: null },
					score: 500,
					easyClears: 2,
					normalClears: 1,
					hardClears: 0
				}
			]
		});
	});

	it('renders the podium with Ace and omits the empty table for a 1-entry board', async () => {
		render(LeaderboardPage);

		await expect.element(page.getByTestId('leaderboard-title')).toHaveTextContent('Leaderboard');
		await expect.element(page.getByTestId('overall-leaderboard-podium')).toMatchTextContent('Ace');
		await expect.element(page.getByTestId('overall-leaderboard-podium')).toMatchTextContent('500');
		for (const [difficulty, count] of [
			['easy', '2'],
			['normal', '1'],
			['hard', '0']
		]) {
			const countElement = document.querySelector(
				`[data-testid="overall-leaderboard-podium"] .pod-first .pod-clear-item:has([data-difficulty="${difficulty}"]) > span:last-child`
			);
			expect(countElement?.textContent?.trim()).toBe(count);
		}
		expect(page.getByTestId('overall-leaderboard-table').query()).toBeNull();
	});

	it('renders 2-1-3 podium, semantic table rows, single YOU marker, and accessible opaque avatar', async () => {
		const originalWidth = window.innerWidth;
		const originalHeight = window.innerHeight;
		await page.viewport(1440, 900);
		try {
			vi.mocked(fetchOverallLeaderboard).mockResolvedValue({
				entries: MOCKUP_ENTRIES,
				me: MOCKUP_ENTRIES[6]
			});

			render(LeaderboardPage);

			const podium = page.getByTestId('overall-leaderboard-podium');
			await expect.element(podium).toBeVisible();

			const podiumNames = Array.from(
				document.querySelectorAll('[data-testid="overall-leaderboard-podium"] .pod-name')
			).map((el) => el.textContent?.trim());
			expect(podiumNames).toEqual(['Lyra Quill', 'Orion Vega', 'Kai Nebula']);

			const table = page.getByRole('table', { name: 'Overall rankings' });
			await expect.element(table).toBeVisible();
			await expect.element(page.getByRole('columnheader', { name: 'Rank' })).toBeVisible();
			await expect.element(page.getByRole('columnheader', { name: 'Player' })).toBeVisible();
			await expect
				.element(page.getByRole('columnheader', { name: 'Easy difficulty' }))
				.toBeVisible();
			await expect
				.element(page.getByRole('columnheader', { name: 'Normal difficulty' }))
				.toBeVisible();
			await expect
				.element(page.getByRole('columnheader', { name: 'Hard difficulty' }))
				.toBeVisible();
			await expect.element(page.getByRole('columnheader', { name: 'Score' })).toBeVisible();

			const rows = Array.from(
				document.querySelectorAll<HTMLTableRowElement>(
					'[data-testid="overall-leaderboard-table"] tbody tr'
				)
			);
			const miraRow = rows.find((row) => row.textContent?.includes('Mira Flux'));
			expect(miraRow).toBeDefined();
			const miraCells = Array.from(miraRow?.querySelectorAll('td') ?? []).map((cell) =>
				cell.textContent?.replace(/\s+/g, ' ').trim()
			);
			expect(miraCells[0]).toBe('#4');
			expect(miraCells[2]).toBe('9');
			expect(miraCells[3]).toBe('6');
			expect(miraCells[4]).toBe('3');
			expect(miraCells[5]).toBe('4,060');

			await expect.element(page.getByTestId('overall-leaderboard-me')).toHaveLength(1);
			await expect
				.element(page.getByTestId('overall-leaderboard-me'))
				.toMatchTextContent('Nova Starling');
			await expect.element(page.getByTestId('overall-leaderboard-me')).toMatchTextContent('2,650');
			await expect.element(page.getByTestId('overall-leaderboard-me')).toMatchTextContent('YOU');

			const orionAvatar = document.querySelector(
				'[data-testid="overall-leaderboard-podium"] .pod-first .lb-ava'
			);
			const orionName = document.querySelector(
				'[data-testid="overall-leaderboard-podium"] .pod-first .pod-name'
			);
			const orionImg = orionAvatar?.querySelector('img') as HTMLImageElement | null;

			expect(orionAvatar?.getAttribute('aria-hidden')).toBe('true');
			expect(orionName?.closest('[aria-hidden="true"]')).toBeNull();
			expect(orionImg).not.toBeNull();
			expect(getComputedStyle(orionImg!).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
		} finally {
			await page.viewport(originalWidth, originalHeight);
		}
	});

	it('falls back to visible initials when an avatar image fails to load', async () => {
		vi.mocked(fetchOverallLeaderboard).mockResolvedValue({
			entries: [
				{
					rank: 1,
					player: {
						id: 'p-broken',
						name: 'Broken Avatar',
						avatarUrl: 'data:image/png;base64,invalid-image-bytes'
					},
					score: 1200,
					easyClears: 3,
					normalClears: 2,
					hardClears: 1
				}
			]
		});

		render(LeaderboardPage);

		await expect
			.element(page.getByTestId('overall-leaderboard-podium'))
			.toMatchTextContent('Broken Avatar');
		await vi.waitFor(() => {
			const img = document.querySelector('.lb-ava-img') as HTMLImageElement | null;
			expect(img?.style.visibility).toBe('hidden');
		});
		const initials = document.querySelector('.lb-ava-initials');
		expect(initials?.textContent?.trim()).toBe('BA');
	});

	it('highlights only the podium card when the viewer is in the top 3', async () => {
		vi.mocked(fetchOverallLeaderboard).mockResolvedValue({
			entries: MOCKUP_ENTRIES,
			me: MOCKUP_ENTRIES[1]
		});

		render(LeaderboardPage);

		await expect.element(page.getByTestId('overall-leaderboard-me')).toHaveLength(1);
		const podiumMe = page
			.getByTestId('overall-leaderboard-podium')
			.getByTestId('overall-leaderboard-me');
		await expect.element(podiumMe).toBeVisible();
		await expect.element(podiumMe).toMatchTextContent('Lyra Quill');
		await expect.element(podiumMe).toMatchTextContent('YOU');
		expect(
			page.getByTestId('overall-leaderboard-table').getByTestId('overall-leaderboard-me').query()
		).toBeNull();
	});

	it('renders the empty state when there are no ranked players', async () => {
		vi.mocked(fetchOverallLeaderboard).mockResolvedValue({ entries: [] });

		render(LeaderboardPage);

		await expect.element(page.getByText('No rankings yet')).toBeVisible();
		expect(page.getByTestId('overall-leaderboard-podium').query()).toBeNull();
		expect(page.getByTestId('overall-leaderboard-table').query()).toBeNull();
	});

	it('renders the loading indicator while the leaderboard request is pending', async () => {
		vi.mocked(fetchOverallLeaderboard).mockImplementation(
			() => new Promise<OverallLeaderboardResponse>(() => {})
		);

		render(LeaderboardPage);

		await expect.element(page.getByTestId('leaderboard-loading')).toHaveTextContent('Loading…');
	});

	it('renders the error alert when loading the leaderboard fails', async () => {
		vi.mocked(fetchOverallLeaderboard).mockRejectedValue(new Error('network error'));

		render(LeaderboardPage);

		await expect
			.element(page.getByTestId('leaderboard-error'))
			.toHaveTextContent('Failed to load leaderboard.');
	});
});
