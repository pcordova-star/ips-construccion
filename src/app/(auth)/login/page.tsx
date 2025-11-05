
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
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
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Icons } from "@/components/icons";

function getFirebaseErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case "auth/invalid-email":
      return "El formato del correo electrónico no es válido.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Correo electrónico o contraseña incorrectos.";
    case "auth/too-many-requests":
      return "Demasiados intentos. Por favor, inténtalo más tarde.";
    default:
      return "Ocurrió un error inesperado. Por favor, inténtalo de nuevo.";
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isProcessing, setIsProcessing] = React.useState(false);

  const handleLogin = async (
    e: React.FormEvent,
    userType: "internal" | "client"
  ) => {
    e.preventDefault();
    setIsProcessing(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);

      const isInternalUser = userDoc.exists() && userDoc.data().orgIds?.length > 0;

      if (userType === "internal" && isInternalUser) {
        router.replace("/dashboard");
      } else if (userType === "client" && !isInternalUser) {
        router.replace("/portal");
      } else {
        // Mismatch between form used and user type
        await signOut(auth);
        toast({
          title: "Acceso Denegado",
          description: "Por favor, utiliza el portal de acceso correcto para tu tipo de cuenta.",
          variant: "destructive",
        });
        setIsProcessing(false);
      }
    } catch (error: any) {
      toast({
        title: "Error al iniciar sesión",
        description: getFirebaseErrorMessage(error.code),
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };


  const handlePasswordReset = async () => {
    if (!email) {
      toast({
        title: "Correo requerido",
        description: "Por favor, ingresa tu correo electrónico para restablecer la contraseña.",
        variant: "destructive",
      });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      toast({
        title: "Correo enviado",
        description: "Se ha enviado un enlace a tu correo para restablecer la contraseña.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: getFirebaseErrorMessage(error.code),
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="mx-auto mb-4">
            <Icons.logo width={80} height={80} priority/>
        </div>
        <CardTitle className="text-2xl">Plataforma de Gestión</CardTitle>
        <CardDescription>
          Bienvenido a la plataforma de IPS Constructora.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="user">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="user">Acceso Usuarios</TabsTrigger>
            <TabsTrigger value="client">Acceso Clientes</TabsTrigger>
          </TabsList>
          <TabsContent value="user">
            <form onSubmit={(e) => handleLogin(e, "internal")} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">Correo Electrónico</Label>
                <Input
                  id="login-email"
                  type="email"
                  placeholder="personal@ips.cl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Contraseña</Label>
                <Input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={isProcessing}>
                {isProcessing ? <Loader2 className="animate-spin" /> : "Iniciar Sesión"}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="client">
            <form onSubmit={(e) => handleLogin(e, "client")} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="client-email">Correo de Cliente</Label>
                <Input
                  id="client-email"
                  type="email"
                  placeholder="cliente@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="client-password">Contraseña</Label>
                <Input
                  id="client-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={isProcessing}>
                {isProcessing ? <Loader2 className="animate-spin" /> : "Acceder al Portal"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="flex justify-center">
        <Button variant="link" size="sm" onClick={handlePasswordReset}>
          ¿Olvidaste tu contraseña?
        </Button>
      </CardFooter>
    </Card>
  );
}
