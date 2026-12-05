<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		getAllowedPieceCountsForAspectRatio,
		isPuzzleAspectRatio,
		type PuzzleAspectRatio
	} from '@perseus/types';
	import {
		QUICK_PUZZLE_ALLOWED_MIME_LABELS,
		QUICK_PUZZLE_ALLOWED_MIMES,
		QUICK_PUZZLE_DEFAULT_ASPECT_RATIO,
		QUICK_PUZZLE_DEFAULT_PIECES,
		QUICK_PUZZLE_MAX_PIECES,
		QUICK_PUZZLE_MAX_UPLOAD_BYTES,
		QUICK_PUZZLE_MIN_PIECES
	} from '$lib/services/quickPuzzle/types';
	import {
		validateQuickPuzzleBrowser,
		validateUploadFile
	} from '$lib/services/quickPuzzle/generator';
	import { createImageSelection } from '$lib/services/createImageSelection.svelte';
	import PuzzleCreateLayout from '$lib/components/PuzzleCreateLayout.svelte';
	import PuzzleImagePicker from '$lib/components/PuzzleImagePicker.svelte';
	import { ICONS } from '$lib/constants/icons';
	import { PUZZLE_ASPECT_LABELS } from '$lib/constants/puzzleAspect';

	interface SubmitArgs {
		file: File;
		aspectRatio: PuzzleAspectRatio;
		pieceCount: number;
		name: string;
	}

	interface Props {
		onSubmit: (args: SubmitArgs) => void;
		onSelectionChange?: () => void;
		busy?: boolean;
		progress?: { done: number; total: number } | null;
	}

	let { onSubmit, onSelectionChange, busy = false, progress = null }: Props = $props();

	let name = $state('');
	let aspectRatio = $state<PuzzleAspectRatio>(QUICK_PUZZLE_DEFAULT_ASPECT_RATIO);
	let pieceCount = $state(QUICK_PUZZLE_DEFAULT_PIECES);
	let error = $state<string | null>(null);
	const selection = createImageSelection({
		retainBitmap: false,
		onDecodeError: (message) => (error = message)
	});
	const checking = $derived(selection.status === 'probing');
	onDestroy(() => selection.dispose());

	const acceptTypes = QUICK_PUZZLE_ALLOWED_MIMES.join(',');
	const typeLabels = QUICK_PUZZLE_ALLOWED_MIMES.map(
		(mime) => QUICK_PUZZLE_ALLOWED_MIME_LABELS[mime]
	);
	const typeList = `${typeLabels.slice(0, -1).join(', ')} or ${typeLabels[typeLabels.length - 1]}`;
	const imageHelperText = `${typeList}, up to ${QUICK_PUZZLE_MAX_UPLOAD_BYTES / (1024 * 1024)} MB.`;

	const defaultPiecesByAspect: Record<PuzzleAspectRatio, number> = {
		'1:1': QUICK_PUZZLE_DEFAULT_PIECES,
		'4:3': 48,
		'3:4': 48
	};
	const allowedPieceCounts = $derived(
		getAllowedPieceCountsForAspectRatio(
			aspectRatio,
			QUICK_PUZZLE_MIN_PIECES,
			QUICK_PUZZLE_MAX_PIECES
		)
	);
	const pieceRangeMessage = $derived(`Choose a valid ${aspectRatio} piece count.`);

	function deriveName(filename: string): string {
		const dot = filename.lastIndexOf('.');
		const stem = dot > 0 ? filename.slice(0, dot) : filename;
		return stem.slice(0, 80);
	}

	async function handleFileSelect(next: File | null) {
		if (busy) return;
		onSelectionChange?.();
		error = null;

		if (!next) {
			selection.clear();
			return;
		}
		try {
			validateQuickPuzzleBrowser();
			validateUploadFile(next);
		} catch (e) {
			selection.clear();
			error = (e as Error).message;
			return;
		}

		const ok = await selection.select(next);
		if (
			ok &&
			selection.file === next &&
			(selection.status === 'ready' || selection.status === 'preview-failed') &&
			!name
		) {
			name = deriveName(next.name);
		}
	}

	function handleClear() {
		if (busy) return;
		onSelectionChange?.();
		error = null;
		selection.clear();
	}

	function handlePieceInput(event: Event) {
		const target = event.target as HTMLSelectElement;
		const raw = target.value;
		const parsed = Number.parseInt(raw, 10);
		pieceCount = Number.isFinite(parsed) ? parsed : 0;
	}

	function handleAspectChange(event: Event) {
		const target = event.target as HTMLSelectElement;
		if (!isPuzzleAspectRatio(target.value)) return;

		aspectRatio = target.value;
		const nextAllowed = getAllowedPieceCountsForAspectRatio(
			aspectRatio,
			QUICK_PUZZLE_MIN_PIECES,
			QUICK_PUZZLE_MAX_PIECES
		);
		if (!nextAllowed.includes(pieceCount)) {
			pieceCount = defaultPiecesByAspect[aspectRatio] ?? nextAllowed[0] ?? 0;
		}
	}

	function handleSubmit(event: Event) {
		event.preventDefault();
		// The disabled button is not a guard: a direct form submit must be
		// ignored while generation runs or the decode probe is pending.
		if (busy || checking) return;
		error = null;

		const file = selection.file;
		if (!file) {
			error = 'Please choose an image.';
			return;
		}
		if (
			!Number.isInteger(pieceCount) ||
			pieceCount < QUICK_PUZZLE_MIN_PIECES ||
			pieceCount > QUICK_PUZZLE_MAX_PIECES ||
			!allowedPieceCounts.includes(pieceCount)
		) {
			error = pieceRangeMessage;
			return;
		}

		onSubmit({ file, aspectRatio, pieceCount, name: name.trim() || deriveName(file.name) });
	}

	const progressPct = $derived(
		progress && progress.total > 0
			? Math.min(100, Math.max(0, Math.round((progress.done / progress.total) * 100)))
			: 0
	);
	let widthStyle = $derived(`width: ${progressPct}%;`);
