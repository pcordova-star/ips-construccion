

"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { GanttChart } from "./components/gantt-chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { collection, query, orderBy, DocumentData, QueryDocumentSnapshot, Timestamp, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import Link from "next/link";
import { PrintableReport } from "./components/printable-report";

export type Obra = {
  id: string;
  name: string;
  amount: number;
  startDate?: Timestamp;
  endDate?: Timestamp;
}

export type Task = {
  id: string;
  obraId: string;
  name: string;
  start: Timestamp;
  end: Timestamp;
  progress: number;
  status: any;
  cost: number;
  quantity: number;
  unit: string;
  isAdditional?: boolean;
  dailyProgress?: any[];
};


export default function ProgramacionPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | null>(null);
  const searchParams = useSearchParams();
  const printRef = React.useRef(null);

  React.useEffect(() => {
    const obraIdFromUrl = searchParams.get("obraId");

    const fetchObras = async () => {
        const obrasCol = collection(db, "obras");
        const q = query(obrasCol, orderBy("name"));
        const querySnapshot = await getDocs(q);
        const obrasList = querySnapshot.docs.map(
            (doc: QueryDocumentSnapshot<DocumentData>) => ({
                id: doc.id,
                ...doc.data(),
            })
        ) as Obra[];
        setObras(obrasList);

        if (obraIdFromUrl) {
            setSelectedObraId(obraIdFromUrl);
        } else if (obrasList.length > 0 && !selectedObraId) {
            setSelectedObraId(obrasList[0].id);
        }
    };
    fetchObras();
  }, [searchParams, selectedObraId]);

  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId) || null;
  }, [selectedObraId, obras]);

  return (
    <>
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6 print:hidden">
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
                    <FileText className="mr-2 h-4 w-4" />
                    <span>Gestión de Estados de Pago</span>
                </Link>
            </Button>
            <span className="text-sm font-medium text-muted-foreground">Seleccionar Obra:</span>
            <Select onValueChange={(value) => {
                const newUrl = new URL(window.location.href);
                newUrl.searchParams.set('obraId', value);
                window.history.pushState({ path: newUrl.toString() }, '', newUrl.toString());
                setSelectedObraId(value);
            }} value={selectedObraId ?? undefined}>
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
        <GanttChart obra={selectedObra} tasks={tasks} setTasks={setTasks} printRef={printRef}/>
      </div>
    </div>
    <div className="hidden">
        <div ref={printRef}>
            <PrintableReport obra={selectedObra} tasks={tasks} />
        </div>
    </div>
    </>
  );
}
