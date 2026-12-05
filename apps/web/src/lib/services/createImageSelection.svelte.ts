import { createImagePreviewDataUrl, decodePuzzleImage } from './puzzleImage';

export type ImageSelectionStatus = 'idle' | 'probing' | 'ready' | 'preview-failed';

interface ImageSelectionOptions {
	/** Retain the decoded bitmap so submit can reuse it instead of decoding again. */
	retainBitmap: boolean;
	/** Reports the decode-failure message to the owning form's single alert. */
	onDecodeError: (message: string) => void;
}

// The preview renders a bounded thumbnail, not the original: a full-size data
// URL retains ~1.3x the file size as a base64 string and forces a second
// full-resolution decode in the <img> — enough to kill a mobile tab on large
// captures. The original file still goes through normalization untouched.
const PREVIEW_MAX_DIMENSION = 640;

/**
 * Shared image-selection lifecycle for the upload and quick puzzle forms:
 * decode probe, thumbnail render, generation fencing against newer
 * selections/removals, and (optionally) retention of the decoded bitmap.
 * No error state lives here — the owner writes its single form alert via
 * onDecodeError.
 */
export function createImageSelection({ retainBitmap, onDecodeError }: ImageSelectionOptions) {
	let file = $state<File | null>(null);
	let previewUrl = $state<string | null>(null);
	let status = $state<ImageSelectionStatus>('idle');
	// The decoded selection, retained from the preview probe. Owned here —
	// closed when the selection is cleared, replaced, or the form unmounts.
	// $state.raw keeps the bitmap getter reactive without proxying the bitmap.
	let bitmap: ImageBitmap | null = $state.raw(null);
	// Fences async selection work (decode probe, thumbnail render) against
	// newer selections/removals.
	let generation = 0;
	let disposed = false;

	async function select(next: File): Promise<boolean> {
		if (disposed) return false;

		// Invalidate any in-flight selection and release the bitmap it retained.
		generation++;
		const current = generation;
		bitmap?.close();
		bitmap = null;
		file = next;
		previewUrl = null;
		status = 'probing';

		let decoded: ImageBitmap;
		try {
			decoded = await decodePuzzleImage(next);
		} catch {
			// Rejected input is invalid input: full reset, generation invalidated.
			if (current !== generation) return false;
			clear();
			onDecodeError("Couldn't read this image");
			return false;
		}

		// A stale result must never render or mutate state; its bitmap is still
		// closed so the decode resource is not leaked.
		if (current !== generation) {
			decoded.close();
			return false;
		}

		if (retainBitmap) bitmap = decoded;

		try {
			previewUrl = createImagePreviewDataUrl(decoded, PREVIEW_MAX_DIMENSION);
			status = 'ready';
		} catch (e) {
			// A cosmetic failure is not a reason to discard a file that already
			// passed the decode probe — keep the selection and show the filename
			// fallback instead of a thumbnail.
			console.error('Failed to render image preview', e);
			previewUrl = null;
			status = 'preview-failed';
		} finally {
			// Non-retained bitmaps are only borrowed for the render attempt;
			// close them exactly once whether the thumbnail succeeded or threw.
			if (!retainBitmap) decoded.close();
		}
		return true;
	}

	function clear() {
		generation++;
		file = null;
		previewUrl = null;
		status = 'idle';
		bitmap?.close();
		bitmap = null;
	}

	/** Idempotent; pending selection work takes the stale path and cannot mutate state. */
	function dispose() {
		if (disposed) return;
		disposed = true;
		clear();
	}

	return {
		get file() {
			return file;
		},
		get previewUrl() {
			return previewUrl;
		},
		get status() {
			return status;
		},
		/** Borrowed, never closed by the consumer; only retained selections expose it. */
		get bitmap() {
			return retainBitmap ? bitmap : null;
		},
		select,
		clear,
		dispose
	};
}
