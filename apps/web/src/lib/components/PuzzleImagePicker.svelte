<script lang="ts">
	import { ICONS } from '$lib/constants/icons';
	import { puzzleAspectRatioStyle } from '$lib/constants/puzzleAspect';
	import type { PuzzleAspectRatio } from '@perseus/types';
	import type { ImageSelectionStatus } from '$lib/services/createImageSelection.svelte';

	interface Props {
		id: string;
		testId?: string;
		/** data-testid for the file input itself (form suites locate it directly). */
		inputTestId?: string;
		/** Accessible name of the file input and its visible title. */
		label: string;
		helperText?: string;
		iconPath?: string;
		accept: string;
		aspectRatio: PuzzleAspectRatio;
		fileName: string | null;
		/** Append ` · <ratio>` to the caption (Upload does; Quick's mockup omits it). */
		showAspectInCaption?: boolean;
		previewUrl: string | null;
		status: ImageSelectionStatus;
		disabled?: boolean;
		onSelect: (file: File | null) => void;
		onClear: () => void;
	}

	let {
		id,
		testId,
		inputTestId,
		label,
		helperText,
		iconPath,
		accept,
		aspectRatio,
		fileName,
		showAspectInCaption = false,
		previewUrl,
		status,
		disabled = false,
		onSelect,
		onClear
	}: Props = $props();

	// Display utilities would override the hidden attribute's display:none, so
	// the chooser's dropzone class only applies while it is visible.
	const chooserClass = $derived(status === 'idle' ? 'dropzone' : undefined);

	let inputEl: HTMLInputElement | null = $state(null);
	let removeButton: HTMLButtonElement | null = $state(null);
	// Keyboard focus transfer between the chooser and the remove control.
	let keyboardSelection = false;
	let pendingChooserFocus = false;
	// Whether a picker control held focus before it was hidden or removed; the
	// blur fired by that removal must not erase the evidence before focus is
	// restored.
	let focusWasOnPickerControl = false;
	let prevStatus: ImageSelectionStatus | null = null;

	function handleKeydown(event: KeyboardEvent) {
		keyboardSelection = event.key === ' ' || event.key === 'Enter';
	}

	function handlePointerDown() {
		keyboardSelection = false;
	}

	function handleChange(event: Event) {
		// Disabled pickers must not mutate the input or notify the owner.
		if (disabled) return;
		const input = event.target as HTMLInputElement;
		// Capture before resetting so reselecting the same file fires change again.
		const file = input.files?.[0] ?? null;
		input.value = '';
		onSelect(file);
	}

	function handleClear() {
		if (disabled) return;
		pendingChooserFocus = true;
		onClear();
	}

	$effect.pre(() => {
		// Runs before the DOM update, while an outgoing control is still mounted:
		// snapshot whether it held focus, because the blur fired by hiding or
		// removing it would otherwise erase the evidence before restoration.
		if (prevStatus !== null && status !== prevStatus) {
			focusWasOnPickerControl =
				document.activeElement === removeButton || document.activeElement === inputEl;
		}
		prevStatus = status;
	});

	$effect(() => {
		if (status === 'idle') {
			// The filled controls are gone; return focus to the chooser only when a
			// picker control held it before disappearing, never stealing it from
			// another field.
			if (
				(pendingChooserFocus || focusWasOnPickerControl) &&
				document.activeElement === document.body
			) {
				inputEl?.focus();
			}
			pendingChooserFocus = false;
			focusWasOnPickerControl = false;
			keyboardSelection = false;
		} else if (keyboardSelection && removeButton) {
			// Keyboard activation hid the input; keep focus on the Remove control.
			removeButton.focus();
			keyboardSelection = false;
		}
	});
</script>

