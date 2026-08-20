"use client";

if (typeof window !== "undefined") {
    if (!window.GPUShaderStage) {
        (window as any).GPUShaderStage = {
            VERTEX: 1,
            FRAGMENT: 2,
            COMPUTE: 4,
        };
    }
}

export default function WebGPUPolyfill() {
    return null;
}
