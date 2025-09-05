
"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  collection,
  getDocs,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  DocumentData,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Input } from "@/components/ui/input";
import { Filter, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

type Obra = {
  id: string;
  name: string;
};

type Task = {
  id: string;
  obraId: string;
  name: string;
  start: Timestamp;
  cost: number;
};

type PriceHistory = {
  obraId: string;
  obraName: string;
  cost: number;
  date: Timestamp;
};

type MasterPriceItem = {
  name: string;
  history: PriceHistory[];
  latestPrice: number;
  latestDate: Timestamp;
  averagePrice: number;
  priceStdDev: number;
};

export default function MaestroPreciosPage() {
  const [masterPrices, setMasterPrices] = React.useState<MasterPriceItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState("");
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    const fetchAndProcessPrices = async () => {
      setLoading(true);
      try {
        const obrasCol = collection(db, "obras");
        const tasksCol = collection(db, "tasks");

        const [obrasSnapshot, tasksSnapshot] = await Promise.all([
          getDocs(query(obrasCol, orderBy("name"))),
          getDocs(query(tasksCol)),
        ]);

        const obrasList = obrasSnapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() } as Obra)
        );
        const obrasMap = new Map(obrasList.map((o) => [o.id, o.name]));

        const tasksList = tasksSnapshot.docs.map(
          (doc: QueryDocumentSnapshot<DocumentData>) => ({
            id: doc.id,
            ...doc.data(),
          })
        ) as Task[];

        const priceData = new Map<string, PriceHistory[]>();

        tasksList.forEach((task) => {
          if (!task.name || task.cost <= 0) return;

          const historyEntry: PriceHistory = {
            obraId: task.obraId,
            obraName: obrasMap.get(task.obraId) || "Obra Desconocida",
            cost: task.cost,
            date: task.start,
          };

          if (priceData.has(task.name)) {
            priceData.get(task.name)!.push(historyEntry);
          } else {
            priceData.set(task.name, [historyEntry]);
          }
        });

        const masterPriceList: MasterPriceItem[] = [];
        priceData.forEach((history, name) => {
          history.sort((a, b) => b.date.toMillis() - a.date.toMillis());
          const latest = history[0];
          
          const costs = history.map(h => h.cost);
          const averagePrice = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;
          const priceStdDev = Math.sqrt(costs.map(x => Math.pow(x - averagePrice, 2)).reduce((a, b) => a + b) / costs.length);

          masterPriceList.push({
            name,
            history,
            latestPrice: latest.cost,
            latestDate: latest.date,
            averagePrice,
            priceStdDev
          });
        });

        setMasterPrices(
          masterPriceList.sort((a, b) => a.name.localeCompare(b.name))
        );
      } catch (error) {
        console.error("Error fetching price data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAndProcessPrices();
  }, []);

  const toggleRow = (name: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(name)) {
        newSet.delete(name);
      } else {
        newSet.add(name);
      }
      return newSet;
    });
  };
  
  const filteredPrices = React.useMemo(() => {
    return masterPrices.filter(item => item.name.toLowerCase().includes(filter.toLowerCase()));
  }, [filter, masterPrices]);


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Maestro de Precios Unitarios
        </h2>
        <p className="text-muted-foreground">
          Base de datos histórica de precios de partidas, alimentada automáticamente desde los presupuestos de obra.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Listado de Precios</CardTitle>
          <CardDescription>
            Haz clic en una partida para ver su historial de precios en diferentes obras.
          </CardDescription>
          <div className="relative pt-4">
            <Filter className="absolute left-2.5 top-6.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filtrar por nombre de partida..."
              className="pl-8 w-full md:w-96"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12"></TableHead>
                <TableHead>Nombre de la Partida</TableHead>
                <TableHead>Último Precio Registrado</TableHead>
                <TableHead>Fecha Último Precio</TableHead>
                <TableHead>Precio Promedio Histórico</TableHead>
                <TableHead>Variación</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({length: 5}).map((_, i) => (
                    <TableRow key={i}>
                        <TableCell><Skeleton className="h-6 w-6" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    </TableRow>
                ))
              ) : filteredPrices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
                    No se encontraron partidas.
                  </TableCell>
                </TableRow>
              ) : (
                filteredPrices.map((item) => {
                  const isExpanded = expandedRows.has(item.name);
                  const priceVariation = ((item.latestPrice - item.averagePrice) / item.averagePrice) * 100;

                  return (
                    <React.Fragment key={item.name}>
                      <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => toggleRow(item.name)}>
                        <TableCell className="px-2">
                           {isExpanded ? <ChevronDown className="h-4 w-4"/> : <ChevronRight className="h-4 w-4"/>}
                        </TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell className="font-bold">${item.latestPrice.toLocaleString("es-CL")}</TableCell>
                        <TableCell>{format(item.latestDate.toDate(), "dd-MM-yyyy")}</TableCell>
                        <TableCell>${Math.round(item.averagePrice).toLocaleString("es-CL")}</TableCell>
                        <TableCell>
                           { !isNaN(priceVariation) &&
                             <Badge variant={Math.abs(priceVariation) > 15 ? 'destructive' : 'secondary'}>
                                {priceVariation.toFixed(1)}%
                             </Badge>
                           }
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow>
                          <TableCell colSpan={6} className="p-0">
                            <div className="bg-muted/30 p-4">
                              <h4 className="font-semibold mb-2 text-sm">Historial de Precios para "{item.name}"</h4>
                              <Table>
                                 <TableHeader>
                                     <TableRow>
                                         <TableHead>Obra</TableHead>
                                         <TableHead>Fecha</TableHead>
                                         <TableHead>Precio</TableHead>
                                     </TableRow>
                                 </TableHeader>
                                 <TableBody>
                                     {item.history.map((h, index) => (
                                        <TableRow key={index}>
                                            <TableCell>{h.obraName}</TableCell>
                                            <TableCell>{format(h.date.toDate(), 'dd-MM-yyyy')}</TableCell>
                                            <TableCell>${h.cost.toLocaleString('es-CL')}</TableCell>
                                        </TableRow>
                                     ))}
                                 </TableBody>
                              </Table>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
