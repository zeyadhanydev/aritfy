// RMBG-1.4 takes a 1024 x 1024 square and normalizes with mean 0.5 / deviation 1.
export const CUTOUT_SIZE = 1024;
export const MAX_CUTOUT_PIXELS = 8_000_000;
const MEAN = [0.5, 0.5, 0.5];
const DEVIATION = [1, 1, 1];

export function normalizeCutoutPixels(pixels: Uint8ClampedArray): Float32Array {
	const count = CUTOUT_SIZE * CUTOUT_SIZE;
	if (pixels.length !== count * 4) throw new Error("Invalid image input size.");
	const result = new Float32Array(3 * count);
	for (let c = 0; c < 3; c++) {
		for (let i = 0; i < count; i++) {
			result[c * count + i] = (pixels[i * 4 + c] / 255 - MEAN[c]) / DEVIATION[c];
		}
	}
	return result;
}

export function cutoutMaskPixels(mask: Float32Array): Uint8ClampedArray {
	if (mask.length !== CUTOUT_SIZE * CUTOUT_SIZE) throw new Error("Invalid background mask size.");
	let minimum = Infinity;
	let maximum = -Infinity;
	for (const value of mask) {
		if (!Number.isFinite(value)) throw new Error("The model returned an invalid mask.");
		minimum = Math.min(minimum, value);
		maximum = Math.max(maximum, value);
	}
	if (maximum - minimum < 0.000001) throw new Error("No usable subject mask was found. Try a photo with one clear subject.");
	const pixels = new Uint8ClampedArray(mask.length * 4);
	for (let i = 0; i < mask.length; i++) {
		pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = 255;
		pixels[i * 4 + 3] = Math.round((255 * (mask[i] - minimum)) / (maximum - minimum));
	}
	return pixels;
}
