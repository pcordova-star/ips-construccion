
"use client";

import { useEffect, useState } from 'react';
import { onIdTokenChanged, User, getAuth } from 'firebase/auth';
import { db } from '@/lib/firebase';
import { useRouter } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';

export type UserProfile = {
    uid: string;
    email: string;
    displayName: string;
    orgIds: string[];
    rolesPorOrg: { [orgId: string]: 'admin' | 'prevencionista' | 'jefe_obra' | 'trabajador' | 'contratista' };
    superadmin?: boolean;
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const authInstance = getAuth();
    const unsubscribe = onIdTokenChanged(authInstance, async (currentUser) => {
      setLoading(true);
      
      if (currentUser) {
        setUser(currentUser);
        try {
            // Force refresh to get the latest claims.
            const tokenResult = await currentUser.getIdTokenResult(true); 
            const claims = tokenResult.claims;
            
            const profile: UserProfile = {
                uid: currentUser.uid,
                email: currentUser.email || '',
                displayName: currentUser.displayName || '',
                orgIds: (claims.orgs as string[]) || [],
                rolesPorOrg: (claims.rolesPorOrg as UserProfile['rolesPorOrg']) || {},
                superadmin: (claims.superadmin as boolean) || false,
            };

            if (profile.orgIds.length > 0 || profile.superadmin) {
                 setUserProfile(profile);
            } else {
                 // Fallback if claims are not yet populated
                const userDocRef = doc(db, "users", currentUser.uid);
                const userDocSnap = await getDoc(userDocRef);
                if (userDocSnap.exists()) {
                    const docData = userDocSnap.data();
                    setUserProfile({
                      ...profile,
                      orgIds: docData.orgIds || [],
                      rolesPorOrg: docData.rolesPorOrg || {},
                    });
                } else {
                    setUserProfile(null);
                }
            }
        } catch (error) {
            console.error("Error fetching user profile:", error);
            setUserProfile(null);
        }
      } else {
        setUser(null);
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
