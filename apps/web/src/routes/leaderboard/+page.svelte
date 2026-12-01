<script lang="ts">
	import { onMount } from 'svelte';
	import type { OverallLeaderboardEntry, OverallLeaderboardResponse } from '@perseus/types';
	import DifficultyGems from '$lib/components/DifficultyGems.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { ICONS } from '$lib/constants/icons';
	import { fetchOverallLeaderboard } from '$lib/services/api';
	import { playerIdentity } from '$lib/utils/playerIdentity';
	import { leaderboardLayout } from './podium';

	let board = $state<OverallLeaderboardResponse | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	const layout = $derived(board ? leaderboardLayout(board) : null);

	function hideBrokenThumb(event: Event) {
		(event.currentTarget as HTMLImageElement).style.visibility = 'hidden';
	}

	function podiumClass(rank: number): string {
		if (rank === 1) return 'pod-first';
		if (rank === 2) return 'pod-second';
		return 'pod-third';
	}

	function podiumAvatarTone(rank: number): string {
		if (rank === 1) return 'lb-ava-gold';
		if (rank === 2) return 'lb-ava-cyan';
		return 'lb-ava-pink';
	}

	onMount(() => {
		const controller = new AbortController();
		void fetchOverallLeaderboard(controller.signal)
			.then((response) => {
				if (controller.signal.aborted) return;
				board = response;
			})
			.catch((error) => {
				if (controller.signal.aborted) return;
				console.error('Failed to load overall leaderboard', error);
				loadError = true;
			})
			.finally(() => {
				if (!controller.signal.aborted) loading = false;
			});
		return () => controller.abort();
	});
</script>

<svelte:head>
	<title>Leaderboard | Perseus</title>
</svelte:head>

