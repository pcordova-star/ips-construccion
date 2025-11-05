
"use client";

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (user) {
        // Check if the user has roles assigned. This is a simple way
        // to distinguish internal users from clients.
        // Assumes internal users have a `rolesPorOrg` map and clients do not.
        const isInternalUser = user.rolesPorOrg && Object.keys(user.rolesPorOrg).length > 0;
        
        if (isInternalUser) {
          router.replace("/dashboard");
        } else {
          // Default to client portal for users without specific roles
          router.replace("/portal");
        }
      } else {
        router.replace("/login");
      }
    }
  }, [user, loading, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando aplicación...</p>
    </div>
  );
}
