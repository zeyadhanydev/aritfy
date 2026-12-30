import Link from "next/link";
import type { Metadata } from "next";
import { BackgroundRemover } from "@/components/background-remover";

export const metadata: Metadata = {
	title: "Remove background - Aritfy",
	description: "Remove the background from any image in your browser. Nothing is uploaded.",
};

export default function RemoveBackgroundPage() {
	return (
		<main className="container mx-auto space-y-8 px-4 py-8">
			<div className="mx-auto max-w-3xl space-y-2 text-center">
				<h1 className="text-3xl font-bold">Remove background</h1>
				<p className="text-muted-foreground">
					Upload an image and cut out its subject. The model runs in your browser, so the image never leaves your device.
				</p>
			</div>

			<BackgroundRemover />

			<div className="mx-auto max-w-3xl space-y-3 rounded-lg border bg-muted/40 p-6 text-sm text-muted-foreground">
				<h2 className="text-base font-medium text-foreground">How it works</h2>
				<p>
					The cutout uses RMBG-1.4, an open subject-segmentation model. The first use downloads the 44 MB model once
					and the browser caches it; after that, removal runs offline on your CPU in a couple of seconds to half a
					minute depending on the device.
				</p>
				<p>Best results come from photos with one clear subject. Fine hair, glass and busy backgrounds can need manual cleanup.</p>
				<p>
					Licenses and model details: <a className="underline" href="/models/NOTICE.txt">model notices</a>.
				</p>
			</div>

			<div className="mx-auto max-w-3xl">
				<Link className="text-sm underline" href="/">Back to the dashboard</Link>
			</div>
		</main>
	);
}
