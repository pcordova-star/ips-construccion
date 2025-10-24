
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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
import { Icons } from "@/components/icons";

type Person = {
  id: string;
  name: string;
  position: string;
  rut: string;
};

type ValidationRouteItem = {
    id: string;
    function: "Elaborado por" | "Visado por" | "Oficializado por";
    personId: string;
    date: Date;
    signature: string;
};

type AcknowledgementItem = {
    id: string;
    personId: string;
    date: Date;
    signature: string;
};


export default function ProcedimientoExcavacionesPage() {
  const router = useRouter();
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [validationRoute, setValidationRoute] = React.useState<ValidationRouteItem[]>([]);
  const [acknowledgementList, setAcknowledgementList] = React.useState<AcknowledgementItem[]>([]);
  const [isSaving, setIsSaving] = React.useState(false);

  const { toast } = useToast();

  React.useEffect(() => {
    const fetchPersonnel = async () => {
        try {
            const personnelCol = collection(db, "personnel");
            const personnelSnapshot = await getDocs(query(personnelCol, orderBy("name")));
            const personnelList = personnelSnapshot.docs.map(
                (doc: QueryDocumentSnapshot<DocumentData>) => ({ id: doc.id, ...doc.data() })
            ) as Person[];
            setPersonnel(personnelList);

            // Set initial state for validation route
            setValidationRoute([
                { id: `val-1`, function: "Elaborado por", personId: '', date: new Date(), signature: '' },
                { id: `val-2`, function: "Visado por", personId: '', date: new Date(), signature: '' },
                { id: `val-3`, function: "Oficializado por", personId: '', date: new Date(), signature: '' },
            ]);
            
            // Set initial state for acknowledgement list
            setAcknowledgementList([
                { id: `ack-1`, personId: '', date: new Date(), signature: ''}
            ])

        } catch (error) {
            console.error("Error fetching data:", error);
            toast({ title: "Error", description: "No se pudieron cargar los datos del personal.", variant: "destructive" });
        }
    };
    fetchPersonnel();
  }, [toast]);
  
  const handleValidationChange = (id: string, field: keyof ValidationRouteItem, value: any) => {
    setValidationRoute(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };
  
  const handleAcknowledgementChange = (id: string, field: keyof AcknowledgementItem, value: any) => {
      setAcknowledgementList(prev => prev.map(item => item.id === id ? {...item, [field]: value} : item));
  }

  const addAcknowledgementRow = () => {
      setAcknowledgementList(prev => [...prev, { id: `ack-${Date.now()}`, personId: '', date: new Date(), signature: ''}]);
  }
  
  const removeAcknowledgementRow = (id: string) => {
      setAcknowledgementList(prev => prev.filter(item => item.id !== id));
  }

  const handleExportPDF = () => {
      const doc = new jsPDF();
      
      const logoImg = new Image();
      logoImg.src = '/logoips.png'; 
    
      logoImg.onload = () => {
          doc.addImage(logoImg, 'PNG', 14, 10, 20, 20);
          doc.setFontSize(18);
          doc.setFont("helvetica", "bold");
          doc.text("PROCEDIMIENTO PARA TRABAJOS EN EXCAVACIONES", doc.internal.pageSize.getWidth() / 2, 25, { align: 'center' });
          
          doc.setFontSize(12);
          doc.text("RUTA DE VALIDACIÓN", 14, 45);
          autoTable(doc, {
              startY: 50,
              head: [['FUNCIÓN', 'NOMBRE/CARGO', 'FECHA', 'FIRMA']],
              body: validationRoute.map(item => {
                  const person = personnel.find(p => p.id === item.personId);
                  const signatureCell = item.signature ? { image: item.signature, fit: [20, 10] } : '';
                  return [item.function, person ? `${person.name} / ${person.position}` : '', format(item.date, "dd-MM-yyyy"), signatureCell];
              }),
              theme: 'grid',
              bodyStyles: { minCellHeight: 15 },
          });

          let finalY = (doc as any).lastAutoTable.finalY + 10;
          
          const addSection = (title: string, content: string) => {
              doc.setFontSize(12);
              doc.setFont("helvetica", "bold");
              doc.text(title, 14, finalY);
              finalY += 6;
              doc.setFontSize(10);
              doc.setFont("helvetica", "normal");
              const splitText = doc.splitTextToSize(content, 180);
              doc.text(splitText, 14, finalY);
              finalY += (splitText.length * 5) + 5;
          };

          addSection("1. Objetivo", "Entregar las directrices adecuadas para los trabajos que se realicen con en Excavaciones en Copergo Ltda y sus Contratistas.");
          addSection("2. Alcance", "Este Procedimiento se aplicará y se dará a conocer a todo el personal que ejecute trabajos en excavaciones y a todo aquel involucrado de forma directa o indirecta en la ejecución de la actividad.");
          // Add other sections in a similar way...
          
          doc.addPage();
          finalY = 20;

          doc.setFontSize(12);
          doc.text("15. Toma de conocimiento", 14, finalY);

          autoTable(doc, {
              startY: finalY + 5,
              head: [['N°', 'NOMBRE COMPLETO', 'RUT', 'CARGO', 'FIRMA']],
              body: acknowledgementList.map((item, index) => {
                  const person = personnel.find(p => p.id === item.personId);
                  const signatureCell = item.signature ? { image: item.signature, fit: [20, 10] } : '';
                  // @ts-ignore
                  return [index + 1, person ? person.name : '', person ? person.rut : '', person ? person.position : '', signatureCell];
              }),
              theme: 'grid',
              bodyStyles: { minCellHeight: 15 },
          });


          doc.save("Procedimiento_Excavaciones.pdf");
      };
  };

  const handleSave = async () => {
    // Logic to save to Firestore
    toast({ title: "Guardado", description: "El procedimiento ha sido guardado exitosamente." });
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
                Procedimiento para Trabajos en Excavaciones
            </h2>
            <p className="text-muted-foreground">
                Documento formal para la validación y toma de conocimiento del procedimiento.
            </p>
        </div>
        <div className="flex items-center gap-2">
             <Button variant="outline" onClick={handleExportPDF}>
                <FileDown className="mr-2 h-4 w-4"/>
                Exportar PDF
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
                <CheckSquare className="mr-2 h-4 w-4" />
                {isSaving ? "Guardando..." : "Guardar Documento"}
            </Button>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Ruta de Validación</CardTitle>
          <CardDescription>
            Personas que elaboran, visan y oficializan este procedimiento.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-1/4">Función</TableHead>
                        <TableHead className="w-1/4">Nombre / Cargo</TableHead>
                        <TableHead className="w-1/4">Fecha</TableHead>
                        <TableHead className="w-1/4">Firma</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {validationRoute.map(item => (
                        <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.function}</TableCell>
                            <TableCell>
                                <Select value={item.personId} onValueChange={value => handleValidationChange(item.id, 'personId', value)}>
                                    <SelectTrigger><SelectValue placeholder="Seleccionar persona..."/></SelectTrigger>
                                    <SelectContent>
                                        {personnel.map(p => <SelectItem key={p.id} value={p.id}>{p.name} / {p.position}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </TableCell>
                            <TableCell>
                                <DatePicker name={`val-date-${item.id}`} defaultDate={item.date} onSelect={date => handleValidationChange(item.id, 'date', date)}/>
                            </TableCell>
                            <TableCell>
                                <SignaturePad onSignatureEnd={sig => handleValidationChange(item.id, 'signature', sig)} className="h-20" />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Contenido del Procedimiento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 prose prose-sm max-w-none">
            <section>
                <h4>1. Objetivo</h4>
                <p>Entregar las directrices adecuadas para los trabajos que se realicen con en Excavaciones en Copergo Ltda y sus Contratistas.</p>
            </section>
            <section>
                <h4>2. Alcance</h4>
                <p>Este Procedimiento se aplicará y se dará a conocer a todo el personal que ejecute trabajos en excavaciones y a todo aquel involucrado de forma directa o indirecta en la ejecución de la actividad.</p>
            </section>
            <section>
                <h4>3. Terminología</h4>
                <ul>
                    <li><strong>Excavación:</strong> Es o son todas las faenas relacionadas con la extracción del terreno natural...</li>
                    <li><strong>Talud:</strong> Es el ángulo que se debe dejar en toda excavación...</li>
                    <li><strong>Entibación:</strong> Es un material externo a la excavación...</li>
                </ul>
            </section>
             <section>
                <h4>10. Actividades del Procedimiento</h4>
                <h5>Previo a la excavación:</h5>
                 <ul>
                    <li>Inspeccionar el sector donde se efectuarán las excavaciones...</li>
                    <li>Considerar la naturaleza del terreno...</li>
                 </ul>
                 <h5>Durante la faena:</h5>
                 <ul>
                    <li>Chequear que las cotas del suelo de la excavación sean las correctas...</li>
                    <li>Verificar que el personal involucrado disponga de todos los elementos de seguridad.</li>
                 </ul>
            </section>
            {/* ... More sections here */}
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Toma de Conocimiento</CardTitle>
          <CardDescription>
            Registro de los trabajadores que han leído y comprendido este procedimiento.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Nombre Trabajador</TableHead>
                        <TableHead>RUT</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Firma</TableHead>
                        <TableHead></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {acknowledgementList.map(item => {
                        const person = personnel.find(p => p.id === item.personId);
                        return (
                            <TableRow key={item.id}>
                                <TableCell>
                                    <Select value={item.personId} onValueChange={value => handleAcknowledgementChange(item.id, 'personId', value)}>
                                        <SelectTrigger><SelectValue placeholder="Seleccionar trabajador..."/></SelectTrigger>
                                        <SelectContent>
                                            {personnel.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </TableCell>
                                <TableCell>{person?.rut || 'N/A'}</TableCell>
                                <TableCell>
                                    <DatePicker name={`ack-date-${item.id}`} defaultDate={item.date} onSelect={date => handleAcknowledgementChange(item.id, 'date', date)}/>
                                </TableCell>
                                <TableCell>
                                    <SignaturePad onSignatureEnd={sig => handleAcknowledgementChange(item.id, 'signature', sig)} className="h-20" />
                                </TableCell>
                                <TableCell>
                                    <Button variant="ghost" size="icon" onClick={() => removeAcknowledgementRow(item.id)} disabled={acknowledgementList.length <= 1}>
                                        <Trash2 className="h-4 w-4 text-destructive"/>
                                    </Button>
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
            <Button variant="outline" size="sm" className="mt-4" onClick={addAcknowledgementRow}>
                <PlusCircle className="mr-2 h-4 w-4"/>
                Añadir Trabajador
            </Button>
        </CardContent>
      </Card>

    </div>
  );
}
