import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import type { PuzzleAspectRatio } from '@perseus/types';
import type { ImageSelectionStatus } from '$lib/services/createImageSelection.svelte';
import PuzzleImagePicker from '../PuzzleImagePicker.svelte';
// The picker has scoped styles but also uses Tailwind utilities and app CSS
// custom properties; import the app stylesheet so computed-style assertions are real.
import '../../../routes/layout.css';

const THUMB_DATA_URL = 'data:image/webp;base64,cHJldmlldw==';

interface PickerProps {
	id: string;
	testId?: string;
	label: string;
	helperText?: string;
	iconPath?: string;
	accept: string;
	aspectRatio: PuzzleAspectRatio;
	fileName: string | null;
	showAspectInCaption?: boolean;
	previewUrl: string | null;
	status: ImageSelectionStatus;
	disabled?: boolean;
	onSelect: (file: File | null) => void;
	onClear: () => void;
}

function pickerProps(overrides: Partial<PickerProps> = {}): PickerProps {
	return {
		id: 'picker-input',
		label: 'Choose an image',
		accept: 'image/png,image/jpeg',
		aspectRatio: '1:1',
		fileName: null,
		previewUrl: null,
		status: 'idle',
		onSelect: vi.fn(),
		onClear: vi.fn(),
		...overrides
	};
}

function stubFile(name = 'pic.png'): File {
	return new File(['data'], name, { type: 'image/png' });
}

function fileInput(): HTMLInputElement {
	return page.getByLabelText('Choose an image').element() as HTMLInputElement;
}

function removeButton(): HTMLButtonElement {
	return page.getByRole('button', { name: 'Remove image' }).element() as HTMLButtonElement;
}

function idleLabel(): HTMLLabelElement {
	return document.querySelector('label[for="picker-input"]')!;
}

/** Real FileList assignment so the native value-clearing behaviour is exercised. */
function setInputFiles(input: HTMLInputElement, files: File[]) {
	const transfer = new DataTransfer();
	for (const file of files) transfer.items.add(file);
	input.files = transfer.files;
}

function dispatchChange(input: HTMLInputElement) {
	input.dispatchEvent(new Event('change', { bubbles: true }));
}

// Anything whose presence around the Remove button would make it accidentally
// activatable or mis-associated.
const INTERACTIVE_ANCESTOR = [
	'button',
	'a',
	'input',
	'select',
	'textarea',
	'summary',
	'label',
	'[role="button"]',
	'[role="link"]',
	'[role="checkbox"]',
	'[role="radio"]',
	'[role="textbox"]',
	'[role="menuitem"]',
	'[role="tab"]',
	'[role="option"]'
].join(', ');

