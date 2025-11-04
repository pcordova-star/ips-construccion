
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
      // Si se desloguea, limpiar todo.
      if (!currentUser) {
        if (userDocUnsubscribe) userDocUnsubscribe();
        setUser(null);
        setLoading(false);
        return;
      }
      
      // Si el usuario ya está seteado y es el mismo, no hacer nada.
      if(user && user.uid === currentUser.uid) {
          setLoading(false);
          return;
      }

      // Usuario se ha logueado. Escuchar cambios en su documento de perfil.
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
            
            // Fallback robusto para asegurar orgIds
            if (data.orgId && !data.orgIds) {
                userProfile.orgIds = [data.orgId];
            }
          }
          
          setUser(userProfile);
          setLoading(false);
        });

      } catch (error) {
        console.error("Error subscribing to user profile:", error);
        setUser(currentUser); // Fallback al usuario de auth
        setLoading(false);
      }
    });

    return () => {
      authUnsubscribe();
      if (userDocUnsubscribe) {
        userDocUnsubscribe();
      }
    };
  }, [user]);

  return { user, loading };
}
