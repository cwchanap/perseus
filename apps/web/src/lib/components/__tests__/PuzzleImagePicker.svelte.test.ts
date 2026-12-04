import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import type { PuzzleAspectRatio } from '@perseus/types';
import type { ImageSelectionStatus } from '$lib/services/createImageSelection.svelte';
import PuzzleImagePicker from '../PuzzleImagePicker.svelte';
// The picker styles itself with Tailwind utilities only; import the app
// stylesheet so computed-style assertions (sr-only, focus ring) are real.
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

function selectFiles(input: HTMLInputElement, files: File[]) {
	Object.defineProperty(input, 'files', { value: files, configurable: true });
	input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('PuzzleImagePicker', () => {
	it('associates the input with the required label as its exact accessible name', async () => {
		await render(
			PuzzleImagePicker,
			pickerProps({ helperText: 'PNG or JPEG up to 10 MB', onSelect: vi.fn() })
		);

		const input = await page.getByLabelText('Choose an image').element();
		expect((input as HTMLInputElement).type).toBe('file');
		expect(input.getAttribute('aria-labelledby')).toBe('picker-input-title');
		expect(document.getElementById('picker-input-title')?.textContent).toBe('Choose an image');
		expect(input.getAttribute('aria-describedby')).toBe('picker-input-helper');
		expect(document.getElementById('picker-input-helper')?.textContent).toBe(
			'PNG or JPEG up to 10 MB'
		);
	});

	it('keeps exactly one labelled file input, visually hidden yet focusable in idle', async () => {
		await render(PuzzleImagePicker, pickerProps({ onSelect: vi.fn() }));

		const inputs = document.querySelectorAll('input[type="file"]');
		expect(inputs).toHaveLength(1);
		const input = inputs[0] as HTMLInputElement;
		expect(input.getAttribute('aria-labelledby')).toBe('picker-input-title');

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
		const statuses: ImageSelectionStatus[] = ['probing', 'ready', 'preview-failed'];

		for (const status of statuses) {
			await view.rerender({ status, fileName: 'pic.png', previewUrl: null });

			const input = await page.getByLabelText('Choose an image').element();
			const label = idleLabel();
			expect(input.hasAttribute('hidden')).toBe(true);
			expect(label.hasAttribute('hidden')).toBe(true);
			await expect.element(page.getByLabelText('Choose an image')).not.toBeVisible();
			await expect.element(page.getByText('Choose an image')).not.toBeVisible();

			input.focus();
			expect(document.activeElement).not.toBe(input);
			label.focus();
			expect(document.activeElement).not.toBe(label);
		}
	});

	it('moves keyboard focus to Remove after a selection and keeps it across filled states', async () => {
		const onSelect = vi.fn();
		const view = await render(PuzzleImagePicker, pickerProps({ onSelect }));
		const file = stubFile();

		const input = fileInput();
		input.focus();
		selectFiles(input, [file]);
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenCalledWith(file);

		await view.rerender({ status: 'probing', fileName: file.name });
		const remove = removeButton();
		expect(document.activeElement).toBe(remove);

		await view.rerender({ status: 'ready', fileName: file.name, previewUrl: THUMB_DATA_URL });
		expect(document.activeElement).toBe(remove);
	});

	it('restores focus to the idle chooser after the user removes the image', async () => {
		const onClear = vi.fn();
		const view = await render(
			PuzzleImagePicker,
			pickerProps({ status: 'ready', fileName: 'pic.png', previewUrl: THUMB_DATA_URL, onClear })
		);

		await removeButton().click();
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
		selectFiles(input, [file]);
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(input.value).toBe('');

		await view.rerender({ status: 'probing', fileName: file.name });
		await view.rerender({ status: 'idle', fileName: null, previewUrl: null });

		selectFiles(input, [file]);
		expect(onSelect).toHaveBeenCalledTimes(2);
		expect(onSelect).toHaveBeenNthCalledWith(2, file);
	});

	it('disabled picker neither mutates the input nor notifies the owner', async () => {
		const onSelect = vi.fn();
		const onClear = vi.fn();
		await render(
			PuzzleImagePicker,
			pickerProps({
				disabled: true,
				status: 'ready',
				fileName: 'pic.png',
				previewUrl: THUMB_DATA_URL,
				onSelect,
				onClear
			})
		);

		const input = fileInput();
		input.focus();
		selectFiles(input, [stubFile()]);
		expect(onSelect).not.toHaveBeenCalled();

		const remove = removeButton();
		expect(remove.hasAttribute('disabled')).toBe(true);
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
		expect(remove.closest('label')).toBeNull();
		expect(remove.parentElement?.closest('a, button, input, select, textarea')).toBeNull();
	});

	it('reports an empty change as a null selection', async () => {
		const onSelect = vi.fn();
		await render(PuzzleImagePicker, pickerProps({ onSelect }));

		fileInput().dispatchEvent(new Event('change', { bubbles: true }));

		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenCalledWith(null);
	});
});
