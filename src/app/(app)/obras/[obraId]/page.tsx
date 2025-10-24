

"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { collection, doc, getDoc, query, where, orderBy, getDocs, DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, FileArchive, FileDown, ChevronLeft, Package } from "lucide-react";
import { CommunicationChannel } from "./components/communication-channel";
import { useAuth } from "@/hooks/use-auth";
import type { Obra as ObraType } from "../page";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

type CompletedChecklist = {
  id: string;
  checklistType: string;
  obraId: string;
  fecha: any;
  elaboradoPor: string;
  revisorSignature: string;
  observacionesGenerales: string;
  checklistData: any;
  // Enriched data
  obraName?: string;
  elaboradoPorName?: string;
  clientName?: string;
};

type ObraInventoryItem = {
    id: string;
    category: string;
    detail: string;
    stock: number;
    unit: string;
    unitCost: number;
};


export default function ObraDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const obraId = params.obraId as string;
  const [obra, setObra] = React.useState<ObraType | null>(null);
  const [checklists, setChecklists] = React.useState<CompletedChecklist[]>([]);
  const [inventory, setInventory] = React.useState<ObraInventoryItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const { user } = useAuth();


  React.useEffect(() => {
    if (!obraId) {
        setError("No se ha proporcionado un ID de obra.");
        setLoading(false);
        return;
    };

    const fetchObra = async () => {
      try {
        setLoading(true);
        const obraRef = doc(db, "obras", obraId);
        const obraSnap = await getDoc(obraRef);

        if (obraSnap.exists()) {
          setObra({ id: obraSnap.id, ...obraSnap.data() } as ObraType);

          const checklistsQuery = query(collection(db, "completedChecklists"), where("obraId", "==", obraId), orderBy("createdAt", "desc"));
          const checklistsSnap = await getDocs(checklistsQuery);
          const checklistsList = checklistsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as CompletedChecklist);
          setChecklists(checklistsList);
          
          const inventoryQuery = query(collection(db, "obras", obraId, "inventory"), orderBy("category"));
          const inventorySnap = await getDocs(inventoryQuery);
          const inventoryList = inventorySnap.docs.map(doc => ({ id: doc.id, ...doc.data()}) as ObraInventoryItem);
          setInventory(inventoryList);

        } else {
          setError("No se encontró la obra especificada.");
        }
      } catch (err) {
        console.error("Error fetching obra:", err);
        setError("Ocurrió un error al cargar los datos de la obra.");
      } finally {
        setLoading(false);
      }
    };

    fetchObra();
  }, [obraId]);

   const handleExportChecklistPDF = (protocol: CompletedChecklist) => {
    if(!obra) return;
    const doc = new jsPDF();
    
    doc.setFontSize(16);
    doc.text(`Checklist: ${protocol.checklistType}`, 14, 22);

    autoTable(doc, {
        startY: 30,
        head: [['Obra', 'Mandante', 'Fecha']],
        body: [[
            obra.name,
            obra.clientName,
            format(protocol.fecha.toDate(), "dd/MM/yyyy", { locale: es }),
        ]],
        theme: 'grid'
    });
    
    let finalY = (doc as any).lastAutoTable.finalY;
    
    const tableBody = protocol.checklistData.flatMap((group: any) => 
        group.criterios.map((criterio: any, index: number) => {
            const status = criterio.cumple ? 'Sí' : (criterio.noCumple ? 'No' : 'N/A');
            if (index === 0) {
                return [{ content: group.variable, rowSpan: group.criterios.length, styles: { valign: 'middle', fontStyle: 'bold' } }, criterio.text, status, criterio.observacion];
            }
            return [criterio.text, status, criterio.observacion];
        })
    );

    autoTable(doc, {
        head: [['Variable', 'Criterio', 'Cumple', 'Observaciones']],
        body: tableBody,
        startY: finalY + 5,
        theme: 'striped',
    });
    
    finalY = (doc as any).lastAutoTable.finalY;

    if (protocol.observacionesGenerales) {
        doc.setFontSize(12);
        doc.text("Observaciones Generales", 14, finalY + 10);
        doc.setFontSize(10);
        const splitText = doc.splitTextToSize(protocol.observacionesGenerales, 180);
        doc.text(splitText, 14, finalY + 16);
    }
    
    if (protocol.revisorSignature) {
        doc.setFontSize(12);
        doc.text("Firma Conforme Revisor", 120, finalY + 10);
        doc.addImage(protocol.revisorSignature, 'PNG', 120, finalY + 15, 60, 30);
    }
    
    doc.save(`Protocolo_${protocol.checklistType.replace(/ /g, '_')}_${obra.name}.pdf`);
  };

  if (loading) {
    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-6 w-3/4" />
            <div className="grid gap-6 mt-8 md:grid-cols-2">
                <Card><CardContent className="p-6"><Skeleton className="h-96 w-full"/></CardContent></Card>
                <Card><CardContent className="p-6"><Skeleton className="h-96 w-full"/></CardContent></Card>
            </div>
        </div>
    );
  }

  if (error) {
     return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
             <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        </div>
    );
  }

  if (!obra) {
    return null; // Should be handled by error state
  }


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex items-start justify-between space-y-2">
            <div>
              <Button variant="ghost" onClick={() => router.back()} className="mb-2">
                  <ChevronLeft className="mr-2 h-4 w-4"/>
                  Volver a Obras
              </Button>
              <h2 className="text-3xl font-bold tracking-tight font-headline">
                  {obra.name}
              </h2>
              <p className="text-muted-foreground">
                  Panel de control para la obra: {obra.description}
              </p>
            </div>
        </div>
        <Tabs defaultValue="comunicacion" className="mt-8">
            <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="comunicacion">Comunicación</TabsTrigger>
                <TabsTrigger value="documentos">Documentos</TabsTrigger>
                <TabsTrigger value="inventario">Inventario en Obra</TabsTrigger>
            </TabsList>
            <TabsContent value="comunicacion">
                <Card>
                    <CardHeader>
                        <CardTitle>Canal de Comunicación con Cliente: {obra.clientName}</CardTitle>
                        <CardDescription>Gestiona solicitudes, documentos y mensajes con el cliente.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <CommunicationChannel 
                            obraId={obra.id} 
                            userType="internal" 
                            userName={user?.displayName || user?.email || "Usuario IPS"} 
                        />
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="documentos">
                 <Card>
                    <CardHeader>
                        <CardTitle>Protocolos de Calidad y Riesgos</CardTitle>
                        <CardDescription>Documentación de control generada para esta obra.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Protocolo</TableHead>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead className="text-right">Acción</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {checklists.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            No hay protocolos para esta obra.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    checklists.map(checklist => (
                                    <TableRow key={checklist.id}>
                                        <TableCell className="font-medium flex items-center gap-2">
                                            <FileArchive className="h-4 w-4 text-muted-foreground"/>
                                            {checklist.checklistType}
                                        </TableCell>
                                        <TableCell>{format(checklist.fecha.toDate(), 'dd-MM-yyyy')}</TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="outline" size="sm" onClick={() => handleExportChecklistPDF(checklist)}>
                                                <FileDown className="mr-2 h-3 w-3"/>
                                                Descargar
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="inventario">
                 <Card>
                    <CardHeader>
                        <CardTitle>Inventario en Obra</CardTitle>
                        <CardDescription>Recursos actualmente asignados y disponibles en esta obra.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Categoría</TableHead>
                                    <TableHead>Item</TableHead>
                                    <TableHead>Unidad</TableHead>
                                    <TableHead className="text-right">Stock en Obra</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {inventory.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            Aún no se han recibido items en esta obra.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    inventory.map(item => (
                                    <TableRow key={item.id}>
                                        <TableCell><Badge variant="secondary">{item.category}</Badge></TableCell>
                                        <TableCell className="font-medium">{item.detail}</TableCell>
                                        <TableCell>{item.unit}</TableCell>
                                        <TableCell className="text-right font-bold">{item.stock}</TableCell>
                                    </TableRow>
                                ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    </div>
  );
}


    