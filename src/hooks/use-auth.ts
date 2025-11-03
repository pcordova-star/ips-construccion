
"use client";

import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

export interface UserProfile extends User {
    orgIds?: string[];
}

export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            setUser({ ...currentUser, ...userDoc.data() } as UserProfile);
          } else {
            // User exists in Auth, but not in Firestore yet.
            // This can happen during registration.
            setUser(currentUser as UserProfile);
          }
        } catch (error) {
            console.error("Error fetching user profile:", error);
            // Fallback to auth user only, so login is not blocked
            setUser(currentUser as UserProfile);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, []);

  return { user, userProfile: user, loading };
}
