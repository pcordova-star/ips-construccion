
"use client";

import * as React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

// Esta página actúa como un "despachador" para evitar condiciones de carrera.
// Espera a que el estado de autenticación se resuelva y luego redirige.
export default function DashboardDispatcherPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    // Solo redirigir cuando el estado de carga haya terminado.
    if (!loading) {
      if (user) {
        // Si hay un usuario, lo enviamos al dashboard real.
        router.replace('/home');
      } else {
        // Si no hay usuario, lo enviamos de vuelta al login.
        router.replace('/login');
      }
    }
  }, [user, loading, router]);

  // Muestra un loader a pantalla completa mientras se determina el estado.
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Verificando sesión...</p>
    </div>
  );
}
