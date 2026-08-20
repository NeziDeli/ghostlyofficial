"use client";

import { useState, useRef } from "react";
import { X, Type, Image as ImageIcon, Send, Upload } from "lucide-react";
import { useStore } from "@/lib/store";

interface CreateStoryModalProps {
    onClose: () => void;
}

const COLORS = ['#8a7cff', '#00e0ff', '#ff6b6b', '#feca57', '#54a0ff', '#5f27cd', '#1e1e22'];

export default function CreateStoryModal({ onClose }: CreateStoryModalProps) {
    const { addStory } = useStore();
    const [text, setText] = useState("");
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [colorIndex, setColorIndex] = useState(0);
    const [mode, setMode] = useState<'text' | 'image'>('text');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setImageUrl(reader.result as string);
                setMode('image');
            };
            reader.readAsDataURL(file);
        }
    };

    const handlePost = () => {
        if (mode === 'text' && !text.trim()) return;
        if (mode === 'image' && !imageUrl) return;

        addStory({
            text: text.trim() || undefined,
            imageUrl: imageUrl || undefined,
            color: COLORS[colorIndex],
            type: mode
        });
        onClose();
    };

    const cycleColor = () => {
        setColorIndex((prev) => (prev + 1) % COLORS.length);
    };

    return (
        <div className="fixed inset-0 z-[10000] bg-black flex flex-col animate-fade-in">
            {/* Hidden File Input */}
            <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={handleImageSelect}
            />

            {/* Header */}
            <div className="absolute top-0 left-0 right-0 p-4 pt-safe flex items-center justify-between z-20 bg-gradient-to-b from-black/60 to-transparent">
                <button onClick={onClose} className="p-2 rounded-full bg-black/40 backdrop-blur-md text-white hover:bg-black/60 transition-colors">
                    <X size={22} />
                </button>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className={`p-2.5 rounded-full backdrop-blur-md text-white transition-all ${mode === 'image' ? 'bg-[var(--ghost-primary)] shadow-lg' : 'bg-black/40 hover:bg-black/60'}`}
                        title="Upload Photo"
                    >
                        <ImageIcon size={20} />
                    </button>

                    <button
                        onClick={() => {
                            setMode('text');
                            setImageUrl(null);
                        }}
                        className={`p-2.5 rounded-full backdrop-blur-md text-white transition-all ${mode === 'text' ? 'bg-[var(--ghost-primary)] shadow-lg' : 'bg-black/40 hover:bg-black/60'}`}
                        title="Text Story"
                    >
                        <Type size={20} />
                    </button>

                    {mode === 'text' && (
                        <button
                            onClick={cycleColor}
                            className="p-2 rounded-full bg-black/40 backdrop-blur-md text-white hover:scale-110 transition-transform"
                        >
                            <div className="w-6 h-6 rounded-full border-2 border-white" style={{ backgroundColor: COLORS[(colorIndex + 1) % COLORS.length] }} />
                        </button>
                    )}
                </div>
            </div>

            {/* Canvas */}
            <div
                className="flex-1 flex items-center justify-center p-6 relative overflow-hidden transition-colors duration-500"
                style={{ backgroundColor: mode === 'text' ? COLORS[colorIndex] : '#0a0a0c' }}
            >
                {mode === 'image' && imageUrl ? (
                    <div className="relative w-full h-full flex items-center justify-center">
                        <img
                            src={imageUrl}
                            alt="Story Preview"
                            className="max-h-[70vh] max-w-full object-contain rounded-2xl shadow-2xl"
                        />
                        <div className="absolute bottom-16 inset-x-6 z-10">
                            <input
                                type="text"
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder="Add a caption..."
                                className="w-full bg-black/60 text-white px-5 py-3 rounded-full text-center text-lg font-semibold backdrop-blur-md placeholder:text-white/50 focus:outline-none border border-white/20"
                            />
                        </div>
                    </div>
                ) : (
                    <textarea
                        autoFocus
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Tap to type..."
                        className="w-full h-full bg-transparent text-white text-4xl font-bold text-center placeholder:text-white/50 focus:outline-none resize-none flex items-center justify-center pt-[35vh]"
                    />
                )}
            </div>

            {/* Footer */}
            <div className="absolute bottom-0 left-0 right-0 p-4 pb-safe flex items-center justify-between z-20 bg-gradient-to-t from-black/60 to-transparent">
                {mode === 'image' && !imageUrl && (
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="text-white/80 text-sm font-semibold flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full backdrop-blur-md"
                    >
                        <Upload size={16} /> Choose Photo
                    </button>
                )}

                <div className="ml-auto">
                    <button
                        onClick={handlePost}
                        disabled={(mode === 'text' && !text.trim()) || (mode === 'image' && !imageUrl)}
                        className="bg-white text-black px-6 py-3 rounded-full font-bold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-105 transition-transform shadow-xl"
                    >
                        Share Story <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
}
