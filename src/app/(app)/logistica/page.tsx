
"use client";

import * as React from "react";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  doc,
  DocumentData,
  QueryDocumentSnapshot,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Truck,
  Wrench,
  Car,
  Construction,
  Warehouse,
  User,
  Eye,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { MapContainer } from "./components/map-container";
import { MapPin } from "./components/map-pin";


type Obra = {
  id: string;
  name: string;
  jefeDeObraId?: string;
  jefeDeObraName?: string;
  latitude?: number;
  longitude?: number;
};

type MaintenanceRecord = {
    id: string;
    date: Timestamp;
    realizedBy: string;
    description: string;
};

type Equipment = {
  id: string;
  detail: string;
  category: string;
  brand?: string;
  model?: string;
  year?: string;
  patent?: string;
  obraId?: string;
  maintenanceHistory?: MaintenanceRecord[];
};

export const categoryIcons: { [key: string]: React.ElementType } = {
    "Vehículos": Car,
    "Camioneta": Car,
    "Camión Tolva": Truck,
    "Maquinaria": Construction,
    "Excavadora": Construction,
    "Retroexcavadora": Construction,
    "Rodillo Vibratorio": Construction,
    "Equipos": Wrench,
    "Herramientas": Wrench
};


export default function LogisticaPage() {
  const [locations, setLocations] = React.useState<Obra[]>([]);
  const [equipmentByLocation, setEquipmentByLocation] = React.useState<Map<string, Equipment[]>>(new Map());
  const [loading, setLoading] = React.useState(true);
  const [selectedEquipo, setSelectedEquipo] = React.useState<Equipment | null>(null);
  const [isDetailOpen, setIsDetailOpen] = React.useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const personnelSnapshot = await getDocs(query(collection(db, "personnel")));
        const personnelList = personnelSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as { id: string, name: string, position: string }[];
        
        const obrasSnapshot = await getDocs(query(collection(db, "obras"), orderBy("name")));
        const obrasList = obrasSnapshot.docs.map(doc => {
            const data = doc.data();
            const jefe = personnelList.find(p => p.id === data.jefeDeObraId);
            return { 
                id: doc.id, 
                name: data.name, 
                jefeDeObraId: data.jefeDeObraId, 
                jefeDeObraName: jefe?.name || 'No asignado',
                latitude: data.latitude,
                longitude: data.longitude
            } as Obra;
        });

        const allLocations = [{ 
            id: 'bodega', 
            name: 'Bodega Central', 
            jefeDeObraName: 'Jefe de Bodega',
            latitude: -33.4883, // Coordenadas para Cerrillos (referencial)
            longitude: -70.7231,
        }, ...obrasList];
        setLocations(allLocations);

        const equiposSnapshot = await getDocs(query(collection(db, "equipos")));
        const equiposList = equiposSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Equipment);
        
        const equipmentMap = new Map<string, Equipment[]>();
        allLocations.forEach(loc => equipmentMap.set(loc.id, []));

        equiposList.forEach(eq => {
          const locationId = eq.obraId || 'bodega';
          if (equipmentMap.has(locationId)) {
            equipmentMap.get(locationId)!.push(eq);
          }
        });
        
        setEquipmentByLocation(equipmentMap);

      } catch (error) {
        console.error("Error fetching logistics data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los datos de logística.", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [toast]);
  
  const openEquipoDetailDialog = async (equipo: Equipment) => {
    // Fetch full maintenance history on demand
    const historyQuery = query(collection(db, "equipos", equipo.id, "maintenanceHistory"), orderBy("date", "desc"));
    const historySnap = await getDocs(historyQuery);
    const maintenanceHistory = historySnap.docs.map(d => ({id: d.id, ...d.data()}) as MaintenanceRecord);
    
    setSelectedEquipo({ ...equipo, maintenanceHistory });
    setIsDetailOpen(true);
  };


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Mapa de Activos y Logística
          </h2>
          <p className="text-muted-foreground">
            Visualiza la distribución de equipos y maquinaria en todas tus obras y bodegas.
          </p>
        </div>
      </div>
      
      <Card className="mt-6">
        <CardHeader>
            <CardTitle>Mapa de Operaciones</CardTitle>
            <CardDescription>Ubicación de proyectos y activos asignados. Pasa el cursor sobre un punto para ver detalles.</CardDescription>
        </CardHeader>
        <CardContent>
            {loading ? (
                <Skeleton className="h-[600px] w-full" />
            ) : (
                <MapContainer>
                    {locations.filter(loc => loc.latitude && loc.longitude).map(loc => {
                        const equipos = equipmentByLocation.get(loc.id) || [];
                        return (
                            <MapPin key={loc.id} latitude={loc.latitude!} longitude={loc.longitude!}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            {loc.id === 'bodega' ? <Warehouse className="h-6 w-6 text-primary"/> : <Construction className="h-6 w-6 text-primary"/>}
                                            {loc.name}
                                        </CardTitle>
                                        <CardDescription className="flex items-center gap-2 pt-1">
                                            <User className="h-4 w-4"/>
                                            {loc.jefeDeObraName || 'No Asignado'}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        {equipos.length > 0 ? (
                                            <div className="flex flex-wrap gap-2">
                                                {equipos.map(eq => {
                                                    const Icon = categoryIcons[eq.category] || Wrench;
                                                    return (
                                                        <Tooltip key={eq.id}>
                                                            <TooltipTrigger asChild>
                                                                <Button variant="outline" size="icon" className="h-10 w-10" onClick={() => openEquipoDetailDialog(eq)}>
                                                                    <Icon className="h-5 w-5"/>
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>
                                                                <p className="font-bold">{eq.detail}</p>
                                                                <p className="text-sm text-muted-foreground">{eq.brand} {eq.model} ({eq.year})</p>
                                                                <p className="text-sm">{eq.patent}</p>
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    )
                                                })}
                                            </div>
                                        ) : (
                                            <p className="text-sm text-muted-foreground text-center py-4">No hay equipos asignados.</p>
                                        )}
                                    </CardContent>
                                </Card>
                            </MapPin>
                        )
                    })}
                </MapContainer>
            )}
        </CardContent>
      </Card>


       <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Detalle del Equipo</DialogTitle>
                    <DialogDescription>
                        Información y registro de mantenimiento de <span className="font-semibold">{selectedEquipo?.detail}</span>.
                    </DialogDescription>
                </DialogHeader>
                {selectedEquipo && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4 text-sm">
                    <div className="space-y-4">
                         <div className="space-y-1">
                            <p className="font-semibold">Nombre/Detalle</p>
                            <p className="text-muted-foreground">{selectedEquipo.detail}</p>
                        </div>
                        <div className="space-y-1">
                            <p className="font-semibold">Categoría</p>
                            <p className="text-muted-foreground">{selectedEquipo.category}</p>
                        </div>
                        <div className="space-y-1">
                            <p className="font-semibold">Marca / Modelo / Año</p>
                            <p className="text-muted-foreground">{selectedEquipo.brand || 'N/A'} / {selectedEquipo.model || 'N/A'} / {selectedEquipo.year || 'N/A'}</p>
                        </div>
                         <div className="space-y-1">
                            <p className="font-semibold">Patente</p>
                            <p className="text-muted-foreground">{selectedEquipo.patent || 'N/A'}</p>
                        </div>
                    </div>
                    <div className="col-span-full space-y-2 pt-4 border-t">
                        <h4 className="font-semibold">Historial de Mantenimiento</h4>
                        {selectedEquipo.maintenanceHistory && selectedEquipo.maintenanceHistory.length > 0 ? (
                            <ScrollArea className="h-48">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Fecha</TableHead>
                                        <TableHead>Realizado Por</TableHead>
                                        <TableHead>Descripción</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {selectedEquipo.maintenanceHistory.map(record => (
                                        <TableRow key={record.id}>
                                            <TableCell>{record.date ? format(record.date.toDate(), 'dd-MM-yyyy') : 'N/A'}</TableCell>
                                            <TableCell>{record.realizedBy}</TableCell>
                                            <TableCell>{record.description}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            </ScrollArea>
                        ) : (
                            <p className="text-muted-foreground text-center p-4">No hay registros de mantenimiento para este equipo.</p>
                        )}
                        </div>
                    </div>
                )}
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsDetailOpen(false)}>Cerrar</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

    </div>
  );
}
