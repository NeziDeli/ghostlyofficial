"use client";

import { useEffect, useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useStore } from "@/lib/store";
import { useRouter } from "next/navigation";
import { Plus, Calendar, MapPin } from "lucide-react";
import CreateEventModal from "./CreateEventModal";

// Component to handle map clicks
function MapEvents({ onMapClick }: { onMapClick: (e: L.LeafletMouseEvent) => void }) {
    useMapEvents({
        click: onMapClick,
    });
    return null;
}

// Component to recenter map and invalidate size on mount
function MapController({ center }: { center: [number, number] }) {
    const map = useMap();

    useEffect(() => {
        if (map) {
            map.flyTo(center, 14, { animate: true });
            setTimeout(() => {
                map.invalidateSize();
            }, 100);
        }
    }, [center, map]);

    return null;
}

export default function Map() {
    const { currentUser, nearbyUsers, events, sendRequest, connections, createEvent } = useStore();
    const [center, setCenter] = useState<[number, number]>(
        currentUser ? [currentUser.location.lat, currentUser.location.lng] : [40.7128, -74.0060]
    );
    const [isPlacing, setIsPlacing] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [newLocation, setNewLocation] = useState<{ lat: number, lng: number } | null>(null);

    const router = useRouter();

    // Create Leaflet icons safely in browser environment
    const icons = useMemo(() => {
        if (typeof window === "undefined") return null;

        const iconPerson = L.divIcon({
            className: "custom-leaflet-spirit-icon",
            html: `<div style="width:24px;height:24px;background:#8a7cff;border-radius:50%;border:2px solid white;box-shadow:0 0 10px #8a7cff;display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:10px;">👻</div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });

        const iconMe = L.divIcon({
            className: "custom-leaflet-me-icon",
            html: `<div style="width:28px;height:28px;background:#10b981;border-radius:50%;border:3px solid white;box-shadow:0 0 15px #10b981;display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:10px;">YOU</div>`,
            iconSize: [28, 28],
            iconAnchor: [14, 14]
        });

        const iconEvent = L.divIcon({
            className: "custom-leaflet-event-icon",
            html: `<div style="width:30px;height:30px;background:#f59e0b;border-radius:50%;border:2px solid white;box-shadow:0 0 12px #f59e0b;display:flex;align-items:center;justify-content:center;color:white;font-size:14px;">☕</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
        });

        return { iconPerson, iconMe, iconEvent };
    }, []);

    // Update center if user location changes
    useEffect(() => {
        if (currentUser) {
            setCenter([currentUser.location.lat, currentUser.location.lng]);
        }
    }, [currentUser]);

    const handleMapClick = (e: L.LeafletMouseEvent) => {
        if (isPlacing) {
            setNewLocation(e.latlng);
            setShowModal(true);
            setIsPlacing(false);
        }
    };

    const handleCreateEvent = (data: any) => {
        if (newLocation) {
            createEvent({
                ...data,
                location: newLocation
            });
            setShowModal(false);
            setNewLocation(null);
        }
    };

    return (
        <div className="h-full w-full absolute inset-0 z-0 bg-[#0a0a0c]">
            <MapContainer
                center={center}
                zoom={14}
                style={{ height: "100%", width: "100%" }}
                zoomControl={false}
                className="z-0"
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                />

                <MapEvents onMapClick={handleMapClick} />

                {/* Me */}
                {currentUser && icons?.iconMe && (
                    <Marker position={center} icon={icons.iconMe}>
                        <Popup>
                            <div className="text-center font-sans p-1">
                                <strong className="text-sm block">You</strong>
                                <span className="text-xs text-emerald-600 font-bold uppercase">{currentUser.status}</span>
                            </div>
                        </Popup>
                    </Marker>
                )}

                {/* Others */}
                {icons?.iconPerson && nearbyUsers.map(user => (
                    <Marker
                        key={user.id}
                        position={[user.location.lat, user.location.lng]}
                        icon={icons.iconPerson}
                    >
                        <Popup>
                            <div className="min-w-[150px] text-center p-2 font-sans">
                                <strong className="text-base block mb-1">{user.name}</strong>
                                <p className="text-xs text-gray-600 mb-2">{user.bio}</p>
                                <div className="flex justify-center gap-2">
                                    <button
                                        onClick={() => router.push(`/messages/${user.id}`)}
                                        className="bg-purple-600 text-white px-3 py-1 rounded-full text-xs font-bold shadow"
                                    >
                                        Chat
                                    </button>
                                    {!connections[user.id] && (
                                        <button
                                            onClick={() => sendRequest(user.id)}
                                            className="border border-purple-600 text-purple-600 px-3 py-1 rounded-full text-xs font-bold"
                                        >
                                            Connect
                                        </button>
                                    )}
                                </div>
                            </div>
                        </Popup>
                    </Marker>
                ))}

                {/* Events */}
                {icons?.iconEvent && events.map(event => (
                    <Marker
                        key={event.id}
                        position={[event.location.lat, event.location.lng]}
                        icon={icons.iconEvent}
                    >
                        <Popup>
                            <div className="min-w-[160px] p-2 text-center font-sans">
                                <div className="flex items-center justify-center gap-1 text-amber-500 mb-1">
                                    <Calendar size={14} />
                                    <span className="text-xs font-bold uppercase">{event.type}</span>
                                </div>
                                <strong className="text-base block mb-1">{event.title}</strong>
                                <p className="text-xs text-gray-600 mb-2">{event.description}</p>
                                <div className="text-xs text-gray-500 bg-gray-100 dark:bg-zinc-800 rounded py-1 mb-2">
                                    {event.time}
                                </div>
                                {currentUser && event.hostId === currentUser.id && (
                                    <span className="text-[10px] text-purple-600 font-bold">Hosted by You</span>
                                )}
                            </div>
                        </Popup>
                    </Marker>
                ))}

                <MapController center={center} />
            </MapContainer>

            {/* UI Overlay */}
            <div className="absolute bottom-24 right-4 z-[400] flex flex-col items-end gap-3 pointer-events-auto">
                {isPlacing && (
                    <div className="bg-black/80 text-white px-4 py-2 rounded-full backdrop-blur-md animate-fade-in-up mb-2 text-sm font-bold shadow-xl border border-[var(--ghost-primary)]">
                        Tap anywhere on 2D map to drop event
                    </div>
                )}

                {/* GPS Button */}
                <button
                    onClick={async () => {
                        const { requestGeoLocation } = useStore.getState();
                        const coords = await requestGeoLocation();
                        if (coords) {
                            setCenter([coords.lat, coords.lng]);
                        }
                    }}
                    className="p-3.5 bg-black/60 backdrop-blur-md border border-white/20 rounded-full text-white hover:bg-black/80 transition-all active:scale-95 shadow-lg"
                    title="Find My Real GPS Location"
                >
                    <div className="w-5 h-5 flex items-center justify-center">
                        <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full relative">
                            <div className="absolute inset-0 border-2 border-emerald-400 rounded-full animate-ping opacity-75"></div>
                        </div>
                    </div>
                </button>

                <button
                    onClick={() => setIsPlacing(!isPlacing)}
                    className={`p-4 rounded-full shadow-lg transition-all duration-300 transform ${isPlacing
                        ? 'bg-red-500 rotate-45'
                        : 'bg-[var(--ghost-primary)] hover:scale-105 active:scale-95'
                        }`}
                >
                    <Plus size={24} color="white" strokeWidth={3} />
                </button>
            </div>

            {showModal && newLocation && (
                <CreateEventModal
                    location={newLocation}
                    onClose={() => setShowModal(false)}
                    onSubmit={handleCreateEvent}
                />
            )}
        </div>
    );
}
