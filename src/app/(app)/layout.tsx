"use client";

import * as React from 'react';
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { Loader2 } from "lucide-react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  console.log("[AppLayout] render → loading:", loading, "user:", user);

  // This effect will run whenever loading or user state changes.
  React.useEffect(() => {
    console.log("[AppLayout] effect → loading:", loading, "user:", user);
    // Only perform actions once the loading state is resolved.
    if (!loading) {
      if (!user) {
        // If loading is finished and there's no user, redirect to login.
        console.log("[AppLayout] Redirigiendo a /login desde AppLayout");
        router.replace('/login');
      }
      // If there is a user, do nothing and let the component render its children.
    }
  }, [user, loading, router]);
  
  // While verifying the auth state, show a full-screen loader.
  // This prevents any flash of content or premature redirection.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando sesión...</p>
      </div>
    );
  }

  // If loading is done and there is a user, render the main app shell and its content.
  if (user) {
    return <AppShell>{children}</AppShell>;
  }
  
  // If loading is done and there's no user, the redirect has been triggered.
  // Return null (or another loader) to prevent rendering anything while redirecting.
  return null;
}
