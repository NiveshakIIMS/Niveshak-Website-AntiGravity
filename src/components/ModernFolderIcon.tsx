"use client";

import React, { useId } from "react";

interface ModernFolderIconProps {
    className?: string;
    hasItems?: boolean;
}

export default function ModernFolderIcon({ className = "w-12 h-10", hasItems = true }: ModernFolderIconProps) {
    const rawId = useId();
    const cleanId = rawId.replace(/[^a-zA-Z0-9-_]/g, "");
    const backGradId = `folderBack_${cleanId}`;
    const frontGradId = `folderFront_${cleanId}`;
    const sheetGradId = `folderSheet_${cleanId}`;
    const shadowId = `folderShadow_${cleanId}`;

    return (
        <div className={`relative shrink-0 flex items-center justify-center select-none ${className}`}>
            <svg
                viewBox="0 0 54 44"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-full drop-shadow-[0_4px_10px_rgba(56,189,248,0.25)] dark:drop-shadow-[0_4px_12px_rgba(59,130,246,0.35)] transition-transform duration-200 group-hover:scale-105"
            >
                <defs>
                    <linearGradient id={backGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="60%" stopColor="#2563eb" />
                        <stop offset="100%" stopColor="#1d4ed8" />
                    </linearGradient>
                    <linearGradient id={frontGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#60a5fa" />
                        <stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                    <linearGradient id={sheetGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="100%" stopColor="#e2e8f0" />
                    </linearGradient>
                    <filter id={shadowId} x="-10%" y="-10%" width="120%" height="130%" filterUnits="userSpaceOnUse">
                        <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#0f172a" floodOpacity="0.2" />
                    </filter>
                </defs>

                {/* Back Tab & Folder Back Body */}
                <path
                    d="M 5 10 C 5 7.24 7.24 5 10 5 L 20 5 C 21.8 5 23.4 5.9 24.4 7.4 L 26.6 10.6 C 27.2 11.5 28.2 12 29.3 12 L 44 12 C 46.76 12 49 14.24 49 17 L 49 35 C 49 37.76 46.76 40 44 40 L 10 40 C 7.24 40 5 37.76 5 35 Z"
                    fill={`url(#${backGradId})`}
                />

                {/* Inner Document Sheet Peek */}
                {hasItems && (
                    <g opacity="0.95">
                        <rect
                            x="11"
                            y="8.5"
                            width="32"
                            height="18"
                            rx="2.5"
                            fill={`url(#${sheetGradId})`}
                        />
                        {/* Micro Document Content Lines */}
                        <rect x="15" y="12" width="13" height="1.8" rx="0.9" fill="#94a3b8" />
                        <rect x="15" y="15.5" width="20" height="1.8" rx="0.9" fill="#cbd5e1" />
                    </g>
                )}

                {/* Front Flap */}
                <path
                    d="M 4 16 C 4 13.79 5.79 12 8 12 L 46 12 C 48.21 12 50 13.79 50 16 L 50 35 C 50 37.76 47.76 40 45 40 L 9 40 C 6.24 40 4 37.76 4 35 Z"
                    fill={`url(#${frontGradId})`}
                    filter={`url(#${shadowId})`}
                />

                {/* Top highlight shine on front flap */}
                <path
                    d="M 7 13.5 L 47 13.5"
                    stroke="#93c5fd"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.75"
                />

                {/* Characteristic Notch / Mark on Front Flap (matches mobile file manager reference) */}
                <rect
                    x="9.5"
                    y="17"
                    width="9"
                    height="2.5"
                    rx="1.25"
                    fill="#ffffff"
                    fillOpacity="0.5"
                />
            </svg>
        </div>
    );
}
