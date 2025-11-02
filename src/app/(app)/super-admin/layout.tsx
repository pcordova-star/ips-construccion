
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const { userProfile, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && !userProfile?.superadmin) {
      // Si el usuario no es superadmin y la carga ha terminado, redirigir fuera.
      router.replace("/dashboard");
    }
  }, [userProfile, loading, router]);

  if (loading || !userProfile?.superadmin) {
    // Muestra una pantalla de carga o un estado nulo mientras se verifica o si no es superadmin
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando acceso de administrador...</p>
      </div>
    );
  }

  // Si es superadmin, muestra el layout y el contenido.
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <Button variant="ghost" onClick={() => router.push('/dashboard')} className="w-fit -ml-4">
            <ChevronLeft className="mr-2 h-4 w-4"/>
            Volver al Panel Principal
        </Button>
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Panel de Súper Administrador
        </h2>
        <p className="text-muted-foreground">
          Gestión centralizada de la plataforma, empresas y usuarios.
        </p>
      </div>
      <div className="mt-8">
        {children}
      </div>
    </div>
  );
}
