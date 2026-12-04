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

	const chooserClass = $derived(status === 'idle' ? CHOOSER_CLASSES : undefined);
	const previewStyle = $derived(ASPECT_STYLE[aspectRatio]);

	let inputEl: HTMLInputElement | null = $state(null);
	let removeButton: HTMLButtonElement | null = $state(null);
	// Keyboard focus transfer between the chooser and the remove control.
	let keyboardSelection = false;
	let pendingChooserFocus = false;

	function handleChange(event: Event) {
		const input = event.target as HTMLInputElement;
		// Capture before resetting so reselecting the same file fires change again.
		const file = input.files?.[0] ?? null;
		input.value = '';
		keyboardSelection = input.matches(':focus');
		onSelect(file);
	}

	function handleClear() {
		pendingChooserFocus = true;
		onClear();
	}

	$effect(() => {
		if (status === 'idle') {
			// The non-idle controls are gone; return focus to the chooser when the
			// disappearing control held it, never stealing it from another field.
			if ((pendingChooserFocus || keyboardSelection) && document.activeElement === document.body) {
				inputEl?.focus();
			}
			pendingChooserFocus = false;
			keyboardSelection = false;
		} else if (keyboardSelection && removeButton) {
			// Keyboard activation hid the input; keep focus inside the picker.
			removeButton.focus();
			keyboardSelection = false;
			pendingChooserFocus = true;
		}
	});
</script>

<div
	data-testid={testId}
	class="border border-dashed border-(--border-bright) bg-(--bg-0) p-6 transition-colors duration-150 hover:border-(--accent-dim)"
>
	{#if status === 'ready' && previewUrl}
		<div class="relative mx-auto w-full max-w-80" style={previewStyle}>
			<img src={previewUrl} alt="Preview" class="h-full w-full object-cover" />
			<button
				type="button"
				bind:this={removeButton}
				onclick={handleClear}
				class="absolute top-0 right-0 flex items-center justify-center bg-(--hot) p-1
transition-opacity duration-150 hover:opacity-80"
				aria-label="Remove image"
			>
				<span class="text-white">x</span>
			</button>
		</div>
	{:else if fileName}
		<div class="mx-auto flex w-full max-w-80 items-center justify-between gap-3 px-2 py-1">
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
			<button
				type="button"
				bind:this={removeButton}
				onclick={handleClear}
				class="flex items-center justify-center bg-(--hot) p-1
transition-opacity duration-150 hover:opacity-80"
				aria-label="Remove image"
			>
				<span class="text-white">x</span>
			</button>
		</div>
	{:else}
		<label for={id} hidden={status !== 'idle'} class={chooserClass}>
			{#if iconPath}
				<svg viewBox="0 0 24 24" fill="currentColor" class="h-5 w-5" aria-hidden="true">
					<path d={iconPath} />
				</svg>
			{/if}
			<span
				class="text-[0.6rem] font-(--font-display) font-semibold tracking-[0.2em] text-(--accent)"
			>
				{label}
			</span>
			{#if helperText}
				<span class="text-[0.62rem] font-(--font-mono) tracking-[0.05em] text-(--text-2)">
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
				onchange={handleChange}
				{disabled}
			/>
		</label>
	{/if}
</div>
