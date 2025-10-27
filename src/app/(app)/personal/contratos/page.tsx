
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
import { collection, getDocs, query, DocumentData, QueryDocumentSnapshot, orderBy, addDoc, serverTimestamp, where, doc, setDoc } from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ScrollArea } from "@/components/ui/scroll-area";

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
    const resto = num - (cientos * divisor);
    
    let strMiles = '';
    if (cientos > 0) {
        strMiles = (cientos === 1 ? 'un' : Centenas(cientos)) + ' mil';
    }
    
    const strResto = Centenas(resto);

    if (resto > 0) {
      return (strMiles ? strMiles + ' ' : '') + strResto;
    }
    return strMiles;
}

function Millones(num: number): string {
    const divisor = 1000000;
    const cientos = Math.floor(num / divisor);
    const resto = num - (cientos * divisor);
    
    const strMillones = Seccion(num, divisor, 'un millón de', 'millones de');
    const strMiles = Miles(resto);

    if(strMillones === '') return strMiles;
    
    return strMillones + ' ' + strMiles;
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
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedPersonId, setSelectedPersonId] = React.useState<string | undefined>();

  // Form state
  const [ciudadContrato, setCiudadContrato] = React.useState("Santiago");
  const [fechaContrato, setFechaContrato] = React.useState<Date | undefined>(new Date());
  
  const [employer, setEmployer] = React.useState({
      name: "INVERSIONES PIZARRO SOTO LIMITADA",
      rut: "77.958.172-1",
      repLegal: "PAULO ANDRÉS PIZARRO SOTO",
      rutRepLegal: "13.978.895-3",
      address: "AVENIDA EL PARQUE N° 1240, CERRILLOS, SANTIAGO"
  });

  // Employee data
  const [employee, setEmployee] = React.useState<Partial<Person>>({});

  // Contract details
  const [cargo, setCargo] = React.useState("");
  const [lugarTrabajo, setLugarTrabajo] = React.useState("");
  const [jornada, setJornada] = React.useState("Lunes a Jueves de 08:00 a 18:00 hrs y Viernes de 08:00 a 17:00 hrs, ambas jornadas con 60 minutos de colación.");
  const [sueldoBase, setSueldoBase] = React.useState(0);
  const [gratificacion, setGratificacion] = React.useState("25% del sueldo base con tope legal de 4.75 IMM.");
  const [colacion, setColacion] = React.useState(0);
  const [movilizacion, setMovilizacion] = React.useState(0);
  const [fechaInicio, setFechaInicio] = React.useState<Date | undefined>(new Date());
  const [afp, setAfp] = React.useState("");
  const [salud, setSalud] = React.useState("");

  const [savedContractId, setSavedContractId] = React.useState<string | null>(null);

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
        } catch (error) {
            console.error("Error fetching personnel:", error);
            toast({ title: "Error", description: "No se pudieron cargar los datos del personal.", variant: "destructive" });
        }
    };
    fetchPersonnel();
  }, [toast]);
  
  const handleSelectPerson = (id: string | undefined) => {
    setSelectedPersonId(id);
    if (id) {
        const person = personnel.find(p => p.id === id);
        if (person) {
            setEmployee({
                name: person.name,
                rut: person.rut,
                nacionalidad: person.nacionalidad || '',
                fechaNacimiento: person.fechaNacimiento || '',
                estadoCivil: person.estadoCivil || '',
                domicilio: person.domicilio || '',
                comuna: person.comuna || '',
                email: person.email || ''
            });
            setCargo(person.position || '');
        }
    } else {
        setEmployee({});
    }
    setSavedContractId(null); // Reset saved state when person changes
  };

  const handleSaveContract = async () => {
    if (!employee.name || !employee.rut || !cargo) {
        toast({ title: "Datos incompletos", description: "El nombre, RUT del trabajador y el cargo son obligatorios.", variant: "destructive" });
        return;
    }

    let personId = selectedPersonId;

    try {
        // If it's a new worker, create them first
        if (!personId) {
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
            setSelectedPersonId(personId); // Update state for future actions
            toast({ title: "Trabajador Creado", description: `${employee.name} ha sido añadido a la lista de personal.`});
        }

        const contractData: ContractData = {
            personId,
            cargo, lugarTrabajo, jornada, sueldoBase, gratificacion, colacion, movilizacion,
            fechaInicio, afp, salud, ciudadContrato, fechaContrato
        };
        
        // For simplicity, we create a new contract document each time.
        // A more complex system might version contracts.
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
    if (!employee.name || !fechaContrato || !fechaInicio) {
        toast({ title: "Datos incompletos", description: "Faltan datos del trabajador o fechas.", variant: "destructive" });
        return;
    }

    const doc = new jsPDF('p', 'mm', 'a4');
    doc.setFontSize(10);
    doc.setFont("times", "normal");
    
    let y = 20;

    // Title
    doc.setFont("times", "bold");
    doc.text("CONTRATO DE TRABAJO", doc.internal.pageSize.getWidth() / 2, y, { align: "center" });
    y += 10;
    
    doc.setFont("times", "normal");
    
    const addClause = (title: string, text: string) => {
        if(y > 250) { doc.addPage(); y = 20; }
        doc.setFont("times", "bold");
        doc.text(`${title.toUpperCase()}:`, 15, y);
        const splitText = doc.splitTextToSize(text, 175);
        doc.setFont("times", "normal");
        doc.text(splitText, 15, y + 5);
        y += (splitText.length * 5) + 8;
    };

    const firstClauseText = `En ${ciudadContrato}, a ${format(fechaContrato, "d 'de' MMMM 'del' yyyy", { locale: es })}, entre ${employer.name}, RUT ${employer.rut}, representada legalmente por ${employer.repLegal}, RUT ${employer.rutRepLegal}, ambos domiciliados en ${employer.address}, en adelante "el empleador"; y Don(a) ${employee.name}, de nacionalidad ${employee.nacionalidad}, nacido(a) el ${employee.fechaNacimiento}, estado civil ${employee.estadoCivil}, cédula de identidad N° ${employee.rut}, domiciliado en ${employee.domicilio}, comuna de ${employee.comuna}, correo electrónico ${employee.email}, en adelante "el trabajador", se ha convenido el siguiente contrato de trabajo.`;
    const splitFirst = doc.splitTextToSize(firstClauseText, 180);
    doc.text(splitFirst, 15, y, { align: 'justify' });
    y += (splitFirst.length * 5) + 8;


    addClause("PRIMERO", `El trabajador se compromete a ejecutar la labor o servicio de ${cargo}, y las funciones que sean anexas o propias de dicha labor.`);
    addClause("SEGUNDO", `Los servicios se prestarán en ${lugarTrabajo}. Sin perjuicio de lo anterior, el trabajador podrá ser destinado a otra faena u obra que se adjudique la empresa, siempre que esta se encuentre dentro de la misma ciudad.`);
    addClause("TERCERO", `La jornada de trabajo será de ${jornada}.`);
    
    const sueldoBaseWords = numeroALetras(sueldoBase);
    const colacionWords = numeroALetras(colacion);
    const movilizacionWords = numeroALetras(movilizacion);
    
    const fourthClauseText = `El empleador se compromete a remunerar los servicios del trabajador con un sueldo base mensual de $${sueldoBase.toLocaleString('es-CL')} (${sueldoBaseWords} pesos), más una gratificación de ${gratificacion}. Adicionalmente, se pagará un bono de colación de $${colacion.toLocaleString('es-CL')} (${colacionWords} pesos) y un bono de movilización de $${movilizacion.toLocaleString('es-CL')} (${movilizacionWords} pesos). La remuneración será pagada por mensualmente, el último día hábil de cada mes.`;
    addClause("CUARTO", fourthClauseText);

    addClause("QUINTO", `Se deja constancia que el trabajador individualizado precedentemente, ingreso a prestar servicios a contar del día ${format(fechaInicio, "d 'de' MMMM 'del' yyyy", { locale: es })}.`);
    addClause("SEXTO", "Desde ya las partes vienen a elevar a la categoría de incumplimiento grave de las obligaciones que impone el contrato, y que, por ende, darán derecho al empleador a poner término al contrato de trabajo en forma inmediata y sin derecho a indemnización alguna, por las siguientes circunstancias:\na.- Ingerir o consumir cualquier tipo de bebidas alcohólicas...\nb.- El retraso reiterado en el ingreso...\nc.- El retiro anticipado de la jornada...\nd.-Cualquier tipo de agresión física o verbal...");
    addClause("SÉPTIMO", "Cláusula de vigencia: la obligación de prestar servicios emanadas del siguiente contrato solo podrá cumplirse una vez que el trabajador haya obtenido la visación de residencia correspondiente en Chile o el permiso especial de trabajo para extranjeros con visa en trámite.");
    addClause("OCTAVO", `Cláusula de régimen previsional: se deja constancia que el trabajador cotizará en el régimen previsional chileno. El trabajador informa a ${salud} y ${afp} como sus organismos previsionales.`);
    addClause("NOVENO", "El presente contrato de trabajo se suscribe en tres ejemplares, quedando uno en poder del empleador y uno en poder del trabajador...");

    y += 15;
    if(y > 200) { doc.addPage(); y = 20; }
    
    doc.setFont("times", "bold");
    doc.setFontSize(8);
    const signatureText = `Firmado Digitalmente el ${format(fechaInicio, "dd/MM/yyyy")}`;

    // Employee Signature
    doc.text(signatureText, 52.5, y + 35, { align: 'center' });
    doc.line(15, y + 40, 90, y + 40);
    doc.setFontSize(10);
    doc.text(employee.name || '', 52.5, y + 45, { align: 'center'});
    doc.text(`RUT: ${employee.rut || ''}`, 52.5, y + 50, { align: 'center'});
    doc.text("EL TRABAJADOR", 52.5, y + 55, { align: 'center'});

    // Employer Signature
    doc.setFontSize(8);
    doc.text(signatureText, 152.5, y + 35, { align: 'center' });
    doc.line(115, y + 40, 190, y + 40);
    doc.setFontSize(10);
    doc.text(employer.name, 152.5, y + 45, { align: 'center'});
    doc.text(`RUT: ${employer.rut}`, 152.5, y + 50, { align: 'center'});
    doc.text("EL EMPLEADOR", 152.5, y + 55, { align: 'center'});

    const pdfOutput = doc.output('datauristring');
    const pdfName = `Contrato_${employee.name?.replace(/ /g, '_')}_${employee.rut}.pdf`;
    
    // Save to storage
    const storageRef = ref(storage, `legalDocuments/${pdfName}`);
    try {
        await uploadString(storageRef, pdfOutput, 'data_url');
        const downloadURL = await getDownloadURL(storageRef);
        await addDoc(collection(db, "legalDocuments"), {
            fileName: pdfName,
            fileUrl: downloadURL,
            personId: selectedPersonId,
            documentType: "Contrato de Trabajo",
            createdAt: serverTimestamp(),
        });
        toast({ title: "Contrato Guardado", description: "El contrato se ha guardado en el repositorio de documentos legales."});
    } catch (error) {
        console.error("Error saving contract PDF:", error);
        toast({ title: "Error al Guardar PDF", description: "No se pudo guardar el PDF en la nube, pero se descargará localmente.", variant: "destructive"});
    }

    doc.save(pdfName);
  };

  const formatRut = (rut: string): string => {
    if (!rut) return "";
    let value = rut.replace(/[^\dkK]/g, "").toUpperCase();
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
                <Select onValueChange={handleSelectPerson} value={selectedPersonId}>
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
             <div className="space-y-2"><Label>Jornada de Trabajo</Label><Textarea value={jornada} onChange={e => setJornada(e.target.value)}/></div>
             <div className="space-y-2"><Label>Fecha Inicio de Servicios</Label><DatePicker name="fechaInicio" defaultDate={fechaInicio} onSelect={setFechaInicio}/></div>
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