describe('PuzzleImagePicker', () => {
	it('associates the input with the required label as its exact accessible name', async () => {
		await render(
			PuzzleImagePicker,
			pickerProps({ helperText: 'PNG or JPEG up to 10 MB', onSelect: vi.fn() })
		);

		const input = (await page.getByLabelText('Choose an image').element()) as HTMLInputElement;
		expect(input.type).toBe('file');
		// Native association: the visible label element is the input's label.
		expect(Array.from(input.labels ?? [])).toContain(idleLabel());
		expect(input.getAttribute('aria-labelledby')).toBe('picker-input-title');
		expect(document.getElementById('picker-input-title')?.textContent).toBe('Choose an image');
		expect(input.getAttribute('aria-describedby')).toBe('picker-input-helper');
		expect(document.getElementById('picker-input-helper')?.textContent).toBe(
			'PNG or JPEG up to 10 MB'
		);
	});

	it('keeps exactly one labelled file input, visually hidden yet focusable in idle', async () => {
		await render(
			PuzzleImagePicker,
			pickerProps({ helperText: 'PNG or JPEG up to 10 MB', onSelect: vi.fn() })
		);

		const inputs = document.querySelectorAll('input[type="file"]');
		expect(inputs).toHaveLength(1);
		const input = inputs[0] as HTMLInputElement;
		expect(input.getAttribute('aria-describedby')).toBe('picker-input-helper');
		// The referenced element must exist — a dangling ID would still satisfy the attribute.
		expect(document.getElementById('picker-input-helper')?.textContent).toBe(
			'PNG or JPEG up to 10 MB'
		);

		const style = getComputedStyle(input);
		expect(style.display).not.toBe('none');
		expect(style.width).toBe('1px');
		expect(style.clipPath).toBe('inset(50%)');

		input.focus();
		expect(document.activeElement).toBe(input);
	});

	it('shows a focus ring on the visible label while the idle input is focused', async () => {
		await render(PuzzleImagePicker, pickerProps({ onSelect: vi.fn() }));

		const label = idleLabel();
		expect(getComputedStyle(label).display).not.toBe('none');
		const outlineBefore = getComputedStyle(label).outlineStyle;

		fileInput().focus();

		const style = getComputedStyle(label);
		expect(outlineBefore).not.toBe('solid');
		expect(style.outlineStyle).toBe('solid');
		expect(style.outlineWidth).toBe('2px');
	});

	it('keeps input and label mounted but hidden and unfocusable outside idle', async () => {
		const view = await render(PuzzleImagePicker, pickerProps({ onSelect: vi.fn() }));
		const input = fileInput();
		const label = idleLabel();
		const statuses: ImageSelectionStatus[] = ['probing', 'ready', 'preview-failed'];

		for (const status of statuses) {
			await view.rerender({ status, fileName: 'pic.png', previewUrl: null });

			// The very nodes captured in idle — a hidden replacement would fail here.
			expect(await page.getByLabelText('Choose an image').element()).toBe(input);
			expect(input.labels?.[0]).toBe(label);
			expect(input.hasAttribute('hidden')).toBe(true);
			expect(label.hasAttribute('hidden')).toBe(true);
			expect(getComputedStyle(input).display).toBe('none');
			expect(getComputedStyle(label).display).toBe('none');

			input.focus();
			expect(document.activeElement).not.toBe(input);
			label.focus();
			expect(document.activeElement).not.toBe(label);
		}
	});

	it('keeps the aspect ratio visible when a long filename truncates', async () => {
		const fileName = `${'very-long-image-name-'.repeat(80)}.png`;
		await render(
			PuzzleImagePicker,
			pickerProps({
				status: 'ready',
				fileName,
				showAspectInCaption: true,
				aspectRatio: '4:3',
				previewUrl: THUMB_DATA_URL
			})
		);

		const caption = document.querySelector('.preview-file') as HTMLParagraphElement;
		const aspectSpan = caption.querySelector('span:last-child');
		expect(aspectSpan?.textContent).toBe(' · 4:3');
		const nameSpan = caption.querySelector('span:first-child') as HTMLSpanElement;
		const aspect = aspectSpan as HTMLSpanElement;
		expect(nameSpan.scrollWidth).toBeGreaterThan(nameSpan.clientWidth);

		const captionRect = caption.getBoundingClientRect();
		const aspectRect = aspect.getBoundingClientRect();
		expect(aspectRect.width).toBeGreaterThan(0);
		expect(aspectRect.left).toBeGreaterThanOrEqual(captionRect.left);
		expect(aspectRect.right).toBeLessThanOrEqual(captionRect.right);
	});

	it('moves keyboard focus to Remove and keeps it across filled states', async () => {
		const onSelect = vi.fn();
		const view = await render(PuzzleImagePicker, pickerProps({ onSelect }));
		const file = stubFile();

		const input = fileInput();
		input.focus();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
		setInputFiles(input, [file]);
		dispatchChange(input);
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenCalledWith(file);

		await view.rerender({ status: 'probing', fileName: file.name });
		const remove = removeButton();
		expect(document.activeElement).toBe(remove);

		await view.rerender({ status: 'ready', fileName: file.name, previewUrl: THUMB_DATA_URL });
		expect(document.activeElement).toBe(remove);
	});

	it('does not move focus to Remove after a pointer selection', async () => {
		const onSelect = vi.fn();
		const view = await render(PuzzleImagePicker, pickerProps({ onSelect }));
		const file = stubFile();

		const input = fileInput();
		// A cancelled keyboard pick can leave the keyboard-transfer flag pending;
		// the next mouse pick on the visible label must clear it.
		input.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
		idleLabel().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		// Chrome still focuses the input for a mouse pick; focus must stay wherever
		// the browser leaves it rather than jumping onto Remove.
		input.focus();
		setInputFiles(input, [file]);
		dispatchChange(input);

		await view.rerender({ status: 'probing', fileName: file.name });
		expect(document.activeElement).not.toBe(removeButton());
	});

	it('restores focus to the idle chooser after the user removes the image', async () => {
		const onClear = vi.fn();
		const view = await render(
			PuzzleImagePicker,
			pickerProps({ status: 'ready', fileName: 'pic.png', previewUrl: THUMB_DATA_URL, onClear })
		);

		const remove = removeButton();
		remove.focus();
		expect(document.activeElement).toBe(remove);
		remove.click();
		expect(onClear).toHaveBeenCalledTimes(1);

		await view.rerender({ status: 'idle', fileName: null, previewUrl: null });
		expect(document.activeElement).toBe(fileInput());
	});

	it('restores focus after leaving probing only when focus was on a picker control', async () => {
		const view = await render(
			PuzzleImagePicker,
			pickerProps({ status: 'probing', fileName: 'pic.png' })
		);

		// (a) Remove held focus: the chooser regains it.
		removeButton().focus();
		await view.rerender({ status: 'idle', fileName: null, previewUrl: null });
		expect(document.activeElement).toBe(fileInput());

		// (b) An unrelated field held focus: the picker must not steal it.
		await view.rerender({ status: 'probing', fileName: 'pic.png' });
		const other = document.createElement('input');
		other.type = 'text';
		document.body.appendChild(other);
		other.focus();
		await view.rerender({ status: 'idle', fileName: null, previewUrl: null });
		expect(document.activeElement).toBe(other);
		other.remove();
	});

	it('accepts a second change for the same file after returning to idle', async () => {
		const onSelect = vi.fn();
		const view = await render(PuzzleImagePicker, pickerProps({ onSelect }));
		const file = stubFile();

		const input = fileInput();
		setInputFiles(input, [file]);
		expect(input.value).not.toBe('');
		dispatchChange(input);
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenCalledWith(file);
		// The picker reset the input so the same file can be picked again.
		expect(input.value).toBe('');

		await view.rerender({ status: 'probing', fileName: file.name });
		await view.rerender({ status: 'idle', fileName: null, previewUrl: null });

		setInputFiles(input, [file]);
		dispatchChange(input);
		expect(onSelect).toHaveBeenCalledTimes(2);
		expect(onSelect).toHaveBeenNthCalledWith(2, file);
	});

	it('disabled picker neither mutates the input nor notifies the owner', async () => {
		const onSelect = vi.fn();
		const onClear = vi.fn();
		const view = await render(
			PuzzleImagePicker,
			pickerProps({ disabled: true, onSelect, onClear })
		);

		const label = idleLabel();
		const borderBeforeHover = getComputedStyle(label).borderColor;
		await userEvent.hover(label);
		const labelStyle = getComputedStyle(label);
		expect(labelStyle.cursor).toBe('not-allowed');
		expect(labelStyle.opacity).toBe('0.5');
		expect(labelStyle.borderColor).toBe(borderBeforeHover);

		// A change while disabled and idle: no selection and the input keeps its value.
		const input = fileInput();
		input.focus();
		setInputFiles(input, [stubFile()]);
		const valueBeforeChange = input.value;
		expect(valueBeforeChange).not.toBe('');
		dispatchChange(input);
		expect(onSelect).not.toHaveBeenCalled();
		expect(input.value).toBe(valueBeforeChange);

		await view.rerender({ status: 'ready', fileName: 'pic.png', previewUrl: THUMB_DATA_URL });
		// hidden={disabled} keeps Remove mounted but out of the accessibility tree,
		// so a role query cannot see it — locate it by its label attribute instead.
		const removeSelector = 'button[aria-label="Remove image"]';
		const remove = document.querySelector(removeSelector) as HTMLButtonElement;
		expect(remove.hasAttribute('disabled')).toBe(true);
		remove.click();
		// Native .click() is suppressed on disabled buttons; a synthetic event is not.
		remove.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(onClear).not.toHaveBeenCalled();
	});

	it('Remove is a type=button with an accessible name and no interactive ancestor', async () => {
		await render(
			PuzzleImagePicker,
			pickerProps({ status: 'ready', fileName: 'pic.png', previewUrl: THUMB_DATA_URL })
		);

		const remove = await page.getByRole('button', { name: 'Remove image' }).element();
		expect(remove.getAttribute('type')).toBe('button');
		expect(remove.getAttribute('aria-label')).toBe('Remove image');
		// closest() includes the button itself, so start from its parent.
		expect(remove.parentElement?.closest(INTERACTIVE_ANCESTOR)).toBeNull();
	});

	it('gives Remove pointer and keyboard focus styling', async () => {
		await render(
			PuzzleImagePicker,
			pickerProps({ status: 'ready', fileName: 'pic.png', previewUrl: THUMB_DATA_URL })
		);

		const remove = removeButton();
		expect(getComputedStyle(remove).cursor).toBe('pointer');

		await userEvent.tab();
		expect(document.activeElement).toBe(remove);
		expect(remove.matches(':focus-visible')).toBe(true);
		const style = getComputedStyle(remove);
		expect(style.outlineStyle).toBe('solid');
		expect(style.outlineWidth).toBe('2px');
	});

	it('reports an empty change as a null selection', async () => {
		const onSelect = vi.fn();
		await render(PuzzleImagePicker, pickerProps({ onSelect }));

		fileInput().dispatchEvent(new Event('change', { bubbles: true }));
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenCalledWith(null);
	});
});
