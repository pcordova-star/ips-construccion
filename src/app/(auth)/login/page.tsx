
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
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
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { doc, setDoc, serverTimestamp, collection } from "firebase/firestore";
import { sendWelcomeEmail } from "@/lib/auth";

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
  const [loading, setLoading] = React.useState(false);

  // State for Login
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  
  // State for Register
  const [registerName, setRegisterName] = React.useState("");
  const [registerCompanyName, setRegisterCompanyName] = React.useState("");
  const [registerEmail, setRegisterEmail] = React.useState("");
  const [registerPassword, setRegisterPassword] = React.useState("");


  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
        toast({ title: "Error", description: "Por favor, completa todos los campos.", variant: "destructive" });
        return;
    }
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail, loginPassword);
      // Force a full page reload to ensure auth state is picked up by the layout
      window.location.href = '/dashboard';
    } catch (error: any) {
      toast({
        title: "Error al iniciar sesión",
        description: getFirebaseErrorMessage(error.code),
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
     if (!registerEmail || !registerPassword || !registerName || !registerCompanyName) {
        toast({ title: "Error", description: "Por favor, completa todos los campos de registro.", variant: "destructive" });
        return;
    }
    setLoading(true);
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, registerEmail, registerPassword);
        const user = userCredential.user;

        // Create a new organization document with an auto-generated ID
        const orgRef = doc(collection(db, "orgs"));
        
        // Create the user document
        await setDoc(doc(db, "users", user.uid), {
            displayName: registerName,
            email: registerEmail,
            orgIds: [orgRef.id],
            rolesPorOrg: { [orgRef.id]: 'admin' },
            createdAt: serverTimestamp(),
        });
        
        // Create the organization document
        await setDoc(orgRef, {
            name: registerCompanyName,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
        });
        
        try {
            await sendWelcomeEmail({ email: registerEmail, displayName: registerName, companyName: registerCompanyName });
        } catch (emailError: any) {
            console.warn("Could not send welcome email:", emailError.message);
        }

        toast({
            title: "¡Registro Exitoso!",
            description: "Tu cuenta ha sido creada. ¡Bienvenido!",
        });
        
        // Force a full page reload to ensure auth state is picked up by the layout
        window.location.href = '/dashboard';

    } catch (error: any) {
        console.error("Registration error:", error);
        toast({
            title: "Error en el registro",
            description: getFirebaseErrorMessage(error.code),
            variant: "destructive",
        });
        setLoading(false);
    }
  }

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
                        <Input id="login-email" type="email" placeholder="tu@email.com" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="login-password">Contraseña</Label>
                        <Input id="login-password" type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? <Loader2 className="animate-spin" /> : "Iniciar Sesión"}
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
                        <Input id="register-name" placeholder="Tu Nombre Apellido" value={registerName} onChange={e => setRegisterName(e.target.value)} required />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="register-company">Nombre de tu Empresa</Label>
                        <Input id="register-company" placeholder="Mi Constructora SpA" value={registerCompanyName} onChange={e => setRegisterCompanyName(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="register-email">Correo Electrónico</Label>
                        <Input id="register-email" type="email" placeholder="tu@email.com" value={registerEmail} onChange={e => setRegisterEmail(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="register-password">Contraseña</Label>
                        <Input id="register-password" type="password" value={registerPassword} onChange={e => setRegisterPassword(e.target.value)} required />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                        {loading ? <Loader2 className="animate-spin" /> : "Crear Cuenta"}
                    </Button>
                </form>
            </CardContent>
        </TabsContent>
      </Tabs>
    </Card>
  );
}
