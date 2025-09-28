

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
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
  const [loading, setLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("login");
  const router = useRouter();
  const { toast } = useToast();
  
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setEmail("");
    setPassword("");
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
        
        {/* Pestaña de Login para Personal Interno */}
        <TabsContent value="login">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Acceso Usuarios</CardTitle>
              <CardDescription>
                Ingresa tus credenciales para acceder al sistema de gestión.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => handleLogin(e, 'dashboard')} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-login">Correo Electrónico</Label>
                  <Input
                    id="email-login"
                    type="email"
                    placeholder="usuario@ipsconstruccion.cl"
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
                 <p className="px-8 text-center text-sm text-muted-foreground">
                    ¿No tienes una cuenta? Habla con el administrador del sistema.
                 </p>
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
                Ingresa con las credenciales que te hemos proporcionado para ver el avance de tu obra.
              </CardDescription>
            </CardHeader>
            <CardContent>
               <form onSubmit={(e) => handleLogin(e, 'portal')} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-client">Correo Electrónico</Label>
                  <Input
                    id="email-client"
                    type="email"
                    placeholder="cliente@email.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-client">Contraseña</Label>
                  <Input
                    id="password-client"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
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
      <Button variant="link" asChild className="mt-4">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver al Inicio
          </Link>
      </Button>
    </div>
  );
}
