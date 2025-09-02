
"use client";

import { useRouter } from 'next/navigation';
import React from 'react';
import { Loader2 } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';

// Suposición: En una app real, esto vendría de un perfil de usuario en Firestore.
const CLIENT_EMAILS_FOR_DEMO = ['cliente@ejemplo.com'];

export default function HomePage() {
  const router = useRouter();

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // Redirigir basado en el rol/email del usuario
        if (CLIENT_EMAILS_FOR_DEMO.includes(user.email || '')) {
            router.replace('/portal');
        } else {
            router.replace('/dashboard');
        }
      } else {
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
