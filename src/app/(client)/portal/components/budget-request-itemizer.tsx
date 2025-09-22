
"use client";

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PlusCircle, Trash2 } from 'lucide-react';

export type Item = {
    id: string;
    activity: string;
    unit: string;
    quantity: number;
}

interface BudgetRequestItemizerProps {
    items: Item[];
    setItems: React.Dispatch<React.SetStateAction<Item[]>>;
}

export function BudgetRequestItemizer({ items, setItems }: BudgetRequestItemizerProps) {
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

    // Automatically add the first item if the list is empty
    React.useEffect(() => {
        if (items.length === 0) {
            handleAddItem();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items.length]);

    if (items.length === 0) {
        return (
             <Button variant="outline" size="sm" onClick={handleAddItem} className="mt-4">
                <PlusCircle className="mr-2 h-4 w-4"/>
                Añadir Partida para Valorizar
            </Button>
        );
    }

    return (
        <div className="space-y-4 pt-4">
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
                        {items.map((item) => (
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
                                    >
                                        <Trash2 className="h-4 w-4 text-destructive"/>
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
             </div>
             <Button variant="outline" size="sm" onClick={handleAddItem}>
                <PlusCircle className="mr-2 h-4 w-4"/>
                Añadir Otra Partida
            </Button>
        </div>
    )
}
