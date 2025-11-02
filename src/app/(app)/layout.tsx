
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
  
  // Mientras se redirige al superadmin, no mostramos el AppShell para evitar flashes de contenido incorrecto.
  if (userProfile?.superadmin && !pathname.startsWith('/super-admin')) {
      return (
          <div className="flex h-screen w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
            <p className="ml-2">Redirigiendo al panel de administrador...</p>
          </div>
      );
  }

  // Render the app shell for regular users or for superadmin already in their section
  return (
      <AppShell>{children}</AppShell>
  );
}
