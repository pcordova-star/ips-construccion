
"use client";

import * as React from 'react';
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { Loader2 } from "lucide-react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    // Only redirect if loading is finished and there's no user.
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);
  
  // While verifying the auth state, show a full-screen loader.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando sesión...</p>
      </div>
    );
  }

  // If there's a user, render the main app shell and its content.
  if (user) {
    return <AppShell>{children}</AppShell>;
  }
  
  // If no user and loading is done, the redirect has already been triggered.
  // Return null to prevent any momentary rendering of unwanted content.
  return null;
}
