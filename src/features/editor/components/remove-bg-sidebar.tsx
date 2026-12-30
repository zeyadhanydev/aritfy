"use client";
import { Loader } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRemoveBackground } from "@/features/ai/hooks/use-remove-background";
import { ToolSidebarHeader } from "./tool-sidebar-header";
import { ToolSidebarClose } from "./tool-sidebar-close";
import { type ActiveTool, type Editor } from "../types";
import { cn } from "@/lib/utils";

interface Props {
	activeTool: ActiveTool;
	onChangeActiveTool: (tool: ActiveTool) => void;
	editor: Editor | undefined;
}

export const RemoveBgSidebar = ({ activeTool, onChangeActiveTool, editor }: Props) => {
	const selected = editor?.selectedObjects[0];
	const imageSrc = selected?.type === "image" ? (selected as unknown as { getSrc: () => string }).getSrc() : undefined;
	const [source, setSource] = useState<string>();
	const [added, setAdded] = useState(false);
	const { removeBackground, imageUrl, isLoading, error, progress, isClientSideAvailable } = useRemoveBackground();
	const showResult = Boolean(imageUrl) && source === imageSrc;

	const run = async () => {
		if (!imageSrc || isLoading) return;
		setSource(imageSrc);
		setAdded(false);
		await removeBackground(imageSrc);
	};

	const add = async () => {
		if (!imageUrl || !editor || added) return;
		setAdded(true);
		// The full-resolution PNG stays available for download, but the canvas
		// gets a much smaller alpha WebP: a multi-hundred-KB PNG data URL fails
		// to load in the editor's image layer.
		const blob = await (await fetch(imageUrl)).blob();
		const bitmap = await createImageBitmap(blob);
		const canvas = document.createElement("canvas");
		canvas.width = bitmap.width;
		canvas.height = bitmap.height;
		canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
		const encoded = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/webp", 0.92),
		);
		editor.addImage(URL.createObjectURL(encoded ?? blob));
	};

	return (
		<aside
			data-editor-panel
			className={cn(
				"bg-background relative border-r z-[40] w-[360px] h-full flex flex-col",
				activeTool === "remove-bg" ? "visible" : "hidden",
			)}
		>
			<ToolSidebarHeader title="Remove background" description="On-device subject cutout" />
			<ScrollArea className="flex-1">
				<div className="space-y-4 p-4 text-sm">
					<p>Runs inside your browser. The photo is never uploaded and no AI credits are used; the 44 MB model downloads once and is cached.</p>
					<p className="text-xs text-muted-foreground">Best with one clear subject. Fine hair and transparent objects can need manual cleanup. Up to 8 megapixels.</p>
					{!imageSrc && <p role="status">Select an image on the canvas to remove its background.</p>}
					{imageSrc && (
						<>
							<div className="relative aspect-square overflow-hidden rounded-md border bg-[repeating-conic-gradient(#e4e4e7_0%_25%,#fff_0%_50%)] bg-[length:20px_20px]">
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={showResult ? imageUrl! : imageSrc}
									alt={showResult ? "Transparent cutout preview" : "Selected image"}
									className="h-full w-full object-contain"
								/>
							</div>
							{error && <p role="alert" className="text-xs text-destructive">{error}</p>}
							{!isClientSideAvailable && <p role="alert" className="text-xs">This browser does not support on-device background removal.</p>}
							<Button onClick={run} disabled={isLoading || !isClientSideAvailable} className="w-full">
								{isLoading && <Loader aria-hidden="true" className="mr-2 size-4 animate-spin" />}
								{isLoading ? progress : "Remove background"}
							</Button>
							{showResult && (
								<Button onClick={add} disabled={added} variant="outline" className="w-full">
									{added ? "Cutout added to the canvas" : "Add transparent copy"}
								</Button>
							)}
							<p className="text-xs text-muted-foreground">Your original stays unchanged. Check the preview before adding the copy.</p>
						</>
					)}
					<a className="text-xs text-muted-foreground underline" href="/models/NOTICE.txt" target="_blank" rel="noreferrer">
						Model and runtime licenses
					</a>
				</div>
			</ScrollArea>
			<ToolSidebarClose onClick={() => onChangeActiveTool("select")} />
		</aside>
	);
};
