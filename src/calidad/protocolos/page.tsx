
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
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
  FileDown,
  Filter,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  collection,
  getDocs,
  query,
  DocumentData,
  QueryDocumentSnapshot,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { es } from "date-fns/locale";

type Obra = {
  id: string;
  name: string;
  clientName: string;
};

type Person = {
    id: string;
    name: string;
}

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

export default function ProtocolosGuardadosPage() {
  const [protocols, setProtocols] = React.useState<CompletedChecklist[]>([]);
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [filteredProtocols, setFilteredProtocols] = React.useState<CompletedChecklist[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string>("all");
  const [selectedType, setSelectedType] = React.useState<string>("all");
  const [loading, setLoading] = React.useState(true);
  const { toast } = useToast();

  const fetchAllData = React.useCallback(async () => {
    setLoading(true);
    try {
        const [protocolSnapshot, obraSnapshot, personnelSnapshot] = await Promise.all([
            getDocs(query(collection(db, "completedChecklists"), orderBy("createdAt", "desc"))),
            getDocs(query(collection(db, "obras"), orderBy("name"))),
            getDocs(query(collection(db, "personnel"), orderBy("name")))
        ]);

        const obrasList = obraSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
        const personnelList = personnelSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Person[];
        setObras(obrasList);
        
        const protocolsList = protocolSnapshot.docs.map(doc => {
            const data = doc.data() as Omit<CompletedChecklist, 'id'>;
            const obra = obrasList.find(o => o.id === data.obraId);
            const person = personnelList.find(p => p.id === data.elaboradoPor);
            return {
                id: doc.id,
                ...data,
                obraName: obra?.name || 'N/A',
                clientName: obra?.clientName || 'N/A',
                elaboradoPorName: person?.name || 'N/A'
            };
        }) as CompletedChecklist[];

        setProtocols(protocolsList);
        setFilteredProtocols(protocolsList);

    } catch (error) {
        console.error("Error fetching data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los protocolos.", variant: "destructive" });
    } finally {
        setLoading(false);
    }
  }, [toast]);
  
  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  React.useEffect(() => {
    let result = protocols;
    if (selectedObraId !== "all") {
      result = result.filter(p => p.obraId === selectedObraId);
    }
    if (selectedType !== "all") {
      result = result.filter(p => p.checklistType === selectedType);
    }
    setFilteredProtocols(result);
  }, [selectedObraId, selectedType, protocols]);

  const handleExportPDF = (protocol: CompletedChecklist) => {
    const doc = new jsPDF();
    
    doc.setFontSize(16);
    doc.text(`Checklist: ${protocol.checklistType}`, 14, 22);

    autoTable(doc, {
        startY: 30,
        head: [['Obra', 'Mandante', 'Fecha', 'Elaborado por']],
        body: [[
            protocol.obraName,
            protocol.clientName,
            format(protocol.fecha.toDate(), "dd/MM/yyyy", { locale: es }),
            protocol.elaboradoPorName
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
        didParseCell: function (data) {
            if (data.row.raw.length > 0 && typeof data.row.raw[0] === 'object' && data.row.raw[0] !== null) {
                if (data.column.index === 0) {
                     data.cell.styles.fontStyle = 'bold';
                }
            }
        }
    });
    
    finalY = (doc as any).lastAutoTable.finalY;

    if (protocol.observacionesGenerales) {
        doc.setFontSize(12);
        doc.text("Observaciones Generales", 14, finalY + 10);
        doc.setFontSize(10);
        const splitText = doc.splitTextToSize(protocol.observacionesGenerales, 100);
        doc.text(splitText, 14, finalY + 16);
    }
    
    if (protocol.revisorSignature) {
        doc.setFontSize(12);
        doc.text("Firma Conforme Revisor", 120, finalY + 10);
        doc.addImage(protocol.revisorSignature, 'PNG', 120, finalY + 15, 60, 30);
    }
    
    doc.save(`Protocolo_${protocol.checklistType.replace(/ /g, '_')}_${protocol.obraName}.pdf`);
  };
  
  const checklistTypes = React.useMemo(() => [...new Set(protocols.map(p => p.checklistType))], [protocols]);


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Protocolos y Registros de Calidad
          </h2>
          <p className="text-muted-foreground">
            Repositorio de todos los checklists de calidad guardados.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
            <CardTitle>Listado de Protocolos</CardTitle>
            <CardDescription>Historial de todos los protocolos generados para las obras.</CardDescription>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              <div className="space-y-2">
                <Select onValueChange={setSelectedObraId} value={selectedObraId}>
                    <SelectTrigger>
                        <SelectValue placeholder="Filtrar por obra..." />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todas las Obras</SelectItem>
                        {obras.map((obra) => (
                            <SelectItem key={obra.id} value={obra.id}>{obra.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Select onValueChange={setSelectedType} value={selectedType}>
                    <SelectTrigger>
                        <SelectValue placeholder="Filtrar por tipo..." />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos los Tipos</SelectItem>
                        {checklistTypes.map((type) => (
                            <SelectItem key={type} value={type}>{type}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>
            </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo de Checklist</TableHead>
                <TableHead>Obra</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Elaborado Por</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                 <TableRow><TableCell colSpan={5} className="h-24 text-center">Cargando...</TableCell></TableRow>
              ) : filteredProtocols.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="h-24 text-center">No se encontraron protocolos.</TableCell></TableRow>
              ) : (
                filteredProtocols.map((protocol) => (
                    <TableRow key={protocol.id}>
                        <TableCell className="font-medium">{protocol.checklistType}</TableCell>
                        <TableCell>{protocol.obraName}</TableCell>
                        <TableCell>{format(protocol.fecha.toDate(), 'dd-MM-yyyy')}</TableCell>
                        <TableCell>{protocol.elaboradoPorName}</TableCell>
                        <TableCell className="text-right">
                           <Button variant="outline" size="sm" onClick={() => handleExportPDF(protocol)}>
                                <FileDown className="mr-2 h-4 w-4"/>
                                Descargar PDF
                           </Button>
                        </TableCell>
                    </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
