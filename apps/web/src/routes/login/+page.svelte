<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { ICONS } from '$lib/constants/icons';
	import { getGoogleLoginUrl } from '$lib/services/api';

	const errorMessages: Record<string, string> = {
		access_denied: 'Google sign in was cancelled or denied. Try again.',
		google_error: 'Google sign in failed. Try again.',
		session_expired: 'The sign in session expired. Start again.',
		not_allowed: 'This Google account is not on the player access list.',
		server_error: 'The sign in service is unavailable right now.'
	};

	const googleLoginUrl = getGoogleLoginUrl('/');
	const errorMessage = $derived.by(() => {
		const code = page.url.searchParams.get('error') ?? '';
		return Object.hasOwn(errorMessages, code) ? errorMessages[code] : null;
	});
</script>

<svelte:head>
	<title>Player Sign In | Perseus</title>
</svelte:head>

<main class="arcade-centered-page">
	<section class="arcade-centered-card arcade-panel-hero">
		<span class="arcade-brand-mark login-brand-mark" aria-hidden="true">
			<svg viewBox="0 0 24 24" fill="currentColor">
				<path d={ICONS.grid} />
			</svg>
		</span>

		<p class="arcade-kicker">Perseus arcade</p>
		<h1 class="arcade-page-title login-title">Player sign in</h1>
		<p class="text-[1.05rem] font-medium text-(--text-1)">
			Sign in to keep your progress and compete.
		</p>

		<ul class="flex flex-wrap justify-center gap-2" role="list">
			<li class="arcade-chip benefit-chip">
				<svg
					class="benefit-icon text-(--gold)"
					viewBox="0 0 24 24"
					fill="currentColor"
					aria-hidden="true"
				>
					<path d={ICONS.star} />
				</svg>
				Best times
			</li>
			<li class="arcade-chip benefit-chip">
				<svg
					class="benefit-icon text-(--accent)"
					viewBox="0 0 24 24"
					fill="currentColor"
					aria-hidden="true"
				>
					<path d="M12 4l9 16H3z" />
				</svg>
				Leaderboard
			</li>
			<li class="arcade-chip benefit-chip">
				<svg
					class="benefit-icon text-(--hot)"
					viewBox="0 0 24 24"
					fill="currentColor"
					aria-hidden="true"
				>
					<path d={ICONS.bolt} />
				</svg>
				Uploads
			</li>
		</ul>

		{#if errorMessage}
			<div class="arcade-alert arcade-alert-error w-full text-left" role="alert">
				<span>
					<span class="alert-mark" aria-hidden="true">⚠</span>
					{errorMessage}
				</span>
			</div>
		{/if}

		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a class="arcade-btn w-full" href={googleLoginUrl}>Sign in with Google</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->

		<a class="login-back" href={resolve('/')}>← Back to arcade</a>
	</section>
</main>

<style>
	.login-brand-mark {
		width: 64px;
		height: 64px;
		border-radius: 20px;
	}

	.login-brand-mark svg {
		width: 34px;
		height: 34px;
	}

	.login-title {
		font-size: 1.45rem;
	}

	.benefit-chip {
		padding: 5px 11px;
		border: 1px solid var(--border-bright);
		background: rgba(10, 6, 32, 0.55);
		color: var(--text-1);
		letter-spacing: 0.04em;
	}

	.benefit-icon {
		width: 0.8rem;
		height: 0.8rem;
	}

	.alert-mark {
		margin-right: 0.35em;
	}

	.login-back {
		padding: 6px 8px;
		font-family: var(--font-display);
		font-size: 0.66rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-2);
		transition: color 150ms ease;
	}

	.login-back:hover {
		color: var(--accent);
	}

	.login-back:focus-visible {
		color: var(--text-0);
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
</style>
