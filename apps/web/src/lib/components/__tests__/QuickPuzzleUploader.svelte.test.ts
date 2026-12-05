import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import QuickPuzzleUploader from '../QuickPuzzleUploader.svelte';
import {
	QUICK_PUZZLE_ALLOWED_MIME_LABELS,
	QUICK_PUZZLE_ALLOWED_MIMES,
	QUICK_PUZZLE_MAX_UPLOAD_BYTES
} from '$lib/services/quickPuzzle/types';

function makeFile(name: string, type: string, sizeBytes = 100): File {
	return new File([new Uint8Array(sizeBytes)], name, { type });
}

function makeFileList(files: File[]): FileList {
	const dt = new DataTransfer();
	for (const f of files) dt.items.add(f);
	return dt.files;
}

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
	let resolve!: (value: T) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

function fakeBitmap(): ImageBitmap {
	return { width: 800, height: 600, close: vi.fn() };
}

const THUMBNAIL_DATA_URL = 'data:image/webp;base64,AAAA';

let decode: Mock;

beforeEach(() => {
	// The synthetic fixtures are not decodable images; stub the decode probe so
	// selection reaches the thumbnail render, and stub the canvas calls the
	// thumbnail path makes. Focused regressions re-route `decode` through a
	// deferred queue to control the probe.
	decode = vi.fn(async () => fakeBitmap());
	vi.stubGlobal('createImageBitmap', decode);
	vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
		drawImage: vi.fn()
	} as unknown as CanvasRenderingContext2D);
	vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(THUMBNAIL_DATA_URL);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

/** Route every createImageBitmap call through a deferred the test resolves. */
function deferDecode(): Deferred<ImageBitmap>[] {
	const queue: Deferred<ImageBitmap>[] = [];
	decode.mockImplementation(() => {
		const pending = deferred<ImageBitmap>();
		queue.push(pending);
		return pending.promise;
	});
	return queue;
}

