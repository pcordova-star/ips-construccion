
"use client";

import { useEffect, useState, useReducer } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

export interface UserProfile extends FirebaseUser {
  orgIds?: string[];
  rolesPorOrg?: Record<string, string>;
  // Asegúrate de que todos los campos del perfil de Firestore estén aquí como opcionales
  displayName: string | null;
  email: string | null;
  // ... otros campos del perfil
}

interface AuthState {
  user: UserProfile | null;
  loading: boolean;
}

type AuthAction =
  | { type: 'SET_USER'; payload: UserProfile | null }
  | { type: 'SET_LOADING'; payload: boolean };

const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, user: action.payload };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    default:
      return state;
  }
};

export function useAuth(): AuthState {
  const [state, dispatch] = useReducer(authReducer, {
    user: null,
    loading: true,
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        // Tenemos un usuario autenticado por Firebase.
        // Ahora, enriquecemos su perfil SIN bloquear el flujo.
        let userProfile: UserProfile = currentUser as UserProfile;

        try {
          const userDocRef = doc(db, "users", currentUser.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            // Fusionamos el perfil de Firestore con el usuario de Firebase Auth
            userProfile = {
              ...userProfile,
              ...userDoc.data(),
            };
          }
        } catch (profileError) {
          console.error(
            "Error fetching user profile from Firestore:",
            profileError
          );
          // Si falla la obtención del perfil, continuamos con el usuario base.
          // La aplicación no se romperá.
        }
        
        // 1. PRIMERO: Establecemos el usuario.
        dispatch({ type: 'SET_USER', payload: userProfile });
        // 2. SEGUNDO: Marcamos la carga como finalizada.
        dispatch({ type: 'SET_LOADING', payload: false });
        
      } else {
        // No hay usuario.
        // 1. PRIMERO: Nos aseguramos de que el usuario sea nulo.
        dispatch({ type: 'SET_USER', payload: null });
        // 2. SEGUNDO: Marcamos la carga como finalizada.
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    });

    // Limpia la suscripción al desmontar el componente.
    return () => unsubscribe();
  }, []);

  return state;
}
