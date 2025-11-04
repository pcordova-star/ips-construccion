
"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

export interface UserProfile extends FirebaseUser {
  orgIds?: string[];
  rolesPorOrg?: Record<string, string>;
}

interface AuthState {
  user: UserProfile | null;
  loading: boolean;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        // Usuario autenticado, enriquecer perfil
        try {
          const userDocRef = doc(db, "users", currentUser.uid);
          const userDoc = await getDoc(userDocRef);
          
          let userProfile: UserProfile = currentUser;
          if (userDoc.exists()) {
            const data = userDoc.data();
            // Fallback robusto: si existe orgId (singular), úsalo para crear orgIds (plural)
            if (data.orgId && !data.orgIds) {
                data.orgIds = [data.orgId];
            }
            userProfile = {
              ...userProfile,
              ...(data as Partial<UserProfile>),
            };
          }
          setUser(userProfile);
        } catch (error) {
          console.error("Error fetching user profile:", error);
          setUser(currentUser); // Fallback al usuario de auth
        } finally {
          setLoading(false);
        }
      } else {
        // No hay usuario
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  return { user, loading };
}
