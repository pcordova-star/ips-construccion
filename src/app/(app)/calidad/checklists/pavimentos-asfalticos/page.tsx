"use client";

import * as React from "react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { FileDown, CheckSquare } from "lucide-react";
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
  clientName: string;
  address?: string;
  city?: string;
};

type Person = {
  id: string;
  name: string;
};

const initialChecklistItems = [
    {
        variable: "A: Imprimación Bituminosa (CC 04.03)",
        criterios: [
            { text: "Superficie a tratar: limpia y nivelada", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Tipo y calidad del betún (bitumen): según especificaciones", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Temperatura de aplicación adecuada", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Tiempo de absorción correcto antes de siguiente capa", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Cantidad suficiente de imprimación aplicada según proyecto", cumple: false, noCumple: false, noAplica: false, observacion: "" },
        ]
    },
    {
        variable: "B: Concreto Asfáltico (CC 04.04) - Materiales y control de calidad",
        criterios: [
            { text: "Calidad de agregados (grueso, fino y filler)", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Gradación correcta de la mezcla", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Calidad del asfalto certificada por ensayos", cumple: false, noCumple: false, noAplica: false, observacion: "" },
        ]
    },
     {
        variable: "B: Concreto Asfáltico (CC 04.04) - Mezcla y colocación",
        criterios: [
            { text: "Mezcla asfáltica conforme a diseño", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Temperatura adecuada de la mezcla al momento de colocación", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Inicio oportuno de compactación tras colocación", cumple: false, noCumple: false, noAplica: false, observacion: "" },
        ]
    },
    {
        variable: "B: Concreto Asfáltico (CC 04.04) - Ensayos y densidad",
        criterios: [
            { text: "Muestreo para ensayo de mezcla realizado", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Espesores de capa correctos según especificaciones", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Densidad acorde al método Marshall (entre 97-102 %)", cumple: false, noCumple: false, noAplica: false, observacion: "" },
        ]
    },
    {
        variable: "B: Concreto Asfáltico (CC 04.04) - Terminación y control superficial",
        criterios: [
            { text: "Lisura de superficie: sin irregularidades", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Contenido de asfalto dentro del rango especificado", cumple: false, noCumple: false, noAplica: false, observacion: "" },
        ]
    },
    {
        variable: "C: Pendientes, drenaje y alineamientos",
        criterios: [
            { text: "Niveles, pendientes y bombeo visualizados y correctos", cumple: false, noCumple: false, noAplica: false, observacion: "" },
            { text: "Adecuado drenaje superficial", cumple: false, noCumple: false, noAplica: false, observacion: "" },
        ]
    }
];

type ChecklistState = typeof initialChecklistItems;


export default function ChecklistPavimentosAsfalticosPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [fecha, setFecha] = React.useState<Date | undefined>(new Date());
  const [ciudad, setCiudad] = React.useState('');
  const [direccion, setDireccion] = React.useState('');
  const [tipoSupervision, setTipoSupervision] = React.useState('continua');
  const [elaboradoPor, setElaboradoPor] = React.useState<string | undefined>();
  const [revisadoPor, setRevisadoPor] = React.useState('');
  const [checklistData, setChecklistData] = React.useState<ChecklistState>(JSON.parse(JSON.stringify(initialChecklistItems)));
  const [observacionesGenerales, setObservacionesGenerales] = React.useState('');
  const [revisorSignature, setRevisorSignature] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);


  const checklistRef = React.useRef(null);
  const { toast } = useToast();
  
  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId) || null;
  }, [selectedObraId, obras]);
  
  const elaboradoPorData = React.useMemo(() => {
      return personnel.find(p => p.id === elaboradoPor) || null;
  }, [elaboradoPor, personnel]);

  React.useEffect(() => {
    if (selectedObra) {
      setDireccion(selectedObra.address || '');
      setCiudad(selectedObra.city || '');
    } else {
      setDireccion('');
      setCiudad('');
    }
  }, [selectedObra]);
  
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


  const handleExportPDF = () => {
    if (!selectedObra || !fecha || !elaboradoPorData) {
        toast({ title: "Datos incompletos", description: "Completa la información de la obra, fecha y responsable antes de exportar.", variant: "destructive"});
        return;
    }

    const doc = new jsPDF();
    
    doc.setFontSize(14);
    doc.text("Checklist: Pavimentos Asfálticos – Revisión y Aceptación", 14, 22);

    autoTable(doc, {
        startY: 30,
        head: [['Obra', 'Mandante', 'Fecha', 'Elaborado por']],
        body: [[
            selectedObra.name,
            selectedObra.clientName,
            format(fecha, "dd/MM/yyyy", { locale: es }),
            elaboradoPorData.name
        ]],
        theme: 'grid'
    });
    
    let finalY = (doc as any).lastAutoTable.finalY;

    const tableBody = checklistData.flatMap(group => 
        group.criterios.map((criterio, index) => {
            const status = criterio.cumple ? 'Sí' : (criterio.noCumple ? 'No' : (criterio.noAplica ? 'N/A' : ''));
            if (index === 0) {
                return [{ content: group.variable, rowSpan: group.criterios.length, styles: { valign: 'middle', fontStyle: 'bold' } }, criterio.text, status, criterio.observacion];
            }
            return [criterio.text, status, criterio.observacion];
        })
    );

    autoTable(doc, {
        startY: finalY + 5,
        head: [['Variable', 'Criterio', 'Estado', 'Observaciones']],
        body: tableBody,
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

    if (observacionesGenerales) {
        doc.setFontSize(12);
        doc.text("Observaciones Generales", 14, finalY + 10);
        doc.setFontSize(10);
        const splitText = doc.splitTextToSize(observacionesGenerales, 100);
        doc.text(splitText, 14, finalY + 16);
    }
    
    if (revisorSignature) {
        doc.setFontSize(12);
        doc.text("Firma Conforme Revisor", 120, finalY + 10);
        doc.addImage(revisorSignature, 'PNG', 120, finalY + 15, 60, 30);
    }
    
    doc.save("Checklist_Pavimentos_Asfalticos.pdf");
  };

  const handleChecklistChange = (groupIndex: number, criterioIndex: number, field: string, value: any) => {
    const newData = [...checklistData];
    const criterio = newData[groupIndex].criterios[criterioIndex];
    if (field === 'cumple' && value === true) {
        criterio.cumple = true;
        criterio.noCumple = false;
        criterio.noAplica = false;
    } else if (field === 'noCumple' && value === true) {
        criterio.cumple = false;
        criterio.noCumple = true;
        criterio.noAplica = false;
    } else if (field === 'noAplica' && value === true) {
        criterio.cumple = false;
        criterio.noCumple = false;
        criterio.noAplica = true;
    } else {
        (criterio as any)[field] = value;
    }
    setChecklistData(newData);
  };
  
  const handleSaveProtocolo = async () => {
    if (!selectedObraId || !fecha || !elaboradoPor) {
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
            checklistType: "Pavimentos Asfálticos",
            obraId: selectedObraId,
            fecha: Timestamp.fromDate(fecha),
            ciudad,
            direccion,
            tipoSupervision,
            elaboradoPor,
            revisadoPor,
            checklistData,
            observacionesGenerales,
            revisorSignature,
            createdAt: Timestamp.now()
        };

        await addDoc(collection(db, "completedChecklists"), protocolData);

        toast({
            title: "Protocolo Guardado",
            description: "La lista de chequeo ha sido guardada exitosamente.",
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
            <h2 className="text-3xl font-bold tracking-tight font-headline">
            Checklist: Pavimentos Asfálticos – Revisión y Aceptación
            </h2>
            <p className="text-muted-foreground">
            Protocolo de verificación para la aplicación de pavimentos asfálticos.
            </p>
        </div>
        <div className="flex items-center gap-2">
             <Button variant="outline" onClick={handleExportPDF}>
                <FileDown className="mr-2 h-4 w-4"/>
                Exportar como PDF
            </Button>
            <Button onClick={handleSaveProtocolo} disabled={isSaving}>
                <CheckSquare className="mr-2 h-4 w-4" />
                {isSaving ? "Guardando..." : "Guardar Protocolo"}
            </Button>
        </div>
      </div>
      <div ref={checklistRef} className="bg-card p-4 md:p-8 rounded-lg">
      <Card>
        <CardHeader>
          <CardTitle>Identificación del Protocolo</CardTitle>
          <CardDescription>
            Complete los datos generales de la actividad a verificar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
                 <div className="space-y-2">
                    <Label htmlFor="actividad">Actividad</Label>
                    <Input id="actividad" defaultValue="Pavimentos Asfálticos" disabled/>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="fecha">Fecha</Label>
                    <DatePicker name="fecha" onSelect={setFecha} defaultDate={fecha}/>
                </div>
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
                    <Label htmlFor="mandante">Mandante</Label>
                    <Input id="mandante" placeholder="Seleccione una obra para ver mandante" value={selectedObra?.clientName || ''} disabled />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="ciudad">Ciudad</Label>
                    <Input id="ciudad" placeholder="Se autocompleta con la obra" value={ciudad} onChange={e => setCiudad(e.target.value)} disabled/>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="direccion">Dirección</Label>
                    <Input id="direccion" placeholder="Se autocompleta con la obra" value={direccion} onChange={e => setDireccion(e.target.value)} disabled/>
                </div>
            </div>
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 items-end">
                 <div className="space-y-2">
                    <Label>Tipo de Supervisión</Label>
                    <RadioGroup value={tipoSupervision} onValueChange={setTipoSupervision} className="flex items-center gap-4 pt-2">
                        <div className="flex items-center space-x-2">
                            <RadioGroupItem value="itinerante" id="itinerante" />
                            <Label htmlFor="itinerante">Itinerante</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                            <RadioGroupItem value="continua" id="continua" />
                            <Label htmlFor="continua">Continua</Label>
                        </div>
                    </RadioGroup>
                 </div>
                 <div className="space-y-2">
                    <Label htmlFor="elaborado">Elaborada Por</Label>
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
                    <Label htmlFor="revisado">Revisada Por</Label>
                    <Input id="revisado" placeholder="Se autocompleta con 'Elaborada Por'" value={revisadoPor} onChange={e => setRevisadoPor(e.target.value)} disabled/>
                </div>
             </div>
        </CardContent>
      </Card>
      
      <Card className="mt-4">
        <CardHeader>
            <CardTitle>Puntos de Verificación</CardTitle>
            <CardDescription>Marque el estado de cada criterio y añada observaciones si es necesario.</CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-1/6">Variable</TableHead>
                        <TableHead className="w-2/5">Criterios</TableHead>
                        <TableHead className="text-center">Cumple</TableHead>
                        <TableHead className="text-center">No Cumple</TableHead>
                        <TableHead className="text-center">N/A</TableHead>
                        <TableHead className="w-1/3">Observaciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {checklistData.map((group, groupIndex) => (
                        <React.Fragment key={group.variable}>
                          {group.criterios.map((criterio, criterioIndex) => (
                              <TableRow key={`${group.variable}-${criterioIndex}`}>
                                  {criterioIndex === 0 && (
                                    <TableCell 
                                        className="font-semibold align-top"
                                        rowSpan={group.criterios.length}
                                    >
                                        {group.variable}
                                    </TableCell>
                                  )}
                                  <TableCell>{criterio.text}</TableCell>
                                  <TableCell className="text-center">
                                    <Checkbox 
                                        checked={criterio.cumple}
                                        onCheckedChange={(checked) => handleChecklistChange(groupIndex, criterioIndex, 'cumple', checked)}
                                        aria-label={`Cumple: ${criterio.text}`} 
                                    />
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Checkbox
                                        checked={criterio.noCumple}
                                        onCheckedChange={(checked) => handleChecklistChange(groupIndex, criterioIndex, 'noCumple', checked)}
                                        aria-label={`No Cumple: ${criterio.text}`} 
                                    />
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Checkbox
                                        checked={criterio.noAplica}
                                        onCheckedChange={(checked) => handleChecklistChange(groupIndex, criterioIndex, 'noAplica', checked)}
                                        aria-label={`No Aplica: ${criterio.text}`} 
                                    />
                                  </TableCell>
                                  <TableCell>
                                      <Input 
                                        placeholder="Añadir nota..."
                                        value={criterio.observacion}
                                        onChange={(e) => handleChecklistChange(groupIndex, criterioIndex, 'observacion', e.target.value)}
                                      />
                                  </TableCell>
                              </TableRow>
                          ))}
                        </React.Fragment>
                    ))}
                </TableBody>
            </Table>
        </CardContent>
        <CardFooter className="flex-col items-start gap-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                <div className="space-y-2">
                    <Label>Observaciones Generales</Label>
                    <Textarea 
                        className="w-full min-h-24" 
                        placeholder="Añada cualquier observación general sobre el protocolo..."
                        value={observacionesGenerales}
                        onChange={e => setObservacionesGenerales(e.target.value)}
                    />
                </div>
                 <div className="space-y-2">
                    <Label>Firma Conforme Revisor</Label>
                    <SignaturePad onSignatureEnd={setRevisorSignature} />
                    <p className="text-xs text-muted-foreground text-center">(Revisada Por: {revisadoPor || 'N/A'})</p>
                </div>
            </div>
        </CardFooter>
      </Card>
      </div>
    </div>
  );
}

    