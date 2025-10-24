
"use client";

import { SantiagoMetropolitanRegion } from './santiago-metropolitan-region';

export function MapContainer({ children }: { children: React.ReactNode }) {
    return (
        <div className="relative w-full h-[600px] overflow-auto border rounded-lg bg-muted/20">
            <div className="relative w-[1000px] h-[1000px]">
                <SantiagoMetropolitanRegion className="absolute inset-0 w-full h-full text-muted" />
                {children}
            </div>
        </div>
    );
}
