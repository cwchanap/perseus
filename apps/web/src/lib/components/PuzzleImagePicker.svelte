<script lang="ts">
	import type { PuzzleAspectRatio } from '@perseus/types';
	import type { ImageSelectionStatus } from '$lib/services/createImageSelection.svelte';

	interface Props {
		id: string;
		testId?: string;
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

	const ASPECT_STYLE: Record<PuzzleAspectRatio, string> = {
		'1:1': 'aspect-ratio: 1 / 1;',
		'4:3': 'aspect-ratio: 4 / 3;',
		'3:4': 'aspect-ratio: 3 / 4;'
	};

	// Display utilities would override the hidden attribute's display:none, so
	// the chooser's layout classes only apply while it is visible.
	const CHOOSER_CLASSES =
		'flex cursor-pointer flex-col items-center gap-2 focus-within:[outline:2px_solid_var(--accent)] focus-within:[outline-offset:4px]';

	// One filled layout holds both the preview/filename content and the single
	// Remove control, so the button keeps its DOM identity — and focus — across
	// probing/ready/preview-failed transitions.
	const PREVIEW_CLASSES = 'relative mx-auto w-full max-w-80';
	const ROW_CLASSES = 'mx-auto flex w-full max-w-80 items-center justify-between gap-3 px-2 py-1';
	const REMOVE_OVERLAY_CLASSES =
		'absolute top-0 right-0 flex items-center justify-center bg-(--hot) p-1 transition-opacity duration-150 hover:opacity-80';
	const REMOVE_CLASSES =
		'flex items-center justify-center bg-(--hot) p-1 transition-opacity duration-150 hover:opacity-80';

	const chooserClass = $derived(status === 'idle' ? CHOOSER_CLASSES : undefined);
	const filledClass = $derived(status === 'ready' && previewUrl ? PREVIEW_CLASSES : ROW_CLASSES);
	const filledStyle = $derived(
		status === 'ready' && previewUrl ? ASPECT_STYLE[aspectRatio] : undefined
	);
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
	class="border border-dashed border-(--border-bright) bg-(--bg-0) p-6 transition-colors duration-150 hover:border-(--accent-dim)"
>
	{#if status !== 'idle'}
		<div class={filledClass} style={filledStyle}>
			{#if status === 'ready' && previewUrl}
				<img src={previewUrl} alt="Preview" class="h-full w-full object-cover" />
			{:else}
				<div class="min-w-0">
					<p class="truncate text-[0.72rem] font-(--font-mono) tracking-[0.03em] text-(--text-1)">
						{fileName}
					</p>
					{#if status === 'preview-failed'}
						<p class="text-[0.62rem] font-(--font-mono) text-(--text-2)">
							Preview unavailable — still ready to upload
						</p>
					{:else if status === 'probing'}
						<p class="text-[0.62rem] font-(--font-mono) text-(--text-2)">Checking image…</p>
					{/if}
				</div>
			{/if}
			<button
				type="button"
				bind:this={removeButton}
				onclick={handleClear}
				class={removeClass}
				aria-label="Remove image"
				{disabled}
			>
				<span class="text-white">x</span>
			</button>
		</div>
	{/if}

	<label for={id} hidden={status !== 'idle'} class={chooserClass}>
		{#if iconPath}
			<svg viewBox="0 0 24 24" fill="currentColor" class="h-5 w-5" aria-hidden="true">
				<path d={iconPath} />
			</svg>
		{/if}
		<span
			id="{id}-title"
			class="text-[0.6rem] font-(--font-display) font-semibold tracking-[0.2em] text-(--accent)"
		>
			{label}
		</span>
		{#if helperText}
			<span
				id="{id}-helper"
				class="text-[0.62rem] font-(--font-mono) tracking-[0.05em] text-(--text-2)"
			>
				{helperText}
			</span>
		{/if}
		<input
			{id}
			bind:this={inputEl}
			type="file"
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