describe('QuickPuzzleUploader', () => {
	it('disables submit until a file is selected', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const submit = page.getByRole('button', { name: /create puzzle/i });
		await expect.element(submit).toBeDisabled();
		// The E2E-relied-on testid resolves to the picker's file input.
		expect(page.getByTestId('quick-uploader-file').element()).toBe(
			await page.getByLabelText(/image/i).element()
		);
	});

	it('derives the accepted types and helper text from the upload constants', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });

		const input = (await page.getByTestId('quick-uploader-file').element()) as HTMLInputElement;
		expect(input.getAttribute('accept')).toBe(QUICK_PUZZLE_ALLOWED_MIMES.join(','));
		const helper = document.getElementById('quick-uploader-image-helper');
		expect(helper).not.toBeNull();
		for (const mime of QUICK_PUZZLE_ALLOWED_MIMES) {
			expect(helper?.textContent).toContain(QUICK_PUZZLE_ALLOWED_MIME_LABELS[mime]);
		}
		expect(helper?.textContent).toContain(`${QUICK_PUZZLE_MAX_UPLOAD_BYTES / (1024 * 1024)} MB`);
	});

	it('auto-fills name from filename', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('beach.jpg', 'image/jpeg')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));

		const nameInput = page.getByLabelText(/name/i);
		await expect.element(nameInput).toHaveValue('beach');
	});

	it('shows inline error for unsupported MIME', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('a.gif', 'image/gif')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		await expect.element(page.getByText(/JPEG, PNG, or WebP/)).toBeInTheDocument();
	});

	it('reports an unsupported browser instead of misreading the file as corrupt', async () => {
		vi.stubGlobal('createImageBitmap', undefined);
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('a.jpg', 'image/jpeg')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));

		const alert = page.getByRole('alert');
		await expect.element(alert).toHaveTextContent("Your browser doesn't support quick puzzles.");
		expect(page.getByText("Couldn't read this image").query()).toBeNull();
		await expect.element(page.getByLabelText(/name/i)).toHaveValue('');
	});

	it('shows inline error for files > 20 MB', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([
			makeFile('big.jpg', 'image/jpeg', 21 * 1024 * 1024)
		]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		await expect.element(page.getByText(/max 20 MB/i)).toBeInTheDocument();
	});

	it('rejects piece counts outside 4–100', async () => {
		const onSubmit = vi.fn();
		render(QuickPuzzleUploader, { onSubmit });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('a.jpg', 'image/jpeg')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));

		const pieceInput = await page.getByLabelText(/pieces/i).element();
		(pieceInput as HTMLInputElement).value = '3';
		(pieceInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));

		const submit = page.getByRole('button', { name: /create puzzle/i });
		await submit.click();
		expect(onSubmit).not.toHaveBeenCalled();
		await expect.element(page.getByText(/valid 1:1 piece count/i)).toBeInTheDocument();
	});

	it('limits piece choices to the selected aspect ratio', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });

		const aspectSelect = await page.getByLabelText(/aspect ratio/i).element();
		(aspectSelect as HTMLSelectElement).value = '4:3';
		(aspectSelect as HTMLSelectElement).dispatchEvent(new Event('change', { bubbles: true }));

		const pieceSelect = await page.getByLabelText(/pieces/i).element();
		const values = Array.from((pieceSelect as HTMLSelectElement).options).map(
			(option) => option.value
		);

		expect(values).toEqual(['12', '48']);
		expect((pieceSelect as HTMLSelectElement).value).toBe('48');
	});

	it('calls onSubmit with file + aspectRatio + pieceCount + name', async () => {
		const onSubmit = vi.fn();
		render(QuickPuzzleUploader, { onSubmit });
		const file = makeFile('forest.jpg', 'image/jpeg');
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([file]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));

		const aspectSelect = await page.getByLabelText(/aspect ratio/i).element();
		(aspectSelect as HTMLSelectElement).value = '3:4';
		(aspectSelect as HTMLSelectElement).dispatchEvent(new Event('change', { bubbles: true }));

		const submit = page.getByRole('button', { name: /create puzzle/i });
		await submit.click();
		expect(onSubmit).toHaveBeenCalledWith({
			file,
			aspectRatio: '3:4',
			pieceCount: 48,
			name: 'forest'
		});
	});

	it('clears file when no file selected in change event', async () => {
		const onSubmit = vi.fn();
		render(QuickPuzzleUploader, { onSubmit });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('a.jpg', 'image/jpeg')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		const submit = page.getByRole('button', { name: /create puzzle/i });
		await expect.element(submit).toBeEnabled();
		(fileInput as HTMLInputElement).files = makeFileList([]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		await expect.element(submit).toBeDisabled();
	});

	it('clears the selection from the picker remove control', async () => {
		const onSelectionChange = vi.fn();
		render(QuickPuzzleUploader, { onSubmit: vi.fn(), onSelectionChange });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('a.jpg', 'image/jpeg')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		const submit = page.getByRole('button', { name: /create puzzle/i });
		await expect.element(submit).toBeEnabled();

		onSelectionChange.mockClear();
		await page.getByRole('button', { name: /remove image/i }).click();

		await expect.element(submit).toBeDisabled();
		expect(onSelectionChange).toHaveBeenCalledOnce();
	});

	it('derives name from filename without extension', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('nodot', 'image/jpeg')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		await expect.element(page.getByLabelText(/name/i)).toHaveValue('nodot');
	});

	it('uses derived name when name field is empty on submit', async () => {
		const onSubmit = vi.fn();
		render(QuickPuzzleUploader, { onSubmit });
		const file = makeFile('forest.jpg', 'image/jpeg');
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([file]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		await page.getByLabelText(/name/i).fill('');
		const submit = page.getByRole('button', { name: /create puzzle/i });
		await submit.click();
		expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'forest' }));
	});

	it('does not change aspect ratio for invalid value', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const aspectSelect = await page.getByLabelText(/aspect ratio/i).element();
		(aspectSelect as HTMLSelectElement).value = '16:9';
		(aspectSelect as HTMLSelectElement).dispatchEvent(new Event('change', { bubbles: true }));
		const pieceSelect = await page.getByLabelText(/pieces/i).element();
		const values = Array.from((pieceSelect as HTMLSelectElement).options).map(
			(option) => option.value
		);
		expect(values).toContain('16');
	});

	it('shows progress bar when busy and progress provided', async () => {
		render(QuickPuzzleUploader, {
			onSubmit: vi.fn(),
			busy: true,
			progress: { done: 2, total: 4 }
		});
		await expect.element(page.getByText(/Generating piece 2\/4/)).toBeInTheDocument();
	});

	it('shows generating text when busy', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn(), busy: true });
		await expect.element(page.getByRole('button', { name: /generating/i })).toBeInTheDocument();
	});

	it('resets piece count to default when switching aspect ratio', async () => {
		const onSubmit = vi.fn();
		render(QuickPuzzleUploader, { onSubmit });
		const file = makeFile('test.jpg', 'image/jpeg');
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([file]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		const aspectSelect = await page.getByLabelText(/aspect ratio/i).element();
		(aspectSelect as HTMLSelectElement).value = '4:3';
		(aspectSelect as HTMLSelectElement).dispatchEvent(new Event('change', { bubbles: true }));
		const submit = page.getByRole('button', { name: /create puzzle/i });
		await submit.click();
		expect(onSubmit).toHaveBeenCalledWith(
			expect.objectContaining({ pieceCount: 48, aspectRatio: '4:3' })
		);
	});

	it('hides error after selecting a valid file', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const fileInput = await page.getByLabelText(/image/i).element();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('a.gif', 'image/gif')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		await expect.element(page.getByText(/JPEG, PNG, or WebP/)).toBeInTheDocument();
		(fileInput as HTMLInputElement).files = makeFileList([makeFile('b.jpg', 'image/jpeg')]);
		(fileInput as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
		await expect.element(page.getByText(/JPEG, PNG, or WebP/)).not.toBeInTheDocument();
	});

	it('hides progress bar when busy without progress data', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn(), busy: true });
		await expect.element(page.getByRole('button', { name: /generating/i })).toBeInTheDocument();
		await expect.element(page.getByTestId('quick-uploader-progress')).not.toBeInTheDocument();
	});

	it('shows progress section when total is zero', async () => {
		render(QuickPuzzleUploader, {
			onSubmit: vi.fn(),
			busy: true,
			progress: { done: 0, total: 0 }
		});
		await expect.element(page.getByTestId('quick-uploader-progress')).toBeVisible();
		await expect.element(page.getByText(/Generating piece 0\/0/)).toBeInTheDocument();
	});

	it('decode rejection leaves an empty name and exactly one alert', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const decodes = deferDecode();
		const input = (await page.getByLabelText(/image/i).element()) as HTMLInputElement;
		input.files = makeFileList([makeFile('broken.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));

		decodes[0].reject(new Error('bad image'));
		const alert = page.getByRole('alert');
		await expect.element(alert).toHaveTextContent("Couldn't read this image");
		expect(alert.elements()).toHaveLength(1);
		await expect.element(page.getByLabelText(/name/i)).toHaveValue('');
	});

	it('next valid selection clears the alert and autofills its name', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const decodes = deferDecode();
		const input = (await page.getByLabelText(/image/i).element()) as HTMLInputElement;
		input.files = makeFileList([makeFile('broken.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));
		decodes[0].reject(new Error('bad image'));
		const alert = page.getByRole('alert');
		await expect.element(alert).toHaveTextContent("Couldn't read this image");
		expect(alert.elements()).toHaveLength(1);

		input.files = makeFileList([makeFile('sunset.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));
		decodes[1].resolve(fakeBitmap());
		await expect.element(page.getByLabelText(/name/i)).toHaveValue('sunset');
		await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
	});

	it('manual name typed during the probe survives the decode', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const decodes = deferDecode();
		const input = (await page.getByLabelText(/image/i).element()) as HTMLInputElement;
		input.files = makeFileList([makeFile('beach.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));

		await page.getByLabelText(/name/i).fill('My puzzle');
		decodes[0].resolve(fakeBitmap());
		// Readiness first, so the value is asserted after the decode settled.
		await expect.element(page.getByTestId('quick-uploader-submit')).toBeEnabled();
		await expect.element(page.getByLabelText(/name/i)).toHaveValue('My puzzle');
	});

	it('a cleared probe cannot autofill the name or show a preview', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const decodes = deferDecode();
		const input = (await page.getByLabelText(/image/i).element()) as HTMLInputElement;
		input.files = makeFileList([makeFile('beach.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));
		input.files = makeFileList([]);
		input.dispatchEvent(new Event('change', { bubbles: true }));

		const bitmap = fakeBitmap();
		decodes[0].resolve(bitmap);
		// The stale select has settled once its decode is closed out.
		await vi.waitFor(() => expect(bitmap.close).toHaveBeenCalled());
		await expect.element(page.getByLabelText(/name/i)).toHaveValue('');
		await expect.element(page.getByAltText('Preview')).not.toBeInTheDocument();
	});

	it('a thumbnail-only failure keeps the file selectable', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		// The helper logs the cosmetic thumbnail failure; keep the output pristine.
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.mocked(HTMLCanvasElement.prototype.toDataURL).mockImplementation(() => {
			throw new Error('encode failed');
		});
		const decodes = deferDecode();
		const input = (await page.getByLabelText(/image/i).element()) as HTMLInputElement;
		input.files = makeFileList([makeFile('beach.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));

		decodes[0].resolve(fakeBitmap());
		// The picker's preview-failed fallback proves the forced failure was reached.
		await expect.element(page.getByText(/Preview unavailable/)).toBeInTheDocument();
		await expect.element(page.getByLabelText(/name/i)).toHaveValue('beach');
		await expect.element(page.getByTestId('quick-uploader-submit')).toBeEnabled();
		expect(page.getByRole('alert').elements()).toHaveLength(0);
	});

	it('guards submit while probing and while busy', async () => {
		const onSubmit = vi.fn();
		const view = await render(QuickPuzzleUploader, { onSubmit });
		const decodes = deferDecode();
		const input = (await page.getByLabelText(/image/i).element()) as HTMLInputElement;
		input.files = makeFileList([makeFile('beach.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));

		const submit = page.getByTestId('quick-uploader-submit');
		await expect.element(submit).toBeDisabled();
		const form = page.getByTestId('quick-uploader').element() as HTMLFormElement;
		form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
		expect(onSubmit).not.toHaveBeenCalled();

		// Settle the probe so the busy leg cannot pass via the probing guard.
		decodes[0].resolve(fakeBitmap());
		await expect.element(submit).toBeEnabled();

		await view.rerender({ onSubmit, busy: true });
		await expect.element(submit).toBeDisabled();
		form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('exposes real progressbar semantics with percent and zero-total values', async () => {
		const view = await render(QuickPuzzleUploader, {
			onSubmit: vi.fn(),
			busy: true,
			progress: { done: 2, total: 8 }
		});
		const progressbar = page.getByRole('progressbar');
		await expect.element(progressbar).toHaveAttribute('aria-valuenow', '25');
		await expect.element(progressbar).toHaveAttribute('aria-valuemin', '0');
		await expect.element(progressbar).toHaveAttribute('aria-valuemax', '100');
		await expect.element(page.getByText(/Generating piece 2\/8/)).toBeInTheDocument();

		await view.rerender({ onSubmit: vi.fn(), busy: true, progress: { done: 0, total: 0 } });
		await expect.element(progressbar).toHaveAttribute('aria-valuenow', '0');
		await expect.element(page.getByText(/Generating piece 0\/0/)).toBeInTheDocument();
	});

	it('a validator error replaces the prior decode error', async () => {
		render(QuickPuzzleUploader, { onSubmit: vi.fn() });
		const decodes = deferDecode();
		const input = (await page.getByLabelText(/image/i).element()) as HTMLInputElement;
		input.files = makeFileList([makeFile('broken.jpg', 'image/jpeg')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));
		decodes[0].reject(new Error('bad image'));
		await expect.element(page.getByText("Couldn't read this image")).toBeInTheDocument();

		input.files = makeFileList([makeFile('a.gif', 'image/gif')]);
		input.dispatchEvent(new Event('change', { bubbles: true }));
		const alert = page.getByRole('alert');
		await expect.element(alert).toHaveTextContent('Please choose a JPEG, PNG, or WebP image.');
		expect(alert.elements()).toHaveLength(1);
	});
});
