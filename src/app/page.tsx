"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    // Wait until the authentication state is fully loaded
    if (loading) {
      return; 
    }

    if (user) {
      // If the user object has orgIds, they are an internal user
      if (user.orgIds && user.orgIds.length > 0) {
        router.replace("/dashboard");
      } else {
        // Otherwise, they are a client
        router.replace("/portal");
      }
    } else {
      // If there's no user, redirect to the public home/marketing page
      router.replace("/home");
    }
  }, [user, loading, router]);

  // Display a full-screen loader while determining the user's status and destination
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando...</p>
    </div>
  );
}
