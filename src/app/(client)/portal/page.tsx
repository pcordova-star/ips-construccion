

"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { collection, getDocs, query, where, orderBy, Timestamp, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Building2, PlusCircle, Send, Loader2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/components/shared/date-picker';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { formatCurrency, parseCurrency } from '@/lib/utils';
import { communes } from '@/lib/communes';
import { BudgetRequestItemizer } from './components/budget-request-itemizer';
import Link from 'next/link';

type Obra = {
    id: string;
    name: string;
    description: string;
    clientName: string;
    status: string;
    startDate?: Timestamp;
    endDate?: Timestamp;
}

const NewRequestForm = ({ user, clientName }: { user: User, clientName: string }) => {
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const [montoAprox, setMontoAprox] = React.useState("");
    const { toast } = useToast();

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSubmitting(true);

        const formData = new FormData(event.currentTarget);
        const data = Object.fromEntries(formData.entries());
        
        if (!data.solicitante) {
            toast({
                title: "Campo requerido",
                description: "Por favor, indica quién realiza la solicitud.",
                variant: "destructive",
            });
            setIsSubmitting(false);
            return;
        }

        try {
            const requestData: any = {
                clientId: user.email,
                clientName: clientName,
                solicitante: data.solicitante,
                requestType: data.requestType,
                description: data.description,
                region: data.region,
                commune: data.commune,
                address: data.address,
                estimatedDeadline: data.estimatedDeadline,
                estimatedAmount: parseCurrency(data.estimatedAmount as string),
                status: "Recibido",
                createdAt: serverTimestamp(),
            };

            if (data.visitDate && data.visitDate.toString().length > 0) {
                requestData.visitDate = Timestamp.fromDate(new Date(data.visitDate as string));
            }
             if (data.responseDate && data.responseDate.toString().length > 0) {
                requestData.responseDate = Timestamp.fromDate(new Date(data.responseDate as string));
            }

            const requestsCol = collection(db, "clientRequests");
            await addDoc(requestsCol, requestData);

            await addDoc(collection(db, "mail"), {
                to: ['admin@example.com'], // Replace with actual admin emails
                message: {
                  subject: `Nueva Solicitud de Cliente: ${data.requestType}`,
                  html: `
                    <h1>Nueva Solicitud de Cliente Recibida</h1>
                    <p>Se ha recibido una nueva solicitud desde el portal de clientes.</p>
                    <ul>
                        <li><strong>Cliente:</strong> ${clientName} (${user.email})</li>
                        <li><strong>Solicitante:</strong> ${data.solicitante}</li>
                        <li><strong>Tipo de Solicitud:</strong> ${data.requestType}</li>
                        <li><strong>Descripción:</strong> ${data.description}</li>
                        <li><strong>Ubicación:</strong> ${data.address}, ${data.commune}, ${data.region}</li>
                        ${data.visitDate ? `<li><strong>Fecha de Visita Solicitada:</strong> ${format(new Date(data.visitDate as string), 'PPP', {locale: es})}</li>` : ''}
                    </ul>
                    <p>Por favor, ingrese a la plataforma para revisar y gestionar esta solicitud.</p>
                  `,
                },
            });

            toast({
                title: "Solicitud Enviada",
                description: "Hemos recibido tu requerimiento. Nos pondremos en contacto a la brevedad.",
            });
            (event.target as HTMLFormElement).reset();
            setMontoAprox("");
        } catch (error) {
            console.error("Error submitting request:", error);
            toast({
                title: "Error",
                description: "No se pudo enviar tu solicitud. Por favor, inténtalo de nuevo.",
                variant: "destructive",
            });
        } finally {
            setIsSubmitting(false);
        }
    };


    return (
         <Card>
            <CardHeader>
                <CardTitle>Solicitud de Nuevo Trabajo</CardTitle>
                <CardDescription>¿Necesitas una cotización o una visita técnica? Completa el formulario.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <div className="space-y-1">
                            <Label htmlFor="solicitante">Contacto Solicitante</Label>
                            <Input name="solicitante" required placeholder="Tu nombre" />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="requestType">Tipo de Solicitud</Label>
                            <Select name="requestType" required>
                                <SelectTrigger>
                                    <SelectValue placeholder="Selecciona un tipo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Cotización de Nuevo Proyecto">Cotización de Nuevo Proyecto</SelectItem>
                                    <SelectItem value="Visita Técnica">Visita Técnica</SelectItem>
                                    <SelectItem value="Post-Venta">Post-Venta / Garantía</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                     <div className="space-y-1">
                        <Label htmlFor="description">Describe tu Requerimiento</Label>
                        <Textarea name="description" required placeholder="Ej: Necesito cotizar la pavimentación de un estacionamiento de 500 m²..." />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label htmlFor="region">Región</Label>
                            <Input name="region" required defaultValue="Metropolitana de Santiago" />
                        </div>
                         <div className="space-y-1">
                            <Label htmlFor="commune">Comuna</Label>
                            <Select name="commune" required>
                                <SelectTrigger>
                                    <SelectValue placeholder="Selecciona una comuna" />
                                </SelectTrigger>
                                <SelectContent>
                                    {communes.map(commune => (
                                        <SelectItem key={commune} value={commune}>{commune}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="address">Dirección (para mapa)</Label>
                        <Input name="address" required placeholder="Ej: Av. Apoquindo 3000" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label htmlFor="visitDate">Fecha Estimada de Visita</Label>
                            <DatePicker name="visitDate" className="w-full"/>
                        </div>
                         <div className="space-y-1">
                            <Label htmlFor="responseDate">Fecha de Respuesta Requerida</Label>
                            <DatePicker name="responseDate" className="w-full"/>
                        </div>
                    </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label htmlFor="estimatedDeadline">Plazo Estimado</Label>
                            <Input name="estimatedDeadline" placeholder="Ej: 30 días" />
                        </div>
                         <div className="space-y-1">
                            <Label htmlFor="estimatedAmount">Monto Aprox. (CLP)</Label>
                             <Input 
                                name="estimatedAmount" 
                                value={montoAprox} 
                                onChange={(e) => setMontoAprox(formatCurrency(e.target.value))} 
                                placeholder="5.000.000" 
                            />
                        </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={isSubmitting}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        Enviar Solicitud
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}


export default function ClientPortalPage() {
    const [obras, setObras] = React.useState<Obra[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [user, setUser] = React.useState<User | null>(null);

    React.useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
        });
        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        const fetchClientData = async () => {
            if (!user?.email) {
                setLoading(false);
                return;
            }

            const clientEmail = user.email;
            try {
                setLoading(true);
                const obrasQuery = query(
                    collection(db, "obras"),
                    where("clientEmail", "==", clientEmail),
                    orderBy("name")
                );
                const obraSnapshot = await getDocs(obrasQuery);

                if (obraSnapshot.empty) {
                    console.log("No projects found for this client email.");
                    setLoading(false);
                    return;
                }

                const obrasList = obraSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Obra));
                setObras(obrasList);
                
            } catch (error) {
                console.error("Error fetching client data:", error);
            } finally {
                setLoading(false);
            }
        };

        if(user) {
            fetchClientData();
        }
    }, [user]);

    if (loading) {
        return (
            <div className="container mx-auto p-4 md:p-8">
                <Skeleton className="h-10 w-1/2 mb-4" />
                <Skeleton className="h-6 w-3/4 mb-8" />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-8">
                        <Skeleton className="h-80 w-full" />
                    </div>
                    <div className="space-y-8">
                        <Skeleton className="h-96 w-full" />
                    </div>
                </div>
            </div>
        );
    }
    
    if (!user) return null; // Should be handled by layout redirect

    return (
        <>
            <div className="relative h-64 md:h-80 w-full">
                <Image
                    src="https://picsum.photos/seed/construction-machinery/1600/400"
                    alt="Banner de maquinaria de construcción"
                    fill
                    objectFit="cover"
                    className="brightness-50"
                    data-ai-hint="construction machinery"
                />
                <div className="absolute inset-0 flex flex-col justify-center items-center text-center text-white p-4">
                    <h1 className="text-4xl md:text-5xl font-bold tracking-tight font-headline shadow-lg">Portal de Cliente</h1>
                    <p className="mt-4 text-lg md:text-xl max-w-2xl shadow-md">Bienvenido, {obras.length > 0 ? obras[0].clientName : user.email}. Aquí puedes ver tus proyectos y solicitar nuevos trabajos.</p>
                </div>
            </div>

            <div className="container mx-auto p-4 md:p-8 -mt-24">
                 <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                    <div className="lg:col-span-2 space-y-8">
                        <Card className="bg-card/90 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle>Mis Proyectos</CardTitle>
                                <CardDescription>Listado de todos tus proyectos con IPS Constructora.</CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-6 md:grid-cols-2">
                                {obras.length > 0 ? obras.map(obra => (
                                    <Card key={obra.id} className="flex flex-col">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Building2 className="h-6 w-6 text-primary"/>
                                                {obra.name}
                                            </CardTitle>
                                            <CardDescription>{obra.description}</CardDescription>
                                        </CardHeader>
                                        <CardContent className="flex-grow space-y-2 text-sm">
                                            <p><span className="font-semibold">Estado:</span> {obra.status}</p>
                                            <p><span className="font-semibold">Inicio:</span> {obra.startDate ? format(obra.startDate.toDate(), 'PPP', { locale: es }) : 'Por definir'}</p>
                                            <p><span className="font-semibold">Término:</span> {obra.endDate ? format(obra.endDate.toDate(), 'PPP', { locale: es }) : 'Por definir'}</p>
                                        </CardContent>
                                        <CardFooter>
                                            <Button asChild className="w-full" disabled={obra.status !== 'Adjudicada'}>
                                                <Link href={`/portal/${obra.id}`}>
                                                    Ver Panel de la Obra
                                                    <ArrowRight className="ml-2 h-4 w-4"/>
                                                </Link>
                                            </Button>
                                        </CardFooter>
                                    </Card>
                                )) : (
                                    <p className="text-muted-foreground md:col-span-2 text-center p-8">Aún no tienes proyectos registrados.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                     <div className="lg:sticky lg:top-24 space-y-8">
                         <BudgetRequestItemizer user={user} clientName={obras.length > 0 ? obras[0].clientName : user.email!} />
                         <NewRequestForm user={user} clientName={obras.length > 0 ? obras[0].clientName : user.email!} />
                    </div>
                </div>
            </div>
        </>
    );
}
