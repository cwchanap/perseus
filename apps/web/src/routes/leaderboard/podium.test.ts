import { describe, expect, it } from 'vitest';
import type { OverallLeaderboardEntry, OverallLeaderboardResponse } from '@perseus/types';
import { leaderboardLayout } from './podium';

function makeEntry(
	rank: number,
	overrides: Partial<OverallLeaderboardEntry> = {}
): OverallLeaderboardEntry {
	return {
		rank,
		player: {
			id: `p${rank}`,
			name: `Player ${rank}`,
			avatarUrl: null
		},
		score: 6000 - rank * 100,
		easyClears: Math.max(0, 15 - rank),
		normalClears: Math.max(0, 10 - rank),
		hardClears: Math.max(0, 7 - rank),
		...overrides
	};
}

function makeEntries(count: number): OverallLeaderboardEntry[] {
	return Array.from({ length: count }, (_, index) => makeEntry(index + 1));
}

describe('leaderboardLayout', () => {
	const eightEntries = makeEntries(8);
	const fiftyEntries = makeEntries(50);
	const detachedViewer = makeEntry(67, {
		player: { id: 'p67', name: 'Detached Viewer', avatarUrl: null },
		score: 45,
		easyClears: 1,
		normalClears: 0,
		hardClears: 0
	});

	it.each<{
		name: string;
		board: OverallLeaderboardResponse;
		expectedPodiumIds: string[];
		expectedRowIds: string[];
		expectedYouId: string | null;
	}>([
		{
			name: 'empty board with no viewer',
			board: { entries: [] },
			expectedPodiumIds: [],
			expectedRowIds: [],
			expectedYouId: null
		},
		{
			name: 'single entry board',
			board: { entries: makeEntries(1) },
			expectedPodiumIds: ['p1'],
			expectedRowIds: [],
			expectedYouId: null
		},
		{
			name: 'two-entry board keeps ranking order',
			board: { entries: makeEntries(2) },
			expectedPodiumIds: ['p1', 'p2'],
			expectedRowIds: [],
			expectedYouId: null
		},
		{
			name: 'three-entry board keeps ranking order with no rows',
			board: { entries: makeEntries(3) },
			expectedPodiumIds: ['p1', 'p2', 'p3'],
			expectedRowIds: [],
			expectedYouId: null
		},
		{
			name: '8-entry board with no viewer (signed out or unranked)',
			board: { entries: eightEntries },
			expectedPodiumIds: ['p1', 'p2', 'p3'],
			expectedRowIds: ['p4', 'p5', 'p6', 'p7', 'p8'],
			expectedYouId: null
		},
		{
			name: '8-entry board with viewer in table (#7)',
			board: { entries: eightEntries, me: eightEntries[6] },
			expectedPodiumIds: ['p1', 'p2', 'p3'],
			expectedRowIds: ['p4', 'p5', 'p6', 'p7', 'p8'],
			expectedYouId: 'p7'
		},
		{
			name: '8-entry board with viewer in podium (#1) marks card only without duplicate row',
			board: { entries: eightEntries, me: eightEntries[0] },
			expectedPodiumIds: ['p1', 'p2', 'p3'],
			expectedRowIds: ['p4', 'p5', 'p6', 'p7', 'p8'],
			expectedYouId: 'p1'
		},
		{
			name: '50-entry board with detached viewer outside top 50 appends viewer once',
			board: { entries: fiftyEntries, me: detachedViewer },
			expectedPodiumIds: ['p1', 'p2', 'p3'],
			expectedRowIds: [...fiftyEntries.slice(3).map((e) => e.player.id), 'p67'],
			expectedYouId: 'p67'
		}
	])('$name', ({ board, expectedPodiumIds, expectedRowIds, expectedYouId }) => {
		const layout = leaderboardLayout(board);
		const allRows = [...layout.podium, ...layout.rows];

		expect(layout.podium.map((item) => item.entry.player.id)).toEqual(expectedPodiumIds);
		expect(layout.rows.map((item) => item.entry.player.id)).toEqual(expectedRowIds);

		const youItems = allRows.filter((item) => item.you);
		expect(youItems).toHaveLength(expectedYouId ? 1 : 0);
		if (expectedYouId) {
			expect(youItems[0]?.entry.player.id).toBe(expectedYouId);
		}

		// Preserve input ranks, scores, and counts without duplication.
		const allIds = allRows.map((item) => item.entry.player.id);
		expect(new Set(allIds).size).toBe(allIds.length);
		for (const item of allRows) {
			const source =
				board.entries.find((e) => e.player.id === item.entry.player.id) ??
				(board.me?.player.id === item.entry.player.id ? board.me : undefined);
			expect(item.entry).toEqual(source);
		}
	});

	it('marks only a detached viewer row as separated from the top 50', () => {
		const layout = leaderboardLayout({ entries: fiftyEntries, me: detachedViewer });
		const viewerRow = layout.rows.at(-1);

		expect(viewerRow?.you).toBe(true);
		expect(viewerRow?.gapBefore).toBe(true);
		expect(layout.rows.slice(0, -1).some((row) => row.gapBefore)).toBe(false);
	});

	it('does not mutate the input board or entries array', () => {
		const entries = makeEntries(5);
		const snapshot = structuredClone(entries);
		const me = structuredClone(entries[1]);
		const board: OverallLeaderboardResponse = { entries, me };

		leaderboardLayout(board);

		expect(board.entries).toEqual(snapshot);
		expect(board.me).toEqual(snapshot[1]);
	});
});
