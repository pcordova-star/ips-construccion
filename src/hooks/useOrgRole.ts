"use client";

import { useEffect, useState } from 'react';
import { getAuth, onIdTokenChanged, IdTokenResult } from 'firebase/auth';
import type { UserProfile } from './use-auth';

export function useOrgRole(targetOrgId?: string) {
  const [loading, setLoading] = useState(true);
  const [claims, setClaims] = useState<IdTokenResult['claims'] | null>(null);
  
  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (!user) {
        setClaims(null);
        setLoading(false);
        return;
      }
      try {
        const tokenResult = await user.getIdTokenResult(true); // Force refresh
        setClaims(tokenResult.claims);
      } catch (error) {
        console.error("Error getting user claims:", error);
        setClaims(null);
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const role = targetOrgId && claims?.rolesPorOrg ? (claims.rolesPorOrg as any)[targetOrgId] : undefined;
  
  return { loading, claims: claims as (UserProfile | null), role };
}
