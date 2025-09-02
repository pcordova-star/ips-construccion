
"use client";

import { useRouter } from 'next/navigation';
import React from 'react';
import { Loader2 } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';

// Esta lógica se simplifica, ya que el tipo de usuario se determina en la pantalla de login.
// El AuthGuard se encargará de redirigir a /login si no hay sesión.
// Y la página de login se encargará de redirigir al dashboard o portal correcto.
export default function HomePage() {
  const router = useRouter();

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // Si hay un usuario, es mejor redirigirlo al dashboard para que
        // la lógica de roles (si existe) lo envíe al lugar correcto.
        // O simplemente asumimos que si llega aquí con sesión, va al dashboard.
        router.replace('/dashboard');
      } else {
        // Si no hay usuario, la página de login es el lugar correcto.
        router.replace('/login');
      }
    });
    
    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, [router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
    );
}
