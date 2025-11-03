
"use client";

import { useEffect, useState, createContext, useContext } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

export interface UserProfile extends User {
    orgIds?: string[];
    rolesPorOrg?: Record<string, string>;
}

interface AuthContextType {
    user: UserProfile | null;
    loading: boolean;
    userProfile: UserProfile | null;
}

// You can use this context provider in your root layout if needed,
// but the hook itself works standalone.
const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    userProfile: null,
});

export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      // First, immediately set the user state based on Firebase Auth.
      // This makes the initial `user` object available quickly.
      if (currentUser) {
        // We have a user session from Firebase. Now, enrich it with profile data.
        // Set loading to false *after* we know the auth state, not after fetching profile.
        setUser(currentUser as UserProfile);

        try {
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            // Enrich the user object with data from Firestore.
            setUser(prevUser => ({ ...prevUser!, ...userDoc.data() } as UserProfile));
          }
        } catch (error) {
            console.error("Error fetching user profile from Firestore:", error);
            // The user is still logged in, but we couldn't get their profile.
            // The app will proceed with the basic user object.
        }

      } else {
        setUser(null);
      }
      
      // Critical: Set loading to false once the authentication state is known,
      // regardless of whether the Firestore profile fetch is complete.
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, []);

  return { user, userProfile: user, loading };
}

export const useAuthContext = () => useContext(AuthContext);

