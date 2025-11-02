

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

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando acceso de administrador...</p>
      </div>
    );
  }

  // The middleware should handle redirection if not superadmin.
  // This is a client-side safeguard.
  if (!userProfile?.superadmin) {
      router.replace('/dashboard');
      return (
        <div className="flex h-screen w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
            <p className="ml-2">Acceso denegado. Redirigiendo...</p>
        </div>
      );
  }

  // Si es superadmin, muestra el layout y el contenido.
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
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
