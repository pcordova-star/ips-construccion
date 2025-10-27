
"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileDown, ChevronLeft, Save } from "lucide-react";
import { DatePicker } from "@/components/shared/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, getDocs, query, DocumentData, QueryDocumentSnapshot, orderBy, addDoc, serverTimestamp, where, doc, setDoc, getDoc, updateDoc } from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SignaturePad } from "@/components/shared/signature-pad";
import { Switch } from "@/components/ui/switch";
import { urlToDataURL } from "@/lib/image-utils";

// --- Number to Words in Spanish ---
function Unidades(num: number): string {
    switch(num) {
        case 1: return 'un';
        case 2: return 'dos';
        case 3: return 'tres';
        case 4: return 'cuatro';
        case 5: return 'cinco';
        case 6: return 'seis';
        case 7: return 'siete';
        case 8: return 'ocho';
        case 9: return 'nueve';
        default: return '';
    }
}

function Decenas(num: number): string {
    const decena = Math.floor(num/10);
    const unidad = num - (decena * 10);

    switch(decena) {
        case 1:
            switch(unidad) {
                case 0: return 'diez';
                case 1: return 'once';
                case 2: return 'doce';
                case 3: return 'trece';
                case 4: return 'catorce';
                case 5: return 'quince';
                default: return 'dieci' + Unidades(unidad).toLowerCase();
            }
        case 2:
            return unidad === 0 ? 'veinte' : 'veinti' + Unidades(unidad).toLowerCase();
        case 3: return 'treinta' + (unidad > 0 ? ' y ' + Unidades(unidad).toLowerCase() : '');
        case 4: return 'cuarenta' + (unidad > 0 ? ' y ' + Unidades(unidad).toLowerCase() : '');
        case 5: return 'cincuenta' + (unidad > 0 ? ' y ' + Unidades(unidad).toLowerCase() : '');
        case 6: return 'sesenta' + (unidad > 0 ? ' y ' + Unidades(unidad).toLowerCase() : '');
        case 7: return 'setenta' + (unidad > 0 ? ' y ' + Unidades(unidad).toLowerCase() : '');
        case 8: return 'ochenta' + (unidad > 0 ? ' y ' + Unidades(unidad).toLowerCase() : '');
        case 9: return 'noventa' + (unidad > 0 ? ' y ' + Unidades(unidad).toLowerCase() : '');
        case 0: return Unidades(unidad).toLowerCase();
        default: return '';
    }
}

function Centenas(num: number): string {
    const centenas = Math.floor(num / 100);
    const decenas = num - (centenas * 100);

    switch(centenas) {
        case 1: return (decenas > 0) ? 'ciento ' + Decenas(decenas) : 'cien';
        case 2: return 'doscientos ' + Decenas(decenas);
        case 3: return 'trescientos ' + Decenas(decenas);
        case 4: return 'cuatrocientos ' + Decenas(decenas);
        case 5: return 'quinientos ' + Decenas(decenas);
        case 6: return 'seiscientos ' + Decenas(decenas);
        case 7: return 'setecientos ' + Decenas(decenas);
        case 8: return 'ochocientos ' + Decenas(decenas);
        case 9: return 'novecientos ' + Decenas(decenas);
        default: return Decenas(decenas);
    }
}

function Seccion(num: number, divisor: number, singular: string, plural: string): string {
    const cientos = Math.floor(num / divisor);
    const resto = num - (cientos * divisor);
    let letras = '';

    if (cientos > 0) {
        if (cientos > 1) {
            letras = Centenas(cientos) + ' ' + plural;
        } else {
            letras = singular;
        }
    }

    if (resto > 0) {
        letras += (letras ? ' ' : '') + Miles(resto);
    }
    return letras;
}

function Miles(num: number): string {
    const divisor = 1000;
    const cientos = Math.floor(num / divisor);
    const resto = num % divisor;
    
    const strMiles = Seccion(num, divisor, 'un mil', 'mil');
    const strResto = Centenas(resto);
    
    if (strMiles === '') {
        return strResto.trim();
    }
    
    if (resto === 0) return strMiles.trim();

    return (strMiles + ' ' + strResto).trim();
}

