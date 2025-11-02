
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  createUserWithEmailAndPassword,
  updateProfile,
  AuthError,
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { collection, query, where, limit, getDocs } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft } from "lucide-react";
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { sendWelcomeEmail } from "@/lib/auth";

function getFirebaseErrorMessage(error: AuthError): string {
  switch (error.code) {
    case "auth/invalid-email":
      return "El formato del correo electrónico no es válido.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Correo electrónico o contraseña incorrectos.";
    case "auth/email-already-in-use":
      return "Este correo electrónico ya está registrado.";
    case "auth/weak-password":
      return "La contraseña es demasiado débil. Debe tener al menos 6 caracteres.";
    case "auth/operation-not-allowed":
      return "La creación de usuarios no está habilitada.";
    case "auth/too-many-requests":
        return "Demasiados intentos. Por favor, inténtalo más tarde.";
    default:
      return "Ocurrió un error inesperado. Por favor, inténtalo de nuevo.";
  }
}

export default function LoginPage() {
  const [loading, setLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("login");
  const [isResetDialogOpen, setIsResetDialogOpen] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState("");
  const router = useRouter();
  const { toast } = useToast();
  
  const handleTabChange = (value: string) => {
    setActiveTab(value);
  }

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const email = (formData.get('email') as string)?.trim();
    const password = formData.get('password') as string;
    const target = activeTab === 'login' || activeTab === 'register' ? 'dashboard' : 'portal';

    if (!email || !password) {
        toast({
            title: "Campos requeridos",
            description: "Por favor, ingresa tu correo y contraseña.",
            variant: "destructive",
        });
        setLoading(false);
        return;
    }

    try {
      if (target === 'portal') {
        const q = query(
          collection(db, "sites"),
          where("clientEmail", "==", email.toLowerCase()),
          where("status", "==", "Adjudicada"),
          limit(1)
        );
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) {
            throw new Error("Acceso Denegado: No se encontró una obra activa para este correo.");
        }
         await signInWithEmailAndPassword(auth, email, password);
         router.push('/portal');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        router.push('/dashboard');
      }

    } catch (error: any) {
      const firebaseError = error as AuthError;
      toast({
        title: "Error al iniciar sesión",
        description: error.message || getFirebaseErrorMessage(firebaseError),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const displayName = (formData.get('displayName') as string)?.trim();
    const companyName = (formData.get('companyName') as string)?.trim();
    const email = (formData.get('email') as string)?.trim();
    const password = (formData.get('password') as string);
    
    if (!displayName || !companyName || !email || !password) {
        toast({
            title: "Campos requeridos",
            description: "Por favor, completa todos los campos para registrarte.",
            variant: "destructive",
        });
        setLoading(false);
        return;
    }

    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        await updateProfile(user, { displayName });
        
        // Asumiendo que esta función está definida para llamar a la Cloud Function
        await sendWelcomeEmail({ email, displayName, companyName });
        
        toast({
            title: "¡Registro exitoso!",
            description: `Bienvenido, ${displayName}. Serás redirigido al panel de control.`,
        });

        router.push('/dashboard');

    } catch (error: any) {
        const firebaseError = error as AuthError;
        toast({
            title: "Error en el registro",
            description: getFirebaseErrorMessage(firebaseError),
            variant: "destructive",
        });
    } finally {
        setLoading(false);
    }
  };

  const handlePasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
        const actionCodeSettings = {
            url: `${window.location.origin}/login`,
            handleCodeInApp: false,
        };
        auth.languageCode = 'es';
        await sendPasswordResetEmail(auth, resetEmail, actionCodeSettings);

        toast({
            title: "Correo Enviado",
            description: "Si tu correo está registrado, recibirás un enlace para restablecer tu contraseña."
        });
        setIsResetDialogOpen(false);
        setResetEmail("");
    } catch (error) {
        const firebaseError = error as AuthError;
        toast({
            title: "Error",
            description: getFirebaseErrorMessage(firebaseError),
            variant: "destructive"
        });
    } finally {
        setLoading(false);
    }
  }


  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <h1 className="text-2xl font-bold text-foreground">Acceso a la Plataforma PCG</h1>
      <p className="text-muted-foreground">Selecciona tu tipo de acceso.</p>
      <TooltipProvider>
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full max-w-sm">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="login">Ingresar</TabsTrigger>
          <TabsTrigger value="register">Registro</TabsTrigger>
          <Tooltip>
            <TooltipTrigger asChild>
                <TabsTrigger value="client" className="text-accent-foreground font-semibold">Portal Clientes</TabsTrigger>
            </TooltipTrigger>
            <TooltipContent>
                <p>Acceso exclusivo para mandantes (clientes) para ver el avance de su proyecto.</p>
            </TooltipContent>
          </Tooltip>
        </TabsList>
        
        <TabsContent value="login">
          <Card>
             <CardHeader>
              <CardTitle className="text-2xl">Acceso Empresas</CardTitle>
              <CardDescription>
                Ingresa con tus credenciales para acceder a la plataforma.
              </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleLogin} className="space-y-4 pt-4">
                    <div className="space-y-2 text-left">
                      <Label htmlFor="email-login">Correo Electrónico</Label>
                      <Input id="email-login" name="email" type="email" placeholder="tu@email.com" required />
                    </div>
                    <div className="space-y-2 text-left">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="password-login">Contraseña</Label>
                            <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setIsResetDialogOpen(true)}>¿Olvidaste tu contraseña?</Button>
                        </div>
                        <Input id="password-login" name="password" type="password" required />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? <Loader2 className="animate-spin" /> : "Iniciar Sesión"}
                    </Button>
                </form>
            </CardContent>
          </Card>
        </TabsContent>
        
         <TabsContent value="register">
          <Card>
             <CardHeader>
              <CardTitle className="text-2xl">Crear Cuenta</CardTitle>
              <CardDescription>
                Regístrate para comenzar a gestionar tus proyectos.
              </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleRegister} className="space-y-4 pt-4">
                    <div className="space-y-2 text-left">
                      <Label htmlFor="displayName">Nombre Completo</Label>
                      <Input id="displayName" name="displayName" placeholder="Tu nombre y apellido" required />
                    </div>
                     <div className="space-y-2 text-left">
                      <Label htmlFor="companyName">Nombre de tu Empresa</Label>
                      <Input id="companyName" name="companyName" placeholder="Constructora Ejemplo SpA" required />
                    </div>
                    <div className="space-y-2 text-left">
                      <Label htmlFor="email-register">Correo Electrónico</Label>
                      <Input id="email-register" name="email" type="email" placeholder="tu@email.com" required />
                    </div>
                    <div className="space-y-2 text-left">
                       <Label htmlFor="password-register">Contraseña</Label>
                       <Input id="password-register" name="password" type="password" required />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? <Loader2 className="animate-spin" /> : "Crear Cuenta"}
                    </Button>
                </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="client">
           <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Portal de Seguimiento</CardTitle>
              <CardDescription>
                Ingresa con las credenciales que te hemos proporcionado para ver el avance de tu obra.
              </CardDescription>
            </CardHeader>
            <CardContent>
               <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2 text-left">
                  <Label htmlFor="email-client">Correo Electrónico</Label>
                  <Input id="email-client" name="email" type="email" placeholder="cliente@email.com" required />
                </div>
                <div className="space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password-client">Contraseña</Label>
                    <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setIsResetDialogOpen(true)}>¿Olvidaste tu contraseña?</Button>
                  </div>
                  <Input id="password-client" name="password" type="password" required />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="animate-spin" /> : "Acceder al Portal"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </TooltipProvider>

      <Dialog open={isResetDialogOpen} onOpenChange={setIsResetDialogOpen}>
        <DialogContent>
            <form onSubmit={handlePasswordReset}>
                <DialogHeader>
                    <DialogTitle>Restablecer Contraseña</DialogTitle>
                    <DialogDescription>
                        Ingresa tu correo electrónico y te enviaremos un enlace para que puedas restablecer tu contraseña.
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                    <Label htmlFor="reset-email">Correo Electrónico</Label>
                    <Input id="reset-email" type="email" required value={resetEmail} onChange={e => setResetEmail(e.target.value)} placeholder="tu@email.com"/>
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsResetDialogOpen(false)}>Cancelar</Button>
                    <Button type="submit" disabled={loading}>
                        {loading ? <Loader2 className="animate-spin mr-2"/> : null}
                        Enviar Correo
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>
      
      <Button variant="link" asChild className="mt-4">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver al Inicio
          </Link>
      </Button>
    </div>
  );
}
