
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
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const authInstance = getAuth();
    const unsubscribe = onIdTokenChanged(authInstance, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchProfile = async () => {
      if (user) {
        try {
            const tokenResult = await user.getIdTokenResult();
            const claims = tokenResult.claims;
            
            const profile: UserProfile = {
                uid: user.uid,
                email: user.email || '',
                displayName: user.displayName || '',
                orgIds: (claims.orgs as string[]) || [],
                rolesPorOrg: (claims.rolesPorOrg as UserProfile['rolesPorOrg']) || {},
            };
            setUserProfile(profile);

        } catch (error) {
            console.error("Error fetching user claims, falling back to Firestore:", error);
            const userDocRef = doc(db, "users", user.uid);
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
    };

    fetchProfile();
  }, [user]);

  return { user, userProfile, loading };
}


export function useCompany() {
    const { userProfile } = useAuth();
    // For multi-org, you might need a way to select the current organization.
    // For now, we'll just use the first one.
    return userProfile && userProfile.orgIds.length > 0 ? { orgId: userProfile.orgIds[0] } : null;
}
