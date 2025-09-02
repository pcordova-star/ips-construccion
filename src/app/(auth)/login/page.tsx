
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  AuthError,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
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

// En una app real, esta validación se haría contra la base de datos.
const VALID_CLIENT_EMAILS_FOR_DEMO = ['cliente@ejemplo.com'];

function getFirebaseErrorMessage(error: AuthError): string {
  switch (error.code) {
    case "auth/invalid-email":
      return "El formato del correo electrónico no es válido.";
    case "auth/user-not-found":
    case "auth/wrong-password":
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
      await createUserWithEmailAndPassword(auth, email, password);
       toast({
        title: "Registro Exitoso",
        description: "Tu cuenta ha sido creada. Serás redirigido.",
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

  const handleClientAccess = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);

    // Simulación de autenticación de cliente. En una app real, esto podría
    // usar un "magic link" de Firebase Auth o validar contra una colección de clientes.
    if (VALID_CLIENT_EMAILS_FOR_DEMO.includes(email.toLowerCase())) {
        toast({
            title: "Acceso Concedido",
            description: "Serás redirigido al portal de clientes.",
        });
        // Simulamos un inicio de sesión para el AuthGuard. En una app real,
        // aquí se completaría el flujo de "magic link".
        // Para este prototipo, vamos a iniciar sesión con una cuenta de cliente predefinida.
        try {
            await signInWithEmailAndPassword(auth, "cliente@ejemplo.com", "123456");
            router.push("/portal");
        } catch (e) {
             toast({
                title: "Error de configuración",
                description: "La cuenta de demostración del cliente no está configurada.",
                variant: "destructive",
            });
        }
    } else {
        toast({
            title: "Acceso Denegado",
            description: "El correo electrónico no corresponde a un cliente válido.",
            variant: "destructive",
        });
    }
    setLoading(false);
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <Icons.logo className="w-12 h-12 text-primary" />
      <h1 className="text-2xl font-bold text-foreground">Bienvenido a IPS Construcción</h1>
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full max-w-sm">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="login">Personal</TabsTrigger>
          <TabsTrigger value="client">Clientes</TabsTrigger>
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
              <CardTitle className="text-2xl">Portal de Clientes</CardTitle>
              <CardDescription>
                Ingresa tu correo para ver el avance de tu obra.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleClientAccess} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-client">Correo Electrónico</Label>
                  <Input
                    id="email-client"
                    type="email"
                    placeholder="tu-correo@cliente.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="animate-spin" /> : "Acceder al Portal"}
                </Button>
              </form>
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
    </div>
  );
}
