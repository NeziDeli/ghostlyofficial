import "@/styles/globals.css";
import Link from "next/link";
import AuthListener from "@/components/AuthListener";
import WebGPUPolyfill from "@/components/WebGPUPolyfill";
import type { Metadata, Viewport } from "next";

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    themeColor: "#0a0a0c",
};

export const metadata: Metadata = {
    title: "GHOSTLY",
    description: "Connect with nearby souls. Low pressure, high privacy.",
    manifest: "/manifest.json",
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" style={{ backgroundColor: "#0a0a0c" }}>
            <body
                className="bg-[#0a0a0c] text-white"
                style={{ backgroundColor: "#0a0a0c" }}
            >
                <Link
                    href="/map"
                    className="fixed top-5 left-5 z-[10000] flex items-center gap-2 px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white font-black text-lg tracking-tighter hover:scale-105 active:scale-95 transition-all shadow-2xl group"
                    title="Return to Map"
                >
                    <span className="text-xl group-hover:rotate-12 transition-transform">👻</span>
                    <span className="bg-gradient-to-r from-white via-purple-200 to-[var(--ghost-primary)] bg-clip-text text-transparent font-black tracking-widest text-sm">GHOSTLY</span>
                </Link>
                <main className="min-h-screen">
                    {children}
                </main>
                <AuthListener />
                {/* <BottomNav /> - Removed by user request */}
            </body>
        </html>
    );
}
