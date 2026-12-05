<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { ApiError, createPlayerPuzzle, getGoogleLoginUrl } from '$lib/services/api';
	import { playerAuth } from '$lib/stores/playerAuth';
	import { PUZZLE_CATEGORIES, type PuzzleCategory } from '$lib/constants/categories';
	import { normalizePuzzleImageFile } from '$lib/services/puzzleImage';
	import { createImageSelection } from '$lib/services/createImageSelection.svelte';
	import DifficultyGems from '$lib/components/DifficultyGems.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import PuzzleCreateLayout from '$lib/components/PuzzleCreateLayout.svelte';
	import PuzzleImagePicker from '$lib/components/PuzzleImagePicker.svelte';
	import { ICONS } from '$lib/constants/icons';
	import { PUZZLE_ASPECT_LABELS } from '$lib/constants/puzzleAspect';
	import {
		DEFAULT_PUZZLE_ASPECT_RATIO,
		MAX_IMAGE_DIMENSION,
		getDifficultyPieceCount,
		isPuzzleAspectRatio,
		type PuzzleAspectRatio
	} from '@perseus/types';

	let name = $state('');
	let category: PuzzleCategory | '' = $state('');
	let aspectRatio = $state<PuzzleAspectRatio>(DEFAULT_PUZZLE_ASPECT_RATIO);
	let uploading = $state(false);
	let formError: string | null = $state(null);
	let successMessage: string | null = $state(null);
	// The decode probe is the real validator: no MIME or size gate here (files
	// with empty or nonstandard types decode fine), normalization re-encodes to
	// JPEG regardless, and MAX_FILE_SIZE applies to the normalized image
	// server-side, so large raw originals must pass through selection to decode.
	const imageSelection = createImageSelection({
		retainBitmap: true,
		onDecodeError: (message) => (formError = message)
	});

	const probing = $derived(imageSelection.status === 'probing');
	const normalizePieceCount = $derived(getDifficultyPieceCount(aspectRatio, 'hard'));
	const googleLoginUrl = $derived(getGoogleLoginUrl('/upload'));

	onMount(() => {
		void playerAuth.refresh();
		return () => {
			// Release the retained bitmap and fence pending selection work; no
			// other cleanup runs on unmount.
			imageSelection.dispose();
		};
	});

	function handleImageSelect(file: File | null) {
		if (!file || uploading) return;

		formError = null;
		successMessage = null;
		void imageSelection.select(file);
	}

	function handleClearImage() {
		// The in-flight upload borrows the retained bitmap; Remove must not
		// close it out from under the pending request.
		if (uploading) return;
		formError = null;
		imageSelection.clear();
	}

	function handleAspectChange(event: Event) {
		const input = event.target as HTMLSelectElement;
		if (!isPuzzleAspectRatio(input.value)) return;
		aspectRatio = input.value;
	}

	function clearForm() {
		name = '';
		category = '';
		aspectRatio = DEFAULT_PUZZLE_ASPECT_RATIO;
		imageSelection.clear();
		formError = null;
	}

	async function handleSubmit(event: Event) {
		event.preventDefault();
		// The disabled button is not a guard: a direct form submit must be
		// ignored while an upload is in flight or the decode probe is pending.
		if (uploading || imageSelection.status === 'probing') return;
		formError = null;
		successMessage = null;

		if (!name.trim()) {
			formError = 'Please enter a puzzle name';
			return;
		}

		const imageFile = imageSelection.file;
		if (!imageFile) {
			formError = 'Please select an image';
			return;
		}

		uploading = true;

		try {
			const normalizedImage = await normalizePuzzleImageFile(
				imageFile,
				{
					aspectRatio,
					pieceCount: normalizePieceCount,
					maxDimension: MAX_IMAGE_DIMENSION,
					type: 'image/jpeg',
					quality: 0.88
				},
				imageSelection.bitmap ?? undefined
			);
			await createPlayerPuzzle(name.trim(), normalizedImage, category || undefined, aspectRatio);
			successMessage =
				'Puzzle family uploaded and accepted for processing. Easy, Normal, and Hard variants will appear in the gallery when ready.';
			clearForm();
		} catch (e) {
			if (e instanceof ApiError) {
				formError = e.message;
			} else if (e instanceof Error) {
				formError = e.message;
			} else {
				formError = 'Failed to upload puzzle';
			}
		} finally {
			uploading = false;
		}
	}
</script>

<svelte:head>
	<title>Upload Puzzle | Perseus</title>
</svelte:head>

<section
	class="mx-auto grid w-full max-w-[60rem] gap-4 px-4 pt-1 pb-12
		md:gap-[22px] md:px-7 md:pt-2 md:pb-16"
