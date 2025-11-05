"use client";

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Solo toma una decisión cuando la carga de autenticación ha terminado.
    if (!loading) {
      if (user) {
        // Asume que un usuario interno tiene roles. Los clientes no.
        const isInternalUser = user.rolesPorOrg && Object.keys(user.rolesPorOrg).length > 0;
        
        if (isInternalUser) {
          router.replace("/dashboard");
        } else {
          // Si es un usuario sin roles (un cliente), se dirige al portal.
          router.replace("/portal");
        }
      } else {
        // Si no hay usuario, se va a la página de login.
        router.replace("/login");
      }
    }
  }, [loading, user, router]);

  // Muestra un indicador de carga mientras se procesa la autenticación.
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando aplicación...</p>
    </div>
  );
}
