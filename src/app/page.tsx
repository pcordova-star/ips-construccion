
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    // Wait until the authentication state is fully determined.
    if (loading) {
      return; 
    }

    if (user) {
      // User is logged in.
      // Check for orgIds to determine if they are an internal user.
      const isInternalUser = !!(user.orgIds && user.orgIds.length > 0);
      
      if (isInternalUser) {
        // Internal user, send to the main dashboard.
        router.replace('/dashboard');
      } else {
        // Not an internal user, must be a client. Send to the client portal.
        router.replace('/portal');
      }
    } else {
      // No user is logged in, redirect to the marketing home page.
      router.replace('/home');
    }
  }, [user, loading, router]);

  // Display a full-screen loader while the redirection logic is processing.
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando...</p>
    </div>
  );
}
