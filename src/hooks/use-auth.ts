
"use client";

import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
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
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const userDocRef = doc(db, "users", currentUser.uid);
        const userDocSnap = await getDoc(userDocRef);
        if (userDocSnap.exists()) {
          setUserProfile(userDocSnap.data() as UserProfile);
        } else {
          // This could happen if the user document is not created yet, or for client accounts
          // For now, we'll leave it null for clients.
          setUserProfile(null);
        }
      } else {
        setUserProfile(null);
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/portal')) {
           router.replace('/login');
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [router]);

  return { user, userProfile, loading };
}

export function useCompany() {
    const { userProfile } = useAuth();
    // For multi-org, you might need a way to select the current organization.
    // For now, we'll just use the first one.
    return userProfile && userProfile.orgIds.length > 0 ? { orgId: userProfile.orgIds[0] } : null;
}
