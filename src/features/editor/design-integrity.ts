import { fabric } from "fabric";

type DesignNode = { objects?: unknown[]; backgroundImage?: unknown; overlayImage?: unknown };

function objectCount(value: unknown): number {
    if (!value || typeof value !== 'object') return 0;
    const node = value as DesignNode;
    return (Array.isArray(node.objects) ? node.objects : []).reduce<number>((total, object) => total + 1 + objectCount(object), 0)
        + (node.backgroundImage ? 1 : 0) + (node.overlayImage ? 1 : 0);
}

// Fabric can finish loading successfully after silently omitting failed images.
export function designIsComplete(expected: unknown, actual: unknown): boolean {
    return objectCount(expected) === objectCount(actual);
}

export const INCOMPLETE_DESIGN_MESSAGE = 'Some design objects or images could not be loaded. Editing and autosave are paused to protect your stored design. Check the image sources, then reopen the project.';

export function normalizeDesignForLoad(value: unknown): void {
    if (!value || typeof value !== 'object') return;
    const node = value as { type?: string; styles?: unknown; objects?: unknown[] };
    if (['textbox', 'text', 'i-text'].includes(node.type ?? '') && node.styles == null) node.styles = {};
    if (Array.isArray(node.objects)) node.objects.forEach(normalizeDesignForLoad);
}

export function portableDesign(value: unknown, origin = typeof window === 'undefined' ? undefined : window.location.origin): unknown {
    if (!value || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(item => portableDesign(item, origin));
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) result[key] = portableDesign(item, origin);
    if (origin && result.type === 'image' && typeof result.src === 'string') {
        try {
            const url = new URL(result.src, origin);
            if (url.origin === origin && url.pathname === '/samples/studio-still-life.svg' && !url.search && !url.hash) result.src = url.pathname;
        } catch { /* An unrelated image source is left untouched. */ }
    }
    return result;
}

type StoredObject = { type?: string; left?: number; top?: number; width?: number; height?: number; scaleX?: number; scaleY?: number };

export const MISSING_IMAGE_PLACEHOLDER = "Missing image";
export const MISSING_IMAGES_WARNING = "A layer in this design could not be loaded. A marked box stands in for it so the rest of the design opens; saving replaces that layer with the box.";

function sameSlot(object: fabric.Object, node: StoredObject): boolean {
    if ((node.type ?? "") !== object.type) return false;
    return Math.abs((node.left ?? 0) - (object.left ?? 0)) < 1 && Math.abs((node.top ?? 0) - (object.top ?? 0)) < 1;
}

// Fabric silently omits an image it could not decode, which leaves a hole in the
// design. Put a visible, selectable box in that hole instead of refusing to open
// the whole project: the rest of the design stays usable and the gap is obvious.
export function insertMissingImagePlaceholders(expected: unknown, canvas: fabric.Canvas): number {
    if (!expected || typeof expected !== "object") return 0;
    const stored = (expected as { objects?: StoredObject[] }).objects;
    if (!Array.isArray(stored)) return 0;
    const loaded = canvas.getObjects();
    const matched = new Set<fabric.Object>();
    let inserted = 0;
    for (const node of stored) {
        const match = loaded.find(object => !matched.has(object) && sameSlot(object, node));
        if (match) { matched.add(match); continue; }
        if ((node.type ?? "") !== "image") continue;
        const left = node.left ?? 0;
        const top = node.top ?? 0;
        const width = Math.max(40, (node.width ?? 0) * (node.scaleX ?? 1));
        const height = Math.max(40, (node.height ?? 0) * (node.scaleY ?? 1));
        canvas.add(new fabric.Rect({
            left, top, width, height,
            fill: "#f4f4f5", stroke: "#a1a1aa", strokeWidth: 2, strokeDashArray: [8, 6],
        }));
        // Corner badge sized to the box so it still reads when the design is
        // zoomed out to fit the screen.
        canvas.add(new fabric.Text(MISSING_IMAGE_PLACEHOLDER, {
            left: left + 12, top: top + 12,
            fontSize: Math.max(24, Math.min(64, Math.round(height / 5), Math.round(width / 8))),
            fill: "#3f3f46", backgroundColor: "rgba(255,255,255,0.92)",
            selectable: false, evented: false,
        }));
        inserted += 1;
    }
    return inserted;
}