</script>

<form class="quick-uploader" onsubmit={handleSubmit} novalidate data-testid="quick-uploader">
	<PuzzleCreateLayout>
		{#snippet image()}
			<PuzzleImagePicker
				id="quick-uploader-image"
				inputTestId="quick-uploader-file"
				label="Choose an image"
				helperText={imageHelperText}
				iconPath={ICONS.bolt}
				accept={acceptTypes}
				{aspectRatio}
				fileName={selection.file?.name ?? null}
				previewUrl={selection.previewUrl}
				status={selection.status}
				disabled={busy}
				onSelect={handleFileSelect}
				onClear={handleClear}
			/>
		{/snippet}

		{#snippet fields()}
			<div class="flex flex-col gap-1.5">
				<label for="quick-uploader-name" class="arcade-label">Name</label>
				<input
					id="quick-uploader-name"
					type="text"
					class="arcade-input"
					bind:value={name}
					maxlength="80"
					disabled={busy}
					data-testid="quick-uploader-name"
				/>
			</div>

			<div class="flex flex-col gap-1.5">
				<label for="quick-uploader-aspect" class="arcade-label">Aspect Ratio</label>
				<select
					id="quick-uploader-aspect"
					class="arcade-input"
					value={aspectRatio}
					onchange={handleAspectChange}
					disabled={busy}
					data-testid="quick-uploader-aspect"
				>
					{#each Object.entries(PUZZLE_ASPECT_LABELS) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</div>

			<div class="flex flex-col gap-1.5">
				<label for="quick-uploader-pieces" class="arcade-label">Pieces</label>
				<select
					id="quick-uploader-pieces"
					class="arcade-input"
					value={pieceCount}
					onchange={handlePieceInput}
					disabled={busy}
					data-testid="quick-uploader-pieces"
				>
					{#each allowedPieceCounts as count (count)}
						<option value={count}>{count}</option>
					{/each}
				</select>
			</div>

			{#if error}
				<p class="arcade-alert arcade-alert-error" role="alert" data-testid="quick-uploader-error">
					{error}
				</p>
			{/if}

			{#if busy && progress}
				<div class="progress" data-testid="quick-uploader-progress">
					<div
						class="progress-bar"
						role="progressbar"
						aria-label="Generating pieces"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={progressPct}
					>
						<span style={widthStyle}></span>
					</div>
					<p class="progress-label">
						Generating piece {progress.done}/{progress.total}…
					</p>
				</div>
			{/if}

			<button
				type="submit"
				class="arcade-btn w-full gap-2"
				disabled={busy || checking || !selection.file}
				data-testid="quick-uploader-submit"
			>
				<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-[15px] w-[15px]">
					<path d={ICONS.bolt} />
				</svg>
				{busy ? 'Generating…' : 'Create Puzzle'}
			</button>
		{/snippet}
	</PuzzleCreateLayout>
</form>

<style>
	/* Generation progress, per the create-pages mockup. */
	.progress {
		display: grid;
		gap: 6px;
	}

	.progress-bar {
		height: 10px;
		overflow: hidden;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.08);
	}

	.progress-bar > span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #00c2dc, #5affff);
		box-shadow: 0 0 12px var(--accent);
	}

	.progress-label {
		color: var(--text-1);
		font-family: var(--font-mono);
		font-size: 0.8rem;
	}
</style>
