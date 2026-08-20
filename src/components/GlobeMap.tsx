"use client";

import "@/components/WebGPUPolyfill";
import { useEffect, useState, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { useStore } from "@/lib/store";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Map as MapIcon, Users, MessageSquare, User, Menu, Bell, Search, MapPin, X } from "lucide-react";
import CreateEventModal from "./CreateEventModal";
import EventDetailsModal from "./EventDetailsModal";
import NotificationCenter from "./NotificationCenter";
import { Event } from "@/lib/types";
import { MAJOR_CITIES } from "@/lib/cities";
import { LANDMARKS } from "@/lib/places";
import * as THREE from 'three';

// Import react-globe.gl dynamically to avoid SSR issues
const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

export default function GlobeMap() {
    const { currentUser, nearbyUsers, events, createEvent, joinEvent, leaveEvent, connections, requestGeoLocation, messages } = useStore();
    const router = useRouter();
    const searchParams = useSearchParams();
    const globeEl = useRef<any>(null);

    const [showModal, setShowModal] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [newLocation, setNewLocation] = useState<{ lat: number; lng: number } | null>(null);
    const [draftEventType, setDraftEventType] = useState<string>('chill');
    const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

    // Map Search state
    const [mapSearch, setMapSearch] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    // Calculate Sun Position & Lighting
    useEffect(() => {
        let mounted = true;

        if (globeEl.current) {
            const globe = globeEl.current;
            const scene = globe.scene ? globe.scene() : null;
            const controls = globe.controls ? globe.controls() : null;

            if (controls && controls.target) {
                controls.target.set(0, 0, 0);
                controls.minDistance = 101;
                controls.maxDistance = 600;
                controls.enableDamping = true;
                controls.dampingFactor = 0.1;
                controls.zoomSpeed = 0.6;
                controls.enablePan = false;
                controls.autoRotate = false;
            }

            // Approximate Sun Position
            const now = new Date();
            const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
            const declination = 23.45 * Math.sin((360 / 365) * (dayOfYear - 81) * (Math.PI / 180));
            const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
            const sunLng = (12 - utcHours) * 15;
            const sunLat = declination;

            // Clean up old lights function
            const cleanupLights = () => {
                if (!scene) return;
                const sunName = "RealTimeSun";
                const ambientName = "GlobalAmbient";
                // Create a separate array to avoid modifying while iterating
                const toRemove: any[] = [];
                scene.children.forEach((c: any) => {
                    if (c.name === sunName || c.name === ambientName) {
                        toRemove.push(c);
                    }
                });
                toRemove.forEach(c => scene.remove(c));
            };

            // Initial cleanup
            cleanupLights();

            if (!mounted) return;

            // Bright Sun
            const sunLight = new THREE.DirectionalLight(0xffffff, 3.5);
            sunLight.name = "RealTimeSun";

            const phi = (90 - sunLat) * (Math.PI / 180);
            const theta = (sunLng + 180) * (Math.PI / 180);
            const r = 200;

            sunLight.position.set(
                -(r * Math.sin(phi) * Math.cos(theta)),
                r * Math.cos(phi),
                r * Math.sin(phi) * Math.sin(theta)
            );

            if (scene) {
                scene.add(sunLight);
                const ambientLight = new THREE.AmbientLight(0xffffff, 1.25);
                ambientLight.name = "GlobalAmbient";
                scene.add(ambientLight);
            }

            // Set initial POV - Focus on Puerto Rico if not already set? 
            // Only set if this is first mount to avoid resetting user view on HMR?
            // Actually, for now let's keep it but maybe we can check if controls have changed.
            // But user asked to fix crashes, so let's stick to cleanup.

            // cleanup on unmount
            return () => {
                mounted = false;
                cleanupLights();
            };
        }
    }, [currentUser]);

    // Aggressive Initial Center Logic (Polling)
    const hasCentered = useRef(false);
    const attemptCount = useRef(0);

    // Country Data for Hover Labels
    const [countries, setCountries] = useState({ features: [] });
    const [hoverD, setHoverD] = useState<any | null>(null);

    useEffect(() => {
        // Fetch low-res country borders for performance
        fetch('https://raw.githubusercontent.com/vasturiano/react-globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson')
            .then(res => res.json())
            .then(setCountries);
    }, []);

    useEffect(() => {
        if (!currentUser) return;


        // Try immediately
        if (globeEl.current && globeEl.current.pointOfView) {
            globeEl.current.pointOfView({
                lat: currentUser.location.lat,
                lng: currentUser.location.lng,
                altitude: 1.5
            }, 100);
        }

        const interval = setInterval(() => {
            if (hasCentered.current || attemptCount.current > 5) { // Stop after 5 attempts
                clearInterval(interval);
                return;
            }

            if (globeEl.current && globeEl.current.pointOfView) {
                // Force view
                globeEl.current.pointOfView({
                    lat: currentUser.location.lat,
                    lng: currentUser.location.lng,
                    altitude: 1.5
                }, 500);

                attemptCount.current++;

                // We consider it centered if we've fired this a few times
                if (attemptCount.current > 3) {
                    hasCentered.current = true;
                }
            }
        }, 500); // Check every 500ms instead of 200ms

        return () => clearInterval(interval);
    }, [currentUser]);

    // Handle URL search params (e.g. flying to map from feed search result)
    useEffect(() => {
        const latParam = searchParams?.get('lat');
        const lngParam = searchParams?.get('lng');
        if (latParam && lngParam && globeEl.current) {
            const lat = parseFloat(latParam);
            const lng = parseFloat(lngParam);
            setTimeout(() => {
                globeEl.current.pointOfView({ lat, lng, altitude: 0.05 }, 1500);
            }, 600);
        }
    }, [searchParams]);

    // Handle Map Place Search
    const handleSearchPlaces = async (query: string) => {
        setMapSearch(query);
        if (!query.trim()) {
            setSearchResults([]);
            return;
        }

        const term = query.toLowerCase().trim();

        // 1. Local landmarks (e.g. Plaza Las Americas, El Morro)
        const localLandmarks = LANDMARKS.filter(p => p.name.toLowerCase().includes(term)).map(p => ({
            name: p.name,
            lat: p.lat,
            lng: p.lng,
            type: p.type,
            source: 'landmark'
        }));

        // 2. Cities
        const localCities = MAJOR_CITIES.filter(c => c.name.toLowerCase().includes(term)).map(c => ({
            name: `${c.name}, ${c.country}`,
            lat: c.lat,
            lng: c.lng,
            type: 'city',
            source: 'city'
        }));

        // 3. Active Events
        const localEvents = events.filter(e => e.title.toLowerCase().includes(term) || (e.description && e.description.toLowerCase().includes(term))).map(e => ({
            name: `📍 Event: ${e.title}`,
            lat: e.location.lat,
            lng: e.location.lng,
            type: e.type,
            source: 'event',
            eventData: e
        }));

        const combinedLocal = [...localEvents, ...localLandmarks, ...localCities];
        setSearchResults(combinedLocal);

        // 4. Live Geocoding via Nominatim
        if (query.trim().length >= 3) {
            setIsSearching(true);
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`);
                const data = await res.json();
                if (data && Array.isArray(data)) {
                    const geoResults = data.map((item: any) => ({
                        name: item.display_name.split(',').slice(0, 3).join(','),
                        lat: parseFloat(item.lat),
                        lng: parseFloat(item.lon),
                        type: 'geo',
                        source: 'online'
                    }));
                    setSearchResults([...combinedLocal, ...geoResults]);
                }
            } catch (e) {
                console.error("Geocoding failed", e);
            } finally {
                setIsSearching(false);
            }
        }
    };

    const handleSelectSearchResult = (result: any) => {
        const { lat, lng } = result;

        if (globeEl.current) {
            globeEl.current.pointOfView({
                lat,
                lng,
                altitude: 0.05
            }, 1500);
        }

        if (result.source === 'event') {
            setSelectedEvent(result.eventData);
        } else {
            setNewLocation({ lat, lng });
            setShowModal(true);
        }

        setMapSearch("");
        setSearchResults([]);
    };

    const [screenCoords, setScreenCoords] = useState<{ x: number, y: number } | null>(null);

    const handleGlobeClick = ({ lat, lng }: { lat: number; lng: number }, event: MouseEvent) => {
        setNewLocation({ lat, lng });

        // Auto-center the globe on the new pin
        if (globeEl.current) {
            globeEl.current.pointOfView({
                lat,
                lng,
                altitude: 1.5 // Zoom out slightly to see context or keep current? Let's keep context.
            }, 1000);
        }

        // We don't need screenCoords anymore for the modal since it's centered
        setScreenCoords({ x: 0, y: 0 });
        setShowModal(true);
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

    // Combine users and events into HTML markers
    const markers = useMemo(() => {
        const userMarkers = nearbyUsers.map(user => ({
            id: user.id,
            lat: user.location.lat,
            lng: user.location.lng,
            type: 'user',
            data: user,
            color: user.avatar
        }));

        const eventMarkers = events.map(event => {
            // Resolve Host Name & Avatar
            const host = nearbyUsers.find(u => u.id === event.hostId) || (currentUser?.id === event.hostId ? currentUser : null);
            const hostName = host ? host.name : (event.hostId === 'system' ? 'Ghostly' : 'Unknown Soul');
            const hostAvatar = host ? host.avatar : null;

            return {
                id: event.id,
                lat: event.location.lat,
                lng: event.location.lng,
                type: 'event',
                data: event,
                hostName,
                hostAvatar, // Pass avatar
                color: '#FFD700' // Gold
            };
        });

        const meMarker = currentUser ? [{
            id: currentUser.id,
            lat: currentUser.location.lat,
            lng: currentUser.location.lng,
            type: 'me',
            data: currentUser,
            color: '#8a7cff'
        }] : [];

        const draftMarker = newLocation ? [{
            id: 'draft-pin',
            lat: newLocation.lat,
            lng: newLocation.lng,
            type: 'draft',
            data: { title: 'New Event', type: draftEventType },
            color: '#ffffff'
        }] : [];

        const cityMarkers = MAJOR_CITIES.map(city => ({
            id: `city-${city.name}`,
            lat: city.lat,
            lng: city.lng,
            type: 'city',
            data: city,
            color: '#cccccc'
        }));

        return [
            ...userMarkers,
            ...eventMarkers,
            ...meMarker,
            ...draftMarker,
            ...cityMarkers
        ];
    }, [nearbyUsers, events, currentUser, newLocation, draftEventType]);

    // Calculate Soulbound Tethers
    const tetherLinks = useMemo(() => {
        return currentUser ? nearbyUsers
            .filter(u => connections[u.id] === 'soulbound')
            .map(u => ({
                startLat: currentUser.location.lat,
                startLng: currentUser.location.lng,
                endLat: u.location.lat,
                endLng: u.location.lng,
                color: 'rgba(255, 215, 0, 0.4)' // Gold
            })) : [];
    }, [currentUser, nearbyUsers, connections]);

    return (
        <div className="h-full w-full absolute inset-0 bg-black flex items-center justify-center overflow-hidden">
            <Globe
                ref={globeEl}
                rendererConfig={{
                    antialias: true,
                    alpha: true,
                    preserveDrawingBuffer: false, // Turn off for perf unless needed for screenshots
                    logarithmicDepthBuffer: true,
                    powerPreference: "high-performance",
                    precision: "lowp" // Use lower precision for shaders to boost FPS
                }}
                // Use Satellite Tiles for "Pristine" Zoom Quality
                globeImageUrl={null}
                bumpImageUrl={null}
                globeTileEngineUrl={(x: number, y: number, l: number) =>
                    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${l}/${y}/${x}`
                }
                backgroundColor="#0a0a0c"
                atmosphereColor="#8a7cff"
                atmosphereAltitude={0.15}
                onGlobeClick={handleGlobeClick}

                // Country Layers
                polygonsData={countries?.features ? countries.features.filter((d: any) => d?.properties?.ISO_A2 !== 'AQ') : []}
                polygonAltitude={0.01}
                polygonCapColor={() => 'rgba(0,0,0,0)'}
                polygonSideColor={() => 'rgba(0,0,0,0)'}
                polygonStrokeColor={() => '#333'}
                polygonLabel={({ properties: d }: any) => `
                    <div style="background: rgba(0,0,0,0.85); color: #fff; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-family: sans-serif; backdrop-filter: blur(4px); border: 1px solid rgba(255,255,255,0.2);">
                        ${d?.ADMIN || d?.name || 'Country'}
                    </div>
                `}
                onPolygonHover={setHoverD}
                polygonsTransitionDuration={300}

                // Tethers
                arcsData={tetherLinks}
                arcColor={'color'}
                arcDashLength={0.4}
                arcDashGap={0.2}
                arcDashAnimateTime={2000}
                arcStroke={1.5}
                arcAltitude={0.05} // Low altitude tether

                htmlElementsData={markers}
                htmlElement={(d: any) => {
                    const el = document.createElement('div');

                    if (d.type === 'me') {
                        // Create pulse effect using CSS in JS manner or just inline styles with animation name if defined globally.
                        // Since we can't easily add global keyframes here, we'll use a simple scale transform in a loop or similar? 
                        // Actually, let's just use a high-visibility design.
                        el.innerHTML = `
                            <div style="position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; transform: translate(-50%, -50%);">
                                <div style="
                                    width: 40px; height: 40px;
                                    background: rgba(138, 124, 255, 0.3);
                                    border-radius: 50%;
                                    position: absolute;
                                    animation: pulse 2s infinite;
                                "></div>
                                <div style="
                                    width: 24px; height: 24px; 
                                    background: ${d.color}; 
                                    border-radius: 50%; 
                                    border: 3px solid white;
                                    box-shadow: 0 0 15px ${d.color};
                                    z-index: 2;
                                    display: flex; align-items: center; justify-content: center;
                                ">
                                    <div style="width: 8px; height: 8px; background: white; border-radius: 50%;"></div>
                                </div>
                                <div style="
                                    margin-top: 8px;
                                    background: rgba(0,0,0,0.7);
                                    color: white;
                                    padding: 2px 6px;
                                    border-radius: 4px;
                                    font-size: 10px;
                                    font-weight: bold;
                                    pointer-events: none;
                                    white-space: nowrap;
                                ">YOU</div>
                                <style>
                                    @keyframes pulse {
                                        0% { transform: scale(1); opacity: 0.8; }
                                        70% { transform: scale(2.5); opacity: 0; }
                                        100% { transform: scale(1); opacity: 0; }
                                    }
                                </style>
                            </div>
                        `;
                    } else if (d.type === 'event') {
                        const isSelected = selectedEvent?.id === d.id;

                        // Expanded Card Style
                        if (isSelected) {
                            el.style.zIndex = "1000"; // Bring to front
                            const isAttending = d.data.attendees?.includes(currentUser?.id);

                            // Host Avatar HTML
                            const avatarHtml = d.hostAvatar ? `
                                <div style="
                                    width: 16px; height: 16px; 
                                    border-radius: 50%; 
                                    background-image: url('${d.hostAvatar}'); 
                                    background-size: cover; 
                                    background-position: center;
                                    border: 1px solid rgba(255,255,255,0.5);
                                "></div>
                            ` : '';

                            el.innerHTML = `
                                <div style="
                                    display: flex; flex-direction: column; align-items: start;
                                    color: white; 
                                    background: rgba(20, 20, 25, 0.85); 
                                    backdrop-filter: blur(12px);
                                    padding: 16px; 
                                    border-radius: 20px;
                                    border: 1px solid rgba(255, 255, 255, 0.1); 
                                    box-shadow: 0 8px 32px rgba(0,0,0,0.5);
                                    transform: translate(-50%, -105%);
                                    width: 240px;
                                    cursor: default;
                                    pointer-events: auto;
                                    font-family: 'Inter', sans-serif;
                                    transition: all 0.2s ease;
                                                                    <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; margin-bottom: 12px;">
                                        <div style="display: flex; align-items: center; gap: 8px;">
                                            ${d.data.imageUrl ? `
                                                <img src="${d.data.imageUrl}" style="width: 40px; height: 40px; border-radius: 12px; object-fit: cover; border: 2px solid gold; box-shadow: 0 0 12px rgba(255,215,0,0.5);" />
                                            ` : `
                                                <span style="font-size: 28px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.2));">${
                                                    d.data.type === 'chill' ? '☕' :
                                                    d.data.type === 'party' ? '🎉' :
                                                    d.data.type === 'food' ? '🍔' :
                                                    d.data.type === 'study' ? '📚' :
                                                    d.data.type === 'sport' ? '⚽' :
                                                    d.data.type === 'music' ? '🎵' :
                                                    d.data.type === 'nature' ? '🏔️' :
                                                    d.data.type === 'shopping' ? '🛍️' :
                                                    d.data.type === 'historical' ? '🏛️' : '📍'
                                                }</span>
                                            `}
                                            <div style="display: flex; flex-direction: column;">
                                               <span style="font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: rgba(255,255,255,0.5); font-weight: 700;">
                                                   ${['landmark', 'shopping', 'nature', 'historical'].includes(d.data.type) ? 'GROUP' : 'EVENT'}
                                               </span>
                                               <span style="font-size: 10px; color: #4ade80; display: flex; align-items: center; gap: 3px;">
                                                   ● ${d.data?.attendees?.length || 0} active
                                               </span>
                                            </div>
                                        </div>
                                        <button id="close-btn-${d.id}" style="
                                            background: rgba(255,255,255,0.1); border: none; color: white; cursor: pointer; 
                                            width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
                                            font-size: 14px; transition: background 0.2s;
                                        ">✕</button>
                                    </div>
                                    
                                    <h3 style="margin: 0 0 4px 0; font-size: 18px; font-weight: 700; color: white; line-height: 1.2;">${d.data.title}</h3>

                                    <div style="margin-bottom: 8px; font-size: 11px; color: rgba(255,255,255,0.5); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; display: flex; align-items: center; gap: 4px;">
                                        By ${avatarHtml} ${d.hostName}
                                    </div>
                                    
                                    <p style="margin: 0 0 16px 0; font-size: 13px; color: rgba(255,255,255,0.7); line-height: 1.4;">
                                        ${d.data.hostId === 'system' ? 'Public Space • Always Open' : (d.data.city ? d.data.city : d.data.description || 'Join the conversation.')}
                                    </p>

                                    ${isAttending ? `
                                        <div style="display: flex; gap: 8px; width: 100%;">
                                            <button id="chat-btn-${d.id}" style="
                                                flex: 1;
                                                background: rgba(255,255,255,0.1); 
                                                color: white; 
                                                border: 1px solid rgba(255,255,255,0.2);
                                                padding: 10px; border-radius: 12px; font-weight: 600; cursor: pointer;
                                                font-size: 13px; transition: all 0.2s;
                                            ">
                                                Active Chat
                                            </button>
                                            <button id="leave-btn-${d.id}" style="
                                                padding: 10px; border-radius: 12px; font-weight: 600; cursor: pointer;
                                                font-size: 13px; transition: all 0.2s;
                                                background: rgba(255, 77, 77, 0.15); 
                                                color: #ff6b6b; 
                                                border: 1px solid rgba(255, 77, 77, 0.3);
                                            ">
                                                Leave
                                            </button>
                                        </div>
                                    ` : `
                                        <button id="join-btn-${d.id}" style="
                                            width: 100%; 
                                            background: white; 
                                            color: black; 
                                            border: none;
                                            padding: 10px; border-radius: 12px; font-weight: 700; cursor: pointer;
                                            font-size: 13px; 
                                            box-shadow: 0 4px 12px rgba(255,255,255,0.2);
                                            transition: transform 0.2s;
                                        ">
                                            Join Group
                                        </button>
                                    `}
                                </div>
                            `;
                        } else {
                            // Collapsed Style
                            if (['landmark', 'server', 'nature', 'historical', 'shopping'].includes(d.data.type)) {
                                // Landmark/Server Style (Interactive)
                                const isServer = d.data.type === 'server';
                                const isShopping = d.data.type === 'shopping';
                                const isNature = d.data.type === 'nature';
                                const isHistorical = d.data.type === 'historical';

                                el.innerHTML = `
                                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; transform: translate(-50%, -50%); cursor: pointer; transition: transform 0.2s;">
                                        <div style="font-size: ${isServer ? '24px' : '14px'}; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));">
                                            ${d.data.imageUrl ? `<img src="${d.data.imageUrl}" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover; border: 2px solid gold;" />` : (isServer ? '🌐' : isShopping ? '🛍️' : isNature ? '🏔️' : isHistorical ? '🏛️' : '📍')}
                                        </div>
                                        <div style="
                                            color: ${isServer ? '#00ffff' : '#50fa7b'};
                                            font-size: ${isServer ? '10px' : '8px'};
                                            font-weight: 600;
                                            font-family: sans-serif;
                                            text-shadow: 0 1px 3px rgba(0,0,0,0.9);
                                            white-space: nowrap;
                                            margin-top: 2px;
                                            ${isServer ? 'text-transform: uppercase; letter-spacing: 1px;' : ''}
                                        ">
                                            ${d.data.title}
                                        </div>
                                    </div>
                                `;
                                el.onmouseenter = () => { el.style.transform = 'translate(-50%, -50%) scale(1.2)'; };
                                el.onmouseleave = () => { el.style.transform = 'translate(-50%, -50%) scale(1)'; };

                            } else {
                                // Standard Event Pill (Replacing emoji with uploaded photo if available)
                                el.innerHTML = `
                                    <div style="
                                        display: flex; flex-direction: column; align-items: center; justify-content: center;
                                        color: white; background: rgba(0,0,0,0.85); padding: 6px; border-radius: 12px;
                                        border: 1.5px solid ${d.data.imageUrl ? '#FFD700' : d.color}; font-size: 10px; font-weight: bold;
                                        transform: translate(-50%, -100%);
                                        cursor: pointer;
                                        pointer-events: auto;
                                        user-select: none;
                                        min-width: 44px;
                                        box-shadow: 0 4px 15px rgba(0,0,0,0.6);
                                        transition: all 0.2s;
                                    ">
                                        ${d.data.imageUrl ? `
                                            <img src="${d.data.imageUrl}" style="
                                                width: 32px; height: 32px; 
                                                border-radius: 50%; 
                                                object-fit: cover; 
                                                border: 2px solid gold; 
                                                box-shadow: 0 0 8px rgba(255,215,0,0.5);
                                                margin-bottom: 2px;
                                            " />
                                        ` : `
                                            <span style="font-size: 24px; line-height: 1.2; filter: drop-shadow(0 0 2px rgba(0,0,0,0.5));">${
                                                d.data.type === 'chill' ? '☕' :
                                                d.data.type === 'party' ? '🎉' :
                                                d.data.type === 'food' ? '🍔' :
                                                d.data.type === 'study' ? '📚' :
                                                d.data.type === 'sport' ? '⚽' :
                                                d.data.type === 'music' ? '🎵' : '📍'
                                            }</span>
                                        `}
                                        <span style="margin-top: 2px; text-shadow: 0 1px 2px black;">${d.data.title}</span>
                                    </div>
                                `;
                            }
                        }                         `;
                            }
                        }

                        const stopPropagation = (e: any) => {
                            e.stopPropagation();
                            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
                        };

                        el.addEventListener('pointerdown', stopPropagation);
                        el.addEventListener('mousedown', stopPropagation);

                        // Attach specific handlers for expanded state
                        if (isSelected) {
                            // We need to wait for DOM insertion to attach handlers to inner elements? 
                            // No, innerHTML creates them immediately but we can't select them easily until attached?
                            // Actually, we can attach handlers to the *container* and delegate or use getElementById after render?
                            // Since react-globe.gl appends this element, we can add listeners to `el` that check target.

                            el.onclick = (e: any) => {
                                e.stopPropagation();
                                const target = e.target as HTMLElement;

                                // Close Button
                                if (target.id === `close-btn-${d.id}` || target.innerText === '✕') {
                                    setSelectedEvent(null);
                                    return;
                                }

                                // Join Button
                                if (target.id === `join-btn-${d.id}` || target.innerText === 'Join Group' || target.innerText === 'Join Event') {
                                    joinEvent(d.id);
                                    setSelectedEvent(null);

                                    // Zoom in on join
                                    if (globeEl.current) {
                                        globeEl.current.pointOfView({
                                            lat: d.lat,
                                            lng: d.lng,
                                            altitude: 0.05 // Closer zoom
                                        }, 2000); // 2 seconds animation
                                    }
                                    return;
                                }

                                // Leave Button
                                if (target.id === `leave-btn-${d.id}` || target.innerText === 'Leave Group' || target.innerText === 'Leave' || target.innerText === 'Leave Event') {
                                    leaveEvent(d.id);
                                    setSelectedEvent(null);
                                    return;
                                }

                                // Chat Button
                                if (target.id === `chat-btn-${d.id}` || target.innerText === 'Active Chat') {
                                    router.push(`/messages/${d.id}`);
                                    return;
                                }
                            };
                        } else {
                            el.onclick = (e: any) => {
                                e.stopPropagation();
                                setSelectedEvent(d.data);

                                // Fly to event - Ultra Low Surface Level
                                if (globeEl.current) {
                                    globeEl.current.pointOfView({
                                        lat: d.lat,
                                        lng: d.lng,
                                        altitude: 0.0005
                                    }, 2000);
                                }
                            };
                        }
                    } else if (d.type === 'city') {
                        el.innerHTML = `
                            <div style="
                                color: rgba(255, 255, 255, 0.7);
                                font-size: 8px;
                                font-weight: 600;
                                font-family: sans-serif;
                                text-shadow: 0 1px 3px rgba(0,0,0,0.9);
                                white-space: nowrap;
                                pointer-events: none;
                                transform: translate(-50%, -50%);
                                letter-spacing: 0.5px;
                            ">
                                • ${d.data.name}
                            </div>
                        `;
                    } else if (d.type === 'landmark') {
                        el.innerHTML = `
                            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; transform: translate(-50%, -50%); pointer-events: none;">
                                <div style="font-size: 14px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));">
                                    ${d.data.type === 'nature' ? '🏔️' :
                                d.data.type === 'shopping' ? '🛍️' : '🏛️'}
                                </div>
                                <div style="
                                    color: #50fa7b;
                                    font-size: 8px;
                                    font-weight: 600;
                                    font-family: sans-serif;
                                    text-shadow: 0 1px 3px rgba(0,0,0,0.9);
                                    white-space: nowrap;
                                    margin-top: 2px;
                                ">
                                    ${d.data.name}
                                </div>
                            </div>
                        `;
                    } else {
                        // User (and others)
                        const isSoulbound = connections[d.data.id] === 'soulbound';

                        // Default User Logic
                        el.innerHTML = `
                            <div style="position: relative; display: flex; align-items: center; justify-content: center;">
                                ${isSoulbound ? `
                                    <div style="
                                        width: 24px; height: 24px;
                                        background: rgba(255, 215, 0, 0.4);
                                        border-radius: 50%;
                                        position: absolute;
                                        animation: pulse 3s infinite;
                                        pointer-events: none;
                                    "></div>
                                ` : ''}
                                <div style="
                                    width: 12px; height: 12px; 
                                    background: ${d.color}; 
                                    border-radius: 50%; 
                                    cursor: pointer;
                                    transition: transform 0.2s;
                                    border: ${isSoulbound ? '2px solid gold' : 'none'};
                                    box-shadow: ${isSoulbound ? '0 0 10px gold' : 'none'};
                                    z-index: 2;
                                "></div>
                            </div>
                        `;
                        el.onclick = () => router.push(`/messages/${d.id}`);
                        el.onmouseenter = () => { el.style.transform = 'scale(1.5)'; };
                        el.onmouseleave = () => { el.style.transform = 'scale(1)'; };
                    }

                    return el;
                }}
            />

            {/* Map Search Bar */}
            <div className="absolute top-20 md:top-6 left-1/2 -translate-x-1/2 z-[4500] w-[90%] max-w-sm pointer-events-auto">
                <div className="relative">
                    <div className="glass-panel flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/60 backdrop-blur-xl border border-white/20 shadow-2xl">
                        <Search size={16} className="text-purple-400 shrink-0" />
                        <input
                            type="text"
                            value={mapSearch}
                            onChange={(e) => handleSearchPlaces(e.target.value)}
                            placeholder="Search places (e.g. Plaza Las Américas)..."
                            className="w-full bg-transparent border-none text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none"
                        />
                        {mapSearch && (
                            <button
                                onClick={() => {
                                    setMapSearch("");
                                    setSearchResults([]);
                                }}
                                className="p-1 text-white/50 hover:text-white"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    {/* Search Results Dropdown */}
                    {searchResults.length > 0 && (
                        <div className="absolute top-full mt-2 left-0 right-0 bg-[#0a0a0c]/95 backdrop-blur-xl border border-white/15 rounded-2xl p-2 shadow-2xl max-h-60 overflow-y-auto z-[5000] space-y-1">
                            {searchResults.map((res, idx) => (
                                <button
                                    key={`${res.name}-${idx}`}
                                    onClick={() => handleSelectSearchResult(res)}
                                    className="w-full text-left p-2.5 rounded-xl hover:bg-white/10 flex items-center justify-between transition-colors group"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        <div className="p-1.5 rounded-lg bg-purple-500/20 text-purple-300 text-xs shrink-0">
                                            {res.source === 'event' ? '☕' : res.source === 'landmark' ? '🛍️' : '📍'}
                                        </div>
                                        <span className="text-xs font-bold text-white truncate">{res.name}</span>
                                    </div>
                                    <span className="text-[10px] text-white/40 uppercase font-bold tracking-wider shrink-0 ml-2 group-hover:text-purple-300">
                                        Fly To 📍
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Floating Navigation Dock */}
            <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[5000] flex items-center gap-2 p-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/10 shadow-2xl animate-fade-in-down">
                {(() => {
                    const unreadCount = Object.values(messages).flat().filter(
                        msg => !msg.read && msg.senderId !== currentUser?.id
                    ).length;

                    return [
                        { href: "/feed", icon: Users, label: "Spirits" },
                        { href: "/messages", icon: MessageSquare, label: "Chats", badge: unreadCount },
                        { href: "/profile", icon: User, label: "Profile" }
                    ].map((item) => (
                        <button
                            key={item.label}
                            onClick={() => router.push(item.href)}
                            className="p-3 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-all hover:scale-105 active:scale-95 group relative"
                        >
                            <item.icon size={20} />
                            {item.badge ? (
                                <span className="absolute top-1 right-1 bg-purple-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-black">
                                    {item.badge > 9 ? '9+' : item.badge}
                                </span>
                            ) : null}
                            <span className="sr-only">{item.label}</span>
                            {/* Tooltip */}
                            <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 px-2 py-1 rounded-md pointer-events-none whitespace-nowrap">
                                {item.label}
                            </span>
                        </button>
                    ));
                })()}

                {/* Activity / Notification Feed Button */}
                <button
                    onClick={() => setShowNotifications(true)}
                    className="p-3 rounded-full hover:bg-white/10 text-amber-400 hover:text-amber-300 transition-all hover:scale-105 active:scale-95 group relative"
                    title="Activity Feed"
                >
                    <Bell size={20} />
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span className="sr-only">Notifications</span>
                    <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 px-2 py-1 rounded-md pointer-events-none whitespace-nowrap">
                        Feed
                    </span>
                </button>
            </div>

            {/* Recenter / GPS Button */}
            <button
                onClick={async () => {
                    const coords = await requestGeoLocation();
                    const targetLat = coords?.lat || currentUser?.location.lat;
                    const targetLng = coords?.lng || currentUser?.location.lng;

                    if (targetLat && targetLng && globeEl.current) {
                        globeEl.current.pointOfView({
                            lat: targetLat,
                            lng: targetLng,
                            altitude: 0.2
                        }, 1000);
                    }
                }}
                className="absolute bottom-32 right-6 p-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-white hover:bg-white/20 transition-all active:scale-95 hover-scale z-[5000]"
                title="Find My Real GPS Location"
            >
                <div className="w-6 h-6 flex items-center justify-center">
                    <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full relative">
                        <div className="absolute inset-0 border-2 border-emerald-400 rounded-full animate-ping opacity-75"></div>
                    </div>
                </div>
            </button>

            {showNotifications && (
                <NotificationCenter onClose={() => setShowNotifications(false)} />
            )}

            {
                showModal && newLocation && (
                    <CreateEventModal
                        location={newLocation}
                        screenCoords={screenCoords}
                        onClose={() => {
                            setShowModal(false);
                            setNewLocation(null);
                            setScreenCoords(null);
                            setDraftEventType('chill'); // Reset
                        }}
                        onTypeChange={setDraftEventType}
                        onSubmit={handleCreateEvent}
                    />
                )
            }
        </div >
    );
}