{#snippet avatar(entry: OverallLeaderboardEntry, toneClass = '')}
	{@const { initials } = playerIdentity(entry.player.name)}
	<span class={`lb-ava ${toneClass}`.trim()} aria-hidden="true">
		<span class="lb-ava-initials">{initials}</span>
		{#if entry.player.avatarUrl}
			<img
				class="lb-ava-img"
				src={entry.player.avatarUrl}
				alt=""
				loading="lazy"
				onerror={hideBrokenThumb}
			/>
		{/if}
	</span>
{/snippet}

<section
	class="mx-auto grid w-full max-w-[72rem] gap-4 px-4 pt-1 pb-12 md:gap-[22px] md:px-7 md:pt-2 md:pb-16"
>
	<PageHeader kicker="Global rankings" title="Leaderboard" titleTestId="leaderboard-title">
		{#snippet actions()}
			<span class="arcade-chip formula-chip">
				<svg class="formula-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					<path d={ICONS.star} />
				</svg>
				<span class="formula-text">
					<span aria-hidden="true">
						SCORE = <strong class="formula-highlight">100×E + 200×N + 300×H</strong> + achievements
					</span>
					<span class="sr-only">
						Score = 100×Easy + 200×Normal + 300×Hard + achievement points
					</span>
				</span>
			</span>
		{/snippet}
	</PageHeader>

	{#if loading}
		<div
			class="arcade-panel flex flex-col items-center justify-center gap-4 px-6 py-16 text-center"
			role="status"
			data-testid="leaderboard-loading"
		>
			<div
				class="h-9 w-9 rounded-full border-2 border-(--border) border-t-(--accent)
				[box-shadow:0_0_20px_var(--accent-glow)] motion-safe:animate-[spin-cw_0.75s_linear_infinite] motion-reduce:animate-none"
			></div>
			<span
				class="font-(family-name:--font-mono) text-xs tracking-[0.25em] text-(--accent) uppercase"
			>
				Loading…
			</span>
		</div>
	{:else if loadError}
		<div class="arcade-alert arcade-alert-error" role="alert" data-testid="leaderboard-error">
			Failed to load leaderboard.
		</div>
	{:else if layout && layout.podium.length === 0 && layout.rows.length === 0}
		<EmptyState
			icon={ICONS.crown}
			title="No rankings yet"
			message="Complete a puzzle to claim the first spot on the leaderboard."
			role="status"
		/>
	{:else if layout}
		{#if layout.podium.length > 0}
			<section
				class="podium"
				data-count={layout.podium.length}
				aria-label="Top players"
				data-testid="overall-leaderboard-podium"
			>
				{#each layout.podium as item (item.entry.player.id)}
					{@const { displayName } = playerIdentity(item.entry.player.name)}
					<article
						class={`pod ${podiumClass(item.entry.rank)} ${item.you ? 'pod-me' : ''}`.trim()}
						data-testid={item.you ? 'overall-leaderboard-me' : undefined}
					>
						{#if item.entry.rank === 1}
							<span class="pod-crown-wrap">
								<svg class="pod-crown" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
									<path d={ICONS.crown} />
								</svg>
								<span class="sr-only">Rank #1</span>
							</span>
						{:else}
							<span class="pod-rank"><span class="sr-only">Rank #</span>{item.entry.rank}</span>
						{/if}

						{@render avatar(item.entry, podiumAvatarTone(item.entry.rank))}

						<div class="pod-name-row">
							<span class="pod-name">{displayName}</span>
							{#if item.you}
								<span class="you-chip">YOU</span>
							{/if}
						</div>

						<span class="pod-score">
							<span class="sr-only">Score&nbsp;</span>{item.entry.score.toLocaleString()}
						</span>

						<div class="pod-clears" aria-hidden="true">
							<span class="pod-clear-item">
								<span class="pod-clear-label">E</span>
								<DifficultyGems difficulty="easy" singleGem />
								<span>{item.entry.easyClears}</span>
							</span>
							<span class="pod-clear-item">
								<span class="pod-clear-label">N</span>
								<DifficultyGems difficulty="normal" singleGem />
								<span>{item.entry.normalClears}</span>
							</span>
							<span class="pod-clear-item">
								<span class="pod-clear-label">H</span>
								<DifficultyGems difficulty="hard" singleGem />
								<span>{item.entry.hardClears}</span>
							</span>
						</div>
						<span class="sr-only">
							{item.entry.easyClears} Easy clears, {item.entry.normalClears} Normal clears, {item
								.entry.hardClears} Hard clears
						</span>
					</article>
				{/each}
			</section>
		{/if}

		{#if layout.rows.length > 0}
			<div class="arcade-panel overflow-hidden">
				<table
					class="lb-table"
					aria-label="Overall rankings"
					data-testid="overall-leaderboard-table"
				>
					<thead class="lb-head">
						<tr>
							<th scope="col" class="lb-col-rank"><span class="lb-head-text">Rank</span></th>
							<th scope="col" class="lb-col-player"><span class="lb-head-text">Player</span></th>
							<th scope="col" class="lb-col-diff">
								<span class="lb-head-gems"><DifficultyGems difficulty="easy" /></span>
							</th>
							<th scope="col" class="lb-col-diff">
								<span class="lb-head-gems"><DifficultyGems difficulty="normal" /></span>
							</th>
							<th scope="col" class="lb-col-diff">
								<span class="lb-head-gems"><DifficultyGems difficulty="hard" /></span>
							</th>
							<th scope="col" class="lb-col-score"><span class="lb-head-text">Score</span></th>
						</tr>
					</thead>
					<tbody>
						{#each layout.rows as item (item.entry.player.id)}
							{@const { displayName } = playerIdentity(item.entry.player.name)}
							{#if item.gapBefore}
								<tr class="lb-gap-row" data-testid="overall-leaderboard-gap">
									<td class="lb-gap-wide" colspan="6">
										<span aria-hidden="true">···</span>
										<span class="sr-only">Viewer ranked outside the top 50</span>
									</td>
									<td class="lb-gap-compact" colspan="3">
										<span aria-hidden="true">···</span>
										<span class="sr-only">Viewer ranked outside the top 50</span>
									</td>
								</tr>
							{/if}
							<tr
								class="lb-row"
								class:lb-row-me={item.you}
								data-testid={item.you ? 'overall-leaderboard-me' : undefined}
							>
								<td class="lb-col-rank lb-rank" class:lb-rank-me={item.you}>
									#{item.entry.rank}
								</td>
								<td class="lb-col-player lb-player-cell">
									<div class="lb-player">
										{@render avatar(item.entry, item.you ? 'lb-ava-me' : '')}
										<div class="lb-player-meta">
											<div class="lb-name-line">
												<span class="lb-name">{displayName}</span>
												{#if item.you}
													<span class="you-chip">YOU</span>
												{/if}
											</div>
											<div class="mini-clears">
												<span aria-hidden="true">
													E {item.entry.easyClears} · N {item.entry.normalClears} · H {item.entry
														.hardClears}
												</span>
												<span class="sr-only">
													{item.entry.easyClears} Easy clears, {item.entry.normalClears} Normal clears,
													{item.entry.hardClears} Hard clears
												</span>
											</div>
										</div>
									</div>
								</td>
								<td class="lb-col-diff lb-num">{item.entry.easyClears}</td>
								<td class="lb-col-diff lb-num">{item.entry.normalClears}</td>
								<td class="lb-col-diff lb-num">{item.entry.hardClears}</td>
								<td class="lb-col-score lb-score">{item.entry.score.toLocaleString()}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	{/if}
</section>

<style>
	/* Formula chip (overrides global .arcade-chip nowrap locally) */
	.formula-chip {
		min-width: 0;
		max-width: 100%;
		white-space: normal;
		gap: 8px;
		padding: 7px 12px;
		border: 1px solid var(--border-bright);
		border-radius: 14px;
		background: rgba(10, 6, 32, 0.55);
		color: var(--text-1);
		font-size: 0.78rem;
		letter-spacing: 0.04em;
		line-height: 1.35;
	}

	.formula-star {
		flex: none;
		width: 15px;
		height: 15px;
		color: var(--gold);
	}

	.formula-text {
		min-width: 0;
		overflow-wrap: break-word;
	}

	.formula-highlight {
		color: var(--gold);
		font-weight: 400;
	}

	/* Shared avatar */
	.lb-ava {
		position: relative;
		display: grid;
		flex: none;
		width: 38px;
		height: 38px;
		place-items: center;
		overflow: hidden;
		border-radius: 12px;
		background: linear-gradient(160deg, var(--a1, #6f5cff), var(--a2, #3a2a9a));
		color: var(--text-0);
		font-family: var(--font-display);
		font-size: 0.72rem;
		font-weight: 700;
	}

	.lb-ava-initials {
		line-height: 1;
	}

	.lb-ava-img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		background: var(--bg-2, #1c1440);
		object-fit: cover;
	}

	.lb-ava-gold {
		--a1: #ffe066;
		--a2: #c79400;
	}

	.lb-ava-cyan {
		--a1: #3affff;
		--a2: #0088a8;
	}

	.lb-ava-pink {
		--a1: #ff5cc0;
		--a2: #a00d66;
	}

	.lb-ava-me {
		--a1: #ff5cc0;
		--a2: #e0148c;
	}

	/* Podium */
	.podium {
		display: grid;
		grid-template-columns: 1fr 1.15fr 1fr;
		align-items: end;
		gap: 18px;
	}

	.podium[data-count='2'] {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		width: 100%;
		max-width: 44rem;
		margin-inline: auto;
	}

	.podium[data-count='1'] {
		grid-template-columns: minmax(0, 24rem);
		justify-content: center;
	}

	.pod {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		padding: 24px 18px 20px;
		border: 1px solid var(--c-border);
		border-radius: 24px;
		background: radial-gradient(circle at 50% 0%, var(--c-glow), transparent 60%), var(--bg-1);
		box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
		text-align: center;
	}

	.pod-first {
		--c: var(--gold);
		--c-border: rgba(255, 204, 0, 0.5);
		--c-glow: rgba(255, 204, 0, 0.2);
		order: 2;
		padding-top: 30px;
		padding-bottom: 26px;
	}

	.pod-second {
		--c: var(--accent);
		--c-border: rgba(58, 255, 255, 0.4);
		--c-glow: rgba(0, 240, 255, 0.16);
		order: 1;
	}

	.pod-third {
		--c: var(--hot);
		--c-border: rgba(255, 46, 166, 0.45);
		--c-glow: rgba(255, 46, 166, 0.16);
		order: 3;
	}

	.pod-me {
		box-shadow:
			inset 0 3px 0 var(--accent),
			0 0 0 1px var(--accent-glow),
			0 12px 30px rgba(0, 0, 0, 0.45);
	}

	.pod-crown-wrap {
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.pod-crown {
		width: 28px;
		height: 28px;
		margin-bottom: -4px;
		color: var(--gold);
		filter: drop-shadow(0 0 8px var(--gold));
	}

	.pod-rank {
		display: grid;
		width: 34px;
		height: 34px;
		place-items: center;
		border-radius: 50%;
		background: var(--c);
		box-shadow: 0 0 16px var(--c);
		color: #0a0620;
		font-family: var(--font-display);
		font-size: 0.85rem;
		font-weight: 900;
	}

	.pod .lb-ava {
		width: 64px;
		height: 64px;
		border-radius: 20px;
		font-size: 1.15rem;
	}

	.pod-first .lb-ava {
		width: 80px;
		height: 80px;
		border-radius: 24px;
		font-size: 1.4rem;
	}

	.pod-name-row {
		display: inline-flex;
		max-width: 100%;
		min-width: 0;
		align-items: center;
		justify-content: center;
		gap: 6px;
	}

	.pod-name {
		min-width: 0;
		overflow: hidden;
		font-size: 1.15rem;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.pod-score {
		color: var(--c);
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 900;
		line-height: 1.15;
	}

	.pod-first .pod-score {
		font-size: 1.9rem;
	}

	.pod-clears {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		max-width: 100%;
		gap: 12px;
		color: var(--text-1);
		font-family: var(--font-mono);
		font-size: 0.85rem;
	}

	.pod-clear-item {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.pod-clear-label {
		color: var(--text-2);
		font-size: 0.7rem;
		letter-spacing: 0.08em;
	}

	.pod-clears :global(.difficulty-gem),
	.lb-head :global(.difficulty-gem) {
		width: 14px;
		height: 14px;
	}

	/* YOU chip */
	.you-chip {
		flex: none;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--accent);
		color: #03202a;
		font-family: var(--font-display);
		font-size: 0.58rem;
		font-weight: 900;
		letter-spacing: 0.12em;
		line-height: 1.3;
		white-space: nowrap;
	}

	/* Rankings table */
	.lb-table {
		position: relative;
		width: 100%;
		table-layout: fixed;
		border-collapse: separate;
		border-spacing: 0;
	}

	.lb-head th {
		padding: 12px 6px 10px;
		background: rgba(10, 6, 32, 0.45);
		color: var(--text-2);
		font-family: var(--font-mono);
		font-size: 0.66rem;
		font-weight: 400;
		letter-spacing: 0.2em;
		text-align: left;
		text-transform: uppercase;
		vertical-align: middle;
	}

	.lb-head th.lb-col-diff {
		text-align: center;
	}

	.lb-head th.lb-col-score {
		text-align: right;
	}

	.lb-head-gems {
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.lb-col-rank {
		width: 86px;
		padding-left: 22px;
	}

	.lb-col-player {
		width: auto;
	}

	.lb-col-diff {
		width: 92px;
	}

	.lb-col-score {
		width: 132px;
		padding-right: 22px;
	}

	.lb-head th.lb-col-rank {
		padding-left: 22px;
	}

	.lb-head th.lb-col-score {
		padding-right: 22px;
	}

	.lb-gap-row td {
		padding: 4px 6px;
		border-top: 1px solid var(--border);
		color: var(--text-2);
		font-family: var(--font-mono);
		font-size: 0.7rem;
		letter-spacing: 0.35em;
		line-height: 1;
		text-align: center;
	}

	.lb-gap-compact {
		display: none;
	}

	.lb-row td {
		padding: 12px 6px;
		border-top: 1px solid var(--border);
		vertical-align: middle;
	}

	.lb-row td.lb-col-rank {
		padding-left: 22px;
	}

	.lb-row td.lb-col-score {
		padding-right: 22px;
	}

	.lb-rank {
		color: var(--text-1);
		font-family: var(--font-display);
		font-size: 0.95rem;
		font-weight: 900;
		white-space: nowrap;
	}

	.lb-rank-me {
		color: var(--accent);
	}

	.lb-player {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 12px;
	}

	.lb-player-meta {
		min-width: 0;
		flex: 1;
	}

	.lb-name-line {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 8px;
	}

	.lb-name {
		min-width: 0;
		overflow: hidden;
		font-size: 1.1rem;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.lb-num {
		color: var(--text-1);
		font-family: var(--font-mono);
		font-size: 0.95rem;
		text-align: center;
	}

	.lb-score {
		color: var(--gold);
		font-family: var(--font-display);
		font-size: 1.05rem;
		font-weight: 900;
		text-align: right;
		white-space: nowrap;
	}

	.lb-row-me {
		background: linear-gradient(90deg, rgba(0, 240, 255, 0.12), rgba(0, 240, 255, 0.02));
	}

	.lb-row-me > td:first-child {
		box-shadow: inset 3px 0 0 var(--accent);
	}

	.mini-clears {
		display: none;
	}

	@media (max-width: 760px) {
		.formula-chip {
			font-size: 0.7rem;
		}

		.podium {
			gap: 8px;
		}

		.pod {
			padding: 16px 8px 14px;
			border-radius: 18px;
		}

		.pod-first {
			padding-top: 20px;
		}

		.pod .lb-ava {
			width: 46px;
			height: 46px;
			border-radius: 15px;
			font-size: 0.85rem;
		}

		.pod-first .lb-ava {
			width: 56px;
			height: 56px;
			border-radius: 18px;
			font-size: 1rem;
		}

		.pod-name {
			font-size: 0.95rem;
		}

		.pod-score,
		.pod-first .pod-score {
			font-size: 1.1rem;
		}

		.pod-clears {
			display: none;
		}

		.lb-head th {
			height: 0;
			padding-top: 0;
			padding-bottom: 0;
			overflow: hidden;
			border: 0;
			background: transparent;
			font-size: 0;
			line-height: 0;
		}

		.lb-head-text {
			position: absolute;
			width: 1px;
			height: 1px;
			margin: -1px;
			padding: 0;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
			font-size: 0.75rem;
		}

		.lb-col-diff {
			display: none;
		}

		.lb-gap-wide {
			display: none;
		}

		.lb-gap-compact {
			display: table-cell;
		}

		.lb-col-rank,
		.lb-head th.lb-col-rank {
			width: 64px;
			padding-left: 14px;
		}

		.lb-col-score,
		.lb-head th.lb-col-score {
			width: 90px;
			padding-right: 14px;
		}

		.lb-row td {
			padding: 12px 6px;
		}

		.lb-row td.lb-col-rank {
			padding-left: 14px;
		}

		.lb-row td.lb-col-score {
			padding-right: 14px;
		}

		tbody tr:first-child td {
			border-top: 0;
		}

		.mini-clears {
			display: block;
			margin-top: 2px;
			color: var(--text-2);
			font-family: var(--font-mono);
			font-size: 0.75rem;
			font-weight: 400;
		}
	}
</style>
