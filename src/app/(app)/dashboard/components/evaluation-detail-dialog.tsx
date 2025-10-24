
"use client";

import * as React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Star } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';

export type ClientEvaluation = {
    id: string;
    obraId: string;
    clientId: string;
    clientName: string;
    ratings: Record<string, number>;
    comments: string;
    createdAt: Timestamp;
}

const evaluationCriteria = [
    { id: "quality", title: "Calidad del Servicio y Producto Final" },
    { id: "management", title: "Gestión de Proyecto y Comunicación" },
    { id: "schedule", title: "Cumplimiento de Plazos" },
    { id: "safety", title: "Seguridad, Orden y Limpieza" },
];

const ratingLabels: { [key: number]: string } = {
    1: "Deficiente",
    2: "Regular",
    3: "Bueno",
    4: "Muy Bueno",
    5: "Excelente",
};

interface EvaluationDetailDialogProps {
    evaluation: ClientEvaluation | null;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
}

function StarRating({ rating }: { rating: number }) {
    return (
        <div className="flex items-center gap-1">
            {[...Array(5)].map((_, i) => (
                <Star
                    key={i}
                    className={`h-5 w-5 ${i < rating ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground/30'}`}
                />
            ))}
            <span className="ml-2 text-sm font-semibold text-muted-foreground">({rating} - {ratingLabels[rating]})</span>
        </div>
    );
}

export function EvaluationDetailDialog({ evaluation, isOpen, onOpenChange }: EvaluationDetailDialogProps) {
    if (!evaluation) return null;

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Detalle de Evaluación de Cliente</DialogTitle>
                    <DialogDescription>
                        Feedback recibido de <span className="font-semibold">{evaluation.clientName}</span> para la obra.
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4 space-y-6">
                    {evaluationCriteria.map(criterion => (
                        <div key={criterion.id} className="space-y-2">
                            <Label className="font-semibold">{criterion.title}</Label>
                            <StarRating rating={evaluation.ratings[criterion.id] || 0} />
                        </div>
                    ))}

                    {evaluation.comments && (
                        <div className="space-y-2 border-t pt-4">
                            <Label className="font-semibold">Comentarios Adicionales</Label>
                            <p className="text-sm text-muted-foreground p-4 bg-muted rounded-md border">{evaluation.comments}</p>
                        </div>
                    )}
                </div>
                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)}>Cerrar</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
