
"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, onSnapshot, Unsubscribe } from "firebase/firestore";

export interface UserProfile extends FirebaseUser {
  orgIds?: string[];
  rolesPorOrg?: Record<string, string>;
  companyName?: string;
}

interface AuthState {
  user: UserProfile | null;
  loading: boolean;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let userDocUnsubscribe: Unsubscribe | null = null;

    const authUnsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      // If user logs out, clear everything.
      if (!currentUser) {
        if (userDocUnsubscribe) userDocUnsubscribe();
        setUser(null);
        setLoading(false);
        return;
      }

      // If user is already set and it's the same user, do nothing.
      // This prevents re-fetches on token refreshes.
      if (user && user.uid === currentUser.uid) {
        setLoading(false);
        return;
      }

      // User has logged in. Listen for changes in their profile document.
      try {
        const userDocRef = doc(db, "users", currentUser.uid);
        
        userDocUnsubscribe = onSnapshot(userDocRef, (userDoc) => {
          let userProfile: UserProfile = currentUser;
          
          if (userDoc.exists()) {
            const data = userDoc.data();
            userProfile = {
              ...currentUser,
              ...data,
            };
            
            if (data.orgId && !data.orgIds) {
                userProfile.orgIds = [data.orgId];
            }
          }
          // If the userDoc doesn't exist, we still set the user object.
          // This is crucial for client users who might only exist in Auth.
          setUser(userProfile);
          setLoading(false);
        }, (error) => {
            // Handle snapshot errors (e.g., permissions) gracefully.
            console.error("Error subscribing to user profile, setting auth user as fallback:", error);
            setUser(currentUser); // Fallback to the basic auth user.
            setLoading(false);
        });

      } catch (error) {
        console.error("Error setting up user profile subscription:", error);
        setUser(currentUser); // Fallback to the basic auth user.
        setLoading(false);
      }
    });

    return () => {
      authUnsubscribe();
      if (userDocUnsubscribe) {
        userDocUnsubscribe();
      }
    };
  // The user object is intentionally removed from deps to prevent re-running on every user profile update
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { user, loading };
}
