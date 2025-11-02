
"use client";

import * as React from 'react';
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from 'lucide-react';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { userProfile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    // Redirige al superadmin si no está en la sección correcta.
    // El layout de /super-admin se encargará de proteger esa ruta.
    if (!loading && userProfile?.superadmin && !pathname.startsWith('/super-admin')) {
      router.replace('/super-admin');
    }
  }, [userProfile, loading, pathname, router]);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando credenciales...</p>
      </div>
    );
  }

  // Si es superadmin, la redirección se está procesando. Renderizar null evita flashes de contenido.
  if (userProfile?.superadmin) {
    return (
       <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Redirigiendo al panel de administrador...</p>
      </div>
    );
  }

  // Si es un usuario normal, muestra la aplicación.
  return (
      <AppShell>{children}</AppShell>
  );
}
