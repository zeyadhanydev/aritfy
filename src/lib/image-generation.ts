// Free text-to-image generation through Pollinations' classic public API.
//
// No account, API key, card or billing is involved. The endpoint is open to
// anyone and rate limited per network address, so the request is made from the
// visitor's browser: that keeps their own free slot and avoids funnelling every
// visitor through one shared server address.
export const GENERATION_PROVIDER = "Pollinations";
export const GENERATION_ENDPOINT = "https://image.pollinations.ai/prompt";
export const FREE_GENERATION_INTERVAL_SECONDS = 45;
export const MAX_GENERATION_AREA = 768 * 768;
const REQUEST_TIMEOUT_MS = 90_000;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

export const IMAGE_SIZES = [
	{ id: "square", label: "Square", width: 768, height: 768 },
	{ id: "portrait", label: "Portrait", width: 576, height: 768 },
	{ id: "landscape", label: "Landscape", width: 768, height: 576 },
] as const;

export type ImageSize = (typeof IMAGE_SIZES)[number];
export type ImageSizeId = ImageSize["id"];

export class ImageGenerationError extends Error {
	readonly retryAfterSeconds?: number;

	constructor(message: string, retryAfterSeconds?: number) {
		super(message);
		this.name = "ImageGenerationError";
		this.retryAfterSeconds = retryAfterSeconds;
	}
}

export function getImageSize(id: ImageSizeId): ImageSize {
	return IMAGE_SIZES.find((size) => size.id === id) ?? IMAGE_SIZES[0];
}

export function buildGenerationUrl(prompt: string, size: ImageSize, seed: number): string {
	const url = new URL(`${GENERATION_ENDPOINT}/${encodeURIComponent(prompt)}`);
	url.searchParams.set("width", String(size.width));
	url.searchParams.set("height", String(size.height));
	url.searchParams.set("seed", String(seed));
	url.searchParams.set("nologo", "true");
	url.searchParams.set("safe", "true");
	return url.toString();
}

function readBlob(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(new ImageGenerationError("The generated image could not be read."));
		reader.readAsDataURL(blob);
	});
}

function retryMessage(retryAfterSeconds?: number): string {
	const wait = retryAfterSeconds ? ` Try again in ${retryAfterSeconds} seconds.` : "";
	return `Free generation allows one image every ${FREE_GENERATION_INTERVAL_SECONDS} seconds.${wait}`;
}

export interface GenerateImageOptions {
	size: ImageSize;
	seed?: number;
	signal?: AbortSignal;
}

export interface GeneratedImage {
	dataUrl: string;
	seed: number;
}

export async function generateImage(prompt: string, options: GenerateImageOptions): Promise<GeneratedImage> {
	const trimmed = prompt.trim();
	if (!trimmed) throw new ImageGenerationError("Describe the image you want first.");
	const seed = options.seed ?? Math.floor(Math.random() * 1_000_000);
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
	const forwardAbort = () => controller.abort();
	options.signal?.addEventListener("abort", forwardAbort, { once: true });

	try {
		const response = await fetch(buildGenerationUrl(trimmed, options.size, seed), {
			mode: "cors",
			signal: controller.signal,
		});
		if (response.status === 402 || response.status === 429) {
			const header = Number(response.headers.get("retry-after"));
			throw new ImageGenerationError(retryMessage(Number.isFinite(header) && header > 0 ? header : undefined));
		}
		if (!response.ok) {
			throw new ImageGenerationError(`The free image service answered with ${response.status}. Try again in a moment.`);
		}
		const blob = await response.blob();
		if (!blob.type.startsWith("image/")) {
			throw new ImageGenerationError("The free image service did not return an image. Try a different prompt.");
		}
		if (blob.size > MAX_IMAGE_BYTES) {
			throw new ImageGenerationError("The generated image was too large to add. Try again.");
		}
		return { dataUrl: await readBlob(blob), seed };
	} catch (error) {
		if (error instanceof ImageGenerationError) throw error;
		if ((error as Error)?.name === "AbortError") {
			throw new ImageGenerationError("Generation took too long. The free service is busy - try again.");
		}
		throw new ImageGenerationError("Generation failed. Check your connection and try again.");
	} finally {
		clearTimeout(timer);
		options.signal?.removeEventListener("abort", forwardAbort);
	}
}
