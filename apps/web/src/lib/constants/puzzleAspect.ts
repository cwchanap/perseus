import type { PuzzleAspectRatio } from '@perseus/types';

/** Visible label for each puzzle aspect ratio, shared by the create routes. */
export const PUZZLE_ASPECT_LABELS: Record<PuzzleAspectRatio, string> = {
	'1:1': '1:1 Square',
	'4:3': '4:3 Landscape',
	'3:4': '3:4 Portrait'
};

/** CSS aspect-ratio declaration derived from a validated ratio string. */
export function puzzleAspectRatioStyle(ratio: PuzzleAspectRatio): string {
	const [width, height] = ratio.split(':');
	return `aspect-ratio: ${width} / ${height}`;
}
