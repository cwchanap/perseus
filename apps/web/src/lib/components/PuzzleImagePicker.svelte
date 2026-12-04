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
		previewUrl,
		status,
		disabled = false,
		onSelect,
		onClear
	}: Props = $props();

	// Display utilities would override the hidden attribute's display:none, so
	// the chooser's layout classes only apply while it is visible.
	const CHOOSER_CLASSES =
		'flex cursor-pointer flex-col items-center gap-2 focus-within:[outline:2px_solid_var(--accent)] focus-within:[outline-offset:4px]';

	// One filled layout holds the preview/filename content and the single Remove
	// control, so the button keeps its DOM identity — and focus — across
	// probing/ready/preview-failed transitions.
	const FILLED_CLASSES = 'relative flex w-full max-w-[320px] flex-col items-center gap-3';
	const CROP_CLASSES = 'w-full overflow-hidden';
	const REMOVE_OVERLAY_CLASSES =
		'absolute top-0 right-0 flex items-center justify-center bg-(--hot) p-1 transition-opacity duration-150 hover:opacity-80';
	const REMOVE_CLASSES =
		'flex items-center justify-center bg-(--hot) p-1 transition-opacity duration-150 hover:opacity-80';

	const chooserClass = $derived(status === 'idle' ? CHOOSER_CLASSES : undefined);
	const removeClass = $derived(
		status === 'ready' && previewUrl ? REMOVE_OVERLAY_CLASSES : REMOVE_CLASSES
	);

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

	function handleChange(event: Event) {
		// Disabled pickers must not mutate the input or notify the owner.
		if (disabled) return;
		const input = event.target as HTMLInputElement;
		// Capture before resetting so reselecting the same file fires change again.
		const file = input.files?.[0] ?? null;
		input.value = '';
		keyboardSelection = input.matches(':focus');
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

<div
	data-testid={testId}
	class="dropzone p-6 {status === 'idle'
		? 'border-2 border-dashed border-(--border-bright) transition-colors duration-150 hover:border-(--accent-dim)'
		: 'filled flex min-h-[360px] flex-col items-center justify-center border-2 border-(--accent)'}"
>
	{#if status !== 'idle'}
		<div class="picker-filled {FILLED_CLASSES}">
			{#if status === 'ready' && previewUrl}
				<div class={CROP_CLASSES} style={puzzleAspectRatioStyle(aspectRatio)}>
					<img src={previewUrl} alt="Preview" class="h-full w-full object-cover" />
				</div>
			{/if}
			<div class="w-full min-w-0 text-center">
				<p
					class="truncate font-(family-name:--font-mono) text-[0.72rem] tracking-[0.03em] text-(--text-1)"
				>
					{fileName}
				</p>
				{#if status === 'preview-failed'}
					<p class="font-(family-name:--font-mono) text-[0.62rem] text-(--text-2)">
						Preview unavailable — you can still continue
					</p>
				{:else if status === 'probing'}
					<p class="font-(family-name:--font-mono) text-[0.62rem] text-(--text-2)">
						Checking image…
					</p>
				{/if}
			</div>
			<button
				type="button"
				bind:this={removeButton}
				onclick={handleClear}
				class={removeClass}
				aria-label="Remove image"
				{disabled}
			>
				<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-4 w-4 text-white">
					<path d={ICONS.close} />
				</svg>
			</button>
		</div>
	{/if}

	<label for={id} hidden={status !== 'idle'} class={chooserClass}>
		{#if iconPath}
			<span class="flex size-[72px] items-center justify-center border border-(--accent-dim)">
				<svg
					viewBox="0 0 24 24"
					fill="currentColor"
					class="h-8 w-8 text-(--accent)"
					aria-hidden="true"
				>
					<path d={iconPath} />
				</svg>
			</span>
		{/if}
		<span
			id="{id}-title"
			class="font-(family-name:--font-display) text-[0.6rem] font-semibold tracking-[0.2em] text-(--accent)"
		>
			{label}
		</span>
		{#if helperText}
			<span
				id="{id}-helper"
				class="font-(family-name:--font-mono) text-[0.62rem] tracking-[0.05em] text-(--text-2)"
			>
				{helperText}
			</span>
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
			onchange={handleChange}
			{disabled}
		/>
	</label>
</div>

<style>
	/* Cyan glow surfacing the dropzone/preview panel, per the create-pages spec. */
	.dropzone {
		border-radius: 22px;
		background-color: var(--bg-0);
		background-image: radial-gradient(
			circle at 50% 0%,
			color-mix(in srgb, var(--accent) 18%, transparent),
			transparent 70%
		);
	}

	/* Inclusive narrow breakpoint, matching PuzzleCreateLayout's 760px switch. */
	@media (max-width: 760px) {
		.dropzone.filled {
			min-height: 220px;
		}

		.picker-filled {
			max-width: 220px;
		}
	}
</style>
