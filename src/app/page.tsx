
"use client";

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Only make a decision once the authentication state is resolved
    if (!loading) {
      if (user) {
        // A user object exists. Now, decide where to send them.
        // Internal users have roles defined in their profile. Clients do not.
        const isInternalUser = user.rolesPorOrg && Object.keys(user.rolesPorOrg).length > 0;
        
        if (isInternalUser) {
          router.replace("/dashboard");
        } else {
          // If the user has no roles, they are considered a client.
          router.replace("/portal");
        }
      } else {
        // No user is signed in, send to the login page.
        router.replace("/login");
      }
    }
  }, [loading, user, router]);

  // Show a loading indicator while determining auth state.
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="ml-2">Cargando aplicación...</p>
    </div>
  );
}
