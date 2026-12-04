<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { ICONS } from '$lib/constants/icons';
	import {
		QUICK_PUZZLE_MAX_COUNT,
		QUICK_PUZZLE_RETENTION_DAYS,
		type StoredQuickPuzzle
	} from '$lib/services/quickPuzzle/types';

	interface Props {
		puzzles: StoredQuickPuzzle[];
		onDelete: (id: string) => void;
	}

	let { puzzles, onDelete }: Props = $props();

	const relativeFormatter =
		typeof Intl !== 'undefined' && 'RelativeTimeFormat' in Intl
			? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
			: null;

	function formatAge(createdAt: number): string {
		const ms = Date.now() - createdAt;
		const minutes = Math.round(ms / 60_000);
		const hours = Math.round(ms / 3_600_000);
		const days = Math.round(ms / 86_400_000);

		if (!relativeFormatter) {
			if (days >= 1) return `${days}d ago`;
			if (hours >= 1) return `${hours}h ago`;
			return `${Math.max(1, minutes)}m ago`;
		}

		if (days >= 1) return relativeFormatter.format(-days, 'day');
		if (hours >= 1) return relativeFormatter.format(-hours, 'hour');
		return relativeFormatter.format(-Math.max(1, minutes), 'minute');
	}
</script>

{#if puzzles.length === 0}
	<EmptyState
		icon={ICONS.bolt}
		title="No quick puzzles yet"
		message={`Upload an image to create your first quick puzzle. Stays on your device for ${QUICK_PUZZLE_RETENTION_DAYS} days, max ${QUICK_PUZZLE_MAX_COUNT}.`}
		testId="quick-list-empty"
	/>
{:else}
	<ul
		class="arcade-panel divide-y divide-(--border) overflow-hidden rounded-[22px]"
		data-testid="quick-list"
	>
		{#each puzzles as puzzle (puzzle.id)}
			<li class="flex items-center gap-3 px-3 py-2" data-testid={`quick-list-row-${puzzle.id}`}>
				<a
					href={resolve('/puzzle/[id]', { id: puzzle.id })}
					class="flex min-w-0 flex-1 items-center gap-3"
					aria-label={`Play ${puzzle.name}`}
					data-testid={`quick-list-link-${puzzle.id}`}
				>
					<img
						src={puzzle.imageDataUrl}
						alt=""
						class="h-[54px] w-[54px] shrink-0 rounded object-cover"
						data-testid={`quick-list-thumb-${puzzle.id}`}
					/>
					<div class="min-w-0 flex-1">
						<div class="truncate text-sm font-medium text-(--text-0)">{puzzle.name}</div>
						<div class="text-xs text-(--text-2)">
							{puzzle.pieceCount} pieces · {formatAge(puzzle.createdAt)}
						</div>
					</div>
					<span class="arcade-btn shrink-0" aria-hidden="true">Play</span>
				</a>
				<button
					type="button"
					class="shrink-0 rounded border border-(--border) p-1.5 text-(--text-2) hover:text-(--hot)"
					onclick={() => onDelete(puzzle.id)}
					aria-label={`Delete ${puzzle.name}`}
					data-testid={`quick-list-delete-${puzzle.id}`}
				>
					<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-4 w-4">
						<path d={ICONS.trash} />
					</svg>
				</button>
			</li>
		{/each}
	</ul>
{/if}
