"use client";

import { DownloadCloud, Link as LinkIcon, Loader2, Upload } from "lucide-react";
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	fetchImageAsBlob,
	initRemoveBackgroundModel,
	isModelLoaded,
	removeBackground,
} from "@/lib/remove-bg-model";

export interface BackgroundRemoverProps {
	initialImage?: string;
	onProcessed?: (result: string) => void;
}

export function BackgroundRemover({ initialImage, onProcessed }: BackgroundRemoverProps) {
	const [originalImage, setOriginalImage] = useState<string | null>(initialImage || null);
	const [resultImage, setResultImage] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [isModelReady, setIsModelReady] = useState(false);
	const [status, setStatus] = useState("Preparing the local model...");
	const [imageUrl, setImageUrl] = useState("");
	const [error, setError] = useState<string | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		let cancelled = false;
		async function loadModel() {
			if (typeof window === "undefined") return;
			try {
				setStatus("Loading the local model (44 MB, cached after the first time)...");
				await initRemoveBackgroundModel();
				if (cancelled) return;
				setIsModelReady(true);
				setStatus("Model ready");
			} catch (loadError) {
				if (cancelled) return;
				console.error("Failed to load model:", loadError);
				setStatus("Failed to load model");
				setError(loadError instanceof Error ? loadError.message : "Could not load the background removal model.");
			}
		}
		if (isModelLoaded()) {
			setIsModelReady(true);
			setStatus("Model ready");
		} else {
			loadModel();
		}
		return () => { cancelled = true; };
	}, []);

	const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (!file) return;
		setError(null);
		setOriginalImage(URL.createObjectURL(file));
		setResultImage(null);
	};

	const handleUrlSubmit = async (event: FormEvent) => {
		event.preventDefault();
		if (!imageUrl.trim()) {
			setError("Please enter an image URL.");
			return;
		}
		setIsLoading(true);
		setError(null);
		try {
			setStatus("Fetching the image...");
			setOriginalImage(await fetchImageAsBlob(imageUrl.trim()));
			setResultImage(null);
			setStatus(isModelReady ? "Model ready" : "Loading the local model...");
		} catch {
			setError("That image URL could not be loaded. Check the address and try again.");
		} finally {
			setIsLoading(false);
		}
	};

	const processImage = async () => {
		if (!originalImage || !isModelReady) return;
		setIsLoading(true);
		setError(null);
		try {
			setStatus("Removing the background on this device...");
			const result = await removeBackground(originalImage);
			if (result.error) throw new Error(result.error);
			setResultImage(result.image);
			setStatus("Background removed");
			onProcessed?.(result.image);
		} catch (failure) {
			setError(failure instanceof Error ? failure.message : "Background removal failed.");
			setStatus("Failed");
		} finally {
			setIsLoading(false);
		}
	};

	const download = () => {
		if (!resultImage) return;
		const link = document.createElement("a");
		link.href = resultImage;
		link.download = "image-without-background.png";
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
	};

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
			{error && (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			)}

			<div className="flex flex-col gap-3">
				<div className="text-sm font-medium">Image</div>
				<div className="flex flex-col gap-3 sm:flex-row">
					<Input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
					<Button onClick={() => fileInputRef.current?.click()} variant="outline" className="flex-1">
						<Upload className="mr-2 size-4" /> Select image
					</Button>
					<form className="flex flex-1 gap-2" onSubmit={handleUrlSubmit}>
						<Input
							type="text"
							placeholder="Or paste an image URL..."
							value={imageUrl}
							onChange={(event) => setImageUrl(event.target.value)}
							className="flex-1"
						/>
						<Button type="submit" variant="outline" disabled={isLoading || !imageUrl.trim()}>
							<LinkIcon className="size-4" />
						</Button>
					</form>
				</div>
			</div>

			<div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
				<div className="flex flex-col gap-2">
					<div className="text-sm font-medium">Original</div>
					<div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-muted">
						{originalImage ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img src={originalImage} alt="Original" className="max-h-full max-w-full object-contain" />
						) : (
							<span className="text-xs text-muted-foreground">No image selected</span>
						)}
					</div>
				</div>
				<div className="flex flex-col gap-2">
					<div className="text-sm font-medium">Cutout</div>
					<div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-[repeating-conic-gradient(#e4e4e7_0%_25%,#fff_0%_50%)] bg-[length:20px_20px]">
						{resultImage ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img src={resultImage} alt="Cutout" className="max-h-full max-w-full object-contain" />
						) : (
							<span className="text-xs text-muted-foreground">The cutout appears here</span>
						)}
					</div>
				</div>
			</div>

			<div className="flex flex-col gap-3 sm:flex-row">
				<Button onClick={processImage} disabled={!originalImage || !isModelReady || isLoading} className="flex-1">
					{isLoading && <Loader2 className="mr-2 size-4 animate-spin" />}
					{isLoading ? "Working..." : "Remove background"}
				</Button>
				<Button onClick={download} disabled={!resultImage || isLoading} variant="outline" className="flex-1">
					<DownloadCloud className="mr-2 size-4" /> Download cutout
				</Button>
			</div>

			<div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
				{!isModelReady && <Loader2 className="size-3 animate-spin" />}
				{status}
			</div>
		</div>
	);
}