<div data-testid={testId} class="h-full">
	{#if status !== 'idle'}
		<div class="preview">
			<!-- One control across probing/ready/preview-failed so it keeps focus; hidden
				while disabled (upload in flight) — the reference shows no Remove then. -->
			<button
				type="button"
				bind:this={removeButton}
				onclick={handleClear}
				class="preview-remove"
				aria-label="Remove image"
				{disabled}
				hidden={disabled}
			>
				<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-4 w-4">
					<path d={ICONS.close} />
				</svg>
			</button>
			<div class="preview-body">
				{#if status === 'ready' && previewUrl}
					<img
						src={previewUrl}
						alt="Preview"
						class="preview-img"
						style={puzzleAspectRatioStyle(aspectRatio)}
					/>
				{/if}
				<div class="w-full min-w-0 text-center">
					<p class="preview-file inline-flex max-w-full items-center">
						<span class="truncate">{fileName}</span>
						{#if showAspectInCaption}
							<span class="shrink-0">{` · ${aspectRatio}`}</span>
						{/if}
					</p>
					{#if status === 'preview-failed'}
						<p class="preview-note">Preview unavailable — you can still continue</p>
					{:else if status === 'probing'}
						<p class="preview-note">Checking image…</p>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	<label for={id} hidden={status !== 'idle'} class={chooserClass} onpointerdown={handlePointerDown}>
		{#if iconPath}
			<span class="drop-icon">
				<svg viewBox="0 0 24 24" fill="currentColor" class="h-[34px] w-[34px]" aria-hidden="true">
					<path d={iconPath} />
				</svg>
			</span>
		{/if}
		<span id="{id}-title" class="drop-title">{label}</span>
		{#if helperText}
			<span id="{id}-helper" class="drop-copy">{helperText}</span>
		{/if}
		<input
			{id}
			bind:this={inputEl}
			type="file"
			data-testid={inputTestId}
			{accept}
			class="sr-only"
			hidden={status !== 'idle'}
			aria-labelledby="{id}-title"
			aria-describedby={helperText ? `${id}-helper` : undefined}
			onkeydown={handleKeydown}
			onchange={handleChange}
			{disabled}
		/>
	</label>
</div>

<style>
	/* Idle chooser tile, per the create-pages mockup: the whole surface is the
	   label, so any click opens the file dialog. */
	.dropzone {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		/* Fill the stretched grid row so the tile border spans the full panel height. */
		height: 100%;
		min-height: 360px;
		padding: 24px;
		border: 2px dashed var(--border-bright);
		border-radius: 22px;
		background:
			radial-gradient(circle at 50% 40%, rgba(0, 240, 255, 0.08), transparent 60%),
			rgba(10, 6, 32, 0.55);
		text-align: center;
		cursor: pointer;
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease;
	}

	.dropzone:hover {
		border-color: var(--accent-dim);
	}

	.dropzone:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--accent-glow);
		outline: 2px solid var(--accent);
		outline-offset: 4px;
	}

	.dropzone:has(input:disabled),
	.dropzone:has(input:disabled):hover {
		border-color: var(--border-bright);
		cursor: not-allowed;
		opacity: 0.5;
	}

	.drop-icon {
		display: grid;
		place-items: center;
		width: 72px;
		height: 72px;
		border-radius: 22px;
		background: linear-gradient(160deg, #5affff, #00c2dc);
		box-shadow:
			0 5px 0 #00707f,
			0 10px 26px rgba(0, 240, 255, 0.35);
		color: #03202a;
	}

	.drop-title {
		margin-top: 8px;
		font-family: var(--font-display);
		font-size: 0.95rem;
		font-weight: 900;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--text-0);
	}

	.drop-copy {
		color: var(--text-2);
		font-size: 1rem;
	}

	/* Filled preview panel holding the single Remove control, per the mockup. */
	.preview {
		position: relative;
		display: grid;
		place-items: center;
		height: 100%;
		min-height: 360px;
		padding: 18px;
		border: 1px solid var(--accent-dim);
		border-radius: 22px;
		background: rgba(10, 6, 32, 0.55);
	}

	.preview-body {
		display: grid;
		justify-items: center;
		width: 100%;
		min-width: 0;
	}

	.preview-img {
		width: min(100%, 320px);
		border-radius: 16px;
		box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
		object-fit: cover;
	}

	.preview-file {
		margin-top: 12px;
		color: var(--text-1);
		font-family: var(--font-mono);
		font-size: 0.8rem;
	}

	.preview-note {
		margin-top: 4px;
		color: var(--text-2);
		font-family: var(--font-mono);
		font-size: 0.62rem;
	}

	.preview-remove {
		position: absolute;
		top: 14px;
		right: 14px;
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border: 1px solid rgba(255, 46, 166, 0.45);
		border-radius: 13px;
		background: rgba(10, 6, 32, 0.8);
		color: var(--hot);
		cursor: pointer;
		transition: opacity 0.15s ease;
	}

	.preview-remove:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.preview-remove[hidden] {
		display: none;
	}

	.preview-remove:hover {
		opacity: 0.8;
	}

	/* Inclusive narrow breakpoint, matching PuzzleCreateLayout's 760px switch. */
	@media (max-width: 760px) {
		.dropzone,
		.preview {
			min-height: 220px;
		}

		.preview-img {
			width: min(100%, 220px);
		}
	}
</style>
