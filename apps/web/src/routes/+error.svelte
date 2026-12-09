<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';

	let showGoBack = $state(false);

	function getSafeErrorMessage(error: unknown): string | null {
		if (!error || typeof error !== 'object') return null;

		const anyError = error as Record<string, unknown>;
		const status = typeof anyError.status === 'number' ? anyError.status : null;
		const name = typeof anyError.name === 'string' ? anyError.name : null;

		if (name === 'TypeError') {
			return 'Network error. Please check your connection and try again.';
		}

		if (status === 401) return 'Your session has expired. Please log in again.';
		if (status === 403) return 'You do not have permission to view this page.';
		if (status === 413) return 'That file is too large. Please try a smaller one.';
		if (status && status >= 500) return 'The server encountered an error. Please try again later.';
		if (status && status >= 400) return 'Something went wrong. Please try again.';

		return null;
	}

	function canSafelyGoBack(): boolean {
		if (typeof window === 'undefined') return false;

		let referrerUrl: URL | null = null;
		try {
			if (document.referrer) {
				referrerUrl = new URL(document.referrer);
			}
		} catch {
			referrerUrl = null;
		}

		const isSameOrigin = referrerUrl?.origin === window.location.origin;
		const isDifferentPage =
			referrerUrl !== null &&
			(referrerUrl.pathname !== window.location.pathname ||
				referrerUrl.search !== window.location.search);

		return window.history.length > 1 && isSameOrigin && isDifferentPage;
	}

	function handleGoBack() {
		if (canSafelyGoBack()) {
			window.history.back();
			return;
		}

		void goto(resolve('/'));
	}

	onMount(() => {
		showGoBack = canSafelyGoBack();
	});
</script>

<svelte:head>
	<title>Error | Perseus</title>
</svelte:head>

<main class="arcade-centered-page">
	<section class="arcade-centered-card arcade-panel-hero error-card">
		<div class="error-status">
			{page.status}
		</div>
		<h1 class="arcade-page-title error-title">
			{#if page.status === 404}
				Sector not found
			{:else}
				System error
			{/if}
		</h1>
		<p class="text-[1.05rem] font-medium text-(--text-2)">
			{#if page.status === 404}
				The mission you're looking for doesn't exist or has been removed.
			{:else if page.error}
				{getSafeErrorMessage(page.error) ?? 'An unexpected error occurred. Please try again.'}
			{:else}
				An unexpected error occurred. Please try again.
			{/if}
		</p>
		<div class="error-actions flex w-full flex-wrap justify-center">
			<a class="arcade-btn error-action" href={resolve('/')}>Return to arcade</a>
			{#if showGoBack}
				<button type="button" class="arcade-btn-ghost error-action" onclick={() => handleGoBack()}>
					Go back
				</button>
			{/if}
		</div>
	</section>
</main>

<style>
	.error-card {
		border-color: var(--hot-dim);
		box-shadow:
			0 14px 34px rgba(0, 0, 0, 0.5),
			0 0 0 1px var(--hot-glow);
	}

	.error-status {
		color: var(--hot);
		font-family: var(--font-display);
		font-size: clamp(3.5rem, 20vw, 5.5rem);
		font-weight: 900;
		letter-spacing: 0.08em;
		line-height: 1;
		text-shadow:
			0 0 30px var(--hot),
			0 0 60px var(--hot-glow);
	}

	.error-title {
		font-size: 1.45rem;
	}

	.error-actions {
		gap: 10px;
		margin-top: 10px;
	}

	/* Space both actions for one desktop row, matching the mockup reference. */
	.error-action {
		padding: 0.7rem 1.4rem;
		font-size: 0.75rem;
		white-space: nowrap;
	}
</style>
