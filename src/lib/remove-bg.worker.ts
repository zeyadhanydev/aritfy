import * as ort from "onnxruntime-web/wasm";

type Request = { id: number; type: "init" | "segment"; pixels?: Float32Array };
const scope = self as unknown as {
	location: Location;
	onmessage: ((event: MessageEvent<Request>) => void) | null;
	postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
let session: ort.InferenceSession | null = null;
let initializing: Promise<void> | null = null;
let busy = false;
const CUTOUT_SIZE = 1024;
// RMBG-1.4 (quantized), a segmentation model that keeps hair and soft edges.
// Source-available from BRIA for non-commercial use; it is fetched from the
// model's public page at a pinned revision and verified by size and SHA-256.
const MODEL_BYTES = 44_403_226;
const MODEL_SHA256 = "a6648479275dfd0ede0f3a8abc20aa5c437b394681b05e5af6d268250aaf40f3";
const MODEL_SOURCES = [
	"https://huggingface.co/briaai/RMBG-1.4/resolve/da1d078376e6691105a5530a374a010627fc60b5/onnx/model_quantized.onnx",
];

async function downloadModel(): Promise<ArrayBuffer> {
	for (const source of MODEL_SOURCES) {
		try {
			const response = await fetch(source);
			if (!response.ok) continue;
			const bytes = await response.arrayBuffer();
			if (bytes.byteLength === MODEL_BYTES) return bytes;
		} catch {
			// Try the next source.
		}
	}
	throw new Error("The background model could not be downloaded. Check your connection and try again, or use a desktop browser.");
}

async function initialize() {
	if (session) return;
	if (!initializing) initializing = (async () => {
		ort.env.wasm.numThreads = 1;
		ort.env.wasm.wasmPaths = `${scope.location.origin}/onnx/`;
		const bytes = await downloadModel();
		const digest = await crypto.subtle.digest("SHA-256", bytes);
		const hash = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
		if (hash !== MODEL_SHA256) throw new Error("Background model integrity verification failed.");
		session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
	})().catch(error => { initializing = null; throw error; });
	await initializing;
}

scope.onmessage = async ({ data }) => {
	if (busy) { scope.postMessage({ id: data.id, error: "Background removal is already running." }); return; }
	busy = true;
	try {
		await initialize();
		if (data.type === "init") { scope.postMessage({ id: data.id, ready: true }); return; }
		if (data.type !== "segment" || !(data.pixels instanceof Float32Array) || data.pixels.length !== 3 * CUTOUT_SIZE * CUTOUT_SIZE || !session) throw new Error("Invalid background removal input.");
		const output = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", data.pixels, [1, 3, CUTOUT_SIZE, CUTOUT_SIZE]) });
		const tensor = output[session.outputNames[0]];
		if (tensor.type !== "float32" || tensor.data.length !== CUTOUT_SIZE * CUTOUT_SIZE) throw new Error("Invalid background mask.");
		const mask = new Float32Array(tensor.data as Float32Array);
		scope.postMessage({ id: data.id, mask }, [mask.buffer]);
	} catch (error) {
		scope.postMessage({ id: data.id, error: error instanceof Error ? error.message : "Background removal failed." });
	} finally { busy = false; }
};
// Explicit startup handshake also covers slower module loading on hosted browsers.
scope.postMessage({ started: true });
