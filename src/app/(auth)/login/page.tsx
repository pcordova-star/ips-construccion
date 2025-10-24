
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  AuthError,
  updateProfile,
  generatePasswordResetLink,
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { collection, addDoc, getDocs, query, where, limit, setDoc, doc } from "firebase/firestore";
import { Icons } from "@/components/icons";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft } from "lucide-react";
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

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
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("login");
  const [isResetDialogOpen, setIsResetDialogOpen] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState("");
  const router = useRouter();
  const { toast } = useToast();
  
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setEmail("");
    setPassword("");
    setCompanyName("");
    setDisplayName("");
  }

  const handleLogin = async (event: React.FormEvent, target: 'dashboard' | 'portal') => {
    event.preventDefault();
    setLoading(true);
    try {
      if (target === 'portal') {
        const q = query(
          collection(db, "obras"),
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
        const clientCheckQuery = query(
          collection(db, "obras"),
          where("clientEmail", "==", email.toLowerCase()),
          limit(1)
        );
        const clientSnapshot = await getDocs(clientCheckQuery);
        if (!clientSnapshot.empty) {
             throw new Error("Este correo está registrado como cliente. Por favor, utiliza la pestaña 'Portal de Clientes'.");
        }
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

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    
    if (!companyName || !displayName) {
        toast({ title: "Error", description: "Por favor, ingresa tu nombre y el de tu empresa.", variant: "destructive"});
        setLoading(false);
        return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      
      await updateProfile(userCredential.user, { displayName: displayName });

      const companyId = `${companyName.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
      await setDoc(doc(db, "users", userCredential.user.uid), {
          uid: userCredential.user.uid,
          email: userCredential.user.email,
          displayName: displayName,
          companyId: companyId,
          companyName: companyName,
      });

      await addDoc(collection(db, "mail"), {
          to: [userCredential.user.email],
          message: {
            subject: "¡Bienvenido a la Plataforma de Gestión IPS!",
            html: `<h1>¡Bienvenido a bordo, ${displayName}!</h1><p>Tu cuenta para la empresa <strong>${companyName}</strong> ha sido creada exitosamente. Ahora tienes acceso a nuestras herramientas de gestión de proyectos.</p><p>Inicia sesión y explora todo lo que puedes hacer.</p>`,
          },
      });

       toast({
        title: "Registro Exitoso",
        description: "Tu cuenta ha sido creada y se ha enviado un correo de bienvenida.",
      });
      router.push("/dashboard");
    } catch (error) {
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
            handleCodeInApp: true,
        };
        const resetLink = await generatePasswordResetLink(auth, resetEmail, actionCodeSettings);

        await addDoc(collection(db, "mail"), {
            to: [resetEmail],
            message: {
                subject: "Restablece tu contraseña de IPS Constructora",
                html: `
                    <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                        <h2>Restablecimiento de Contraseña</h2>
                        <p>Hola,</p>
                        <p>Hemos recibido una solicitud para restablecer la contraseña de tu cuenta en la plataforma de IPS Constructora.</p>
                        <p>Para continuar, por favor haz clic en el siguiente enlace:</p>
                        <p style="text-align: center;">
                            <a href="${resetLink}" style="background-color: #2563eb; color: white; padding: 12px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Restablecer Contraseña</a>
                        </p>
                        <p>Si no solicitaste este cambio, puedes ignorar este correo electrónico de forma segura.</p>
                        <p>Saludos,<br>El equipo de IPS Constructora</p>
                    </div>
                `,
            }
        });

        toast({
            title: "Correo Enviado",
            description: "Si tu correo está registrado, recibirás un enlace para restablecer tu contraseña."
        });
        setIsResetDialogOpen(false);
        setResetEmail("");
    } catch (error: any) {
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
      <Icons.logo width={96} height={96} />
      <h1 className="text-2xl font-bold text-foreground">Acceso a la Plataforma PCG</h1>
      <p className="text-muted-foreground">Selecciona tu tipo de acceso.</p>
      <TooltipProvider>
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full max-w-sm">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="login">Usuarios</TabsTrigger>
          <Tooltip>
            <TooltipTrigger asChild>
                <TabsTrigger value="client" className="text-accent-foreground font-semibold">Portal de Clientes</TabsTrigger>
            </TooltipTrigger>
            <TooltipContent>
                <p>Acceso exclusivo para mandantes (clientes) para ver el avance de su proyecto.</p>
            </TooltipContent>
          </Tooltip>
        </TabsList>
        
        {/* Pestaña de Login/Register para Personal Interno */}
        <TabsContent value="login">
          <Card>
             <CardHeader>
              <CardTitle className="text-2xl">Acceso Empresas</CardTitle>
              <CardDescription>
                Ingresa con tus credenciales o registra tu empresa.
              </CardDescription>
            </CardHeader>
            <CardContent>
                <Tabs defaultValue="signin">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="signin">Iniciar Sesión</TabsTrigger>
                        <TabsTrigger value="signup">Registrarse</TabsTrigger>
                    </TabsList>
                    <TabsContent value="signin">
                        <form onSubmit={(e) => handleLogin(e, 'dashboard')} className="space-y-4 pt-4">
                            <div className="space-y-2 text-left">
                            <Label htmlFor="email-login">Correo Electrónico</Label>
                            <Input id="email-login" type="email" placeholder="tu@email.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
                            </div>
                            <div className="space-y-2 text-left">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="password-login">Contraseña</Label>
                                    <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setIsResetDialogOpen(true)}>¿Olvidaste tu contraseña?</Button>
                                </div>
                                <Input id="password-login" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                            </div>
                            <Button type="submit" className="w-full" disabled={loading}>
                            {loading ? <Loader2 className="animate-spin" /> : "Iniciar Sesión"}
                            </Button>
                        </form>
                    </TabsContent>
                    <TabsContent value="signup">
                         <form onSubmit={handleRegister} className="space-y-4 pt-4">
                             <div className="space-y-2 text-left">
                                <Label htmlFor="name-signup">Tu Nombre Completo</Label>
                                <Input id="name-signup" placeholder="Ej: Juan Pérez" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                            </div>
                             <div className="space-y-2 text-left">
                                <Label htmlFor="company-signup">Nombre de tu Empresa</Label>
                                <Input id="company-signup" placeholder="Ej: Constructora Andina" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                            </div>
                            <div className="space-y-2 text-left">
                                <Label htmlFor="email-signup">Tu Correo Electrónico</Label>
                                <Input id="email-signup" type="email" placeholder="tu@email.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
                            </div>
                            <div className="space-y-2 text-left">
                                <Label htmlFor="password-signup">Crea una Contraseña</Label>
                                <Input id="password-signup" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                            </div>
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? <Loader2 className="animate-spin" /> : "Crear Cuenta de Empresa"}
                            </Button>
                        </form>
                    </TabsContent>
                </Tabs>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Pestaña de Acceso para Clientes */}
        <TabsContent value="client">
           <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Portal de Seguimiento</CardTitle>
              <CardDescription>
                Ingresa con las credenciales que te hemos proporcionado para ver el avance de tu obra.
              </CardDescription>
            </CardHeader>
            <CardContent>
               <form onSubmit={(e) => handleLogin(e, 'portal')} className="space-y-4">
                <div className="space-y-2 text-left">
                  <Label htmlFor="email-client">Correo Electrónico</Label>
                  <Input id="email-client" type="email" placeholder="cliente@email.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password-client">Contraseña</Label>
                    <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setIsResetDialogOpen(true)}>¿Olvidaste tu contraseña?</Button>
                  </div>
                  <Input id="password-client" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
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
