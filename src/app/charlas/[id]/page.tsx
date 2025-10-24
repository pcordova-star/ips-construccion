
"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { doc, getDoc, collection, addDoc, serverTimestamp, query, orderBy, getDocs, updateDoc } from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, Loader2, Send, Info, Video, User, PenSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Timestamp, DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { SignaturePad } from "@/components/shared/signature-pad";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Table, TableBody, TableCell, TableHeader, TableRow, TableHead } from "@/components/ui/table";
import { motion } from "framer-motion";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Icons } from "@/components/icons";


type Training = {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  createdAt: Timestamp;
};

type Person = {
  id: string;
  name: string;
};

type Acknowledgement = {
    id: string;
    personId: string;
    personName: string;
    signature: string;
    acknowledgedAt: Timestamp;
    pdfUrl?: string;
};

export default function TrainingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const trainingId = params.id as string;
  
  const [training, setTraining] = React.useState<Training | null>(null);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [acknowledgements, setAcknowledgements] = React.useState<Acknowledgement[]>([]);

  const [selectedPersonId, setSelectedPersonId] = React.useState<string | undefined>();
  const [signature, setSignature] = React.useState<string>("");
  
  const [loading, setLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    if (!trainingId) {
        setError("No se proporcionó un ID de capacitación.");
        setLoading(false);
        return;
    }

    const fetchTrainingData = async () => {
        setLoading(true);
        try {
            const trainingRef = doc(db, "trainings", trainingId);
            const trainingSnap = await getDoc(trainingRef);
            if (!trainingSnap.exists()) {
                setError("No se encontró la capacitación.");
                return;
            }
            setTraining({ id: trainingSnap.id, ...trainingSnap.data() } as Training);
            
            const personnelQuery = query(collection(db, "personnel"), orderBy("name"));
            const personnelSnap = await getDocs(personnelQuery);
            const personnelList = personnelSnap.docs.map(
                (d: QueryDocumentSnapshot<DocumentData>) => ({ id: d.id, ...d.data() })
            ) as Person[];
            setPersonnel(personnelList);
            
            const ackQuery = query(collection(db, "trainings", trainingId, "acknowledgements"), orderBy("acknowledgedAt", "desc"));
            const ackSnap = await getDocs(ackQuery);
            const ackList = ackSnap.docs.map(d => ({id: d.id, ...d.data()}) as Acknowledgement);
            setAcknowledgements(ackList);

        } catch (err) {
            console.error(err);
            setError("Error al cargar la capacitación.");
        } finally {
            setLoading(false);
        }
    };
    fetchTrainingData();
  }, [trainingId]);
  
  const generateAndUploadPDF = async (trainingData: Training, person: Person, signatureDataUrl: string, acknowledgementId: string): Promise<string> => {
      const doc = new jsPDF();
      const logoImg = new Image();
      logoImg.src = '/logoips.png';
      
      const addContent = () => {
          doc.addImage(logoImg, 'PNG', 14, 15, 25, 25);
          doc.setFontSize(22);
          doc.setFont("helvetica", "bold");
          doc.text("Certificado de Toma de Conocimiento", doc.internal.pageSize.getWidth() / 2, 30, { align: 'center' });
          
          doc.setFontSize(12);
          doc.setFont("helvetica", "normal");
          const declarationText = `Por medio del presente, yo, ${person.name}, certifico que he recibido y comprendido la capacitación sobre "${trainingData.title}", impartida en la fecha que se indica a continuación.`;
          const splitText = doc.splitTextToSize(declarationText, 180);
          doc.text(splitText, 14, 60);

          autoTable(doc, {
              startY: 80,
              head: [['Capacitación', 'Trabajador', 'Fecha']],
              body: [[
                  trainingData.title,
                  person.name,
                  format(new Date(), "dd-MM-yyyy HH:mm")
              ]],
              theme: 'grid'
          });

          let finalY = (doc as any).lastAutoTable.finalY + 15;
          
          doc.setFontSize(12);
          doc.text("Firma del Trabajador:", 14, finalY);
          doc.addImage(signatureDataUrl, 'PNG', 14, finalY + 5, 80, 40);
          
          const pdfOutput = doc.output('datauristring');
          return pdfOutput;
      };

      return new Promise((resolve, reject) => {
          if (logoImg.complete) {
              const pdfDataUri = addContent();
              const storageRef = ref(storage, `training_acknowledgements/${trainingId}/${acknowledgementId}.pdf`);
              uploadString(storageRef, pdfDataUri, 'data_url').then(snapshot => {
                  getDownloadURL(snapshot.ref).then(resolve).catch(reject);
              }).catch(reject);
          } else {
              logoImg.onload = () => {
                  const pdfDataUri = addContent();
                  const storageRef = ref(storage, `training_acknowledgements/${trainingId}/${acknowledgementId}.pdf`);
                  uploadString(storageRef, pdfDataUri, 'data_url').then(snapshot => {
                      getDownloadURL(snapshot.ref).then(resolve).catch(reject);
                  }).catch(reject);
              };
          }
      });
  };

  const handleSubmitAcknowledgement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPersonId || !signature) {
        toast({ title: "Datos incompletos", description: "Por favor, selecciona tu nombre y proporciona tu firma.", variant: "destructive"});
        return;
    }
    
    setIsSubmitting(true);
    try {
        const person = personnel.find(p => p.id === selectedPersonId);
        if (!person || !training) throw new Error("Datos de persona o capacitación no encontrados.");

        const ackColRef = collection(db, "trainings", trainingId, "acknowledgements");
        const newDocRef = doc(ackColRef);

        const ackData = {
            personId: selectedPersonId,
            personName: person.name,
            signature,
            acknowledgedAt: serverTimestamp(),
        };

        await setDoc(newDocRef, ackData);

        const pdfUrl = await generateAndUploadPDF(training, person, signature, newDocRef.id);

        await updateDoc(newDocRef, { pdfUrl });

        toast({ title: "Registro Exitoso", description: "Tu toma de conocimiento ha sido registrada." });
        
        // Refresh acknowledgements list
        const ackQuery = query(collection(db, "trainings", trainingId, "acknowledgements"), orderBy("acknowledgedAt", "desc"));
        const ackSnap = await getDocs(ackQuery);
        const ackList = ackSnap.docs.map(d => ({id: d.id, ...d.data()}) as Acknowledgement);
        setAcknowledgements(ackList);

        setSelectedPersonId(undefined);
        setSignature("");

    } catch (err) {
        console.error("Error submitting acknowledgement:", err);
        toast({ title: "Error", description: "No se pudo registrar tu firma.", variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  }


  if (loading) {
    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            <Skeleton className="h-8 w-1/4 mb-4" />
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-64 w-full mt-4" />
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

  if (!training) return null;


  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
         <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Card className="bg-blue-50 border-blue-200 text-blue-900">
                <CardHeader>
                    <CardTitle className="text-2xl font-bold flex items-center gap-3">
                        <Info className="h-8 w-8 text-blue-600" />
                        ¡Hola! Bienvenido/a a tu Charla de Seguridad
                    </CardTitle>
                    <CardDescription className="text-blue-800">
                        Por favor, sigue estos 4 simples pasos para registrar tu capacitación:
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-center">
                    <div className="flex flex-col items-center gap-2">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-200">
                           <Video className="h-6 w-6 text-blue-700"/>
                        </div>
                        <p className="font-semibold">1. Ve el video</p>
                        <p className="text-xs">Asegúrate de ver la charla de seguridad completa.</p>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                         <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-200">
                           <User className="h-6 w-6 text-blue-700"/>
                        </div>
                        <p className="font-semibold">2. Selecciona tu nombre</p>
                        <p className="text-xs">Busca y elige tu nombre en la lista desplegable.</p>
                    </div>
                     <div className="flex flex-col items-center gap-2">
                         <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-200">
                           <PenSquare className="h-6 w-6 text-blue-700"/>
                        </div>
                        <p className="font-semibold">3. Firma digitalmente</p>
                        <p className="text-xs">Usa el mouse o tu dedo para firmar en el recuadro.</p>
                    </div>
                     <div className="flex flex-col items-center gap-2">
                         <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-200">
                           <Send className="h-6 w-6 text-blue-700"/>
                        </div>
                        <p className="font-semibold">4. Registra tu firma</p>
                        <p className="text-xs">Presiona el botón para confirmar y enviar tu registro.</p>
                    </div>
                </CardContent>
            </Card>
        </motion.div>

        <Card>
            <CardHeader>
                <CardTitle className="text-3xl font-bold tracking-tight font-headline">{training.title}</CardTitle>
                <CardDescription>{training.description}</CardDescription>
            </CardHeader>
            <CardContent>
                <video src={training.videoUrl} controls className="w-full aspect-video rounded-lg bg-black" />
            </CardContent>
        </Card>
        
        <Card>
            <CardHeader>
                <CardTitle>Toma de Conocimiento</CardTitle>
                <CardDescription>Confirmo haber visto y comprendido el contenido de esta capacitación.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmitAcknowledgement}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-end">
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="personnel">Mi Nombre es</Label>
                                <Select onValueChange={setSelectedPersonId} value={selectedPersonId}>
                                    <SelectTrigger id="personnel">
                                        <SelectValue placeholder="Selecciona tu nombre de la lista..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {personnel.map(p => (
                                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="signature">Mi Firma</Label>
                                <SignaturePad onSignatureEnd={setSignature} />
                            </div>
                        </div>
                        <Button type="submit" disabled={isSubmitting} className="w-full md:w-auto self-end">
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                            Registrar Firma
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Personal Capacitado</CardTitle>
                <CardDescription>Lista de trabajadores que han registrado la visualización de este video.</CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nombre</TableHead>
                            <TableHead>Fecha y Hora</TableHead>
                            <TableHead>Firma</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {acknowledgements.map(ack => (
                            <TableRow key={ack.id}>
                                <TableCell className="font-medium">{ack.personName}</TableCell>
                                <TableCell>{ack.acknowledgedAt ? format(ack.acknowledgedAt.toDate(), "dd-MM-yyyy HH:mm:ss", {locale: es}) : 'Registrando...'}</TableCell>
                                <TableCell>
                                    <img src={ack.signature} alt={`Firma de ${ack.personName}`} className="h-10 w-24 object-contain" />
                                </TableCell>
                            </TableRow>
                        ))}
                        {acknowledgements.length === 0 && (
                             <TableRow>
                                <TableCell colSpan={3} className="text-center h-24 text-muted-foreground">
                                    Nadie ha registrado esta capacitación aún.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    </div>
  );
}
