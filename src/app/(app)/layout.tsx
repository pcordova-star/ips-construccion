
"use client";

import * as React from 'react';
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';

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
  
  // If user is superadmin but not yet redirected, show a loading state
  // to prevent flashing the regular dashboard.
  if (userProfile?.superadmin && !pathname.startsWith('/super-admin')) {
     return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Redirigiendo al panel de administrador...</p>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
