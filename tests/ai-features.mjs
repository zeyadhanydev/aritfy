import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const exists = path => existsSync(new URL('../' + path, import.meta.url));

// AI work must not run on the server: no metered provider, no server route.
assert.equal(exists('src/app/api/[[...route]]/ai.ts'), false, 'no server AI route');
assert.doesNotMatch(read('src/app/api/[[...route]]/route.ts'), /\/ai/, 'ai router is not mounted');
for (const path of ['src/app/(dashboard)/page.tsx', 'src/features/editor/components/ai-sidebar.tsx']) {
  assert.doesNotMatch(read(path), /@google\/genai|@huggingface|replicate/i, path + ' imports no paid provider');
}

// Generation is the free, keyless public endpoint, called from the browser.
const generation = read('src/lib/image-generation.ts');
assert.match(generation, /https:\/\/image\.pollinations\.ai\/prompt/);
assert.doesNotMatch(generation, /process\.env|api[_-]?key|Authorization/i, 'no key or secret is used');
assert.match(generation, /402|429/, 'free-tier rate limiting is handled');
assert.match(generation, /GENERATION_PROVIDER = "Pollinations"/);
const sidebar = read('src/features/editor/components/ai-sidebar.tsx');
assert.match(sidebar, /generateImage/);
assert.match(sidebar, /editor\?\.addImage\(image\)/, 'a generated image can be added to the canvas');
assert.match(sidebar, /no account, no key, no payment/);

// Background removal runs locally on the pinned model.
const worker = read('src/lib/remove-bg.worker.ts');
assert.match(worker, /briaai\/RMBG-1\.4\/resolve\/da1d078376e6691105a5530a374a010627fc60b5\/onnx\/model_quantized\.onnx/);
assert.match(worker, /MODEL_SHA256 = "a6648479275dfd0ede0f3a8abc20aa5c437b394681b05e5af6d268250aaf40f3"/);
assert.match(worker, /MODEL_BYTES = 44_403_226/);
assert.match(worker, /crypto\.subtle\.digest/, 'the download is verified before use');
assert.match(worker, /ort\.InferenceSession\.create/, "inference stays in the browser");
const pixels = read('src/lib/remove-bg-pixels.ts');
assert.match(pixels, /export const CUTOUT_SIZE = 1024/);
assert.match(worker, /const CUTOUT_SIZE = 1024/);
const removeSidebar = read('src/features/editor/components/remove-bg-sidebar.tsx');
assert.match(removeSidebar, /useRemoveBackground/);
assert.match(removeSidebar, /createImageBitmap/, 'the cutout is re-encoded before it reaches the canvas');
assert.match(removeSidebar, /image\/webp/, 'a compact alpha WebP is inserted instead of the full PNG');
assert.match(removeSidebar, /editor\.addImage\(URL\.createObjectURL/, 'the canvas gets a blob URL');
const toolbar = read('src/features/editor/components/client-toolbar.tsx');
assert.match(toolbar, /aria-label="Remove background"/);
assert.doesNotMatch(toolbar, /Background removal unavailable/);
assert.match(read('src/app/remove-bg/page.tsx'), /RMBG-1\.4/);
assert.doesNotMatch(read('src/app/remove-bg/page.tsx'), /deferred/i);

// The worker bundle and the ONNX runtime assets are built before next build.
const scripts = JSON.parse(read('package.json')).scripts;
assert.match(scripts.build, /prepare-background-assets/);
assert.ok(exists('scripts/prepare-background-assets.mjs'));
assert.match(scripts.test, /tests\/ai-features\.mjs/);
console.log('PASS: AI image generation uses the free keyless endpoint from the browser, background removal runs on the pinned local model, and no server-side AI provider remains.');
