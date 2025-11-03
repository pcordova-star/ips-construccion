
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  collection,
  doc,
  setDoc,
  serverTimestamp,
  addDoc,
} from "firebase/firestore";
import { Label } from "@/components/ui/label";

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
    case "auth/email-already-in-use":
      return "Este correo electrónico ya está en uso. Por favor, inicia sesión.";
    default:
      return "Ocurrió un error inesperado. Por favor, inténtalo de nuevo.";
  }
}


export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [name, setName] = React.useState('');
  const [companyName, setCompanyName] = React.useState('');
  
  const [isProcessing, setIsProcessing] = React.useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.replace("/dashboard");
    } catch (error: any) {
      toast({
        title: "Error al iniciar sesión",
        description: getFirebaseErrorMessage(error.code),
        variant: "destructive",
      });
       setIsProcessing(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
      const user = userCredential.user;

      const orgRef = doc(collection(db, "orgs"));

      // Añadir rolesPorOrg con el rol de admin
      await setDoc(doc(db, "users", user.uid), {
        displayName: name,
        email: email,
        companyName: companyName, // Campo añadido
        orgIds: [orgRef.id],
        rolesPorOrg: {
          [orgRef.id]: 'admin'
        },
        createdAt: serverTimestamp(),
      });

      await setDoc(orgRef, {
        name: companyName,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });

      // Se crea un documento en la colección 'mail' para que una Cloud Function lo procese
      await addDoc(collection(db, "mail"), {
        to: [email],
        message: {
            subject: '¡Bienvenido a la Plataforma de Gestión IPS!',
            html: `<h1>¡Bienvenido a bordo, ${name}!</h1><p>Tu cuenta para la empresa <strong>${companyName}</strong> ha sido creada exitosamente. Ahora tienes acceso a nuestras herramientas de gestión de proyectos.</p><p>Inicia sesión y explora todo lo que puedes hacer.</p>`,
        },
      });

      toast({
        title: "¡Registro Exitoso!",
        description: "Tu cuenta ha sido creada. ¡Bienvenido!",
      });
      router.replace("/dashboard");
    } catch (error: any) {
      console.error("Registration error:", error);
      toast({
        title: "Error en el registro",
        description: getFirebaseErrorMessage(error.code),
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <Tabs defaultValue="login">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="login">Acceder</TabsTrigger>
          <TabsTrigger value="register">Registrarse</TabsTrigger>
        </TabsList>

        <TabsContent value="login">
          <CardHeader>
            <CardTitle className="text-2xl">Acceso a la Plataforma</CardTitle>
            <CardDescription>
              Ingresa con tus credenciales para acceder al sistema de gestión.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">Correo Electrónico</Label>
                <Input
                  id="login-email"
                  type="email"
                  placeholder="tu@email.com"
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
                  placeholder="Tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={isProcessing}>
                {isProcessing ? <Loader2 className="animate-spin" /> : "Iniciar Sesión"}
              </Button>
            </form>
          </CardContent>
        </TabsContent>

        <TabsContent value="register">
          <CardHeader>
            <CardTitle className="text-2xl">Crear una Cuenta</CardTitle>
            <CardDescription>
              Regístrate para obtener acceso a la plataforma.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="register-name">Nombre Completo</Label>
                    <Input id="register-name" value={name} onChange={e => setName(e.target.value)} required placeholder="Tu Nombre Apellido"/>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="register-company">Nombre de tu Empresa</Label>
                    <Input id="register-company" value={companyName} onChange={e => setCompanyName(e.target.value)} required placeholder="Mi Constructora SpA"/>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="register-email">Correo Electrónico</Label>
                    <Input id="register-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="tu@email.com"/>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="register-password">Contraseña</Label>
                    <Input id="register-password" type="password" value={password} onChange={e => setPassword(e.target.value)} required/>
                </div>
                <Button type="submit" className="w-full" disabled={isProcessing}>
                    {isProcessing ? <Loader2 className="animate-spin" /> : "Crear Cuenta"}
                </Button>
            </form>
          </CardContent>
        </TabsContent>
      </Tabs>
    </Card>
  );
}
