

"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";


import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PlusCircle, MoreVertical, Edit, Trash2, FileClock, Banknote, GanttChartSquare, Loader2 } from "lucide-react";
import { collection, getDocs, query, updateDoc, deleteDoc, doc, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy, serverTimestamp, writeBatch, where, limit, collectionGroup, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/shared/date-picker";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, parseCurrency } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth, type UserProfile } from "@/hooks/use-auth";

type SiteStatus = "En Estudio" | "Presupuestada" | "Adjudicada";

type DateHistoryItem = {
    id: string;
    changeDate: Timestamp;
    previousStartDate?: Timestamp;
    newStartDate?: Timestamp;
    previousEndDate?: Timestamp;
    newEndDate?: Timestamp;
    user: string;
    reason?: string;
    orgId: string;
};

export type Site = {
  id: string;
  orgId: string;
  name: string;
  description: string;
  clientName: string;
  clientEmail: string;
  address?: string;
  city?: string;
  amount: number;
  startDate?: Timestamp;
  endDate?: Timestamp;
  status: SiteStatus;
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
  dateHistory?: DateHistoryItem[];
  latitude?: number;
  longitude?: number;
  tipo: 'obra' | 'planta' | 'faena';
  peligrosCriticos?: string[];
};


const IVA_RATE = 0.19;

const statusVariant: { [key in SiteStatus]: { variant: "secondary" | "outline" | "default" } } = {
  "En Estudio": { variant: "secondary" },
  "Presupuestada": { variant: "outline" },
  "Adjudicada": { variant: "default" },
};


export default function ObrasPage() {
  const [sites, setSites] = React.useState<Site[]>([]);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [selectedSite, setSelectedSite] = React.useState<Site | null>(null);
  const [isNavigating, setIsNavigating] = React.useState<string | null>(null);
  
  const [startDate, setStartDate] = React.useState<Date | undefined>();
  const [endDate, setEndDate] = React.useState<Date | undefined>();
  const [solicitaAnticipo, setSolicitaAnticipo] = React.useState(false);
  const [montoBruto, setMontoBruto] = React.useState("");

  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = React.useState(false);
  const [currentSiteForHistory, setCurrentSiteForHistory] = React.useState<Site | null>(null);
  const [isEditHistoryDialogOpen, setIsEditHistoryDialogOpen] = React.useState(false);
  const [isDeleteHistoryDialogOpen, setIsDeleteHistoryDialogOpen] = React.useState(false);
  const [selectedHistoryItem, setSelectedHistoryItem] = React.useState<DateHistoryItem | null>(null);
  const [historyReason, setHistoryReason] = React.useState("");
  
  const router = useRouter();
  const { toast } = useToast();
  const { user: userProfile, loading: authLoading } = useAuth();


  const hasDateChanged = React.useMemo(() => {
    if (!selectedSite) return false;
    const startChanged = startDate?.getTime() !== selectedSite.startDate?.toDate().getTime();
    const endChanged = endDate?.getTime() !== selectedSite.endDate?.toDate().getTime();
    return startChanged || endChanged;
  }, [selectedSite, startDate, endDate]);


 const fetchSites = React.useCallback(async (user: UserProfile) => {
    if (!user.orgIds || user.orgIds.length === 0) {
      setSites([]); // Clear sites if user has no orgs
      return;
    }
    
    try {
        const sitesCol = collection(db, "obras");
        // FIX: Replaced 'in' operator with '==' as Firestore doesn't allow 'in' with 'orderBy' on different fields.
        // This assumes a user primarily operates within one organization at a time.
        const q = query(sitesCol, where("orgId", "==", user.orgIds[0]), orderBy("name"));
        
        const siteSnapshot = await getDocs(q);

        const sitesListPromises = siteSnapshot.docs.map(async (doc) => {
            const siteData = { id: doc.id, ...doc.data() } as Site;
            const historyQuery = query(collection(db, "obras", doc.id, 'dateHistory'), orderBy("changeDate", "desc"));
            const historySnapshot = await getDocs(historyQuery);
            const history = historySnapshot.docs.map(d => ({ id: d.id, ...d.data() }) as DateHistoryItem);
            siteData.dateHistory = history;
            return siteData;
        });

        const sitesList = await Promise.all(sitesListPromises);
        setSites(sitesList);

    } catch (error: any) {
        console.error("Error fetching sites:", error);
        toast({ title: "Error al cargar sitios", description: `Error: ${error.message}`, variant: "destructive" });
    }
}, [toast]);

  React.useEffect(() => {
    if (userProfile && !authLoading && userProfile.orgIds) {
      fetchSites(userProfile);
    }
  }, [userProfile, authLoading, fetchSites]);

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    if (authLoading || !userProfile) {
        toast({ title: "Error de Autenticación", description: "El perfil de usuario no está cargado. Por favor, recarga la página.", variant: "destructive" });
        return;
    }
    
    const form = event.currentTarget;
    const name = (form.elements.namedItem("name") as HTMLInputElement).value;
    const description = (form.elements.namedItem("description") as HTMLTextAreaElement).value;
    const clientName = (form.elements.namedItem("clientName") as HTMLInputElement).value;
    const clientEmail = (form.elements.namedItem("clientEmail") as HTMLInputElement).value;
    const address = (form.elements.namedItem("address") as HTMLInputElement).value;
    const city = (form.elements.namedItem("city") as HTMLInputElement).value;
    const amount = parseCurrency((form.elements.namedItem("amount") as HTMLInputElement).value);
    const status = (form.elements.namedItem("status") as HTMLSelectElement).value as SiteStatus;
    const reason = (form.elements.namedItem("reason") as HTMLTextAreaElement)?.value || "";
    const latitude = parseFloat((form.elements.namedItem("latitude") as HTMLInputElement).value) || undefined;
    const longitude = parseFloat((form.elements.namedItem("longitude") as HTMLInputElement).value) || undefined;
    const tipo = (form.elements.namedItem("tipo") as HTMLSelectElement).value as Site['tipo'];
    
    const solicitaAnticipoValue = solicitaAnticipo;
    
    const anticipoPorcentaje = Number((form.elements.namedItem("anticipoPorcentaje") as HTMLInputElement)?.value || "0");
    

    if (!name || !description || !clientName || !clientEmail || isNaN(amount) || !status ) {
        toast({ title: "Error", description: "Por favor complete todos los campos requeridos.", variant: "destructive" });
        return;
    };
    
    if (startDate && endDate && endDate < startDate) {
      toast({ title: "Error de Fechas", description: "La fecha de fin no puede ser anterior a la fecha de inicio.", variant: "destructive" });
      return;
    }

    try {
        if (selectedSite) {
            const siteData: any = {
                name, description, clientName, clientEmail, address, city, amount, status,
                solicitaAnticipo: solicitaAnticipoValue,
                anticipoPorcentaje: solicitaAnticipoValue ? anticipoPorcentaje : 0,
                latitude, longitude, tipo,
            };
            if (startDate) siteData.startDate = Timestamp.fromDate(startDate);
            if (endDate) siteData.endDate = Timestamp.fromDate(endDate);

            const batch = writeBatch(db);
            const siteRef = doc(db, "obras", selectedSite.id);
            
            if (hasDateChanged) {
                const historyEntry: Partial<DateHistoryItem> = { 
                    user: userProfile.displayName || userProfile.email!,
                    reason,
                    orgId: userProfile.orgIds![0],
                }; 
                if (startDate?.getTime() !== selectedSite.startDate?.toDate().getTime()) {
                    historyEntry.previousStartDate = selectedSite.startDate;
                    historyEntry.newStartDate = Timestamp.fromDate(startDate!);
                }
                if (endDate?.getTime() !== selectedSite.endDate?.toDate().getTime()) {
                    historyEntry.previousEndDate = selectedSite.endDate;
                    historyEntry.newEndDate = Timestamp.fromDate(endDate!);
                }
                historyEntry.changeDate = serverTimestamp() as Timestamp;
                const historyRef = doc(collection(db, "obras", selectedSite.id, "dateHistory"));
                batch.set(historyRef, historyEntry);
            }
            
            batch.update(siteRef, siteData);
            await batch.commit();
            toast({ title: "Éxito", description: "La obra ha sido actualizada."});

        } else {
          // 🔹 Crear la obra directamente en Firestore, sin Cloud Function
          const orgIds = userProfile.orgIds || [];

          if (orgIds.length === 0) {
            toast({
              title: "Error de Perfil",
              description: "Tu usuario no tiene ninguna organización asignada.",
              variant: "destructive",
            });
            return;
          }

          const orgId = orgIds[0]; // si más adelante quiero, elegiré la org

          const siteData: any = {
            orgId,
            name,
            description,
            clientName,
            clientEmail,
            address,
            city,
            amount,
            status,
            solicitaAnticipo: solicitaAnticipoValue,
            anticipoPorcentaje: solicitaAnticipoValue ? anticipoPorcentaje : 0,
            latitude: latitude ?? null,
            longitude: longitude ?? null,
            tipo,
            createdAt: serverTimestamp(),
            createdBy: userProfile.uid,
          };

          if (startDate) {
            siteData.startDate = Timestamp.fromDate(startDate);
          }
          if (endDate) {
            siteData.endDate = Timestamp.fromDate(endDate);
          }

          await addDoc(collection(db, "obras"), siteData);

          toast({
            title: "Éxito",
            description: "La obra ha sido creada.",
          });
      }
      await fetchSites(userProfile);
      setIsFormDialogOpen(false);
      setSelectedSite(null);
    } catch (e: any) {
      console.error("Error saving site: ", e);
      toast({ title: "Error al guardar", description: e.message, variant: "destructive" });
    }
  };
  
  const handleDeleteSite = async () => {
    if (!selectedSite || !userProfile) return;
    try {
        await deleteDoc(doc(db, "obras", selectedSite.id));
        await fetchSites(userProfile);
        setIsDeleteDialogOpen(false);
        setSelectedSite(null);
    } catch (error) {
        console.error("Error deleting site: ", error);
        toast({ title: "Error al eliminar", description: "Hubo un error al eliminar la obra.", variant: "destructive" });
    }
  }

  const openFormDialog = (site: Site | null = null) => {
    setSelectedSite(site);
    setStartDate(site?.startDate?.toDate());
    setEndDate(site?.endDate?.toDate());
    setSolicitaAnticipo(site?.solicitaAnticipo || false);
    setMontoBruto(site ? formatCurrency(site.amount.toString()) : "");
    setIsFormDialogOpen(true);
  }

  const openDeleteDialog = (site: Site) => {
    setSelectedSite(site);
    setIsDeleteDialogOpen(true);
  }

  const handleViewBudget = async (siteId: string) => {
      setIsNavigating(siteId);
      try {
          const budgetsCol = collection(db, "presupuestos");
          const q = query(
              budgetsCol,
              where("obraId", "==", siteId),
              orderBy("createdAt", "desc"),
              limit(1)
          );
          const snapshot = await getDocs(q);

          if (!snapshot.empty) {
              const latestBudgetId = snapshot.docs[0].id;
              router.push(`/presupuestos/nuevo?id=${latestBudgetId}`);
          } else {
              toast({
                  title: "Sin Presupuestos",
                  description: "No se encontraron presupuestos para esta obra. Redirigiendo para crear uno nuevo.",
              });
              router.push(`/presupuestos/nuevo?obraId=${siteId}`);
          }
      } catch (error) {
          console.error("Error finding latest budget:", error);
          toast({
              title: "Error",
              description: "No se pudo encontrar el presupuesto.",
              variant: "destructive",
          });
          setIsNavigating(null);
      }
  };
  
  const openHistoryDialog = (site: Site) => {
    setCurrentSiteForHistory(site);
    setIsHistoryDialogOpen(true);
  }
  
  const openEditHistoryDialog = (item: DateHistoryItem) => {
    setSelectedHistoryItem(item);
    setHistoryReason(item.reason || "");
    setIsEditHistoryDialogOpen(true);
  };
  
  const handleEditHistorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSiteForHistory || !selectedHistoryItem || !userProfile) return;
    
    try {
        const historyRef = doc(db, "obras", currentSiteForHistory.id, "dateHistory", selectedHistoryItem.id);
        await updateDoc(historyRef, { reason: historyReason });
        toast({ title: "Éxito", description: "El motivo del cambio ha sido actualizado." });
        await fetchSites(userProfile);
        setIsEditHistoryDialogOpen(false);
        setIsHistoryDialogOpen(false);
    } catch (error) {
        console.error("Error updating history reason:", error);
        toast({ title: "Error", description: "No se pudo actualizar el registro.", variant: "destructive"});
    }
  };

  const openDeleteHistoryDialog = (item: DateHistoryItem) => {
    setSelectedHistoryItem(item);
    setIsDeleteHistoryDialogOpen(true);
  };

  const handleDeleteHistory = async () => {
    if (!currentSiteForHistory || !selectedHistoryItem || !userProfile) return;
    try {
        const historyRef = doc(db, "obras", currentSiteForHistory.id, "dateHistory", selectedHistoryItem.id);
        await deleteDoc(historyRef);
        toast({ title: "Éxito", description: "El registro de historial ha sido eliminado." });
        await fetchSites(userProfile);
        setIsDeleteHistoryDialogOpen(false);
        setIsHistoryDialogOpen(false);
    } catch (error) {
        console.error("Error deleting history entry:", error);
        toast({ title: "Error", description: "No se pudo eliminar el registro.", variant: "destructive"});
    }
  };


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Gestión de Obras y Sitios
          </h2>
          <p className="text-muted-foreground">
            Crea, visualiza y gestiona tus proyectos, plantas o faenas.
          </p>
        </div>
        <Dialog open={isFormDialogOpen} onOpenChange={(isOpen) => {
            if(!isOpen) setSelectedSite(null);
            setIsFormDialogOpen(isOpen);
        }}>
          <DialogTrigger asChild>
            <Button onClick={() => openFormDialog()} disabled={authLoading}>
              {authLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
              Agregar Sitio
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{selectedSite ? 'Editar Sitio' : 'Agregar Nuevo Sitio'}</DialogTitle>
              <DialogDescription>
                {selectedSite ? 'Modifica los detalles del proyecto.' : 'Completa los detalles del nuevo proyecto, planta o faena.'}
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[70vh] p-1">
            <form onSubmit={handleFormSubmit} className="p-4">
              <div className="grid gap-6 py-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nombre del Sitio</Label>
                      <Input id="name" name="name" required placeholder="Ej: Edificio Central, Planta de Procesos" defaultValue={selectedSite?.name} />
                    </div>
                     <div className="space-y-2">
                      <Label htmlFor="status">Estado</Label>
                      <Select name="status" required defaultValue={selectedSite?.status}>
                        <SelectTrigger>
                            <SelectValue placeholder="Selecciona un estado" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="En Estudio">En Estudio</SelectItem>
                            <SelectItem value="Presupuestada">Presupuestada</SelectItem>
                            <SelectItem value="Adjudicada">Adjudicada</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Descripción del Proyecto</Label>
                  <Textarea id="description" name="description" required placeholder="Breve descripción del alcance del proyecto." defaultValue={selectedSite?.description}/>
                </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="clientName">Nombre del Mandante (Cliente)</Label>
                        <Input id="clientName" name="clientName" required placeholder="Nombre de la empresa o persona cliente" defaultValue={selectedSite?.clientName}/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="clientEmail">Correo del Mandante (para acceso al portal)</Label>
                        <Input id="clientEmail" name="clientEmail" type="email" required placeholder="cliente@ejemplo.com" defaultValue={selectedSite?.clientEmail}/>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="address">Dirección</Label>
                        <Input id="address" name="address" placeholder="Ej: Av. Apoquindo 5000" defaultValue={selectedSite?.address}/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="city">Ciudad</Label>
                        <Input id="city" name="city" placeholder="Ej: Las Condes" defaultValue={selectedSite?.city}/>
                    </div>
                 </div>

                 <div className="space-y-2">
                    <Label htmlFor="tipo">Tipo de Sitio</Label>
                    <Select name="tipo" defaultValue={selectedSite?.tipo || 'obra'}>
                        <SelectTrigger><SelectValue/></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="obra">Obra</SelectItem>
                            <SelectItem value="planta">Planta</SelectItem>
                            <SelectItem value="faena">Faena</SelectItem>
                        </SelectContent>
                    </Select>
                 </div>


                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startDate">Fecha de Inicio</Label>
                    <DatePicker name="startDate" className="w-full" onSelect={setStartDate} selected={startDate} defaultDate={selectedSite?.startDate?.toDate()} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endDate">Fecha de Término</Label>
                    <DatePicker name="endDate" className="w-full" onSelect={setEndDate} selected={endDate} defaultDate={selectedSite?.endDate?.toDate()} />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2 md:col-span-3">
                        <Label htmlFor="amount">Monto Bruto (CLP)</Label>
                        <Input 
                          id="amount" 
                          name="amount"
                          value={montoBruto}
                          onChange={(e) => setMontoBruto(formatCurrency(e.target.value))}
                          required 
                          placeholder="250.000.000"
                        />
                    </div>
                 </div>

                <div className="border-t pt-4 mt-4 space-y-4">
                    <Label className="font-semibold">Datos para el Mapa de Logística</Label>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                         <div className="space-y-2">
                            <Label htmlFor="latitude">Latitud (Opcional)</Label>
                            <Input id="latitude" name="latitude" type="number" step="any" placeholder="-33.45694" defaultValue={selectedSite?.latitude} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="longitude">Longitud (Opcional)</Label>
                            <Input id="longitude" name="longitude" type="number" step="any" placeholder="-70.64827" defaultValue={selectedSite?.longitude} />
                        </div>
                     </div>
                </div>


                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center border-t pt-4">
                    <div className="flex items-center space-x-2">
                        <Switch id="solicitaAnticipo" name="solicitaAnticipo" checked={solicitaAnticipo} onCheckedChange={setSolicitaAnticipo}/>
                        <Label htmlFor="solicitaAnticipo">¿Se solicitó anticipo para esta obra?</Label>
                    </div>
                    {solicitaAnticipo && (
                         <div className="space-y-2">
                            <Label htmlFor="anticipoPorcentaje">% de Anticipo</Label>
                            <Input 
                                id="anticipoPorcentaje" 
                                name="anticipoPorcentaje" 
                                type="number"
                                min="0" max="100"
                                required 
                                placeholder="Ej: 10" 
                                defaultValue={selectedSite?.anticipoPorcentaje}
                            />
                        </div>
                    )}
                 </div>

                {hasDateChanged && selectedSite && (
                    <div className="space-y-2">
                      <Label htmlFor="reason">Razón de la Modificación de Fechas (Opcional)</Label>
                      <Textarea id="reason" name="reason" placeholder="Ej: Ampliación de plazo solicitada por el mandante debido a..." />
                    </div>
                )}
              </div>
              <DialogFooter className="mt-4">
                <Button type="button" variant="outline" onClick={() => setIsFormDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar Sitio</Button>
              </DialogFooter>
            </form>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>
      <TooltipProvider>
      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3">
        {sites.map((site) => {
           const netAmount = site.amount / (1 + IVA_RATE);
           const ivaAmount = site.amount - netAmount;
           const statusInfo = statusVariant[site.status as SiteStatus] || { variant: "secondary" };

           return (
            <Card key={site.id} className="flex flex-col">
                <CardHeader className="flex flex-row items-start justify-between">
                    <div className="space-y-1.5">
                        <CardTitle>{site.name}</CardTitle>
                        <CardDescription className="line-clamp-2">{site.clientName || site.description}</CardDescription>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Abrir menú</span>
                              {isNavigating === site.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <MoreVertical className="h-4 w-4" />}
                              </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => openFormDialog(site)}><Edit className="mr-2 h-4 w-4" /> Editar Sitio</DropdownMenuItem>
                              <DropdownMenuSeparator />
                               <DropdownMenuItem onSelect={() => handleViewBudget(site.id)}>
                                    <Banknote className="mr-2 h-4 w-4" />
                                    Ver Presupuesto Reciente
                               </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => router.push(`/presupuestos/nuevo?obraId=${site.id}`)}>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Crear Presupuesto Nuevo
                                </DropdownMenuItem>
                               <DropdownMenuItem asChild>
                                <Link href={`/programacion?siteId=${site.id}`}>
                                  <GanttChartSquare className="mr-2 h-4 w-4" />
                                  Ver Programación
                                </Link>
                               </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => openDeleteDialog(site)} className="text-destructive focus:text-destructive focus:bg-destructive/10"><Trash2 className="mr-2 h-4 w-4" /> Eliminar Sitio</DropdownMenuItem>
                          </DropdownMenuContent>
                      </DropdownMenu>
                      <Badge variant={statusInfo.variant}>
                          {site.status || "Sin Estado"}
                      </Badge>
                    </div>
                </CardHeader>
                <CardContent className="grid gap-2 text-sm flex-grow">
                     {site.solicitaAnticipo && (
                        <div className="grid grid-cols-2 gap-x-4 text-accent-foreground font-semibold">
                            <p>Anticipo Solicitado:</p>
                            <p className="text-right">{site.anticipoPorcentaje}%</p>
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Inicio:</p> 
                        <p className="font-semibold text-right">{site.startDate ? format(site.startDate.toDate(), "dd-MM-yyyy", { locale: es }) : "N/A"}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Término:</p> 
                        <p className="font-semibold text-right">{site.endDate ? format(site.endDate.toDate(), "dd-MM-yyyy", { locale: es }) : "N/A"}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Valor Neto:</p> 
                        <p className="font-semibold text-right">${netAmount.toLocaleString('es-CL', { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">IVA (19%):</p> 
                        <p className="font-semibold text-right">${ivaAmount.toLocaleString('es-CL', { maximumFractionDigits: 0 })}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4 border-t pt-2 mt-1">
                        <p className="font-bold text-base">Monto Bruto:</p> 
                        <p className="font-bold text-base text-right">${site.amount.toLocaleString('es-CL')}</p>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-between items-center">
                    <Button asChild className="w-full" disabled={site.status !== 'Adjudicada'}>
                        <Link href={`/obras/${site.id}`}>Ir al Sitio</Link>
                    </Button>
                    {site.dateHistory && site.dateHistory.length > 0 && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="ml-2 flex-shrink-0" onClick={() => openHistoryDialog(site)}>
                                    <FileClock className="h-4 w-4"/>
                                    <span className="sr-only">Historial de Plazos</span>
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent align="end" className="p-2">
                                <p className="text-sm font-medium">Ver historial de cambios</p>
                            </TooltipContent>
                        </Tooltip>
                    )}
                </CardFooter>
            </Card>
           )
        })}
      </div>
      </TooltipProvider>

       <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro de que quieres eliminar esta obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Esto eliminará permanentemente la obra <span className="font-bold">{selectedSite?.name}</span> y todos sus datos asociados (presupuestos, programación, etc).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSelectedSite(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSite}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

       {/* Date History Dialog */}
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
        <DialogContent className="max-w-4xl">
            <DialogHeader>
                <DialogTitle>Historial de Cambios de Plazo</DialogTitle>
                <DialogDescription>
                    Registro de todas las modificaciones en las fechas de inicio y término para el sitio: <span className="font-bold">{currentSiteForHistory?.name}</span>.
                </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[60vh]">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Fecha de Cambio</TableHead>
                            <TableHead>Fechas Anteriores</TableHead>
                            <TableHead>Fechas Nuevas</TableHead>
                            <TableHead>Motivo</TableHead>
                            <TableHead>Usuario</TableHead>
                            <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {currentSiteForHistory?.dateHistory?.map((item) => (
                            <TableRow key={item.id}>
                                <TableCell>{item.changeDate ? format(item.changeDate.toDate(), "dd-MM-yy HH:mm") : 'N/A'}</TableCell>
                                <TableCell>
                                    {item.previousStartDate && `I: ${format(item.previousStartDate.toDate(), "dd-MM-yy")}`}
                                    {item.previousEndDate && ` / T: ${format(item.previousEndDate.toDate(), "dd-MM-yy")}`}
                                </TableCell>
                                 <TableCell>
                                    {item.newStartDate && `I: ${format(item.newStartDate.toDate(), "dd-MM-yy")}`}
                                    {item.newEndDate && ` / T: ${format(item.newEndDate.toDate(), "dd-MM-yy")}`}
                                </TableCell>
                                <TableCell className="max-w-xs truncate">{item.reason}</TableCell>
                                <TableCell>{item.user}</TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                             <Button variant="ghost" className="h-8 w-8 p-0">
                                                <MoreVertical className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent>
                                            <DropdownMenuItem onSelect={() => openEditHistoryDialog(item)}>
                                                <Edit className="mr-2 h-4 w-4" /> Editar Motivo
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onSelect={() => openDeleteHistoryDialog(item)} className="text-destructive">
                                                <Trash2 className="mr-2 h-4 w-4" /> Eliminar Registro
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </ScrollArea>
        </DialogContent>
      </Dialog>
      
      {/* Edit History Reason Dialog */}
      <Dialog open={isEditHistoryDialogOpen} onOpenChange={setIsEditHistoryDialogOpen}>
          <DialogContent>
              <form onSubmit={handleEditHistorySubmit}>
                  <DialogHeader>
                      <DialogTitle>Editar Motivo del Cambio</DialogTitle>
                      <DialogDescription>Modifica la razón para el cambio de fecha seleccionado.</DialogDescription>
                  </DialogHeader>
                  <div className="py-4">
                      <Label htmlFor="historyReason">Motivo</Label>
                      <Textarea id="historyReason" value={historyReason} onChange={(e) => setHistoryReason(e.target.value)} />
                  </div>
                  <DialogFooter>
                      <Button variant="outline" type="button" onClick={() => setIsEditHistoryDialogOpen(false)}>Cancelar</Button>
                      <Button type="submit">Guardar Motivo</Button>
                  </DialogFooter>
              </form>
          </DialogContent>
      </Dialog>

      {/* Delete History Confirmation Dialog */}
      <AlertDialog open={isDeleteHistoryDialogOpen} onOpenChange={setIsDeleteHistoryDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este registro del historial?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El registro será eliminado permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteHistory}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