function Millones(num: number): string {
    const divisor = 1000000;
    const cientos = Math.floor(num / divisor);
    const resto = num - (cientos * divisor);
    
    const strMillones = Seccion(num, divisor, 'un millón de', 'millones de');
    const strMiles = Miles(resto);

    if(strMillones === '') return strMiles;
    
    return (strMillones + ' ' + strMiles).trim();
}

function numeroALetras(num: number): string {
    if (num === 0) return 'cero';
    const data = {
        numero: num,
        enteros: Math.floor(num),
    };

    const result = Millones(data.enteros);
    return result.charAt(0).toUpperCase() + result.slice(1).trim();
}
// --- End of Number to Words ---

type Person = {
  id: string;
  name: string;
  rut: string;
  nacionalidad?: string;
  fechaNacimiento?: string;
  estadoCivil?: string;
  domicilio?: string;
  comuna?: string;
  email?: string;
  position?: string;
};

type ContractData = {
  personId?: string;
  cargo: string;
  lugarTrabajo: string;
  tipoContrato: string;
  duracionContrato: string;
  jornada: string;
  sueldoBase: number;
  gratificacion: string;
  colacion: number;
  movilizacion: number;
  fechaInicio?: Date;
  afp: string;
  salud: string;
  ciudadContrato: string;
  fechaContrato?: Date;
}

