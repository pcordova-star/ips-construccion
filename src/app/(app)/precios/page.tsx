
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
  collectionGroup,
  where,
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

type BudgetItem = {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
};

type PriceHistory = {
  obraName: string;
  unitPrice: number;
  date: Timestamp;
};

type MasterPriceItem = {
  name: string;
  unit: string;
  history: PriceHistory[];
  latestUnitPrice: number;
  latestDate: Timestamp;
  averageUnitPrice: number;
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
        const budgetItemsQuery = query(collectionGroup(db, 'items'), orderBy('name'));

        const [obrasSnapshot, budgetItemsSnapshot] = await Promise.all([
          getDocs(query(obrasCol, orderBy("name"))),
          getDocs(budgetItemsQuery),
        ]);

        const obrasMap = new Map(
          obrasSnapshot.docs.map((doc) => [doc.id, doc.data().name as string])
        );

        const priceData = new Map<string, PriceHistory[]>();

        for (const itemDoc of budgetItemsSnapshot.docs) {
          const item = itemDoc.data() as BudgetItem;
          const budgetDocRef = itemDoc.ref.parent.parent;

          if (item.unitPrice > 0 && item.unit && budgetDocRef) {
            const budgetDoc = await getDocs(query(collection(db, "budgets"), where('__name__', '==', budgetDocRef.id)));
            
            if(!budgetDoc.empty){
                const budgetData = budgetDoc.docs[0].data();
                const key = `${item.name}#${item.unit}`;
                const historyEntry: PriceHistory = {
                    obraName: obrasMap.get(budgetData.obraId) || "Obra Desconocida",
                    unitPrice: item.unitPrice,
                    date: budgetData.createdAt,
                };

                if (priceData.has(key)) {
                    priceData.get(key)!.push(historyEntry);
                } else {
                    priceData.set(key, [historyEntry]);
                }
            }
          }
        }

        const masterPriceList: MasterPriceItem[] = [];
        priceData.forEach((history, key) => {
          const [name, unit] = key.split('#');
          history.sort((a, b) => b.date.toMillis() - a.date.toMillis());
          const latest = history[0];
          
          const unitPrices = history.map(h => h.unitPrice);
          const averageUnitPrice = unitPrices.reduce((sum, price) => sum + price, 0) / unitPrices.length;
          const priceStdDev = Math.sqrt(unitPrices.map(x => Math.pow(x - averageUnitPrice, 2)).reduce((a, b) => a + b) / unitPrices.length);

          masterPriceList.push({
            name,
            unit,
            history,
            latestUnitPrice: latest.unitPrice,
            latestDate: latest.date,
            averageUnitPrice,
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
                <TableHead>Unidad</TableHead>
                <TableHead>Último Precio Unitario</TableHead>
                <TableHead>Fecha Último Precio</TableHead>
                <TableHead>Precio Promedio</TableHead>
                <TableHead>Variación</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({length: 5}).map((_, i) => (
                    <TableRow key={i}>
                        <TableCell><Skeleton className="h-6 w-6" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    </TableRow>
                ))
              ) : filteredPrices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center">
                    No se encontraron partidas con datos suficientes para calcular precios unitarios.
                  </TableCell>
                </TableRow>
              ) : (
                filteredPrices.map((item) => {
                  const key = `${item.name}#${item.unit}`;
                  const isExpanded = expandedRows.has(key);
                  const priceVariation = ((item.latestUnitPrice - item.averageUnitPrice) / item.averageUnitPrice) * 100;

                  return (
                    <React.Fragment key={key}>
                      <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => toggleRow(key)}>
                        <TableCell className="px-2">
                           {isExpanded ? <ChevronDown className="h-4 w-4"/> : <ChevronRight className="h-4 w-4"/>}
                        </TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.unit}</TableCell>
                        <TableCell className="font-bold">${item.latestUnitPrice.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                        <TableCell>{format(item.latestDate.toDate(), "dd-MM-yyyy")}</TableCell>
                        <TableCell>${Math.round(item.averageUnitPrice).toLocaleString("es-CL")}</TableCell>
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
                          <TableCell colSpan={7} className="p-0">
                            <div className="bg-muted/30 p-4">
                              <h4 className="font-semibold mb-2 text-sm">Historial de Precios para "{item.name}"</h4>
                              <Table>
                                 <TableHeader>
                                     <TableRow>
                                         <TableHead>Obra</TableHead>
                                         <TableHead>Fecha</TableHead>
                                         <TableHead>Precio Unitario</TableHead>
                                     </TableRow>
                                 </TableHeader>
                                 <TableBody>
                                     {item.history.map((h, index) => (
                                        <TableRow key={index}>
                                            <TableCell>{h.obraName}</TableCell>
                                            <TableCell>{format(h.date.toDate(), 'dd-MM-yyyy')}</TableCell>
                                            <TableCell>${h.unitPrice.toLocaleString('es-CL', {maximumFractionDigits: 0})}</TableCell>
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
