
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
    if (!loading) {
      if (userProfile?.superadmin && !pathname.startsWith('/super-admin')) {
        router.replace('/super-admin');
      }
    }
  }, [loading, userProfile, pathname, router]);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando credenciales...</p>
      </div>
    );
  }

  return (
      <AppShell>{children}</AppShell>
  );
}
