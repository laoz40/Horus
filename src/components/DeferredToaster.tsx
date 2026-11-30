"use client";

import dynamic from "next/dynamic";
import { useState, type ComponentType } from "react";
import type { ToasterProps } from "sonner";
import { notifyToasterReady } from "@/lib/toastMessages";

function ReadyToaster({ ToasterComponent }: { ToasterComponent: ComponentType<ToasterProps> }) {
	const [readyRef] = useState(() => (element: HTMLSpanElement | null) => {
		if (!element) return;

		// Defer one frame so Sonner's Toaster effect is subscribed before flushing queued toasts.
		const frameId = requestAnimationFrame(notifyToasterReady);

		return () => cancelAnimationFrame(frameId);
	});

	return (
		<>
			<ToasterComponent mobileOffset={{ top: "calc(env(safe-area-inset-top, 0px) + 16px)" }} />
			<span
				ref={readyRef}
				className="hidden"
				aria-hidden="true"
			/>
		</>
	);
}

const Toaster = dynamic(
	() =>
		import("@/components/ui/sonner").then((module) => ({
			default: () => <ReadyToaster ToasterComponent={module.Toaster} />,
		})),
	{ ssr: false },
);

export default function DeferredToaster() {
	// In the iOS PWA, viewport-fit=cover lets fixed toasts overlap the status bar and notch.
	// Sonner's mobile offset defaults to 16px, so add the safe area explicitly.
	return <Toaster />;
}
