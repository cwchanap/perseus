import type { OverallLeaderboardEntry, OverallLeaderboardResponse } from '@perseus/types';

export interface LeaderboardRow {
	entry: OverallLeaderboardEntry;
	you: boolean;
	gapBefore?: boolean;
}

export interface LeaderboardLayout {
	podium: LeaderboardRow[];
	rows: LeaderboardRow[];
}

export function leaderboardLayout(board: OverallLeaderboardResponse): LeaderboardLayout {
	const meId = board.me?.player.id;
	const toRow = (entry: OverallLeaderboardEntry): LeaderboardRow => ({
		entry,
		you: meId !== undefined && entry.player.id === meId
	});

	const podium = board.entries.slice(0, 3).map(toRow);

	const rows = board.entries.slice(3).map(toRow);

	if (board.me && !board.entries.some((entry) => entry.player.id === board.me!.player.id)) {
		rows.push({ entry: board.me, you: true, gapBefore: true });
	}

	return { podium, rows };
}
