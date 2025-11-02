
"use client";

import { useEffect, useState } from 'react';
import { onIdTokenChanged, User, getAuth } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { useRouter } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';

export type UserProfile = {
    uid: string;
    email: string;
    displayName: string;
    orgIds: string[];
    rolesPorOrg: { [orgId: string]: 'admin' | 'prevencionista' | 'jefe_obra' | 'trabajador' | 'contratista' };
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const authInstance = getAuth();
    const unsubscribe = onIdTokenChanged(authInstance, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
            const tokenResult = await currentUser.getIdTokenResult();
            const claims = tokenResult.claims;
            
            // Reconstruct UserProfile from claims
            const profile: UserProfile = {
                uid: currentUser.uid,
                email: currentUser.email || '',
                displayName: currentUser.displayName || '',
                orgIds: (claims.orgs as string[]) || [],
                rolesPorOrg: (claims.rolesPorOrg as UserProfile['rolesPorOrg']) || {},
            };
            setUserProfile(profile);

        } catch (error) {
            console.error("Error fetching user claims, falling back to Firestore:", error);
            // Fallback to Firestore if claims are not available (e.g., during initial sign-up)
            const userDocRef = doc(db, "users", currentUser.uid);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists()) {
                setUserProfile(userDocSnap.data() as UserProfile);
            } else {
                setUserProfile(null);
            }
        }
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { user, userProfile, loading };
}

export function useCompany() {
    const { userProfile } = useAuth();
    // For multi-org, you might need a way to select the current organization.
    // For now, we'll just use the first one.
    return userProfile && userProfile.orgIds.length > 0 ? { orgId: userProfile.orgIds[0] } : null;
}
