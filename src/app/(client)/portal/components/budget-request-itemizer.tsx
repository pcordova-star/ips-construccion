
"use client";

import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PlusCircle, Send, Trash2, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { User } from 'firebase/auth';

type Item = {
    id: string;
    activity: string;
    unit: string;
    quantity: number;
}

type Obra = {
    id: string;
    name: string;
    clientName: string;
}

interface BudgetRequestItemizerProps {
    obra: Obra;
    user: User;
}

export function BudgetRequestItemizer({ obra, user }: BudgetRequestItemizerProps) {
    const [items, setItems] = React.useState<Item[]>([]);
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const { toast } = useToast();

    React.useEffect(() => {
        // Start with one empty item
        if (items.length === 0) {
            handleAddItem();
        }
    }, []);

    const handleAddItem = () => {
        setItems(prev => [...prev, { id: `item-${Date.now()}`, activity: '', unit: '', quantity: 1 }]);
    };
    
    const handleRemoveItem = (id: string) => {
        setItems(prev => prev.filter(item => item.id !== id));
    };

    const handleItemChange = (id: string, field: keyof Omit<Item, 'id'>, value: string | number) => {
        setItems(prev => prev.map(item => {
            if (item.id === id) {
                return { ...item, [field]: value };
            }
            return item;
        }));
    };

    const handleSubmit = async () => {
        const validItems = items.filter(item => item.activity.trim() !== '' && item.unit.trim() !== '' && item.quantity > 0);
        
        if (validItems.length === 0) {
            toast({
                title: "Lista vacía",
                description: "Por favor, añade al menos una partida válida.",
                variant: "destructive",
            });
            return;
        }

        setIsSubmitting(true);
        try {
            const requestData = {
                clientId: user.email,
                clientName: obra.clientName,
                requestType: "Cotización Detallada",
                description: `Solicitud de presupuesto con ${validItems.length} partidas desde el portal.`,
                region: "", // Fields from the other form are not relevant here
                commune: "",
                address: "",
                estimatedDeadline: "",
                estimatedAmount: 0,
                status: "Recibido",
                createdAt: serverTimestamp(),
                itemizedRequest: validItems.map(({ id, ...rest }) => rest), // Save items without frontend-only id
            };

            const requestsCol = collection(db, "clientRequests");
            await addDoc(requestsCol, requestData);
            
            toast({
                title: "Solicitud Enviada",
                description: "Tu solicitud de presupuesto ha sido enviada con éxito.",
            });
            setItems([]); // Clear the list
            handleAddItem(); // Add a new empty row

        } catch (error) {
            console.error("Error submitting itemized request:", error);
            toast({
                title: "Error",
                description: "No se pudo enviar la solicitud. Inténtalo de nuevo.",
                variant: "destructive"
            });
        } finally {
            setIsSubmitting(false);
        }
    };


    return (
        <Card>
            <CardHeader>
                <CardTitle>Crear Solicitud de Presupuesto</CardTitle>
                <CardDescription>Detalla las partidas que necesitas valorizar y envíalas a nuestro equipo.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-3/5">Actividad</TableHead>
                                <TableHead>Unidad</TableHead>
                                <TableHead>Cantidad</TableHead>
                                <TableHead></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.map((item, index) => (
                                <TableRow key={item.id}>
                                    <TableCell className="p-1">
                                        <Input 
                                            placeholder="Ej: Muro de hormigón" 
                                            value={item.activity}
                                            onChange={(e) => handleItemChange(item.id, 'activity', e.target.value)}
                                        />
                                    </TableCell>
                                    <TableCell className="p-1">
                                        <Input 
                                            placeholder="m3, m2, un" 
                                            value={item.unit}
                                            onChange={(e) => handleItemChange(item.id, 'unit', e.target.value)}
                                        />
                                    </TableCell>
                                     <TableCell className="p-1">
                                        <Input 
                                            type="number"
                                            value={item.quantity}
                                            min="0"
                                            onChange={(e) => handleItemChange(item.id, 'quantity', Number(e.target.value))}
                                        />
                                    </TableCell>
                                    <TableCell className="p-1 text-right">
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            onClick={() => handleRemoveItem(item.id)}
                                            disabled={items.length <= 1}
                                        >
                                            <Trash2 className="h-4 w-4 text-destructive"/>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                 </div>
                 <div className="flex justify-between items-center">
                    <Button variant="outline" size="sm" onClick={handleAddItem}>
                        <PlusCircle className="mr-2 h-4 w-4"/>
                        Agregar Partida
                    </Button>
                    <Button onClick={handleSubmit} disabled={isSubmitting}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        Enviar Solicitud
                    </Button>
                 </div>
            </CardContent>
        </Card>
    )
}
