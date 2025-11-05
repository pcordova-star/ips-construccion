
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (loading) {
      return; // No hacer nada mientras se carga la sesión
    }

    if (user) {
      // El usuario está autenticado, decidir a dónde redirigir
      if (user.orgIds && user.orgIds.length > 0) {
        router.replace("/dashboard");
      } else {
        router.replace("/portal");
      }
    } else {
      // No hay usuario, redirigir a la página de inicio pública
      router.replace("/home");
    }
  }, [user, loading, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando...</p>
    </div>
  );
}
