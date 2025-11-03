

"use client";

import * as React from 'react';
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { Loader2 } from "lucide-react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    // Solo redirigir si la carga ha terminado y no hay usuario.
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);
  
  // Muestra el loader mientras se verifica el estado de autenticación.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando sesión...</p>
      </div>
    );
  }

  // Si hay un usuario, renderiza la aplicación.
  if (user) {
    return <AppShell>{children}</AppShell>;
  }
  
  // Si no hay usuario y la carga ha terminado, la redirección ya se habrá activado.
  // Devolvemos null para evitar cualquier renderizado momentáneo de contenido no deseado.
  return null;
}
