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
	<ul class="arcade-panel overflow-hidden rounded-[22px]" data-testid="quick-list">
		{#each puzzles as puzzle (puzzle.id)}
			<li class="ql-row" data-testid={`quick-list-row-${puzzle.id}`}>
				<a
					href={resolve('/puzzle/[id]', { id: puzzle.id })}
					class="ql-link"
					data-testid={`quick-list-link-${puzzle.id}`}
				>
					<img
						src={puzzle.imageDataUrl}
						alt=""
						class="ql-thumb"
						data-testid={`quick-list-thumb-${puzzle.id}`}
					/>
					<div class="ql-info">
						<div class="ql-name truncate">{puzzle.name}</div>
						<div class="ql-meta">
							{puzzle.pieceCount} pieces · {formatAge(puzzle.createdAt)}
						</div>
					</div>
					<span class="arcade-btn play-btn shrink-0">Play</span>
				</a>
				<button
					type="button"
					class="ql-delete"
					onclick={() => onDelete(puzzle.id)}
					aria-label={`Delete ${puzzle.name}`}
					data-testid={`quick-list-delete-${puzzle.id}`}
				>
					<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-[17px] w-[17px]">
						<path d={ICONS.trash} />
					</svg>
				</button>
			</li>
		{/each}
	</ul>
{/if}

<style>
	/* Quick list rows, per the create-pages mockup. */
	.ql-row {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px 18px;
		border-top: 1px solid var(--border);
	}

	.ql-row:first-child {
		border-top: 0;
	}

	.ql-link {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: center;
		gap: 14px;
	}

	.ql-link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.ql-thumb {
		width: 54px;
		height: 54px;
		flex: none;
		border-radius: 14px;
		box-shadow: 0 0 0 1px var(--border-bright);
		object-fit: cover;
	}

	.ql-info {
		min-width: 0;
		flex: 1;
	}

	.ql-name {
		font-size: 1.1rem;
		font-weight: 700;
	}

	.ql-meta {
		color: var(--text-2);
		font-family: var(--font-mono);
		font-size: 0.8rem;
	}

	/* Small arcade-btn sizing (the app stylesheet has no .btn-sm). */
	.play-btn {
		padding: 0.55rem 1rem;
		font-size: 0.66rem;
	}

	.ql-delete {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		flex: none;
		border: 1px solid var(--border-bright);
		border-radius: 13px;
		background: var(--bg-2);
		color: var(--text-2);
		cursor: pointer;
	}

	.ql-delete:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.ql-delete:hover {
		border-color: rgba(255, 46, 166, 0.45);
		color: var(--hot);
	}
</style>
