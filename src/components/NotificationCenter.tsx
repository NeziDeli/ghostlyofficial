"use client";

import { useState } from "react";
import { Bell, X, Sparkles, UserPlus, MapPin, Heart, Check } from "lucide-react";
import { useStore } from "@/lib/store";

interface NotificationCenterProps {
    onClose: () => void;
}

export default function NotificationCenter({ onClose }: NotificationCenterProps) {
    const { requests, nearbyUsers, acceptRequest } = useStore();

    // Mock initial notifications list
    const [notifications, setNotifications] = useState([
        {
            id: 'n1',
            type: 'connection',
            title: 'New Soulbound Request',
            body: 'Luna Ghost requested to link souls with you.',
            time: '2m ago',
            read: false,
            userId: requests.incoming[0] || 'mock-luna'
        },
        {
            id: 'n2',
            type: 'pin',
            title: 'Pin Dropped Nearby',
            body: 'Midnight Chill group was created 200m away.',
            time: '15m ago',
            read: true
        },
        {
            id: 'n3',
            type: 'story',
            title: 'New Story Alert',
            body: 'Echo Spirit posted a new photo story.',
            time: '1h ago',
            read: true
        }
    ]);

    const markAllRead = () => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    };

    return (
        <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-md flex justify-end animate-fade-in">
            <div className="w-full max-w-sm h-full bg-[#0a0a0c] border-l border-white/10 p-5 flex flex-col justify-between shadow-2xl animate-slide-left">

                {/* Header */}
                <div>
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <div className="p-2 bg-[var(--ghost-primary)]/20 rounded-xl text-[var(--ghost-primary)]">
                                <Bell size={20} />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-white leading-tight">Activity Feed</h2>
                                <p className="text-xs text-white/50">Realtime spirit alerts</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="flex justify-between items-center mb-4">
                        <span className="text-xs uppercase font-bold text-white/40 tracking-wider">Recent</span>
                        <button
                            onClick={markAllRead}
                            className="text-xs text-[var(--ghost-primary)] font-semibold hover:underline"
                        >
                            Mark all read
                        </button>
                    </div>

                    {/* List */}
                    <div className="flex flex-col gap-3 overflow-y-auto max-h-[70vh] pr-1 no-scrollbar">
                        {notifications.map(item => (
                            <div
                                key={item.id}
                                className={`p-4 rounded-2xl border transition-all ${item.read
                                    ? 'bg-white/5 border-white/5 text-white/70'
                                    : 'bg-[var(--ghost-primary)]/15 border-[var(--ghost-primary)]/40 text-white'
                                    }`}
                            >
                                <div className="flex items-start gap-3">
                                    <div className="mt-0.5 p-1.5 rounded-lg bg-white/10 text-white">
                                        {item.type === 'connection' && <UserPlus size={16} className="text-emerald-400" />}
                                        {item.type === 'pin' && <MapPin size={16} className="text-amber-400" />}
                                        {item.type === 'story' && <Sparkles size={16} className="text-purple-400" />}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex justify-between items-baseline mb-1">
                                            <h4 className="text-xs font-bold text-white">{item.title}</h4>
                                            <span className="text-[10px] text-white/40">{item.time}</span>
                                        </div>
                                        <p className="text-xs text-white/70 leading-relaxed mb-2">{item.body}</p>

                                        {item.type === 'connection' && (
                                            <button
                                                onClick={() => {
                                                    if (item.userId) acceptRequest(item.userId, 'soulbound');
                                                    setNotifications(prev => prev.filter(n => n.id !== item.id));
                                                }}
                                                className="w-full py-1.5 bg-[var(--ghost-primary)] hover:bg-purple-600 text-white font-semibold text-xs rounded-lg flex items-center justify-center gap-1 shadow-md transition-all"
                                            >
                                                <Check size={14} /> Accept Soulbound
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <div className="pt-4 border-t border-white/10 text-center">
                    <p className="text-[11px] text-white/40">Ghostly Notifications • Live Radar Active</p>
                </div>
            </div>
        </div>
    );
}
