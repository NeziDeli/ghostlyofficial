"use client";

import { useEffect, useRef, useState } from "react";
import { X, Camera, Compass, Sparkles, MapPin, Eye } from "lucide-react";
import { useStore } from "@/lib/store";

interface ARViewProps {
    onClose: () => void;
}

export default function ARView({ onClose }: ARViewProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [cameraActive, setCameraActive] = useState(false);
    const { nearbyUsers, events, currentUser } = useStore();

    useEffect(() => {
        let stream: MediaStream | null = null;

        const startCamera = async () => {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "environment" }
                });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    setCameraActive(true);
                }
            } catch (err) {
                console.error("Camera access error:", err);
                // Fallback to simulated AR environment if camera permission is denied
                setCameraActive(false);
            }
        };

        startCamera();

        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, []);

    return (
        <div className="fixed inset-0 z-[10000] bg-black flex flex-col justify-between overflow-hidden animate-fade-in">
            {/* Real Camera Feed */}
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 w-full h-full object-cover z-0"
            />

            {/* Fallback Grid lines / Simulated Space if camera inactive */}
            {!cameraActive && (
                <div className="absolute inset-0 bg-gradient-to-b from-purple-950/60 via-black/80 to-black z-0 flex items-center justify-center">
                    <div className="text-center p-6 bg-black/60 backdrop-blur-md rounded-2xl border border-white/10 max-w-xs">
                        <Camera size={32} className="mx-auto text-[var(--ghost-primary)] mb-3 animate-pulse" />
                        <h3 className="text-sm font-bold text-white mb-1">Simulated AR Field Active</h3>
                        <p className="text-xs text-white/50">Grant camera permission to see real camera video overlay.</p>
                    </div>
                </div>
            )}

            {/* Header Controls */}
            <div className="relative z-10 p-5 pt-safe flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-[var(--ghost-primary)] rounded-full text-white animate-spin-slow">
                        <Compass size={18} />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-white tracking-wide uppercase">AR Spirit Scanner</h2>
                        <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> Live 360° Tracking
                        </span>
                    </div>
                </div>

                <button
                    onClick={onClose}
                    className="p-2.5 rounded-full bg-black/50 backdrop-blur-md text-white border border-white/20 hover:bg-black/80 transition-colors"
                >
                    <X size={20} />
                </button>
            </div>

            {/* Floating AR Pins & Spirits Overlay */}
            <div className="relative z-10 flex-1 pointer-events-none p-6">
                {/* Floating User Spirits */}
                {nearbyUsers.slice(0, 3).map((user, index) => {
                    const offsetPos = [
                        'top-1/4 left-10',
                        'top-1/3 right-12',
                        'bottom-1/3 left-1/4'
                    ][index % 3];

                    return (
                        <div
                            key={user.id}
                            className={`absolute ${offsetPos} pointer-events-auto animate-bounce-slow`}
                        >
                            <div className="glass-panel p-3 rounded-2xl bg-black/70 backdrop-blur-md border border-purple-500/40 shadow-[0_0_25px_rgba(138,124,255,0.4)] flex items-center gap-3">
                                <div
                                    className="w-10 h-10 rounded-full border-2 border-purple-400 flex items-center justify-center font-bold text-white text-xs shadow-md"
                                    style={{ backgroundColor: user.avatar || '#8a7cff' }}
                                >
                                    {user.name.charAt(0)}
                                </div>
                                <div>
                                    <div className="flex items-center gap-1.5">
                                        <Sparkles size={12} className="text-purple-400" />
                                        <span className="text-xs font-bold text-white">{user.name}</span>
                                    </div>
                                    <span className="text-[10px] text-purple-300 font-mono">
                                        {(120 + index * 85)}m away • Spirit
                                    </span>
                                </div>
                            </div>
                        </div>
                    );
                })}

                {/* Floating Place Drop */}
                {events.length > 0 && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto animate-pulse">
                        <div className="glass-panel p-3.5 rounded-2xl bg-black/80 backdrop-blur-lg border border-amber-400/50 shadow-[0_0_30px_rgba(255,215,0,0.3)] flex items-center gap-3">
                            <span className="text-2xl">☕</span>
                            <div>
                                <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider block">Nearby Drop</span>
                                <h4 className="text-xs font-bold text-white">{events[0].title}</h4>
                                <span className="text-[10px] text-white/50">45m ahead</span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Target Reticle & Radar Footer */}
            <div className="relative z-10 p-6 pb-safe flex items-center justify-between bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                <div className="flex items-center gap-2 text-white/70 text-xs font-mono">
                    <Eye size={16} className="text-[var(--ghost-primary)]" />
                    <span>Scan Range: 500m</span>
                </div>

                <button
                    onClick={onClose}
                    className="px-6 py-2.5 bg-white text-black font-bold text-xs rounded-full hover:scale-105 transition-transform shadow-xl"
                >
                    Return to Map
                </button>
            </div>
        </div>
    );
}
