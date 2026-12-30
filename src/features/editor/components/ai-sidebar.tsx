"use client";
import { ImagePlus, Loader, Sparkles } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { ToolSidebarHeader } from "./tool-sidebar-header";
import { ToolSidebarClose } from "./tool-sidebar-close";
import { type ActiveTool, type Editor } from "../types";
import { cn } from "@/lib/utils";
import {
	FREE_GENERATION_INTERVAL_SECONDS,
	GENERATION_PROVIDER,
	IMAGE_SIZES,
	type ImageSizeId,
	ImageGenerationError,
	generateImage,
	getImageSize,
} from "@/lib/image-generation";

interface AiSidebarProps {
	activeTool: ActiveTool;
	onChangeActiveTool: (tool: ActiveTool) => void;
	editor: Editor | undefined;
}

const PROMPT_IDEAS = [
	"A minimal product shot of a white ceramic mug on a beige background, soft studio light",
	"A flat vector illustration of a mountain sunrise, limited palette",
	"A bold poster background of layered blue waves",
];

export const AiSidebar = ({ activeTool, editor, onChangeActiveTool }: AiSidebarProps) => {
	const [prompt, setPrompt] = useState("");
	const [sizeId, setSizeId] = useState<ImageSizeId>("square");
	const [image, setImage] = useState<string | null>(null);
	const [seed, setSeed] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isGenerating, setIsGenerating] = useState(false);

	const run = async (nextSeed?: number) => {
		if (isGenerating) return;
		setIsGenerating(true);
		setError(null);
		try {
			const result = await generateImage(prompt, { size: getImageSize(sizeId), seed: nextSeed });
			setImage(result.dataUrl);
			setSeed(result.seed);
		} catch (failure) {
			setError(failure instanceof ImageGenerationError ? failure.message : "Generation failed. Try again.");
		} finally {
			setIsGenerating(false);
		}
	};

	const insert = () => {
		if (!image) return;
		editor?.addImage(image);
	};

	return (
		<aside
			data-editor-panel
			className={cn(
				"bg-background relative border-r z-[40] w-[360px] h-full flex flex-col",
				activeTool === "ai" ? "visible" : "hidden",
			)}
		>
			<ToolSidebarHeader title="AI image" description="Describe a picture and add it to your design" />
			<ScrollArea className="flex-1">
				<div className="p-4 space-y-4">
					<Textarea
						value={prompt}
						onChange={(event) => setPrompt(event.target.value)}
						placeholder="A bowl of lemons on a linen tablecloth, warm afternoon light"
						className="min-h-[88px] resize-none text-sm"
						maxLength={400}
						disabled={isGenerating}
					/>
					<div className="flex flex-wrap gap-1">
						{PROMPT_IDEAS.map((idea) => (
							<button
								key={idea}
								type="button"
								className="rounded-full border px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-muted"
								onClick={() => setPrompt(idea)}
								disabled={isGenerating}
							>
								{idea.split(",")[0]}
							</button>
						))}
					</div>
					<div className="grid grid-cols-3 gap-1">
						{IMAGE_SIZES.map((size) => (
							<Button
								key={size.id}
								type="button"
								size="sm"
								variant={sizeId === size.id ? "default" : "outline"}
								className="text-xs"
								onClick={() => setSizeId(size.id)}
								disabled={isGenerating}
							>
								{size.label}
							</Button>
						))}
					</div>
					<Button className="w-full" onClick={() => run()} disabled={isGenerating || !prompt.trim()}>
						{isGenerating ? (
							<>
								<Loader aria-hidden="true" className="mr-2 size-4 animate-spin" /> Generating...
							</>
						) : (
							<>
								<Sparkles aria-hidden="true" className="mr-2 size-4" /> Generate image
							</>
						)}
					</Button>
					{error && (
						<Alert variant="destructive">
							<AlertDescription className="text-xs">{error}</AlertDescription>
						</Alert>
					)}
					{image && (
						<div className="space-y-2">
							<div className="overflow-hidden rounded-lg border">
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src={image} alt="Generated preview" className="w-full" />
							</div>
							<Button className="w-full" onClick={insert} disabled={!editor}>
								<ImagePlus aria-hidden="true" className="mr-2 size-4" /> Add to design
							</Button>
							<Button
								className="w-full"
								variant="outline"
								onClick={() => run()}
								disabled={isGenerating || seed === null}
							>
								Generate another
							</Button>
						</div>
					)}
					<p className="text-[11px] leading-relaxed text-muted-foreground">
						Free generation through {GENERATION_PROVIDER}: no account, no key, no payment. The public
						endpoint allows one image every {FREE_GENERATION_INTERVAL_SECONDS} seconds per network and
						returns up to 768 px, so it is best for one idea at a time. Nothing is stored on our servers.
					</p>
				</div>
			</ScrollArea>
			<ToolSidebarClose onClick={() => onChangeActiveTool("select")} />
		</aside>
	);
};
