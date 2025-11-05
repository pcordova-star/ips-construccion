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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { Label } from "@/components/ui/label";
import Link from "next/link";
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

function RegisterDialog() {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);
  const { toast } = useToast();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
        toast({ title: "Campos incompletos", description: "Por favor, completa todos los campos.", variant: "destructive" });
        return;
    }
    setIsProcessing(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      await setDoc(doc(db, "users", user.uid), {
        displayName: name,
        email: email,
        createdAt: serverTimestamp(),
      });

      toast({
        title: "¡Registro Exitoso!",
        description: "Tu cuenta ha sido creada. Ahora puedes iniciar sesión con tus credenciales.",
      });

      setIsOpen(false);
      
    } catch (error: any) {
      console.error("Registration error:", error);
      toast({
        title: "Error en el registro",
        description: getFirebaseErrorMessage(error.code),
        variant: "destructive",
      });
    } finally {
        setIsProcessing(false);
    }
  };

    return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="link">¿Eres un cliente nuevo? Regístrate aquí.</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registro de Cliente</DialogTitle>
          <DialogDescription>
            Crea tu cuenta para acceder al portal de seguimiento de tus proyectos.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="register-name">Nombre Completo</Label>
                <Input id="register-name" value={name} onChange={e => setName(e.target.value)} required placeholder="Tu Nombre Apellido"/>
            </div>
            <div className="space-y-2">
                <Label htmlFor="register-email">Correo Electrónico</Label>
                <Input id="register-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="tu@email.com"/>
            </div>
            <div className="space-y-2">
                <Label htmlFor="register-password">Contraseña</Label>
                <Input id="register-password" type="password" value={password} onChange={e => setPassword(e.target.value)} required/>
            </div>
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={isProcessing}>
                    {isProcessing ? <Loader2 className="animate-spin" /> : "Crear Cuenta"}
                </Button>
            </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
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

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">Acceso a la Plataforma</CardTitle>
        <CardDescription>
          Ingresa con tus credenciales para acceder al sistema.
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
      <CardFooter className="flex justify-center">
        <RegisterDialog />
      </CardFooter>
    </Card>
  );
}