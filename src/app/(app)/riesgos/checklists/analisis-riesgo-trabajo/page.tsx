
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
import { FileDown, CheckSquare, PlusCircle, Trash2, ChevronLeft } from "lucide-react";
import { DatePicker } from "@/components/shared/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, getDocs, query, DocumentData, QueryDocumentSnapshot, orderBy, addDoc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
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

type ArtStep = {
    id: string;
    step: string;
    risk: string;
    control: string;
};

const initialArtSteps: ArtStep[] = [
    { id: `step-1`, step: '', risk: '', control: ''}
];


export default function AnalisisRiesgoTrabajoPage() {
  const router = useRouter();
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [fecha, setFecha] = React.useState<Date | undefined>(new Date());
  const [area, setArea] = React.useState('');
  const [trabajo, setTrabajo] = React.useState('');
  const [elaboradoPor, setElaboradoPor] = React.useState<string | undefined>();
  const [revisadoPor, setRevisadoPor] = React.useState('');
  const [artSteps, setArtSteps] = React.useState<ArtStep[]>(JSON.parse(JSON.stringify(initialArtSteps)));
  const [revisorSignature, setRevisorSignature] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);

  const { toast } = useToast();
  
  const elaboradoPorData = React.useMemo(() => {
      return personnel.find(p => p.id === elaboradoPor) || null;
  }, [elaboradoPor, personnel]);

  React.useEffect(() => {
      if(elaboradoPorData) {
        setRevisadoPor(elaboradoPorData.name);
      } else {
        setRevisadoPor('');
      }
  }, [elaboradoPorData])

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
  
  const handleAddStep = () => {
    setArtSteps(prev => [...prev, { id: `step-${Date.now()}`, step: '', risk: '', control: '' }]);
  };

  const handleRemoveStep = (id: string) => {
    setArtSteps(prev => prev.filter(step => step.id !== id));
  };
  
  const handleStepChange = (id: string, field: keyof Omit<ArtStep, 'id'>, value: string) => {
    setArtSteps(prev => prev.map(step => step.id === id ? { ...step, [field]: value } : step));
  };

  const handleExportPDF = () => {
    const obra = obras.find(o => o.id === selectedObraId);
    if (!obra || !fecha || !elaboradoPorData || !trabajo) {
        toast({ title: "Datos incompletos", description: "Completa la información de la obra, fecha, trabajo y responsable antes de exportar.", variant: "destructive"});
        return;
    }

    const doc = new jsPDF();
    
    // Título
    doc.setFontSize(16);
    doc.text("Análisis de Riesgo del Trabajo (ART)", 14, 22);

    // Información general
    autoTable(doc, {
        startY: 30,
        head: [['Obra', 'Área/Lugar', 'Fecha', 'Trabajo a Realizar']],
        body: [[
            obra.name,
            area,
            format(fecha, "dd/MM/yyyy", { locale: es }),
            trabajo
        ]],
        theme: 'grid'
    });
    
    let finalY = (doc as any).lastAutoTable.finalY;
    
    const tableBody = artSteps.map(s => [s.step, s.risk, s.control]);

    autoTable(doc, {
        head: [['Pasos de la Tarea', 'Peligros / Riesgos Potenciales', 'Medidas de Control']],
        body: tableBody,
        startY: finalY + 5,
        theme: 'striped',
    });
    
    finalY = (doc as any).lastAutoTable.finalY;
    
    if (revisorSignature) {
        doc.setFontSize(12);
        doc.text(`Firma Conforme Supervisor: ${revisadoPor}`, 14, finalY + 15);
        doc.addImage(revisorSignature, 'PNG', 14, finalY + 20, 60, 30);
    }
    
    doc.save(`ART_${trabajo.replace(/ /g, '_')}.pdf`);
  };

  const handleSaveProtocolo = async () => {
    if (!selectedObraId || !fecha || !elaboradoPor || !trabajo || !area) {
        toast({
            title: "Campos incompletos",
            description: "Por favor, complete todos los campos de identificación del protocolo.",
            variant: "destructive"
        });
        return;
    }

    setIsSaving(true);
    try {
        const protocolData = {
            checklistType: "Análisis de Riesgo del Trabajo",
            obraId: selectedObraId,
            fecha: Timestamp.fromDate(fecha),
            area,
            trabajo,
            elaboradoPor,
            revisadoPor,
            artSteps,
            revisorSignature,
            createdAt: Timestamp.now()
        };

        await addDoc(collection(db, "completedChecklists"), protocolData);

        toast({
            title: "Protocolo Guardado",
            description: "El Análisis de Riesgo del Trabajo ha sido guardado exitosamente.",
        });

    } catch (error) {
        console.error("Error saving protocol:", error);
        toast({
            title: "Error al Guardar",
            description: "No se pudo guardar el protocolo en la base de datos.",
            variant: "destructive"
        });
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
            Análisis de Riesgo del Trabajo (ART)
            </h2>
            <p className="text-muted-foreground">
            Formulario para identificar riesgos y establecer controles antes de una tarea.
            </p>
        </div>
        <div className="flex items-center gap-2">
             <Button variant="outline" onClick={handleExportPDF}>
                <FileDown className="mr-2 h-4 w-4"/>
                Exportar PDF
            </Button>
            <Button onClick={handleSaveProtocolo} disabled={isSaving}>
                <CheckSquare className="mr-2 h-4 w-4" />
                {isSaving ? "Guardando..." : "Guardar Protocolo"}
            </Button>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Identificación de la Tarea</CardTitle>
          <CardDescription>
            Complete los datos generales del trabajo a realizar.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                 <div className="space-y-2">
                    <Label htmlFor="obra">Obra</Label>
                    <Select onValueChange={setSelectedObraId} value={selectedObraId}>
                        <SelectTrigger id="obra">
                            <SelectValue placeholder="Seleccione una obra" />
                        </SelectTrigger>
                        <SelectContent>
                            {obras.map(obra => (
                                <SelectItem key={obra.id} value={obra.id}>{obra.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="fecha">Fecha</Label>
                    <DatePicker name="fecha" onSelect={setFecha} defaultDate={fecha}/>
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="area">Área / Lugar Específico</Label>
                    <Input id="area" placeholder="Ej: Techumbre sector B" value={area} onChange={e => setArea(e.target.value)} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="trabajo">Trabajo a Realizar</Label>
                    <Input id="trabajo" placeholder="Ej: Instalación de cubierta" value={trabajo} onChange={e => setTrabajo(e.target.value)} />
                </div>
        </CardContent>
      </Card>
      
      <Card className="mt-4">
        <CardHeader>
            <CardTitle>Análisis de Riesgos</CardTitle>
            <CardDescription>Desglose la tarea en pasos, identifique los riesgos y defina las medidas de control.</CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-1/4">1. Pasos de la Tarea</TableHead>
                        <TableHead className="w-1/3">2. Peligros / Riesgos Potenciales</TableHead>
                        <TableHead className="w-1/3">3. Medidas de Control</TableHead>
                        <TableHead></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {artSteps.map((step, index) => (
                      <TableRow key={step.id}>
                          <TableCell>
                            <Textarea value={step.step} onChange={e => handleStepChange(step.id, 'step', e.target.value)} placeholder={`Paso ${index + 1}`}/>
                          </TableCell>
                          <TableCell>
                            <Textarea value={step.risk} onChange={e => handleStepChange(step.id, 'risk', e.target.value)} placeholder="Caídas, golpes, etc."/>
                          </TableCell>
                          <TableCell>
                            <Textarea value={step.control} onChange={e => handleStepChange(step.id, 'control', e.target.value)} placeholder="Uso de arnés, guantes..."/>
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" onClick={() => handleRemoveStep(step.id)} disabled={artSteps.length <= 1}>
                                <Trash2 className="h-4 w-4 text-destructive"/>
                            </Button>
                          </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
            </Table>
            <Button variant="outline" size="sm" className="mt-4" onClick={handleAddStep}>
                <PlusCircle className="mr-2 h-4 w-4"/>
                Agregar Paso
            </Button>
        </CardContent>
      </Card>
      
       <Card className="mt-4">
        <CardHeader>
            <CardTitle>Aprobación y Firma</CardTitle>
            <CardDescription>El supervisor a cargo debe firmar como señal de aprobación de las medidas de control.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="elaborado">Elaborado Por (Responsable de la Tarea)</Label>
                    <Select name="elaborado" onValueChange={setElaboradoPor} value={elaboradoPor}>
                        <SelectTrigger id="elaborado">
                            <SelectValue placeholder="Seleccione un responsable" />
                        </SelectTrigger>
                        <SelectContent>
                            {personnel.map(person => (
                                <SelectItem key={person.id} value={person.id}>{person.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="revisado">Revisado y Aprobado Por (Supervisor)</Label>
                    <Input id="revisado" placeholder="Se autocompleta con 'Elaborada Por'" value={revisadoPor} disabled/>
                </div>
            </div>
            <div className="space-y-2">
                <Label>Firma Conforme Supervisor</Label>
                <SignaturePad onSignatureEnd={setRevisorSignature} />
                <p className="text-xs text-muted-foreground text-center">(Supervisor: {revisadoPor || 'N/A'})</p>
            </div>
        </CardContent>
       </Card>
    </div>
  );
}
