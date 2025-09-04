
"use client";

import * as React from "react";
import { GanttChart } from "./components/gantt-chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { collection, query, orderBy, DocumentData, QueryDocumentSnapshot, Timestamp, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import Link from "next/link";

export type Obra = {
  id: string;
  name: string;
  amount: number;
  startDate?: Timestamp;
  endDate?: Timestamp;
}

export default function ProgramacionPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const obrasCol = collection(db, "obras");
    const q = query(obrasCol, orderBy("name"));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const obrasList = querySnapshot.docs.map(
            (doc: QueryDocumentSnapshot<DocumentData>) => ({
                id: doc.id,
                ...doc.data(),
            })
        ) as Obra[];
        setObras(obrasList);

        if (obrasList.length > 0) {
            // If there's no selectedObraId, select the first one.
            // If the currently selectedObraId no longer exists, also select the first one.
            const currentSelectionExists = obrasList.some(o => o.id === selectedObraId);
            if (!selectedObraId || !currentSelectionExists) {
                setSelectedObraId(obrasList[0].id);
            }
        } else {
            // No obras available
            setSelectedObraId(null);
        }
    }, (error) => {
        console.error("Error fetching obras in real-time:", error);
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, [selectedObraId]);

  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId) || null;
  }, [selectedObraId, obras]);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex-1">
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Programación y Control de Obras
          </h2>
          <p className="text-muted-foreground">
            Visualiza y gestiona el cronograma físico y financiero del proyecto.
          </p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline" asChild>
                <Link href="/programacion/estado-pago">
                    <FileText />
                    <span>Generar Estado de Pago</span>
                </Link>
            </Button>
            <span className="text-sm font-medium text-muted-foreground">Seleccionar Obra:</span>
            <Select onValueChange={setSelectedObraId} value={selectedObraId ?? undefined}>
                <SelectTrigger className="w-full md:w-[280px]">
                    <SelectValue placeholder="Elige una obra..." />
                </SelectTrigger>
                <SelectContent>
                    {obras.map(obra => (
                        <SelectItem key={obra.id} value={obra.id}>
                            {obra.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
      </div>
      <div className="mt-8">
        <GanttChart obra={selectedObra}/>
      </div>
    </div>
  );
}
