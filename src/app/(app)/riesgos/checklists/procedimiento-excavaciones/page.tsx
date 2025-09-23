
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { SignaturePad } from "@/components/shared/signature-pad";

type Obra = {
  id: string;
  name: string;
  address?: string;
  city?: string;
};

type Person = {
  id: string;
  name: string;
};

const initialChecklistItems = [
    {
        variable: "A. Previo a la Excavación",
        criterios: [
            { text: "Inspección del sector (retirar peligros, verificar estructuras contiguas, excavaciones anteriores).", cumple: false, noCumple: false, observacion: "" },
            { text: "Considerar naturaleza y mecánica de suelos para determinar taludes y método de control.", cumple: false, noCumple: false, observacion: "" },
            { text: "Verificar existencia de instalaciones de otros servicios (electricidad, gas, fibra).", cumple: false, noCumple: false, observacion: "" },
            { text: "Contar con todos los permisos (municipales, SERVIU, etc.) antes de iniciar.", cumple: false, noCumple: false, observacion: "" },
            { text: "Disponer de señalética y cierres perimetrales según normativa vigente.", cumple: false, noCumple: false, observacion: "" },
            { text: "Evaluar si se requiere luz artificial y/o señalización reflectante.", cumple: false, noCumple: false, observacion: "" },
        ]
    },
    {
        variable: "B. Durante la Faena",
        criterios: [
            { text: "Chequear cotas del suelo y niveles de la excavación según planos.", cumple: false, noCumple: false, observacion: "" },
            { text: "Verificar que todo el personal involucrado utilice su EPP completo.", cumple: false, noCumple: false, observacion: "" },
            { text: "Acopiar material excavado a no menos de 0.6m del borde (o 0.5 veces la profundidad).", cumple: false, noCumple: false, observacion: "" },
            { text: "Disponer de escalas de acceso cada 15m, que sobrepasen 1m el nivel del terreno.", cumple: false, noCumple: false, observacion: "" },
            { text: "Instalar pasarelas de 0.75m (personas) o 1m (materiales) en zanjas > 0.8m.", cumple: false, noCumple: false, observacion: "" },
            { text: "Excavaciones abiertas deben quedar con cierre perimetral y señalización.", cumple: false, noCumple: false, observacion: "" },
        ]
    },
    {
        variable: "C. Si la Excavación es con Máquina",
        criterios: [
            { text: "Verificar tendidos de redes aéreas para evitar daños.", cumple: false, noCumple: false, observacion: "" },
            { text: "Personal se mantiene fuera del radio de giro de la maquinaria (3 metros).", cumple: false, noCumple: false, observacion: "" },
            { text: "La pala de la máquina no pasa sobre la cabina de los camiones durante el carguío.", cumple: false, noCumple: false, observacion: "" },
            { text: "Existe señalero para dirigir el desplazamiento de la maquinaria si es necesario.", cumple: false, noCumple: false, observacion: "" },
            { text: "Maquinaria cuenta con luces, alarma de retroceso y bocina operativas.", cumple: false, noCumple: false, observacion: "" },
            { text: "Zona de seguridad (1.5 veces la profundidad) si hay vibraciones de maquinaria.", cumple: false, noCumple: false, observacion: "" },
        ]
    },
    {
        variable: "D. Entibaciones y Apuntalamiento",
        criterios: [
            { text: "Excavaciones > 1.5m de profundidad cuentan con método de entibación.", cumple: false, noCumple: false, observacion: "" },
            { text: "Entibaciones se confeccionan según especificaciones de cálculo de ingeniería.", cumple: false, noCumple: false, observacion: "" },
            { text: "Apuntalamientos se colocan inmediatamente después de excavar.", cumple: false, noCumple: false, observacion: "" },
            { text: "Proceso de retiro de entibación es supervisado y seguro, deteniéndose si hay riesgo.", cumple: false, noCumple: false, observacion: "" },
            { text: "Entibación metálica (Pro-Tec/Krings) se manipula con equipos y cadenas adecuadas.", cumple: false, noCumple: false, observacion: "" },
            { text: "Se respeta el concepto 'excavar entibando y entibar excavando'.", cumple: false, noCumple: false, observacion: "" },
        ]
    },
     {
        variable: "E. Protecciones para el Público",
        criterios: [
            { text: "Aceras y pasillos al borde de la excavación están debidamente protegidos.", cumple: false, noCumple: false, observacion: "" },
            { text: "Pasillos a < 1.5m de la excavación tienen cerco de 1.8m de altura con doble baranda.", cumple: false, noCumple: false, observacion: "" },
            { text: "Aceras y pasillos están libres de materiales, escombros y obstáculos.", cumple: false, noCumple: false, observacion: "" },
            { text: "Se colocan señales en todas las entradas y salidas de vehículos.", cumple: false, noCumple: false, observacion: "" },
            { text: "Se dispone de señalero para dirigir camiones y advertir al público.", cumple: false, noCumple: false, observacion: "" },
        ]
    },
];

type ChecklistState = typeof initialChecklistItems;


export default function ProcedimientoExcavacionesPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [fecha, setFecha] = React.useState<Date | undefined>(new Date());
  const [ciudad, setCiudad] = React.useState('');
  const [direccion, setDireccion] = React.useState('');
  const [elaboradoPor, setElaboradoPor] = React.useState<string | undefined>();
  const [revisadoPor, setRevisadoPor] = React.useState('');
  const [checklistData, setChecklistData] = React.useState<ChecklistState>(JSON.parse(JSON.stringify(initialChecklistItems)));
  const [revisorSignature, setRevisorSignature] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);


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
  }, [elaboradoPorData]);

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
    
    // Título
    doc.setFontSize(16);
    doc.text("Checklist: Procedimiento para Trabajos en Excavaciones", 14, 22);

    // Información general
    autoTable(doc, {
        startY: 30,
        head: [['Obra', 'Dirección', 'Fecha', 'Elaborado por']],
        body: [[
            selectedObra.name,
            direccion,
            format(fecha, "dd/MM/yyyy", { locale: es }),
            elaboradoPorData.name
        ]],
        theme: 'grid'
    });
    
    let finalY = (doc as any).lastAutoTable.finalY;
    
    // Puntos de Verificación
    const tableBody = checklistData.flatMap(group => 
        group.criterios.map((criterio, index) => {
            const status = criterio.cumple ? 'Sí' : (criterio.noCumple ? 'No' : 'N/A');
            if (index === 0) {
                return [{ content: group.variable, rowSpan: group.criterios.length, styles: { valign: 'middle', fontStyle: 'bold' } }, criterio.text, status, criterio.observacion];
            }
            return [criterio.text, status, criterio.observacion];
        })
    );

    autoTable(doc, {
        head: [['Fase', 'Criterio de Control', 'Cumple', 'Observaciones']],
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

    if (revisorSignature) {
        doc.setFontSize(12);
        doc.text(`Firma Conforme Supervisor: ${revisadoPor}`, 14, finalY + 15);
        doc.addImage(revisorSignature, 'PNG', 14, finalY + 20, 60, 30);
    }
    
    doc.save("Procedimiento_Excavaciones.pdf");
  };

  const handleChecklistChange = (groupIndex: number, criterioIndex: number, field: string, value: any) => {
    const newData = [...checklistData];
    const criterio = newData[groupIndex].criterios[criterioIndex];
    if (field === 'cumple' && value === true) {
        criterio.cumple = true;
        criterio.noCumple = false;
    } else if (field === 'noCumple' && value === true) {
        criterio.cumple = false;
        criterio.noCumple = true;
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
            checklistType: "Procedimiento de Excavaciones",
            obraId: selectedObraId,
            fecha: Timestamp.fromDate(fecha),
            ciudad,
            direccion,
            elaboradoPor,
            revisadoPor: revisadoPor,
            checklistData,
            revisorSignature,
            createdAt: Timestamp.now()
        };

        await addDoc(collection(db, "completedChecklists"), protocolData);

        toast({
            title: "Protocolo Guardado",
            description: "El checklist ha sido guardado exitosamente.",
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
            Checklist: Procedimiento para Trabajos en Excavaciones
            </h2>
            <p className="text-muted-foreground">
            Verificación de seguridad para la planificación y ejecución de excavaciones.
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
      <Card>
        <CardHeader>
          <CardTitle>Identificación del Protocolo</CardTitle>
          <CardDescription>
            Complete los datos generales de la actividad a verificar.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                    <Label htmlFor="ciudad">Ciudad</Label>
                    <Input id="ciudad" placeholder="Se autocompleta con la obra" value={ciudad} onChange={e => setCiudad(e.target.value)} disabled/>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="direccion">Dirección</Label>
                    <Input id="direccion" placeholder="Se autocompleta con la obra" value={direccion} onChange={e => setDireccion(e.target.value)} disabled/>
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="fecha">Fecha</Label>
                    <DatePicker name="fecha" onSelect={setFecha} defaultDate={fecha}/>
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
                    <Label htmlFor="revisado">Revisada Por (Supervisor)</Label>
                    <Input id="revisado" placeholder="Se autocompleta con 'Elaborada Por'" value={revisadoPor} onChange={e => setRevisadoPor(e.target.value)} disabled/>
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
                        <TableHead className="w-1/6">Fase</TableHead>
                        <TableHead className="w-2/5">Criterio de Control</TableHead>
                        <TableHead className="text-center">Cumple</TableHead>
                        <TableHead className="text-center">No Cumple</TableHead>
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
      </Card>
      
      <Card className="mt-4">
        <CardHeader>
            <CardTitle>Aprobación y Firma</CardTitle>
            <CardDescription>El supervisor a cargo debe firmar como señal de aprobación de las medidas de control.</CardDescription>
        </CardHeader>
        <CardContent>
            <div className="space-y-2 max-w-sm mx-auto">
                <Label>Firma Conforme Supervisor</Label>
                <SignaturePad onSignatureEnd={setRevisorSignature} />
                <p className="text-xs text-muted-foreground text-center">(Supervisor: {revisadoPor || 'N/A'})</p>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