>
	<PageHeader
		kicker="Create"
		title="Upload puzzle"
		subtitle="Share an image with the arcade. Easy, Normal and Hard are made for you."
	/>

	{#if $playerAuth.status === 'loading'}
		<div class="arcade-panel px-6 py-10 text-center" role="status">
			<p class="font-(family-name:--font-mono) text-[0.7rem] tracking-[0.18em] text-(--accent)">
				VERIFYING PLAYER...
			</p>
		</div>
	{:else if $playerAuth.status !== 'authenticated'}
		<EmptyState
			icon={ICONS.upload}
			title="Sign in to upload"
			message="Uploaded puzzles are shared with every player in the arcade."
			testId="upload-sign-in"
		>
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a class="arcade-btn signin-cta" href={googleLoginUrl}> Sign in with Google </a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</EmptyState>
	{:else}
		<form onsubmit={handleSubmit} class="grid gap-4 md:gap-[22px]">
			{#if successMessage}
				<div class="arcade-alert arcade-alert-success" role="status">
					<p>
						<svg
							viewBox="0 0 24 24"
							fill="currentColor"
							aria-hidden="true"
							class="inline-block h-4 w-4 align-middle"
						>
							<path d={ICONS.check} />
						</svg>
						{successMessage}
						<a
							href={resolve('/profile')}
							class="font-(family-name:--font-display) text-[0.7rem] font-bold tracking-[0.12em]
								whitespace-nowrap uppercase underline underline-offset-4"
						>
							View my puzzles →
						</a>
					</p>
				</div>
			{/if}

			{#if formError}
				<div class="arcade-alert arcade-alert-error" role="alert">{formError}</div>
			{/if}

			<PuzzleCreateLayout>
				{#snippet image()}
					<PuzzleImagePicker
						id="image-upload"
						label="Choose an image"
						iconPath={ICONS.upload}
						helperText="Any image works. It's cropped and resized for you."
						accept="image/*"
						{aspectRatio}
						showAspectInCaption
						fileName={imageSelection.file?.name ?? null}
						previewUrl={imageSelection.previewUrl}
						status={imageSelection.status}
						disabled={uploading}
						onSelect={handleImageSelect}
						onClear={handleClearImage}
					/>
				{/snippet}

				{#snippet fields()}
					<div class="flex flex-col gap-1.5">
						<label for="name" class="arcade-label">Puzzle name</label>
						<input
							id="name"
							type="text"
							bind:value={name}
							class="arcade-input"
							placeholder="Enter puzzle name"
							disabled={uploading}
						/>
					</div>

					<div class="flex flex-col gap-1.5">
						<label for="aspect-ratio" class="arcade-label">Aspect ratio</label>
						<select
							id="aspect-ratio"
							value={aspectRatio}
							onchange={handleAspectChange}
							disabled={uploading}
							class="arcade-input"
						>
							{#each Object.entries(PUZZLE_ASPECT_LABELS) as [value, label] (value)}
								<option {value}>{label}</option>
							{/each}
						</select>
						<div class="flex flex-wrap items-center gap-3">
							<DifficultyGems
								difficulty="easy"
								pieceCount={getDifficultyPieceCount(aspectRatio, 'easy')}
							/>
							<DifficultyGems
								difficulty="normal"
								pieceCount={getDifficultyPieceCount(aspectRatio, 'normal')}
							/>
							<DifficultyGems
								difficulty="hard"
								pieceCount={getDifficultyPieceCount(aspectRatio, 'hard')}
							/>
						</div>
					</div>

					<div class="flex flex-col gap-1.5">
						<label for="category" class="arcade-label">
							Category <span class="font-normal opacity-60">(optional)</span>
						</label>
						<select id="category" bind:value={category} disabled={uploading} class="arcade-input">
							<option value="">No category</option>
							{#each PUZZLE_CATEGORIES as cat (cat)}
								<option value={cat}>{cat}</option>
							{/each}
						</select>
					</div>

					<button
						type="submit"
						disabled={uploading || probing || !name.trim() || !imageSelection.file}
						class="arcade-btn w-full gap-2"
					>
						<svg
							viewBox="0 0 24 24"
							fill="currentColor"
							aria-hidden="true"
							class="h-[15px] w-[15px]"
						>
							<path d={ICONS.upload} />
						</svg>
						{uploading ? 'UPLOADING...' : probing ? 'CHECKING IMAGE…' : 'UPLOAD PUZZLE'}
					</button>
				{/snippet}
			</PuzzleCreateLayout>
		</form>
	{/if}
</section>

<!-- Unlayered + Svelte-scoped so it beats the unlayered `.arcade-btn` from
	layout.css, which otherwise overrides the Tailwind utilities layer. -->
<style>
	.signin-cta {
		gap: 0.5rem;
		padding: 0.7rem 1.4rem;
		font-size: 0.75rem;
	}
</style>
