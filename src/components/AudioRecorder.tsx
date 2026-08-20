"use client";

import { useState, useRef, useEffect } from "react";
import { Mic, Square, Play, Pause, Trash2, Send } from "lucide-react";

interface AudioRecorderProps {
    onSendAudio: (audioDataUrl: string, durationSeconds: number) => void;
    onCancel?: () => void;
}

export default function AudioRecorder({ onSendAudio, onCancel }: AudioRecorderProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            audioChunksRef.current = [];

            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorderRef.current.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                const reader = new FileReader();
                reader.onloadend = () => {
                    setAudioUrl(reader.result as string);
                };
                reader.readAsDataURL(audioBlob);

                // Stop microphone tracks
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorderRef.current.start();
            setIsRecording(true);
            setRecordingTime(0);

            timerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);

        } catch (err) {
            console.error("Microphone access error:", err);
            alert("Microphone permission required to record audio.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) clearInterval(timerRef.current);
        }
    };

    const togglePlayback = () => {
        if (!audioPlayerRef.current || !audioUrl) return;

        if (isPlaying) {
            audioPlayerRef.current.pause();
            setIsPlaying(false);
        } else {
            audioPlayerRef.current.play();
            setIsPlaying(true);
        }
    };

    const handleSend = () => {
        if (audioUrl) {
            onSendAudio(audioUrl, recordingTime);
            resetRecorder();
        }
    };

    const resetRecorder = () => {
        setAudioUrl(null);
        setRecordingTime(0);
        setIsPlaying(false);
        if (timerRef.current) clearInterval(timerRef.current);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    return (
        <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md p-2.5 rounded-full border border-white/15 w-full">
            {audioUrl ? (
                <>
                    <audio
                        ref={audioPlayerRef}
                        src={audioUrl}
                        onEnded={() => setIsPlaying(false)}
                    />
                    <button
                        onClick={togglePlayback}
                        className="p-2.5 bg-[var(--ghost-primary)] text-white rounded-full hover:scale-105 transition-transform"
                    >
                        {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                    </button>

                    <div className="flex-1 flex items-center gap-2 px-2">
                        <div className="h-1 flex-1 bg-white/20 rounded-full overflow-hidden">
                            <div className={`h-full bg-[var(--ghost-primary)] ${isPlaying ? 'animate-pulse w-full' : 'w-1/2'} transition-all`} />
                        </div>
                        <span className="text-xs font-mono text-white/70">{formatTime(recordingTime)}</span>
                    </div>

                    <button
                        onClick={resetRecorder}
                        className="p-2 text-white/50 hover:text-red-400 rounded-full transition-colors"
                    >
                        <Trash2 size={18} />
                    </button>

                    <button
                        onClick={handleSend}
                        className="p-2.5 bg-emerald-500 text-white rounded-full hover:scale-105 transition-transform shadow-lg"
                    >
                        <Send size={18} />
                    </button>
                </>
            ) : (
                <>
                    {isRecording ? (
                        <button
                            onClick={stopRecording}
                            className="p-2.5 bg-red-500 text-white rounded-full animate-pulse hover:scale-105 transition-transform"
                        >
                            <Square size={18} />
                        </button>
                    ) : (
                        <button
                            onClick={startRecording}
                            className="p-2.5 bg-[var(--ghost-primary)] text-white rounded-full hover:scale-105 transition-transform"
                        >
                            <Mic size={18} />
                        </button>
                    )}

                    <div className="flex-1 px-2">
                        {isRecording ? (
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                                <span className="text-xs font-mono text-white font-bold">Recording {formatTime(recordingTime)}</span>
                            </div>
                        ) : (
                            <span className="text-xs text-white/50">Tap mic to record voice note...</span>
                        )}
                    </div>

                    {onCancel && (
                        <button
                            onClick={onCancel}
                            className="p-2 text-white/40 hover:text-white transition-colors"
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </>
            )}
        </div>
    );
}
