<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import PuzzleCard from '$lib/components/PuzzleCard.svelte';
	import { ICONS } from '$lib/constants/icons';
	import { resolveHighestClearedForFamilies } from '$lib/services/gameplay/highestClearedDifficulty';
	import { statsRevision } from '$lib/services/stats';
	import { playerAuth } from '$lib/stores/playerAuth';
	import { bookmarks } from '$lib/stores/bookmarks';
	import { clearedDifficulties } from '$lib/stores/clearedDifficulties';

	// Auth is observed only to decide presentation; all bookmark
	// network/mutation logic lives in the store.
	const authenticated = $derived($playerAuth.status === 'authenticated');
	const populated = $derived(
		authenticated && $bookmarks.status === 'loaded' && $bookmarks.families.length > 0
	);

	// Cleared difficulty per bookmarked family from local stats + account
	// clears — the same shared read model the Gallery uses. $statsRevision
	// re-runs local discovery when a recordLocalCompletion write lands while
	// this page is mounted.
	const highestClearedByFamily = $derived(
		resolveHighestClearedForFamilies($bookmarks.families, $clearedDifficulties, $statsRevision)
	);

	// Load bookmarks and account clears once the page renders for an
	// authenticated player; the stores dedupe repeat loads.
	$effect(() => {
		if (authenticated) {
			void bookmarks.load();
			void clearedDifficulties.load();
		}
	});
</script>

<section
	class="mx-auto grid w-full max-w-[72rem] gap-4 px-4 pt-1 pb-12 md:gap-[22px] md:px-7 md:pt-2 md:pb-16"
>
	<PageHeader
		kicker="Saved for later"
		title="Bookmarks"
		subtitle="Puzzles you've bookmarked from the arcade."
	>
		{#snippet badge()}
			{#if populated}
				<span class="arcade-chip" data-testid="bookmarks-count">
					{$bookmarks.families.length} SAVED
				</span>
			{/if}
		{/snippet}
	</PageHeader>

	{#if $bookmarks.error && $bookmarks.status !== 'error'}
		<p role="alert" data-testid="bookmarks-mutation-error" class="arcade-alert arcade-alert-error">
			{$bookmarks.error}
		</p>
	{/if}

	{#if $playerAuth.status === 'loading'}
		<p
			data-testid="bookmarks-auth-loading"
			role="status"
			class="arcade-panel px-6 py-10 text-center text-(--text-2)"
		>
			Checking session…
		</p>
	{:else if !authenticated}
		<EmptyState
			icon={ICONS.bookmark}
			title="Sign in to see bookmarks"
			message="Your saved puzzles follow your account across devices."
			testId="bookmarks-sign-in"
		>
			<a class="arcade-btn" href={resolve('/login')}>Sign in</a>
		</EmptyState>
	{:else if $bookmarks.status === 'loading' || $bookmarks.status === 'idle'}
		<p
			data-testid="bookmarks-loading"
			role="status"
			class="arcade-panel px-6 py-10 text-center text-(--text-2)"
		>
			Loading bookmarks…
		</p>
	{:else if $bookmarks.status === 'error'}
		<p role="alert" data-testid="bookmarks-error" class="arcade-alert arcade-alert-error">
			{$bookmarks.error ?? 'Failed to load bookmarks'}
		</p>
		<button
			type="button"
			data-testid="bookmarks-retry"
			class="arcade-btn-ghost justify-self-start"
			onclick={() => void bookmarks.load()}
		>
			Try again
		</button>
	{:else if populated}
		<div
			class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-[18px] xl:grid-cols-4"
			data-testid="bookmarks-grid"
		>
			{#each $bookmarks.families as family (family.id)}
				<PuzzleCard
					{family}
					bookmarked={$bookmarks.ids.includes(family.id)}
					bookmarkPending={$bookmarks.pendingIds.includes(family.id)}
					highestClearedDifficulty={highestClearedByFamily.get(family.id) ?? null}
					onBookmarkToggle={bookmarks.toggle}
				/>
			{/each}
		</div>
	{:else}
		<EmptyState
			icon={ICONS.bookmark}
			title="No bookmarks yet"
			message="Tap the bookmark icon on any puzzle to save it here."
			testId="bookmarks-empty"
		>
			<a class="arcade-btn" href={resolve('/')}>Browse the arcade</a>
		</EmptyState>
	{/if}
</section>

<svelte:head>
	<title>Bookmarks | Perseus</title>
</svelte:head>
