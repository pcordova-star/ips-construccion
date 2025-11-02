
'use client';

import { useEffect } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function DashboardDispatcher() {
  const router = useRouter();

  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (!user) {
          router.replace('/login');
          return;
        }
        
        // Force refresh to get the latest claims.
        await user.getIdToken(true);
        const tokenResult = await user.getIdTokenResult();
        const claims: any = tokenResult.claims || {};

        // 1. Superadmin route
        if (claims.superadmin === true) {
          router.replace('/super-admin');
          return;
        }

        // 2. Default route for regular users
        router.replace('/home'); 
      } catch (e: any) {
        console.error('Dispatcher error', e);
        // Fallback to login on error
        router.replace('/login');
      }
    });

    return () => unsubscribe();
  }, [router]);

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 p-6 text-sm text-muted-foreground">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p>Verificando credenciales…</p>
    </div>
  );
}
