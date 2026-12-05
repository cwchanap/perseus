import { expect, it } from 'vitest';
import { PUZZLE_ASPECT_LABELS, puzzleAspectRatioStyle } from './puzzleAspect';

it('labels every aspect ratio with the shared copy', () => {
	expect(PUZZLE_ASPECT_LABELS['1:1']).toBe('1:1 Square');
	expect(PUZZLE_ASPECT_LABELS['4:3']).toBe('4:3 Landscape');
	expect(PUZZLE_ASPECT_LABELS['3:4']).toBe('3:4 Portrait');
});

it('derives the CSS aspect ratio from each validated ratio', () => {
	expect(puzzleAspectRatioStyle('1:1')).toBe('aspect-ratio: 1 / 1');
	expect(puzzleAspectRatioStyle('4:3')).toBe('aspect-ratio: 4 / 3');
	expect(puzzleAspectRatioStyle('3:4')).toBe('aspect-ratio: 3 / 4');
});
