
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { FileDown, CheckSquare, ChevronLeft } from "lucide-react";
import { DatePicker } from "@/components/shared/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, getDocs, query, DocumentData, QueryDocumentSnapshot, orderBy, addDoc, Timestamp, serverTimestamp } from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { SignaturePad } from "@/components/shared/signature-pad";

type Obra = {
  id: string;
  name: string;
};

type Person = {
  id: string;
  name: string;
};

const initialEppItems = [
    { text: "Casco de Seguridad", entregado: false, estado: "Bueno", observacion: "" },
    { text: "Lentes de Seguridad", entregado: false, estado: "Bueno", observacion: "" },
    { text: "Zapatos de Seguridad", entregado: false, estado: "Bueno", observacion: "" },
    { text: "Guantes de Seguridad", entregado: false, estado: "Bueno", observacion: "" },
    { text: "Protector Auditivo", entregado: false, estado: "Bueno", observacion: "" },
    { text: "Protector Respiratorio", entregado: false, estado: "Bueno", observacion: "" },
    { text: "Arnés de Seguridad", entregado: false, estado: "Bueno", observacion: "" },
    { text: "Chaleco Reflectante", entregado: false, estado: "Bueno", observacion: "" },
];

type EppChecklistState = typeof initialEppItems;

export default function InspeccionEppPage() {
  const router = useRouter();
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [fecha, setFecha] = React.useState<Date | undefined>(new Date());
  const [trabajadorId, setTrabajadorId] = React.useState<string | undefined>();
  const [supervisorId, setSupervisorId] = React.useState<string | undefined>();
  
  const [checklistData, setChecklistData] = React.useState<EppChecklistState>(JSON.parse(JSON.stringify(initialEppItems)));
  const [observacionesGenerales, setObservacionesGenerales] = React.useState('');
  
  const [trabajadorSignature, setTrabajadorSignature] = React.useState('');
  const [supervisorSignature, setSupervisorSignature] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);


  const { toast } = useToast();
  
  const trabajadorData = React.useMemo(() => {
      return personnel.find(p => p.id === trabajadorId) || null;
  }, [trabajadorId, personnel]);
  
  const supervisorData = React.useMemo(() => {
      return personnel.find(p => p.id === supervisorId) || null;
  }, [supervisorId, personnel]);


  React.useEffect(() => {
    const fetchObrasAndPersonnel = async () => {
        try {
            const obrasCol = collection(db, "obras");
            const personnelCol = collection(db, "personnel");

            const [obraSnapshot, personnelSnapshot] = await Promise.all([
                getDocs(query(obrasCol, orderBy("name"))),
                getDocs(query(personnelCol, orderBy("name")))
            ]);
            
            const obrasList = obraSnapshot.docs.map(
                (doc: QueryDocumentSnapshot<DocumentData>) => ({ id: doc.id, ...doc.data() })
            ) as Obra[];
            setObras(obrasList);

            const personnelList = personnelSnapshot.docs.map(
                (doc: QueryDocumentSnapshot<DocumentData>) => ({ id: doc.id, ...doc.data() })
            ) as Person[];
            setPersonnel(personnelList);

        } catch (error) {
            console.error("Error fetching data:", error);
            toast({ title: "Error", description: "No se pudieron cargar los datos.", variant: "destructive" });
        }
    };
    fetchObrasAndPersonnel();
  }, [toast]);


  const generatePDF = (options: { asDataUri?: boolean } = {}) => {
    const obra = obras.find(o => o.id === selectedObraId);
    if (!obra || !fecha || !trabajadorData || !supervisorData) {
        toast({ title: "Datos incompletos", description: "Completa la información de la obra, fecha, trabajador y supervisor antes de exportar.", variant: "destructive"});
        return null;
    }

    const doc = new jsPDF();
    
    doc.setFontSize(16);
    doc.text("Inspección y Entrega de EPP", 14, 22);

    autoTable(doc, {
        startY: 30,
        head: [['Obra', 'Trabajador', 'Fecha', 'Supervisor']],
        body: [[
            obra.name,
            trabajadorData.name,
            format(fecha, "dd/MM/yyyy", { locale: es }),
            supervisorData.name
        ]],
        theme: 'grid'
    });
    
    let finalY = (doc as any).lastAutoTable.finalY;
    
    const tableBody = checklistData.map(item => [item.text, item.entregado ? 'Sí' : 'No', item.estado, item.observacion]);

    autoTable(doc, {
        head: [['Elemento de Protección Personal', 'Entregado', 'Estado', 'Observaciones']],
        body: tableBody,
        startY: finalY + 5,
        theme: 'striped',
    });
    
    finalY = (doc as any).lastAutoTable.finalY;

    if (observacionesGenerales) {
        doc.setFontSize(12);
        doc.text("Observaciones Adicionales", 14, finalY + 10);
        doc.setFontSize(10);
        const splitText = doc.splitTextToSize(observacionesGenerales, 180);
        doc.text(splitText, 14, finalY + 16);
        finalY += 10 + splitText.length * 5;
    }
    
    if (trabajadorSignature) {
        doc.setFontSize(12);
        doc.text("Firma Trabajador", 14, finalY + 10);
        doc.addImage(trabajadorSignature, 'PNG', 14, finalY + 15, 60, 30);
    }

    if (supervisorSignature) {
        doc.setFontSize(12);
        doc.text("Firma Supervisor", 110, finalY + 10);
        doc.addImage(supervisorSignature, 'PNG', 110, finalY + 15, 60, 30);
    }
    
    if (options.asDataUri) {
        return doc.output('datauristring');
    }
    
    doc.save("Inspeccion_EPP.pdf");
    return null;
  }

  const handleChecklistChange = (index: number, field: keyof EppChecklistState[0], value: any) => {
    const newData = [...checklistData];
    (newData[index] as any)[field] = value;
    setChecklistData(newData);
  };
  
  const handleSaveProtocolo = async () => {
    if (!selectedObraId || !fecha || !trabajadorId || !supervisorId) {
        toast({ title: "Campos incompletos", description: "Por favor, complete todos los campos de identificación del protocolo.", variant: "destructive" });
        return;
    }

    setIsSaving(true);
    try {
        const protocolData = {
            checklistType: "Inspección de EPP",
            obraId: selectedObraId,
            fecha: Timestamp.fromDate(fecha),
            personId: trabajadorId, // Associate with person
            trabajadorId,
            supervisorId,
            checklistData,
            observacionesGenerales,
            trabajadorSignature,
            supervisorSignature,
            createdAt: Timestamp.now()
        };

        const docRef = await addDoc(collection(db, "completedChecklists"), protocolData);

        const pdfDataUri = generatePDF({ asDataUri: true });
        if (pdfDataUri) {
            const pdfName = `Inspeccion_EPP_${trabajadorData?.name.replace(/ /g, '_')}_${format(fecha, 'yyyy-MM-dd')}.pdf`;
            const storageRef = ref(storage, `eppDocuments/${pdfName}`);
            await uploadString(storageRef, pdfDataUri, 'data_url');
            const downloadURL = await getDownloadURL(storageRef);
            await updateDoc(docRef, { pdfUrl: downloadURL });
            toast({ title: "Protocolo y PDF Guardados", description: "El registro y su PDF se han guardado exitosamente." });
        } else {
            toast({ title: "Protocolo Guardado", description: "El registro se ha guardado, pero no se pudo generar el PDF." });
        }

    } catch (error) {
        console.error("Error saving protocol:", error);
        toast({ title: "Error al Guardar", description: "No se pudo guardar el protocolo en la base de datos.", variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
            <Button variant="ghost" onClick={() => router.back()} className="mb-2 -ml-4">
                <ChevronLeft className="mr-2 h-4 w-4"/>
                Volver
            </Button>
            <h2 className="text-3xl font-bold tracking-tight font-headline">
            Inspección y Entrega de EPP
            </h2>
            <p className="text-muted-foreground">
            Registro de la entrega y estado de los Elementos de Protección Personal.
            </p>
        </div>
        <div className="flex items-center gap-2">
             <Button variant="outline" onClick={() => generatePDF()}>
                <FileDown className="mr-2 h-4 w-4"/>
                Exportar como PDF
            </Button>
            <Button onClick={handleSaveProtocolo} disabled={isSaving}>
                <CheckSquare className="mr-2 h-4 w-4" />
                {isSaving ? "Guardando..." : "Guardar Protocolo"}
            </Button>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Identificación</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-2">
                <Label htmlFor="obra">Obra</Label>
                <Select onValueChange={setSelectedObraId} value={selectedObraId}>
                    <SelectTrigger id="obra"><SelectValue placeholder="Seleccione una obra" /></SelectTrigger>
                    <SelectContent>{obras.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>
            <div className="space-y-2">
                <Label htmlFor="fecha">Fecha</Label>
                <DatePicker name="fecha" onSelect={setFecha} defaultDate={fecha}/>
            </div>
            <div className="space-y-2">
                <Label htmlFor="trabajador">Trabajador</Label>
                <Select onValueChange={setTrabajadorId} value={trabajadorId}>
                    <SelectTrigger id="trabajador"><SelectValue placeholder="Seleccione un trabajador" /></SelectTrigger>
                    <SelectContent>{personnel.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>
            <div className="space-y-2">
                <Label htmlFor="supervisor">Supervisor</Label>
                <Select onValueChange={setSupervisorId} value={supervisorId}>
                    <SelectTrigger id="supervisor"><SelectValue placeholder="Seleccione un supervisor" /></SelectTrigger>
                    <SelectContent>{personnel.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>
        </CardContent>
      </Card>
      
      <Card className="mt-4">
        <CardHeader>
            <CardTitle>Listado de Elementos de Protección Personal</CardTitle>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-2/5">Elemento</TableHead>
                        <TableHead className="text-center">Entregado</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="w-1/3">Observaciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {checklistData.map((item, index) => (
                        <TableRow key={item.text}>
                            <TableCell className="font-medium">{item.text}</TableCell>
                            <TableCell className="text-center">
                                <Checkbox checked={item.entregado} onCheckedChange={checked => handleChecklistChange(index, 'entregado', checked)} />
                            </TableCell>
                            <TableCell>
                                <Select value={item.estado} onValueChange={value => handleChecklistChange(index, 'estado', value)}>
                                    <SelectTrigger><SelectValue/></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Bueno">Bueno</SelectItem>
                                        <SelectItem value="Regular">Regular</SelectItem>
                                        <SelectItem value="Malo">Malo</SelectItem>
                                    </SelectContent>
                                </Select>
                            </TableCell>
                            <TableCell>
                                <Input placeholder="Añadir nota..." value={item.observacion} onChange={e => handleChecklistChange(index, 'observacion', e.target.value)} />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </CardContent>
      </Card>

      <Card className="mt-4">
         <CardHeader>
             <CardTitle>Observaciones y Firmas</CardTitle>
         </CardHeader>
         <CardContent className="space-y-6">
            <div>
                 <Label>Observaciones Adicionales</Label>
                 <Textarea placeholder="Añada cualquier otra observación sobre la entrega o estado del EPP..." value={observacionesGenerales} onChange={e => setObservacionesGenerales(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-2">
                    <Label>Firma del Trabajador</Label>
                    <SignaturePad onSignatureEnd={setTrabajadorSignature} />
                    <p className="text-xs text-muted-foreground text-center">(Declaro haber recibido los EPP en buen estado. Nombre: {trabajadorData?.name || 'N/A'})</p>
                </div>
                 <div className="space-y-2">
                    <Label>Firma del Supervisor</Label>
                    <SignaturePad onSignatureEnd={setSupervisorSignature} />
                    <p className="text-xs text-muted-foreground text-center">(Certifico la entrega y estado de los EPP. Nombre: {supervisorData?.name || 'N/A'})</p>
                </div>
            </div>
         </CardContent>
      </Card>
    </div>
  );
}
