
"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Construction, Warehouse } from "lucide-react";
import * as React from 'react';

interface MapPinProps {
    latitude: number;
    longitude: number;
    children: React.ReactNode;
}

// These are approximate bounds for the Santiago Metropolitan Region SVG viewbox
const LAT_MIN = -34.2;
const LAT_MAX = -32.9;
const LON_MIN = -71.7;
const LON_MAX = -70.0;

export function MapPin({ latitude, longitude, children }: MapPinProps) {
    // Basic validation
    if (latitude < LAT_MIN || latitude > LAT_MAX || longitude < LON_MIN || longitude > LON_MAX) {
        // console.warn(`Coordinates (${latitude}, ${longitude}) are outside the expected range for Santiago.`);
        return null;
    }
    
    // Normalize coordinates to a 0-1 range
    const x = ((longitude - LON_MIN) / (LON_MAX - LON_MIN)) * 100;
    const y = ((LAT_MAX - latitude) / (LAT_MAX - LAT_MIN)) * 100;

    return (
        <Popover>
            <PopoverTrigger asChild>
                <button
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${x}%`, top: `${y}%` }}
                >
                    <div className="h-4 w-4 rounded-full bg-primary ring-4 ring-primary/30 animate-pulse" />
                </button>
            </PopoverTrigger>
            <PopoverContent side="top" className="w-80" align="center">
                {children}
            </PopoverContent>
        </Popover>
    );
}
