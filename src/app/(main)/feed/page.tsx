"use client";

import { useStore } from "@/lib/store";
import { MapPin, MessageSquare, UserPlus, Search, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import StoryCircle from "@/components/StoryCircle";
import CreateStoryModal from "@/components/CreateStoryModal";
import StoryViewer from "@/components/StoryViewer";
import { User } from "@/lib/types";

import { LANDMARKS } from "@/lib/places";

export default function FeedPage() {
    const { nearbyUsers, currentUser, connections, sendRequest, events, stories } = useStore();
    const [search, setSearch] = useState("");
    const [showCreateStory, setShowCreateStory] = useState(false);
    const [selectedStoryUser, setSelectedStoryUser] = useState<User | null>(null);

    // Group stories by user
    const usersWithStories = nearbyUsers.filter(user => stories.some(s => s.userId === user.id));

    const term = search.toLowerCase().trim();

    // Places / Landmarks matching search (e.g. Plaza Las Americas)
    const filteredPlaces = term ? LANDMARKS.filter(p =>
        p.name.toLowerCase().includes(term) || p.type.toLowerCase().includes(term)
    ) : [];

    // Events matching search
    const filteredEvents = term ? events.filter(e =>
        e.title.toLowerCase().includes(term) ||
        e.description.toLowerCase().includes(term) ||
        e.type.toLowerCase().includes(term)
    ) : [];

    // Filter users (Friends Only or Global Search)
    const filteredUsers = nearbyUsers.filter(user => {
        if (user.id === currentUser?.id) return false;

        if (term) {
            return (
                user.name.toLowerCase().includes(term) ||
                (user.username && user.username.toLowerCase().includes(term)) ||
                user.interests.some(i => i.toLowerCase().includes(term))
            );
        }

        return !!connections[user.id];
    });

    return (
        <div className="container min-h-screen pb-24 pt-8 animate-fade-in">
            {/* Header & Search */}
            <header className="mb-4 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
                <h1 className="text-xl font-bold mb-3 is-sticky text-shadow-sm transition-all">
                    {search ? "Search Spirits" : "My Spirits"}
                </h1>

                {/* Stories Bar */}
                <div className="flex items-center gap-3 overflow-x-auto pb-4 scrollbar-none mb-2">
                    {/* Current User Add Story */}
                    {currentUser && (
                        <div className="flex flex-col items-center gap-1 min-w-[72px] shrink-0">
                            <button
                                onClick={() => setShowCreateStory(true)}
                                className="relative w-16 h-16 rounded-full flex items-center justify-center border-2 border-dashed border-[var(--ghost-primary)] hover:scale-105 transition-all bg-[var(--ghost-surface)] overflow-hidden"
                            >
                                {currentUser.avatar.startsWith('http') || currentUser.avatar.startsWith('data:') ? (
                                    <img src={currentUser.avatar} alt={currentUser.name} className="w-12 h-12 rounded-full object-cover" />
                                ) : (
                                    <div
                                        className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-white text-sm"
                                        style={{ backgroundColor: currentUser.avatar }}
                                    >
                                        {currentUser.name[0]}
                                    </div>
                                )}
                                <div className="absolute bottom-0 right-0 w-5 h-5 bg-[var(--ghost-primary)] rounded-full flex items-center justify-center border-2 border-[var(--ghost-bg)] text-white shadow-md">
                                    <Plus size={12} strokeWidth={3} />
                                </div>
                            </button>
                            <span className="text-xs text-[var(--ghost-text-muted)] font-medium">Your Story</span>
                        </div>
                    )}

                    {/* Other Users' Stories */}
                    {usersWithStories.map(user => (
                        <div key={user.id} className="shrink-0">
                            <StoryCircle
                                user={user}
                                hasUnseen={true}
                                onClick={() => setSelectedStoryUser(user)}
                            />
                        </div>
                    ))}
                </div>

                <div className="relative hover-scale">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ghost-text-muted)]" size={18} />
                    <input
                        type="text"
                        placeholder="Search by name or interest..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-[var(--ghost-surface)] border border-[var(--ghost-border)] rounded-full pl-10 pr-4 py-3 focus:outline-none focus:border-[var(--ghost-primary)] transition-all duration-300"
                    />
                </div>
            </header>

            {/* Search Results for Places & Events */}
            {term && (filteredPlaces.length > 0 || filteredEvents.length > 0) && (
                <div className="mb-6 animate-fade-in-up">
                    <h2 className="text-xs uppercase font-bold text-white/40 tracking-wider mb-3 ml-1">Places & Events</h2>
                    <div className="flex flex-col gap-3">
                        {/* Matching Landmarks (e.g. Plaza Las Americas) */}
                        {filteredPlaces.map((place) => (
                            <div key={place.name} className="glass-panel p-4 flex items-center justify-between gap-4 bg-[#121218]/90 border border-purple-500/30 rounded-2xl shadow-lg hover:border-purple-500/60 transition-all">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-2xl shrink-0">
                                        {place.type === 'shopping' ? '🛍️' : place.type === 'nature' ? '🏔️' : place.type === 'historical' ? '🏛️' : '📍'}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-bold text-sm text-white truncate">{place.name}</h3>
                                        <span className="text-[10px] text-purple-300 font-semibold uppercase tracking-wider block mt-0.5">
                                            {place.type} • Place
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    href={`/map?lat=${place.lat}&lng=${place.lng}`}
                                    className="px-4 py-2 bg-[var(--ghost-primary)] hover:bg-purple-500 text-white rounded-full text-xs font-bold shrink-0 transition-all hover:scale-105 active:scale-95 shadow-md flex items-center gap-1.5"
                                >
                                    <MapPin size={14} /> Fly to Map
                                </Link>
                            </div>
                        ))}

                        {/* Matching Events */}
                        {filteredEvents.map((event) => (
                            <div key={event.id} className="glass-panel p-4 flex items-center justify-between gap-4 bg-[#121218]/90 border border-amber-500/30 rounded-2xl shadow-lg hover:border-amber-500/60 transition-all">
                                <div className="flex items-center gap-3 min-w-0">
                                    {event.imageUrl ? (
                                        <img src={event.imageUrl} alt={event.title} className="w-12 h-12 rounded-xl object-cover border border-amber-400/40 shrink-0" />
                                    ) : (
                                        <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl shrink-0">
                                            ☕
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <h3 className="font-bold text-sm text-white truncate">{event.title}</h3>
                                        <p className="text-xs text-white/50 truncate">{event.description}</p>
                                    </div>
                                </div>
                                <Link
                                    href={`/map?lat=${event.location.lat}&lng=${event.location.lng}`}
                                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black rounded-full text-xs font-bold shrink-0 transition-all hover:scale-105 active:scale-95 shadow-md flex items-center gap-1.5"
                                >
                                    <MapPin size={14} /> Fly to Map
                                </Link>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Users List Header */}
            {term && <h2 className="text-xs uppercase font-bold text-white/40 tracking-wider mb-3 ml-1">Spirits</h2>}

            {/* Users List */}
            <div className="flex flex-col gap-4">
                {filteredUsers.length === 0 && filteredPlaces.length === 0 && filteredEvents.length === 0 ? (
                    <div className="text-center py-10 text-[var(--ghost-text-muted)] animate-pulse">
                        No spirits or places found matching "{search}"
                    </div>
                ) : (
                    filteredUsers.map((user, index) => {
                        // Find active event for this user
                        const activeEvent = events.find(e => e.attendees.includes(user.id) || e.hostId === user.id);
                        const displayImage = activeEvent?.imageUrl || (user.avatar.startsWith('http') || user.avatar.startsWith('data:') ? user.avatar : null);

                        return (
                            <div
                                key={user.id}
                                className="glass-panel p-4 flex items-center gap-4 hover:bg-[var(--ghost-surface-hover)] transition-all duration-300 hover-scale hover-glow animate-fade-in-up"
                                style={{ animationDelay: `${0.1 + (index * 0.05)}s` }}
                            >
                                <div className="relative shrink-0">
                                    {displayImage ? (
                                        <img
                                            src={displayImage}
                                            alt={user.name}
                                            className="w-14 h-14 rounded-2xl object-cover border-2 border-[var(--ghost-primary)] shadow-lg"
                                        />
                                    ) : (
                                        <div
                                            className="w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-bold text-white shadow-lg"
                                            style={{ backgroundColor: user.avatar }}
                                        >
                                            {user.name[0]}
                                        </div>
                                    )}
                                    {/* Online Indicator */}
                                    <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-[var(--status-online)] rounded-full border-2 border-[var(--ghost-surface)] shadow-[0_0_10px_var(--status-online)]" />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start">
                                        <h3 className="font-bold truncate">{user.name}</h3>
                                        <span className="text-xs text-[var(--ghost-text-muted)] flex items-center gap-1">
                                            <MapPin size={12} /> 0.5km
                                        </span>
                                    </div>

                                    {/* Active Event Status */}
                                    {activeEvent ? (
                                        <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ghost-secondary)] font-medium animate-pulse">
                                            <span>📍</span>
                                            <span className="truncate">
                                                {activeEvent.hostId === user.id ? `Hosting: ${activeEvent.title}` : `At: ${activeEvent.title}`}
                                            </span>
                                        </div>
                                    ) : (
                                        <p className="text-sm text-[var(--ghost-text-muted)] truncate">{user.bio}</p>
                                    )}

                                    <div className="flex gap-2 mt-2 flex-wrap">
                                        {user.interests.map(interest => (
                                            <span key={interest} className="text-[10px] bg-[rgba(255,255,255,0.1)] px-2 py-0.5 rounded-full">
                                                {interest}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2 shrink-0">
                                    {connections[user.id] ? (
                                        <Link
                                            href={`/messages/${user.id}`}
                                            className="p-2 bg-[var(--ghost-surface)] rounded-full hover:bg-[var(--ghost-primary)] transition-colors active:scale-90"
                                        >
                                            <MessageSquare size={18} />
                                        </Link>
                                    ) : (
                                        <button
                                            onClick={() => sendRequest(user.id)}
                                            className="p-2 bg-[var(--ghost-surface)] rounded-full hover:bg-[var(--ghost-accent)] hover:text-black transition-colors active:scale-90"
                                        >
                                            <UserPlus size={18} />
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Create Story Modal */}
            {showCreateStory && (
                <CreateStoryModal onClose={() => setShowCreateStory(false)} />
            )}

            {/* Story Viewer Modal */}
            {selectedStoryUser && (
                <StoryViewer
                    stories={stories.filter(s => s.userId === selectedStoryUser.id)}
                    user={selectedStoryUser}
                    onClose={() => setSelectedStoryUser(null)}
                    onComplete={() => setSelectedStoryUser(null)}
                />
            )}
        </div >
    );
}
