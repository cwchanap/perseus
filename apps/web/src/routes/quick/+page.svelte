<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import QuickPuzzleUploader from '$lib/components/QuickPuzzleUploader.svelte';
	import QuickPuzzleList from '$lib/components/QuickPuzzleList.svelte';
	import { createQuick, listQuick, removeQuick } from '$lib/services/quickPuzzle';
	import {
		QUICK_PUZZLE_MAX_COUNT,
		QUICK_PUZZLE_RETENTION_DAYS,
		type StoredQuickPuzzle
	} from '$lib/services/quickPuzzle/types';
	import type { PuzzleAspectRatio } from '@perseus/types';

	let puzzles: StoredQuickPuzzle[] = $state([]);
	let busy = $state(false);
	let progress: { done: number; total: number } | null = $state(null);
	let toast: { message: string; error: boolean } | null = $state(null);

	function refresh() {
		puzzles = listQuick();
	}

	$effect(() => {
		refresh();
	});

	async function handleSubmit({
		file,
		aspectRatio,
		pieceCount,
		name
	}: {
		file: File;
		aspectRatio: PuzzleAspectRatio;
		pieceCount: number;
		name: string;
	}) {
		busy = true;
		toast = null;
		progress = { done: 0, total: pieceCount };
		try {
			const result = await createQuick(file, pieceCount, name, {
				aspectRatio,
				onProgress: (done, total) => {
					progress = { done, total };
				}
			});
			refresh();
			if (!result.persisted) {
				// Session-only fallback: surface the toast briefly before navigating away,
				// since the /quick page unmounts on goto.
				toast = {
					message: 'Storage full — this puzzle will only last for this session.',
					error: false
				};
				await new Promise((r) => setTimeout(r, 1500));
			}
			await goto(resolve('/puzzle/[id]', { id: result.stored.id }));
		} catch (err) {
			console.error('Quick puzzle generation failed:', err);
			toast = {
				message:
					err instanceof Error
						? err.message
						: "Couldn't generate puzzle. Try fewer pieces or a smaller image.",
				error: true
			};
		} finally {
			busy = false;
			progress = null;
		}
	}

	function handleDelete(id: string) {
		removeQuick(id);
		refresh();
	}
</script>

<svelte:head>
	<title>Quick Puzzle | Perseus Arcade</title>
</svelte:head>

<section
	class="mx-auto grid w-full max-w-[60rem] gap-4 px-4 pt-1 pb-12 md:gap-[22px] md:px-7 md:pt-2 md:pb-16"
>
	<PageHeader
		kicker="Stays on this device"
		title="Quick puzzle"
		subtitle={`Play any image right away. Kept here for ${QUICK_PUZZLE_RETENTION_DAYS} days, up to ${QUICK_PUZZLE_MAX_COUNT} puzzles.`}
	/>

	<section class="min-w-0">
		<QuickPuzzleUploader
			onSubmit={handleSubmit}
			onSelectionChange={() => (toast = null)}
			{busy}
			{progress}
		/>
		{#if toast}
			<p
				class={toast.error
					? 'arcade-alert arcade-alert-error mt-3'
					: 'mt-3 text-sm text-(--accent)'}
				role={toast.error ? 'alert' : 'status'}
				data-testid="quick-toast"
			>
				{toast.message}
			</p>
		{/if}
	</section>

	<section class="min-w-0">
		<div class="mb-3 flex items-center gap-3">
			<h2 class="arcade-section-title">My quick puzzles</h2>
			<span class="arcade-chip" data-testid="quick-count-chip">
				{puzzles.length} / {QUICK_PUZZLE_MAX_COUNT}
			</span>
		</div>
		<QuickPuzzleList {puzzles} onDelete={handleDelete} />
	</section>
</section>
