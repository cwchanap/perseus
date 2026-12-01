import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import type { OverallLeaderboardEntry, OverallLeaderboardResponse } from '@perseus/types';
import '../layout.css';
import '@fontsource/orbitron/900.css';
import LeaderboardPage from './+page.svelte';

vi.mock('$lib/services/api', () => ({
	fetchOverallLeaderboard: vi.fn()
}));

import { fetchOverallLeaderboard } from '$lib/services/api';

// Valid 1x1 transparent PNG data URL for decodable avatar testing without network requests.
const TRANSPARENT_PNG_DATA_URL =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function makeRankedEntries(count: number): OverallLeaderboardEntry[] {
	return Array.from({ length: count }, (_, index) => {
		const rank = index + 1;
		return {
			rank,
			player: { id: `ranked-${rank}`, name: `Ranked ${rank}`, avatarUrl: null },
			score: 10000 - rank * 10,
			easyClears: 20 - Math.min(rank, 15),
			normalClears: 12 - Math.min(rank, 8),
			hardClears: 8 - Math.min(rank, 5)
		};
	});
}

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
		for (const [difficulty, count, label] of [
			['easy', '2', 'E'],
			['normal', '1', 'N'],
			['hard', '0', 'H']
		]) {
			const item = document.querySelector(
				`[data-testid="overall-leaderboard-podium"] .pod-first .pod-clear-item:has([data-difficulty="${difficulty}"])`
			);
			expect(item?.querySelector('.pod-clear-label')?.textContent?.trim()).toBe(label);
			expect(item?.querySelector(':scope > span:last-child')?.textContent?.trim()).toBe(count);
		}
		expect(page.getByTestId('overall-leaderboard-table').query()).toBeNull();
	});

	it('keeps podium DOM order ranked while displaying 2-1-3, semantic rows, YOU marker, and avatar', async () => {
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
			expect(podiumNames).toEqual(['Orion Vega', 'Lyra Quill', 'Kai Nebula']);

			const podiumCenterX = (selector: string) => {
				const rect = document
					.querySelector(`[data-testid="overall-leaderboard-podium"] ${selector}`)
					?.getBoundingClientRect();
				return rect ? rect.left + rect.width / 2 : Number.NaN;
			};
			expect(podiumCenterX('.pod-second')).toBeLessThan(podiumCenterX('.pod-first'));
			expect(podiumCenterX('.pod-first')).toBeLessThan(podiumCenterX('.pod-third'));

			const firstScore = document.querySelector(
				'[data-testid="overall-leaderboard-podium"] .pod-first .pod-score'
			);
			expect(firstScore?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
				`Score ${(5200).toLocaleString()}`
			);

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
			expect(miraCells[5]).toBe((4060).toLocaleString());

			await expect.element(page.getByTestId('overall-leaderboard-me')).toHaveLength(1);
			await expect
				.element(page.getByTestId('overall-leaderboard-me'))
				.toMatchTextContent('Nova Starling');
			await expect
				.element(page.getByTestId('overall-leaderboard-me'))
				.toMatchTextContent((2650).toLocaleString());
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
			expect(orionImg!.getAttribute('loading')).toBe('lazy');
			expect(getComputedStyle(orionImg!).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
			await vi.waitFor(() => {
				expect(orionImg!.complete).toBe(true);
				expect(orionImg!.naturalWidth).toBeGreaterThan(0);
				expect(getComputedStyle(orionImg!).visibility).toBe('visible');
			});
		} finally {
			await page.viewport(originalWidth, originalHeight);
		}
	});

	it('marks the jump to a viewer ranked outside the top 50', async () => {
		vi.mocked(fetchOverallLeaderboard).mockResolvedValue({
			entries: makeRankedEntries(50),
			me: {
				rank: 67,
				player: { id: 'viewer-67', name: 'Viewer 67', avatarUrl: null },
				score: 180,
				easyClears: 1,
				normalClears: 0,
				hardClears: 0
			}
		});

		render(LeaderboardPage);

		await expect.element(page.getByTestId('overall-leaderboard-gap')).toBeVisible();
		await expect
			.element(page.getByTestId('overall-leaderboard-gap'))
			.toMatchTextContent('Viewer ranked outside the top 50');

		const rows = Array.from(
			document.querySelectorAll<HTMLTableRowElement>(
				'[data-testid="overall-leaderboard-table"] tbody tr'
			)
		);
		const gapIndex = rows.findIndex(
			(row) => row.getAttribute('data-testid') === 'overall-leaderboard-gap'
		);
		const meIndex = rows.findIndex(
			(row) => row.getAttribute('data-testid') === 'overall-leaderboard-me'
		);
		expect(gapIndex).toBeGreaterThanOrEqual(1);
		expect(meIndex).toBe(gapIndex + 1);
		expect(rows[gapIndex - 1]?.textContent).toContain('#50');
	});

	it('keeps long mobile rank numbers clear of the player avatar', async () => {
		const originalWidth = window.innerWidth;
		const originalHeight = window.innerHeight;
		await page.viewport(390, 844);
		try {
			vi.mocked(fetchOverallLeaderboard).mockResolvedValue({
				entries: makeRankedEntries(50),
				me: {
					rank: 134,
					player: { id: 'viewer-134', name: 'Viewer 134', avatarUrl: null },
					score: 120,
					easyClears: 1,
					normalClears: 0,
					hardClears: 0
				}
			});

			render(LeaderboardPage);

			await expect.element(page.getByTestId('overall-leaderboard-me')).toBeVisible();
			await document.fonts.ready;

			const row = document.querySelector<HTMLTableRowElement>(
				'[data-testid="overall-leaderboard-me"]'
			);
			expect(row).not.toBeNull();
			const rankCell = row?.querySelector<HTMLTableCellElement>('.lb-rank');
			const avatar = row?.querySelector('.lb-ava');
			expect(rankCell).not.toBeNull();
			expect(avatar).not.toBeNull();

			const range = document.createRange();
			range.selectNodeContents(rankCell!);
			const rankRect = range.getBoundingClientRect();
			const avatarRect = avatar!.getBoundingClientRect();
			expect(avatarRect.left - rankRect.right).toBeGreaterThanOrEqual(12);

			// The viewer gap row must not steal layout columns from the player cell at this width.
			const playerCell = row?.querySelector<HTMLTableCellElement>('.lb-player-cell');
			const scoreCell = row?.querySelector<HTMLTableCellElement>('.lb-col-score');
			const name = row?.querySelector<HTMLElement>('.lb-name');
			const youChip = row?.querySelector<HTMLElement>('.you-chip');
			expect(playerCell).not.toBeNull();
			expect(scoreCell).not.toBeNull();
			expect(name).not.toBeNull();
			expect(youChip).not.toBeNull();

			const playerRect = playerCell!.getBoundingClientRect();
			const scoreRect = scoreCell!.getBoundingClientRect();
			expect(playerRect.width).toBeGreaterThan(150);
			expect(name!.clientWidth).toBeGreaterThan(0);
			expect(youChip!.getBoundingClientRect().right).toBeLessThanOrEqual(playerRect.right + 1);
			expect(scoreRect.left).toBeGreaterThanOrEqual(playerRect.right - 1);
		} finally {
			await page.viewport(originalWidth, originalHeight);
		}
	});

	it('sizes leaderboard gems without leaking that sizing outside the component', async () => {
		const originalWidth = window.innerWidth;
		const originalHeight = window.innerHeight;
		await page.viewport(1024, 768);
		const foreignContainer = document.createElement('div');
		foreignContainer.className = 'pod-clears';
		const foreignGem = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		foreignGem.classList.add('difficulty-gem');
		foreignContainer.append(foreignGem);
		try {
			render(LeaderboardPage);

			await expect.element(page.getByTestId('overall-leaderboard-podium')).toBeVisible();
			const leaderboardGem = document.querySelector(
				'[data-testid="overall-leaderboard-podium"] .pod-clears .difficulty-gem'
			);
			expect(leaderboardGem).not.toBeNull();
			expect(Number.parseFloat(getComputedStyle(leaderboardGem!).width)).toBe(14);

			document.body.append(foreignContainer);
			expect(Number.parseFloat(getComputedStyle(foreignGem).width)).not.toBe(14);
		} finally {
			foreignContainer.remove();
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

	it.each([
		{
			entryIndex: 0,
			podClass: 'pod-first',
			borderColor: 'rgba(255, 204, 0, 0.5)',
			medal: 'gold'
		},
		{
			entryIndex: 2,
			podClass: 'pod-third',
			borderColor: 'rgba(255, 46, 166, 0.45)',
			medal: 'pink'
		}
	])(
		'preserves the $medal medal border when the viewer is on the podium',
		async ({ entryIndex, podClass, borderColor }) => {
			vi.mocked(fetchOverallLeaderboard).mockResolvedValue({
				entries: MOCKUP_ENTRIES,
				me: MOCKUP_ENTRIES[entryIndex]
			});

			render(LeaderboardPage);

			await expect.element(page.getByTestId('overall-leaderboard-me')).toBeVisible();
			const card = document.querySelector(
				`[data-testid="overall-leaderboard-podium"] .${podClass}.pod-me`
			);
			expect(card).not.toBeNull();
			expect(getComputedStyle(card!).borderTopColor).toBe(borderColor);
		}
	);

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
