
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  AuthError,
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { collection, addDoc, getDocs, query, where, limit } from "firebase/firestore";
import { Icons } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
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
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("login");
  const router = useRouter();
  const { toast } = useToast();
  
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setEmail("");
    setPassword("");
  }

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.push("/dashboard");
    } catch (error) {
      const firebaseError = error as AuthError;
      toast({
        title: "Error al iniciar sesión",
        description: getFirebaseErrorMessage(firebaseError),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      
      await addDoc(collection(db, "mail"), {
          to: [userCredential.user.email],
          message: {
            subject: "¡Bienvenido a la Plataforma de Gestión IPS!",
            html: `
              <h1>¡Bienvenido a bordo!</h1>
              <p>Tu cuenta ha sido creada exitosamente. Ahora tienes acceso a nuestras herramientas de gestión de proyectos.</p>
              <p>Con la plataforma podrás:</p>
              <ul>
                <li>Gestionar y supervisar tus <strong>Obras</strong>.</li>
                <li>Controlar la <strong>Programación</strong> y el avance de tareas.</li>
                <li>Administrar la <strong>Calidad</strong> con checklists y gestión de no conformidades.</li>
                <li>Llevar el control de <strong>Inventario</strong> y <strong>Equipos</strong>.</li>
                <li>Y mucho más...</li>
              </ul>
              <p>Inicia sesión y explora todo lo que puedes hacer.</p>
            `,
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

  const handleClientGoogleAccess = async () => {
    setGoogleLoading(true);
    const provider = new GoogleAuthProvider();

    try {
        const result = await signInWithPopup(auth, provider);
        const user = result.user;
        const clientEmail = user.email;

        if (!clientEmail) {
            throw new Error("No se pudo obtener el correo del usuario de Google.");
        }

        const q = query(
            collection(db, "obras"),
            where("clientEmail", "==", clientEmail.toLowerCase()),
            where("status", "==", "Adjudicada"),
            limit(1)
        );
        
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
            await auth.signOut(); // Logout the user if they don't have access
            toast({
                title: "Acceso Denegado",
                description: "No se encontró una obra adjudicada activa para tu cuenta de Google.",
                variant: "destructive",
            });
            setGoogleLoading(false);
            return;
        }

        const obraData = querySnapshot.docs[0].data();
        
        await addDoc(collection(db, "mail"), {
            to: [clientEmail],
            message: {
              subject: `¡Bienvenido al Portal de Cliente de tu obra ${obraData.name}!`,
              html: `
                <h1>¡Wow! Bienvenido al seguimiento de tu obra.</h1>
                <p>Hola,</p>
                <p>Estamos muy emocionados de tenerte a bordo. Hemos habilitado tu acceso a nuestro Portal de Cliente, donde podrás monitorear el avance de tu obra <strong>${obraData.name}</strong> en tiempo real.</p>
                <p>Gracias por tu confianza.</p>
                <p><strong>Atentamente, el equipo de Constructora IPS.</strong></p>
              `,
            },
        });
        
         toast({
            title: "Acceso Concedido",
            description: "Serás redirigido al portal.",
        });
        router.push("/portal");

    } catch (error) {
        const authError = error as AuthError;
        console.error("Error en acceso cliente con Google:", authError);
        toast({
            title: "Error de Autenticación",
            description: authError.code === 'auth/popup-closed-by-user' 
                ? "La ventana de inicio de sesión fue cerrada." 
                : "Ocurrió un problema al verificar el acceso. Inténtalo de nuevo.",
            variant: "destructive",
        });
    } finally {
        setGoogleLoading(false);
    }
  }


  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <Icons.logo className="w-12 h-12 text-primary" />
      <h1 className="text-2xl font-bold text-foreground">Bienvenido a IPS Construcción</h1>
      <TooltipProvider>
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full max-w-sm">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="login">Personal</TabsTrigger>
          <Tooltip>
            <TooltipTrigger asChild>
                <TabsTrigger value="client" className="text-accent-foreground font-semibold">Seguimiento de Obras</TabsTrigger>
            </TooltipTrigger>
            <TooltipContent>
                <p>Acceso exclusivo para mandantes (clientes) para ver el avance de su proyecto.</p>
            </TooltipContent>
          </Tooltip>
          <TabsTrigger value="register">Registrarse</TabsTrigger>
        </TabsList>
        
        {/* Pestaña de Login para Personal Interno */}
        <TabsContent value="login">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Acceso Personal</CardTitle>
              <CardDescription>
                Ingresa tus credenciales para acceder al sistema.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-login">Correo Electrónico</Label>
                  <Input
                    id="email-login"
                    type="email"
                    placeholder="usuario@ejemplo.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-login">Contraseña</Label>
                  <Input
                    id="password-login"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="animate-spin" /> : "Iniciar Sesión"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Pestaña de Acceso para Clientes */}
        <TabsContent value="client">
           <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Portal de Seguimiento</CardTitle>
              <CardDescription>
                Accede con tu cuenta de Google para ver el avance de tu obra.
              </CardDescription>
            </CardHeader>
            <CardContent>
                <Button onClick={handleClientGoogleAccess} variant="outline" className="w-full" disabled={googleLoading}>
                    {googleLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                        <Icons.google className="mr-2 h-4 w-4" />
                    )}
                    Acceder con Google
                </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pestaña de Registro para Personal Interno */}
        <TabsContent value="register">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Registrarse</CardTitle>
              <CardDescription>
                Crea una cuenta de personal para usar la aplicación.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-register">Correo Electrónico</Label>
                  <Input
                    id="email-register"
                    type="email"
                    placeholder="usuario@ejemplo.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-register">Contraseña</Label>
                  <Input
                    id="password-register"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                 {loading ? <Loader2 className="animate-spin" /> : "Crear Cuenta"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </TooltipProvider>
    </div>
  );
}