export default function ContratoTrabajoPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const personIdFromUrl = searchParams.get('personId');
  const [selectedPersonId, setSelectedPersonId] = React.useState<string | undefined>(personIdFromUrl || undefined);

  // Form state
  const [ciudadContrato, setCiudadContrato] = React.useState("Santiago");
  const [fechaContrato, setFechaContrato] = React.useState<Date | undefined>(new Date());
  
  const [employer, setEmployer] = React.useState({
      name: "INVERSIONES PIZARRO SOTO LIMITADA",
      rut: "77.958.172-1",
      repLegal: "Don Erick Leonardo Pizarro",
      rutRepLegal: "12.889.580-9",
      address: "Los limoneros #7480, Cerrillos, Santiago"
  });
  const [workerSignature, setWorkerSignature] = React.useState("");


  // Employee data
  const [employee, setEmployee] = React.useState<Partial<Person>>({});

  // Contract details
  const [cargo, setCargo] = React.useState("");
  const [lugarTrabajo, setLugarTrabajo] = React.useState("Los limoneros #7480 Cerrillos");
  const [tipoContrato, setTipoContrato] = React.useState("Plazo Fijo");
  const [duracionContrato, setDuracionContrato] = React.useState("30 días");
  const [jornada, setJornada] = React.useState("Lunes a jueves de 08:00 a 18:00 Horas y con 1 hora de colación.\nViernes 08:00 a 17:00 Horas y con 1 hora de colación");
  const [sueldoBase, setSueldoBase] = React.useState(0);
  const [gratificacion, setGratificacion] = React.useState("25% (veinticinco por ciento) del total de las remuneraciones mensuales que éste hubiere percibido en el año, con tope de 4,75 Ingresos Mínimos Mensuales");
  const [colacion, setColacion] = React.useState(0);
  const [movilizacion, setMovilizacion] = React.useState(0);
  const [fechaInicio, setFechaInicio] = React.useState<Date | undefined>(new Date());
  const [afp, setAfp] = React.useState("");
  const [salud, setSalud] = React.useState("");

  const [savedContractId, setSavedContractId] = React.useState<string | null>(null);

  const { toast } = useToast();

    const renderDoc = (
        doc: jsPDF, 
        employerSignatureDataUrl: string, 
        workerSignatureDataUrl: string,
        data: {
            ciudadContrato: string;
            fechaContrato: Date;
            employer: any;
            employee: Partial<Person>;
            cargo: string;
            lugarTrabajo: string;
            tipoContrato: string;
            duracionContrato: string;
            sueldoBase: number;
            colacion: number;
            movilizacion: number;
            gratificacion: string;
            jornada: string;
            fechaInicio: Date;
            salud: string;
            afp: string;
        }
    ) => {
        const {
            ciudadContrato, fechaContrato, employer, employee, cargo, lugarTrabajo, tipoContrato, duracionContrato, sueldoBase, colacion, movilizacion, gratificacion, jornada, fechaInicio, salud, afp
        } = data;

        const margin = 15;
        const maxLineWidth = doc.internal.pageSize.getWidth() - margin * 2;
        let y = 20;

        const checkPageBreak = (neededHeight: number) => {
            if (y + neededHeight > doc.internal.pageSize.getHeight() - margin) {
                doc.addPage();
                y = margin;
            }
        };

        doc.setFont("times", "bold");
        doc.setFontSize(12);
        checkPageBreak(10);
        doc.text("CONTRATO DE TRABAJO", doc.internal.pageSize.getWidth() / 2, y, { align: "center" });
        y += 10;

        doc.setFont("times", "normal");
        doc.setFontSize(10);
        
        const firstClauseText = `En ${ciudadContrato}, a ${format(fechaContrato, "d 'de' MMMM 'del' yyyy", { locale: es })}, ${employer.repLegal}, Rut ${employer.rutRepLegal}, en representación de la Empresa ${employer.name}, Rut ${employer.rut}, con domicilio en ${employer.address}, en adelante Empleador y por la otra Don(a) ${employee.name}, Rut ${employee.rut}, de Nacionalidad ${employee.nacionalidad}; Estado ${employee.estadoCivil}; nacido(a) el ${employee.fechaNacimiento} y domiciliado en ${employee.domicilio}, comuna de ${employee.comuna}, Santiago, En adelante el trabajador, se ha convenido el siguiente contrato:`;
        const introLines = doc.splitTextToSize(firstClauseText, maxLineWidth);
        checkPageBreak(introLines.length * 5 + 5);
        doc.text(introLines, margin, y);
        y += introLines.length * 5 + 5;


        const sueldoBaseWords = numeroALetras(sueldoBase);
        const colacionWords = numeroALetras(colacion);
        const movilizacionWords = numeroALetras(movilizacion);

        const clauses = [
            { title: "PRIMERO:", content: `El trabajador se compromete y obliga a ejecutar, en el ${cargo}, ubicado en ${lugarTrabajo}, pudiendo ser trasladado a otra instalación u obra o faena de la empresa, en labores similares dentro de la ciudad, por causa justificada, sin que ello importe menoscabo para el trabajador.\nEl presente contrato será a ${tipoContrato} con una duración de ${duracionContrato}.` },
            { title: "SEGUNDO:", content: `Por las labores indicadas en la cláusula anterior, el trabajador percibe una renta de acuerdo con lo siguiente.\nSueldo Base: $${sueldoBase.toLocaleString('es-CL')} mensual (${sueldoBaseWords} pesos).\nAdicionalmente, se pagará un bono de colación de $${colacion.toLocaleString('es-CL')} (${colacionWords} pesos) y un bono de movilización de $${movilizacion.toLocaleString('es-CL')} (${movilizacionWords} pesos).\nAdemás, la Empresa se obliga a pagar al empleado una gratificación anual equivalente al ${gratificacion}.\nDe las remuneraciones en dinero efectivo anteriormente mencionadas le serán canceladas al trabajador en el lugar de trabajo, entre los cinco días del mes siguiente vencido, y de cuyo monto se harán los descuentos legales vigentes.\nLa remuneración en dinero será reajustada en la forma y condiciones que determinen las leyes vigentes.` },
            { title: "TERCERO:", content: `La jornada ordinaria de trabajo será de 44 Horas semanales las cuales serán distribuidas en el siguiente turno:\n- ${jornada}` },
            { title: "CUARTO:", content: "Se conviene que el trabajador, accede a trabajar horas extraordinarias las que serán pagadas en el exceso de la jornada ordinaria semanal en conformidad a la ley.\nLas horas extraordinarias aquí aludidas previamente deben estar autorizadas por el empleador.\nLa falta de esta autorización se entenderá por no autorizadas y por ende no serán canceladas.\nEl trabajador, se compromete a comunicar por escrito al empleador todo cambio o rectificación de régimen de pensiones o salud que le corresponda y ello en la debida oportunidad. En todo caso, se deja constancia que no es responsabilidad del empleador las consecuencias de eventuales datos erróneos dados para efectos por parte del trabajador." },
            { title: "QUINTO:", content: `Se deja constancia que el trabajador individualizado precedentemente, ingreso a prestar servicios a contar del día ${format(fechaInicio, "d 'de' MMMM 'del' yyyy", { locale: es })}.` },
            { title: "SEXTO:", content: "Desde ya las partes vienen a elevar a la categoría de incumplimiento grave de las obligaciones que impone el contrato, y que, por ende, darán derecho al empleador a poner término al contrato de trabajo en forma inmediata y sin derecho a indemnización alguna, por las siguientes circunstancias.\na.- Ingerir o consumir cualquier tipo de bebidas alcohólicas y cualquier sustancia cuya circulación se encuentre prohibida por la ley, que tenga la virtud de producir alucinaciones o la obnubilación de los sentidos, en el lugar de trabajo y dentro de la jornada de trabajo.\nb.- El retraso reiterado en el ingreso a la jornada diaria de trabajo, entendiendo por atraso reiterado más de 4 retrasos en el mes, o un total de dos horas en una semana.\nc.- El retiro anticipado de la jornada de trabajo, sin autorización previa y por escrito del empleador, entendiendo, las partes, que la expiración de la jornada diaria de trabajo se produce en el mismo lugar en el cual desempeñan las funciones para las cuales fue contratado.\nd.-Cualquier tipo de agresión física o verbal hacia otros trabajadores o a sus jefes directos o indirectos." },
            { title: "SEPTIMO:", content: "Clausula de vigencia; la obligación de prestar servicios emanadas del siguiente contrato solo podrá cumplirse una vez que el trabajador haya obtenido la visación de residencia correspondiente en Chile o el permiso especial de trabajo para extranjeros con visa en trámite." },
            { title: "OCTAVO:", content: "Clausula de régimen previsional; se deja constancia que el trabajador cotizará en el régimen previsional chileno, comprometiéndose el empleador a efectuar las retenciones y entregarlas a las instituciones correspondientes." },
            { title: "NOVENO:", content: `El presente contrato de trabajo se suscribe en tres ejemplares, quedando uno en poder del empleador y uno en poder del trabajador dejando testimonio el trabajador que lo leído y entendiendo que recibe en este acto un ejemplar del mismo tenor, debidamente firmado por el empleador.\nEl trabajador informo a ${salud} y ${afp} como sus organismos previsionales.` }
        ];
        
        for (const clause of clauses) {
            checkPageBreak(20); // Minimum space for a clause
            doc.setFont("times", "bold");
            const titleLines = doc.splitTextToSize(clause.title, maxLineWidth);
            doc.text(titleLines, margin, y);
            y += titleLines.length * 5 + 2;

            checkPageBreak(10);
            doc.setFont("times", "normal");
            const contentLines = doc.splitTextToSize(clause.content, maxLineWidth - 5);
            doc.text(contentLines, margin + 5, y);
            y += contentLines.length * 5 + 8;
        }

        checkPageBreak(60); // Space for signatures

        doc.addImage(employerSignatureDataUrl, 'JPEG', 30, y, 65, 25);
        doc.line(30, y + 25, 95, y + 25);
        doc.text(employer.name, 62.5, y + 30, { align: 'center' });
        doc.text(`Rut: ${employer.rut}`, 62.5, y + 35, { align: 'center' });

        doc.addImage(workerSignatureDataUrl, 'JPEG', 115, y, 65, 25);
        doc.line(115, y + 25, 180, y + 25);
        doc.text(employee.name || '', 147.5, y + 30, { align: 'center' });
        doc.text(`Rut: ${employee.rut || ''}`, 147.5, y + 35, { align: 'center' });
    };

  React.useEffect(() => {
    const fetchPersonnelAndPreload = async () => {
        try {
            const personnelCol = collection(db, "personnel");
            const personnelSnapshot = await getDocs(query(personnelCol, orderBy("name")));
            const personnelList = personnelSnapshot.docs.map(
                (doc: QueryDocumentSnapshot<DocumentData>) => ({ id: doc.id, ...doc.data() })
            ) as Person[];
            setPersonnel(personnelList);

            if (personIdFromUrl) {
                const personDoc = await getDoc(doc(db, "personnel", personIdFromUrl));
                if (personDoc.exists()) {
                    handleSelectPerson(personIdFromUrl, personDoc.data() as Person);
                }
            }

        } catch (error) {
            console.error("Error fetching personnel:", error);
            toast({ title: "Error", description: "No se pudieron cargar los datos del personal.", variant: "destructive" });
        }
    };
    fetchPersonnelAndPreload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personIdFromUrl, toast]);
  
  const handleSelectPerson = (id: string | undefined, personData?: Person) => {
    setSelectedPersonId(id);
    let personToSet = personData;
    if (id && id !== "new" && !personData) {
        personToSet = personnel.find(p => p.id === id);
    }
    
    if(personToSet) {
        setEmployee({
            name: personToSet.name,
            rut: personToSet.rut,
            nacionalidad: personToSet.nacionalidad || '',
            fechaNacimiento: personToSet.fechaNacimiento || '',
            estadoCivil: personToSet.estadoCivil || '',
            domicilio: personToSet.domicilio || '',
            comuna: personToSet.comuna || '',
            email: personToSet.email || ''
        });
        setCargo(personToSet.position || '');
    } else {
        setEmployee({});
    }
    setSavedContractId(null);
  };

  const handleSaveContract = async () => {
    if (!employee.name || !employee.rut || !cargo) {
        toast({ title: "Datos incompletos", description: "El nombre, RUT del trabajador y el cargo son obligatorios.", variant: "destructive" });
        return;
    }

    let personId = selectedPersonId;

    try {
        if (!personId || personId === 'new') {
            const q = query(collection(db, "personnel"), where("rut", "==", employee.rut));
            const existing = await getDocs(q);
            if (!existing.empty) {
                toast({ title: "Error", description: `El RUT ${employee.rut} ya está registrado.`, variant: "destructive"});
                return;
            }
            
            const newPersonRef = doc(collection(db, "personnel"));
            await setDoc(newPersonRef, {
                ...employee,
                position: cargo,
                status: 'Activo',
                createdAt: serverTimestamp()
            });
            personId = newPersonRef.id;
            setSelectedPersonId(personId);
            toast({ title: "Trabajador Creado", description: `${employee.name} ha sido añadido a la lista de personal.`});
        } else {
            const personRef = doc(db, "personnel", personId);
            await updateDoc(personRef, {
                ...employee,
                position: cargo,
            });
            toast({ title: "Trabajador Actualizado", description: `Los datos de ${employee.name} han sido actualizados.` });
        }


        const contractData: ContractData = {
            personId,
            cargo, lugarTrabajo, tipoContrato, duracionContrato, jornada, sueldoBase, gratificacion, colacion, movilizacion,
            fechaInicio, afp, salud, ciudadContrato, fechaContrato
        };
        
        const newContractRef = doc(collection(db, "contracts"));
        await setDoc(newContractRef, {
            ...contractData,
            createdAt: serverTimestamp()
        });
        
        setSavedContractId(newContractRef.id);
        toast({ title: "Contrato Guardado", description: "Los datos del contrato han sido guardados. Ahora puedes generar el PDF."});

    } catch (error) {
        console.error("Error saving contract/person", error);
        toast({ title: "Error", description: "No se pudo guardar la información.", variant: "destructive"});
    }
  };
  
  const handleGeneratePDF = async () => {
    if (!savedContractId) {
        toast({ title: "Contrato no guardado", description: "Primero debes guardar los datos del contrato.", variant: "destructive" });
        return;
    }
    if (!employee.name || !fechaContrato || !fechaInicio || !workerSignature) {
        toast({ title: "Datos incompletos", description: "Faltan datos del trabajador, fechas o la firma del trabajador.", variant: "destructive" });
        return;
    }

    try {
        // Correctly get the absolute URL for the employer's signature
        const employerSignatureStaticUrl = new URL('/firma-erick-pizarro.png', window.location.origin).href;

        // Use Promise.all to ensure both images are processed before rendering
        const [employerSignatureDataUrl, workerSignatureDataUrl] = await Promise.all([
            urlToDataURL(employerSignatureStaticUrl, 'jpeg'),
            urlToDataURL(workerSignature, 'jpeg')
        ]);
        
        const doc = new jsPDF();
        
        renderDoc(doc, employerSignatureDataUrl, workerSignatureDataUrl, {
            ciudadContrato, fechaContrato, employer, employee, cargo, lugarTrabajo, tipoContrato, duracionContrato, sueldoBase, colacion, movilizacion, gratificacion, jornada, fechaInicio, salud, afp
        });
        
        const pdfOutput = doc.output('datauristring');
        const pdfName = `Contrato_${employee.name?.replace(/ /g, '_')}_${employee.rut}.pdf`;
        
        const storageRef = ref(storage, `legalDocuments/${pdfName}`);
        await uploadString(storageRef, pdfOutput, 'data_url');
        const downloadURL = await getDownloadURL(storageRef);
        
        await addDoc(collection(db, "legalDocuments"), {
            fileName: pdfName,
            fileUrl: downloadURL,
            personId: selectedPersonId,
            documentType: "Contrato de Trabajo",
            createdAt: serverTimestamp(),
        });
        
        toast({ title: "Contrato Guardado en la Nube", description: "El contrato se ha guardado en el repositorio de documentos legales."});
        doc.save(pdfName);

    } catch (error) {
        console.error("Error processing PDF:", error);
        toast({title: "Error", description: "No se pudieron cargar las imágenes o guardar el PDF.", variant: "destructive"});
    }
  };


  const formatRut = (rut: string): string => {
    if (!rut) return "";
    let value = rut.replace(/[^0-9kK]/g, "").toUpperCase();
    if (!value) return "";

    let body = value.slice(0, -1);
    let dv = value.slice(-1);

    if (body) {
        body = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    return body ? `${body}-${dv}` : value;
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
                Generador de Contrato de Trabajo
            </h2>
            <p className="text-muted-foreground">
                Crea o selecciona un trabajador y completa los datos para generar el contrato.
            </p>
        </div>
        <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={handleSaveContract}>
                <Save className="mr-2 h-4 w-4"/>
                Guardar Contrato
            </Button>
            <Button onClick={handleGeneratePDF} disabled={!savedContractId}>
                <FileDown className="mr-2 h-4 w-4"/>
                Generar PDF
            </Button>
        </div>
      </div>
      
      <ScrollArea className="h-[calc(100vh-15rem)]">
      <div className="space-y-4 pr-4">
      <Card>
        <CardHeader>
          <CardTitle>Datos del Trabajador</CardTitle>
          <CardDescription>Selecciona un trabajador existente para autocompletar o ingresa los datos de uno nuevo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="person-select">Seleccionar Trabajador (Opcional)</Label>
                <Select onValueChange={(id) => handleSelectPerson(id)} value={selectedPersonId}>
                    <SelectTrigger><SelectValue placeholder="Busca un trabajador o crea uno nuevo..." /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="new">Crear Nuevo Trabajador</SelectItem>
                        {personnel.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-2"><Label>Nombre</Label><Input value={employee.name || ''} onChange={e => setEmployee(p => ({...p, name: e.target.value}))} required/></div>
                <div className="space-y-2"><Label>RUT</Label><Input value={employee.rut || ''} onChange={e => setEmployee(p => ({...p, rut: formatRut(e.target.value)}))} required/></div>
                <div className="space-y-2"><Label>Nacionalidad</Label><Input value={employee.nacionalidad || ''} onChange={e => setEmployee(p => ({...p, nacionalidad: e.target.value}))}/></div>
                <div className="space-y-2"><Label>Fecha de Nacimiento</Label><Input value={employee.fechaNacimiento || ''} onChange={e => setEmployee(p => ({...p, fechaNacimiento: e.target.value}))}/></div>
                <div className="space-y-2"><Label>Estado Civil</Label><Input value={employee.estadoCivil || ''} onChange={e => setEmployee(p => ({...p, estadoCivil: e.target.value}))}/></div>
                <div className="space-y-2"><Label>Email</Label><Input value={employee.email || ''} type="email" onChange={e => setEmployee(p => ({...p, email: e.target.value}))}/></div>
                <div className="space-y-2 col-span-1 lg:col-span-2"><Label>Domicilio</Label><Input value={employee.domicilio || ''} onChange={e => setEmployee(p => ({...p, domicilio: e.target.value}))}/></div>
                <div className="space-y-2"><Label>Comuna</Label><Input value={employee.comuna || ''} onChange={e => setEmployee(p => ({...p, comuna: e.target.value}))}/></div>
            </div>
        </CardContent>
      </Card>
      
       <Card>
        <CardHeader>
          <CardTitle>Condiciones del Contrato</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Ciudad de firma del contrato</Label><Input value={ciudadContrato} onChange={e => setCiudadContrato(e.target.value)}/></div>
                <div className="space-y-2"><Label>Fecha de firma</Label><DatePicker name="fechaContrato" defaultDate={fechaContrato} onSelect={setFechaContrato}/></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Cargo / Función</Label><Input value={cargo} onChange={e => setCargo(e.target.value)} required/></div>
                <div className="space-y-2"><Label>Lugar de Prestación de Servicios</Label><Input value={lugarTrabajo} onChange={e => setLugarTrabajo(e.target.value)}/></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Tipo de Contrato</Label>
                    <Select value={tipoContrato} onValueChange={setTipoContrato}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="Plazo Fijo">Plazo Fijo</SelectItem>
                            <SelectItem value="Indefinido">Indefinido</SelectItem>
                            <SelectItem value="Por Obra o Faena">Por Obra o Faena</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                 <div className="space-y-2">
                    <Label>Duración del Contrato</Label>
                    <Input value={duracionContrato} onChange={e => setDuracionContrato(e.target.value)} placeholder="Ej: 30 días, Indefinida..."/>
                </div>
            </div>
             <div className="space-y-2"><Label>Jornada de Trabajo</Label><Textarea value={jornada} onChange={e => setJornada(e.target.value)} rows={4}/></div>
             <div className="space-y-2"><Label>Fecha Inicio de Servicios</Label><DatePicker name="fechaInicio" defaultDate={fechaInicio} onSelect={setFechaInicio}/></div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t">
                <div className="space-y-2">
                    <Label>Firma del Representante Legal (Empleador)</Label>
                    <div className="border rounded-lg flex items-center justify-center h-24 bg-muted/50">
                        <img src="/firma-erick-pizarro.png" alt="Firma Erick Pizarro" className="h-20" />
                    </div>
                    <p className="text-xs text-muted-foreground text-center">Firma de: Erick Leonardo Pizarro</p>
                </div>
                <div className="space-y-2">
                    <Label>Firma del Trabajador</Label>
                    <SignaturePad onSignatureEnd={setWorkerSignature} />
                    <p className="text-xs text-muted-foreground text-center">Firma de: {employee.name || 'Trabajador'}</p>
                </div>
            </div>

        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Remuneración y Previsión</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2"><Label>Sueldo Base Mensual</Label><Input type="number" value={sueldoBase} onChange={e => setSueldoBase(Number(e.target.value))}/></div>
                <div className="space-y-2"><Label>Bono de Colación</Label><Input type="number" value={colacion} onChange={e => setColacion(Number(e.target.value))}/></div>
                <div className="space-y-2"><Label>Bono de Movilización</Label><Input type="number" value={movilizacion} onChange={e => setMovilizacion(Number(e.target.value))}/></div>
            </div>
            <div className="space-y-2"><Label>Cláusula de Gratificación</Label><Input value={gratificacion} onChange={e => setGratificacion(e.target.value)}/></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Institución de Salud</Label><Input value={salud} onChange={e => setSalud(e.target.value)} placeholder="Ej: Fonasa"/></div>
                <div className="space-y-2"><Label>Institución Previsional (AFP)</Label><Input value={afp} onChange={e => setAfp(e.target.value)} placeholder="Ej: AFP Modelo"/></div>
            </div>
        </CardContent>
      </Card>
      </div>
      </ScrollArea>
    </div>
  );
}
