
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    // No tomar ninguna decisión hasta que el estado de autenticación esté completamente resuelto.
    if (loading) {
      return; 
    }

    if (user) {
      // User está logueado. Ahora decidimos a dónde va.
      // El perfil del usuario de la constructora tendrá orgIds y roles.
      const isInternalUser = !!(user.orgIds && user.orgIds.length > 0);
      
      if (isInternalUser) {
        router.replace('/dashboard');
      } else {
        // Si no tiene orgIds, es un cliente.
        router.replace('/portal');
      }
    } else {
      // No hay usuario, redirigir a la página de marketing/inicio de sesión.
      router.replace('/home');
    }
  }, [user, loading, router]);

  // Muestra un loader a pantalla completa mientras se decide la redirección.
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando...</p>
    </div>
  );
}
