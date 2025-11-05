"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { FirebaseClientProvider } from "@/firebase/client-provider";

function AuthRedirector() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (loading) return;

    if (user) {
      if (user.orgIds && user.orgIds.length > 0) {
        router.replace("/dashboard");
      } else {
        router.replace("/portal");
      }
    } else {
      // Si no hay usuario y no está cargando, es seguro que no está logueado.
      // Lo mandamos a la página de marketing.
      router.replace("/home");
    }
  }, [user, loading, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando...</p>
    </div>
  );
}

export default function RootPage() {
    return (
        <FirebaseClientProvider>
            <AuthRedirector />
        </FirebaseClientProvider>
    )
}
