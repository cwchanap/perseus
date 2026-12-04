import { afterEach, describe, expect, it, vi } from 'vitest';
import { createImageSelection } from '../createImageSelection.svelte';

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

function fakeBitmap(width = 100, height = 80): ImageBitmap {
	return { width, height, close: vi.fn() };
}

function stubFile(name = 'pic.png'): File {
	return new File(['data'], name, { type: 'image/png' });
}

/**
 * Controlled decode probe: every createImageBitmap call hands the test a new
 * deferred to resolve or reject explicitly.
 */
function stubDecode(): Deferred<ImageBitmap>[] {
	const queue: Deferred<ImageBitmap>[] = [];
	vi.stubGlobal(
		'createImageBitmap',
		vi.fn(() => {
			const pending = deferred<ImageBitmap>();
			queue.push(pending);
			return pending.promise;
		})
	);
	return queue;
}

const THUMBNAIL_DATA_URL = 'data:image/webp;base64,cHJldmlldw==';

function stubCanvasPreview(throwOnEncode = false) {
	const drawImage = vi.fn();
	vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
		drawImage
	} as unknown as CanvasRenderingContext2D);
	const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => {
		if (throwOnEncode) throw new Error('encode failed');
		return THUMBNAIL_DATA_URL;
	});
	return { drawImage, toDataURL };
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('createImageSelection', () => {
	it('does not decode on construction and starts idle', () => {
		const decode = vi.fn();
		vi.stubGlobal('createImageBitmap', decode);
		const onError = vi.fn();

		const selection = createImageSelection({ retainBitmap: true, onDecodeError: onError });

		// Initial state is asserted before dispose() resets it.
		expect(decode).not.toHaveBeenCalled();
		expect(selection.status).toBe('idle');
		expect(selection.file).toBeNull();
		expect(selection.previewUrl).toBeNull();
		expect(selection.bitmap).toBeNull();
		expect(onError).not.toHaveBeenCalled();

		selection.dispose();
	});

	it('retainBitmap: true — select resolves true and exposes the decoded bitmap', async () => {
		const decodes = stubDecode();
		stubCanvasPreview();
		const onError = vi.fn();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: onError });
		const file = stubFile();
		const bitmap = fakeBitmap();

		const pending = selection.select(file);
		expect(selection.status).toBe('probing');
		expect(selection.file).toBe(file);

		decodes[0].resolve(bitmap);
		expect(await pending).toBe(true);
		expect(selection.status).toBe('ready');
		expect(typeof selection.previewUrl).toBe('string');
		expect(selection.bitmap).toBe(bitmap);
		expect(bitmap.close).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();

		selection.dispose();
	});

	it('retainBitmap: false — select resolves true and closes the borrowed bitmap once', async () => {
		const decodes = stubDecode();
		const { drawImage } = stubCanvasPreview();
		const selection = createImageSelection({ retainBitmap: false, onDecodeError: vi.fn() });
		const bitmap = fakeBitmap();
		let closeCountAtDraw = -1;
		drawImage.mockImplementation(() => {
			closeCountAtDraw = vi.mocked(bitmap.close).mock.calls.length;
		});

		const pending = selection.select(stubFile());
		decodes[0].resolve(bitmap);
		expect(await pending).toBe(true);
		expect(selection.status).toBe('ready');
		expect(typeof selection.previewUrl).toBe('string');
		expect(selection.bitmap).toBeNull();
		// The bitmap was still open while the canvas render consumed it...
		expect(drawImage).toHaveBeenCalledTimes(1);
		expect(closeCountAtDraw).toBe(0);
		expect(bitmap.close).toHaveBeenCalledTimes(1);

		// ...and disposal must not close it a second time.
		selection.dispose();
		expect(bitmap.close).toHaveBeenCalledTimes(1);
	});

	it('thumbnail is bounded to 640 on the longest edge', async () => {
		const decodes = stubDecode();
		stubCanvasPreview();
		const createSpy = vi.spyOn(document, 'createElement');
		const selection = createImageSelection({ retainBitmap: false, onDecodeError: vi.fn() });

		const pending = selection.select(stubFile());
		decodes[0].resolve(fakeBitmap(2000, 1000));
		await pending;

		const canvases = createSpy.mock.calls
			.map((call, index) => ({ tag: call[0], element: createSpy.mock.results[index].value }))
			.filter((entry) => entry.tag === 'canvas') as { element: HTMLCanvasElement }[];
		expect(canvases).toHaveLength(1);
		expect(canvases[0].element.width).toBe(640);
		expect(canvases[0].element.height).toBe(320);

		selection.dispose();
	});

	it('thumbnail failure with retainBitmap: false — true, file kept, close once', async () => {
		const decodes = stubDecode();
		const { drawImage } = stubCanvasPreview(true);
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
		const onError = vi.fn();
		const selection = createImageSelection({ retainBitmap: false, onDecodeError: onError });
		const file = stubFile();
		const bitmap = fakeBitmap();
		let closeCountAtDraw = -1;
		drawImage.mockImplementation(() => {
			closeCountAtDraw = vi.mocked(bitmap.close).mock.calls.length;
		});

		const pending = selection.select(file);
		decodes[0].resolve(bitmap);
		expect(await pending).toBe(true);
		expect(selection.status).toBe('preview-failed');
		expect(selection.file).toBe(file);
		expect(selection.previewUrl).toBeNull();
		expect(onError).not.toHaveBeenCalled();
		// Still open when the canvas render ran, closed once after the failure.
		expect(drawImage).toHaveBeenCalledTimes(1);
		expect(closeCountAtDraw).toBe(0);
		expect(bitmap.close).toHaveBeenCalledTimes(1);
		expect(consoleError).toHaveBeenCalledTimes(1);

		// Disposal must not close it a second time.
		selection.dispose();
		expect(bitmap.close).toHaveBeenCalledTimes(1);
	});

	it('thumbnail failure with retainBitmap: true — keeps the decoded bitmap open', async () => {
		const decodes = stubDecode();
		stubCanvasPreview(true);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const onError = vi.fn();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: onError });
		const file = stubFile();
		const bitmap = fakeBitmap();

		const pending = selection.select(file);
		decodes[0].resolve(bitmap);
		expect(await pending).toBe(true);
		expect(selection.status).toBe('preview-failed');
		expect(selection.file).toBe(file);
		expect(onError).not.toHaveBeenCalled();
		expect(selection.bitmap).toBe(bitmap);
		expect(bitmap.close).toHaveBeenCalledTimes(0);

		// The helper still owns the bitmap; disposal releases it exactly once.
		selection.dispose();
		expect(bitmap.close).toHaveBeenCalledTimes(1);
	});

	it('decode failure resets to idle and reports the error once', async () => {
		const decodes = stubDecode();
		stubCanvasPreview();
		const onError = vi.fn();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: onError });
		const file = stubFile();

		const pending = selection.select(file);
		decodes[0].reject(new Error('boom'));
		expect(await pending).toBe(false);
		expect(selection.status).toBe('idle');
		expect(selection.file).toBeNull();
		expect(selection.previewUrl).toBeNull();
		expect(selection.bitmap).toBeNull();
		expect(onError).toHaveBeenCalledTimes(1);
		expect(onError).toHaveBeenCalledWith("Couldn't read this image");

		selection.dispose();
	});

	it('reports one callback per current failure and none for a stale failure', async () => {
		const decodes = stubDecode();
		stubCanvasPreview();
		const onError = vi.fn();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: onError });

		const first = selection.select(stubFile('a.png'));
		decodes[0].reject(new Error('boom'));
		expect(await first).toBe(false);
		// Exactly one callback for the first current failure, before the next one.
		expect(onError).toHaveBeenCalledTimes(1);

		const second = selection.select(stubFile('b.png'));
		decodes[1].reject(new Error('boom'));
		expect(await second).toBe(false);
		expect(onError).toHaveBeenCalledTimes(2);

		const stale = selection.select(stubFile('stale.png'));
		const current = selection.select(stubFile('current.png'));
		decodes[2].reject(new Error('boom'));
		expect(await stale).toBe(false);
		expect(onError).toHaveBeenCalledTimes(2);

		decodes[3].resolve(fakeBitmap());
		expect(await current).toBe(true);
		expect(onError).toHaveBeenCalledTimes(2);

		selection.dispose();
	});

	it('clear during pending decode fences the late result and closes its bitmap once', async () => {
		const decodes = stubDecode();
		const { drawImage } = stubCanvasPreview();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: vi.fn() });
		const bitmap = fakeBitmap();

		const pending = selection.select(stubFile());
		selection.clear();
		expect(selection.status).toBe('idle');

		decodes[0].resolve(bitmap);
		expect(await pending).toBe(false);
		expect(selection.status).toBe('idle');
		expect(selection.file).toBeNull();
		expect(selection.previewUrl).toBeNull();
		expect(selection.bitmap).toBeNull();
		// The stale decode must never render.
		expect(drawImage).not.toHaveBeenCalled();
		expect(bitmap.close).toHaveBeenCalledTimes(1);

		selection.dispose();
	});

	it('stale resolve never exposes the superseded bitmap', async () => {
		const decodes = stubDecode();
		const { drawImage } = stubCanvasPreview();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: vi.fn() });
		const staleBitmap = fakeBitmap();
		const currentBitmap = fakeBitmap();

		const stale = selection.select(stubFile('stale.png'));
		const currentFile = stubFile('current.png');
		const current = selection.select(currentFile);

		decodes[0].resolve(staleBitmap);
		expect(await stale).toBe(false);
		// B is still pending, yet the current selection is already B's.
		expect(selection.file).toBe(currentFile);
		expect(staleBitmap.close).toHaveBeenCalledTimes(1);
		expect(selection.bitmap).toBeNull();
		expect(selection.previewUrl).toBeNull();
		expect(selection.status).toBe('probing');
		// The stale decode never rendered.
		expect(drawImage).not.toHaveBeenCalled();

		decodes[1].resolve(currentBitmap);
		expect(await current).toBe(true);
		expect(selection.status).toBe('ready');
		expect(selection.file).toBe(currentFile);
		expect(selection.bitmap).toBe(currentBitmap);
		expect(drawImage).toHaveBeenCalledTimes(1);
		expect(drawImage.mock.calls[0][0]).toBe(currentBitmap);
		expect(staleBitmap.close).toHaveBeenCalledTimes(1);
		expect(currentBitmap.close).not.toHaveBeenCalled();

		selection.dispose();
	});

	it('stale reject does not report an error nor disturb the current selection', async () => {
		const decodes = stubDecode();
		const { drawImage } = stubCanvasPreview();
		const onError = vi.fn();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: onError });
		const currentFile = stubFile('current.png');

		const stale = selection.select(stubFile('stale.png'));
		const current = selection.select(currentFile);

		decodes[0].reject(new Error('boom'));
		expect(await stale).toBe(false);
		expect(onError).not.toHaveBeenCalled();
		expect(selection.status).toBe('probing');
		expect(selection.file).toBe(currentFile);

		decodes[1].resolve(fakeBitmap());
		expect(await current).toBe(true);
		expect(onError).not.toHaveBeenCalled();
		// Only the current bitmap was rendered.
		expect(drawImage).toHaveBeenCalledTimes(1);

		selection.dispose();
	});

	it('dispose during pending fences the result, closes once, is idempotent', async () => {
		const decodes = stubDecode();
		const { drawImage } = stubCanvasPreview();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: vi.fn() });
		const bitmap = fakeBitmap();

		const pending = selection.select(stubFile());
		selection.dispose();
		selection.dispose();

		decodes[0].resolve(bitmap);
		expect(await pending).toBe(false);
		expect(selection.status).toBe('idle');
		expect(selection.file).toBeNull();
		expect(selection.previewUrl).toBeNull();
		expect(selection.bitmap).toBeNull();
		// The late result must never render.
		expect(drawImage).not.toHaveBeenCalled();
		expect(bitmap.close).toHaveBeenCalledTimes(1);
	});

	it('retained bitmap is released exactly once across clear, replace, and dispose', async () => {
		const decodes = stubDecode();
		stubCanvasPreview();
		const selection = createImageSelection({ retainBitmap: true, onDecodeError: vi.fn() });
		const first = fakeBitmap();
		const second = fakeBitmap();
		const third = fakeBitmap();

		const p1 = selection.select(stubFile('a.png'));
		decodes[0].resolve(first);
		await p1;
		expect(selection.bitmap).toBe(first);

		selection.clear();
		expect(first.close).toHaveBeenCalledTimes(1);

		const p2 = selection.select(stubFile('b.png'));
		decodes[1].resolve(second);
		await p2;
		const p3 = selection.select(stubFile('c.png'));
		// Replacement releases the previous retained bitmap before the new
		// selection resolves.
		expect(second.close).toHaveBeenCalledTimes(1);
		decodes[2].resolve(third);
		await p3;
		expect(selection.bitmap).toBe(third);
		expect(second.close).toHaveBeenCalledTimes(1);

		selection.dispose();
		expect(third.close).toHaveBeenCalledTimes(1);

		selection.clear();
		// No earlier bitmap gained a second close along the way.
		expect(first.close).toHaveBeenCalledTimes(1);
		expect(second.close).toHaveBeenCalledTimes(1);
		expect(third.close).toHaveBeenCalledTimes(1);
	});
});
