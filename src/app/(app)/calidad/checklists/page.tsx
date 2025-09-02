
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
import { FileDown, CheckSquare, PenLine } from "lucide-react";
import { DatePicker } from "@/components/shared/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, getDocs, query, DocumentData, QueryDocumentSnapshot, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Separator } from "@/components/ui/separator";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

type Obra = {
  id: string;
  name: string;
  description: string;
};

type Person = {
  id: string;
  name: string;
};

const checklistItems = [
    {
        variable: "CONTROL DE PLANOS",
        criterios: [
            "El trazado y replanteo del movimiento de tierra, corresponde con lo especificado en los planos",
            "Los volúmenes de materiales retirados y/o rellenos mediante el movimiento de tierra, corresponde con los planos",
            "Las dimensiones geométricas de las excavaciones y/o terraplenes corresponden con los planos.",
            "Los taludes (pendientes) de los movimientos de tierra corresponde con lo especificado en los planos",
        ]
    },
    {
        variable: "CONTROL DE ESPECIFICACIONES",
        criterios: [
            "Los cortes y rellenos (Taludes) se realizan de acuerdo con las especificaciones técnicas de construcción.",
        ]
    },
    {
        variable: "CONTROL DE MATERIALES",
        criterios: [
            "Los materiales para relleno y compactación cumplen con las ETC.",
        ]
    },
    {
        variable: "EJECUCIÓN",
        criterios: [
            "Descapote y limpieza del terreno",
            "Colocación de puntos de referencia (ubicación y nivel)",
            "El replanteo se verifica con instrumentos de topografía o método 3:4:5",
            "El equipo utilizado para el movimiento de tierras es el adecuado",
            "El cerramiento y señalización se va disponiendo de acuerdo con el avance del movimiento de tierra.",
        ]
    }
]


export default function ChecklistMovimientoTierraPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedObra, setSelectedObra] = React.useState<Obra | null>(null);
  const checklistRef = React.useRef(null);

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
        }
    };
    fetchObrasAndPersonnel();
  }, []);

  const handleObraChange = (obraId: string) => {
    const obra = obras.find(o => o.id === obraId) || null;
    setSelectedObra(obra);
  }

  const handleExportPDF = async () => {
    const input = checklistRef.current;
    if (!input) return;

    try {
        const canvas = await html2canvas(input, {
            scale: 2,
            useCORS: true,
        });
        const imgData = canvas.toDataURL("image/png");

        const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4",
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const ratio = canvasWidth / canvasHeight;
        
        let imgWidth = pdfWidth - 20; // with margin
        let imgHeight = imgWidth / ratio;
        
        if (imgHeight > pdfHeight - 20) {
            imgHeight = pdfHeight - 20;
            imgWidth = imgHeight * ratio;
        }

        const x = (pdfWidth - imgWidth) / 2;
        const y = 10;

        pdf.addImage(imgData, "PNG", x, y, imgWidth, imgHeight);
        pdf.save("Checklist_Movimiento_Tierra.pdf");

    } catch (error) {
        console.error("Error generating PDF", error);
    }
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">
            Lista de Chequeo: Movimiento de Tierras
            </h2>
            <p className="text-muted-foreground">
            Protocolo de verificación para actividades de movimiento de tierras.
            </p>
        </div>
        <div className="flex items-center gap-2">
             <Button variant="outline" onClick={handleExportPDF}>
                <FileDown className="mr-2 h-4 w-4"/>
                Exportar como PDF
            </Button>
            <Button>
                <CheckSquare className="mr-2 h-4 w-4" />
                Guardar Protocolo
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
                    <Input id="actividad" defaultValue="Movimiento de tierra" disabled/>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="fecha">Fecha</Label>
                    <DatePicker name="fecha" />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="obra">Obra</Label>
                    <Select onValueChange={handleObraChange}>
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
                    <Input id="mandante" placeholder="Seleccione una obra para ver mandante" value={selectedObra?.description || ''} disabled />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="ciudad">Ciudad</Label>
                    <Input id="ciudad" placeholder="Ciudad de la Obra" />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="direccion">Dirección</Label>
                    <Input id="direccion" placeholder="Dirección de la Obra" />
                </div>
            </div>
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 items-end">
                 <div className="space-y-2">
                    <Label>Tipo de Supervisión</Label>
                    <RadioGroup defaultValue="continua" className="flex items-center gap-4 pt-2">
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
                    <Select name="elaborado">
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
                    <Input id="revisado" placeholder="Nombre del revisor" />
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
                        <TableHead className="w-1/3">Observaciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {checklistItems.map((group, groupIndex) => (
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
                                  <TableCell>{criterio}</TableCell>
                                  <TableCell className="text-center">
                                    <Checkbox aria-label={`Cumple: ${criterio}`} />
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Checkbox aria-label={`No Cumple: ${criterio}`} />
                                  </TableCell>
                                  <TableCell>
                                      <Input placeholder="Añadir nota..." />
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
                    <textarea className="w-full min-h-24 p-2 border rounded-md" placeholder="Añada cualquier observación general sobre el protocolo..."></textarea>
                </div>
                 <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-full border-t border-dashed mt-8"></div>
                    <Label className="text-sm">Firma Conforme Revisor</Label>
                    <p className="text-xs text-muted-foreground">(Revisada Por)</p>
                </div>
            </div>
        </CardFooter>
      </Card>
      </div>

    </div>
  );
}

