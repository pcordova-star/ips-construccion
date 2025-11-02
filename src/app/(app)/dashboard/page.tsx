'use client';

import { useEffect } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

export default function DashboardDispatcherPage() {
  const router = useRouter();
  const { userProfile, loading } = useAuth();

  useEffect(() => {
    if (loading) {
      // Wait until authentication state is resolved
      return;
    }

    if (!userProfile) {
      // If after loading, there's no profile, something is wrong, redirect to login.
      router.replace('/login');
      return;
    }

    // Check for superadmin claim and redirect if applicable
    if (userProfile.superadmin) {
      router.replace('/super-admin');
    } else {
      // For regular users, redirect to the main dashboard content page
      router.replace('/home');
    }
  }, [userProfile, loading, router]);

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <div className="text-center">
        <p className="text-lg font-semibold">Verificando credenciales...</p>
        <p className="text-sm text-muted-foreground">Serás redirigido en un momento.</p>
      </div>
    </div>
  );
}
