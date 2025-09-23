"use client";

import * as React from "react";
import SignatureCanvas from "react-signature-canvas";
import { Button } from "@/components/ui/button";
import { Eraser } from "lucide-react";
import { cn } from "@/lib/utils";

interface SignaturePadProps {
  onSignatureEnd: (signature: string) => void;
  className?: string;
}

export const SignaturePad = React.forwardRef<SignatureCanvas, SignaturePadProps>(
  ({ onSignatureEnd, className }, ref) => {
    const internalRef = React.useRef<SignatureCanvas>(null);

    // Expose the ref to the parent component
    React.useImperativeHandle(ref, () => internalRef.current!, []);
    
    const clearSignature = () => {
        internalRef.current?.clear();
        onSignatureEnd("");
    }
    
    const handleEnd = () => {
        if (internalRef.current) {
            const dataUrl = internalRef.current.toDataURL();
            onSignatureEnd(dataUrl);
        }
    }

    return (
        <div className={cn("relative border rounded-lg w-full h-48 bg-background", className)}>
            <SignatureCanvas
                ref={internalRef}
                penColor='black'
                canvasProps={{ className: "w-full h-full rounded-lg" }}
                onEnd={handleEnd}
            />
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1 right-1 h-7 w-7"
                onClick={clearSignature}
                title="Limpiar firma"
            >
                <Eraser className="h-4 w-4" />
                <span className="sr-only">Limpiar</span>
            </Button>
        </div>
    );
  }
);

SignaturePad.displayName = "SignaturePad";
