import type { OverallLeaderboardEntry, OverallLeaderboardResponse } from '@perseus/types';

export interface LeaderboardRow {
	entry: OverallLeaderboardEntry;
	you: boolean;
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

	const podium = [board.entries[1], board.entries[0], board.entries[2]]
		.filter((entry): entry is OverallLeaderboardEntry => entry !== undefined)
		.map(toRow);

	const rows = board.entries.slice(3).map(toRow);

	if (board.me && !board.entries.some((entry) => entry.player.id === board.me!.player.id)) {
		rows.push({ entry: board.me, you: true });
	}

	return { podium, rows };
}
