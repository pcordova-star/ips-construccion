
"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { collection, getDocs, query, where, orderBy, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2, Send, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type Obra = {
    id: string;
    name: string;
}

const evaluationCriteria = [
    { 
        id: "quality", 
        title: "Calidad del Servicio y Producto Final", 
        description: "Cumplimiento de las especificaciones técnicas y calidad de los materiales utilizados." 
    },
    { 
        id: "management", 
        title: "Gestión de Proyecto y Comunicación", 
        description: "Claridad de la información, capacidad de respuesta y gestión del equipo en obra." 
    },
    { 
        id: "schedule", 
        title: "Cumplimiento de Plazos", 
        description: "Adherencia al cronograma de trabajo y fechas de entrega pactadas." 
    },
    { 
        id: "safety", 
        title: "Seguridad, Orden y Limpieza", 
        description: "Gestión de la seguridad en obra, orden y limpieza del área de trabajo." 
    },
];

const ratingLabels: { [key: number]: string } = {
    1: "Deficiente",
    2: "Regular",
    3: "Bueno",
    4: "Muy Bueno",
    5: "Excelente",
};

export default function EvaluationPage() {
    const [obras, setObras] = React.useState<Obra[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const [user, setUser] = React.useState<User | null>(null);
    const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
    const [ratings, setRatings] = React.useState<Record<string, number | undefined>>({});
    const [comments, setComments] = React.useState("");

    const { toast } = useToast();

    React.useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
        });
        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        const fetchClientObras = async () => {
            if (!user?.email) {
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                const obrasQuery = query(collection(db, "obras"), where("clientEmail", "==", user.email), where("status", "==", "Adjudicada"), orderBy("name"));
                const obraSnapshot = await getDocs(obrasQuery);
                const obrasList = obraSnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name } as Obra));
                setObras(obrasList);
            } catch (error) {
                console.error("Error fetching client obras:", error);
            } finally {
                setLoading(false);
            }
        };

        if(user) {
            fetchClientObras();
        }
    }, [user]);

    const handleRatingChange = (criterionId: string, value: string) => {
        setRatings(prev => ({ ...prev, [criterionId]: parseInt(value, 10) }));
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        
        if (!selectedObraId) {
            toast({ title: "Error", description: "Por favor, selecciona una obra para evaluar.", variant: "destructive" });
            return;
        }

        const allRated = evaluationCriteria.every(c => ratings[c.id] !== undefined);
        if (!allRated) {
            toast({ title: "Error", description: "Por favor, califica todos los criterios.", variant: "destructive" });
            return;
        }

        setIsSubmitting(true);
        try {
            const evaluationData = {
                obraId: selectedObraId,
                clientId: user?.email,
                clientName: user?.displayName,
                ratings,
                comments,
                createdAt: serverTimestamp(),
            };
            
            await addDoc(collection(db, "clientEvaluations"), evaluationData);

            toast({
                title: "¡Gracias por tu Feedback!",
                description: "Tu evaluación ha sido enviada exitosamente. Nos ayuda a mejorar continuamente.",
            });
            
            // Reset form
            setSelectedObraId(undefined);
            setRatings({});
            setComments("");

        } catch (error) {
            console.error("Error submitting evaluation:", error);
            toast({
                title: "Error",
                description: "No se pudo enviar tu evaluación. Por favor, inténtalo de nuevo.",
                variant: "destructive",
            });
        } finally {
            setIsSubmitting(false);
        }
    };
    
    if (loading) {
        return (
            <div className="container mx-auto p-4 md:p-8">
                <Skeleton className="h-10 w-1/2 mb-4" />
                <Skeleton className="h-96 w-full" />
            </div>
        )
    }

    return (
        <div className="container mx-auto p-4 md:p-8">
             <div className="flex flex-col space-y-2 mb-8">
                <h2 className="text-3xl font-bold tracking-tight font-headline">
                    Evaluación de Servicio
                </h2>
                <p className="text-muted-foreground">
                    Tu opinión es fundamental para nuestro proceso de mejora continua basado en la norma ISO 9001.
                </p>
            </div>
            
            <form onSubmit={handleSubmit}>
                <Card>
                    <CardHeader>
                        <CardTitle>Por favor, evalúa nuestro desempeño en el siguiente proyecto:</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-8">
                         <div className="max-w-md">
                             <Label htmlFor="obra">Proyecto Evaluado</Label>
                             <Select onValueChange={setSelectedObraId} value={selectedObraId}>
                                <SelectTrigger id="obra">
                                    <SelectValue placeholder="Selecciona una obra..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {obras.map(obra => (
                                        <SelectItem key={obra.id} value={obra.id}>{obra.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                         </div>
                        
                        {evaluationCriteria.map(criterion => (
                            <div key={criterion.id} className="border-t pt-6">
                                <h4 className="font-semibold">{criterion.title}</h4>
                                <p className="text-sm text-muted-foreground mb-4">{criterion.description}</p>
                                <RadioGroup 
                                    onValueChange={(value) => handleRatingChange(criterion.id, value)} 
                                    className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8"
                                    value={ratings[criterion.id]?.toString()}
                                >
                                    {Object.entries(ratingLabels).map(([value, label]) => (
                                         <div key={value} className="flex items-center space-x-2">
                                            <RadioGroupItem value={value} id={`${criterion.id}-${value}`} />
                                            <Label htmlFor={`${criterion.id}-${value}`} className="flex items-center gap-1">
                                                {label} ({value})
                                            </Label>
                                        </div>
                                    ))}
                                </RadioGroup>
                            </div>
                        ))}

                        <div className="border-t pt-6">
                            <Label htmlFor="comments" className="text-lg font-semibold">Comentarios y Sugerencias</Label>
                            <p className="text-sm text-muted-foreground mb-4">¿Hay algo más que te gustaría compartir? ¿En qué podemos mejorar?</p>
                            <Textarea 
                                id="comments" 
                                value={comments} 
                                onChange={e => setComments(e.target.value)} 
                                placeholder="Tus comentarios son muy valiosos para nosotros..."
                                className="min-h-[120px]"
                            />
                        </div>
                    </CardContent>
                    <CardFooter>
                         <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                            Enviar Evaluación
                        </Button>
                    </CardFooter>
                </Card>
            </form>
        </div>
    );
}
