
"use client";

import { useEffect, useReducer } from "react";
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

type AuthAction =
  | { type: 'SET_AUTH_STATE'; payload: { user: UserProfile | null, loading: boolean } };

const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'SET_AUTH_STATE':
      return { ...state, user: action.payload.user, loading: action.payload.loading };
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
        // Usuario autenticado en Firebase, ahora enriquecemos su perfil.
        let userProfile: UserProfile = currentUser as UserProfile;

        try {
          const userDocRef = doc(db, "users", currentUser.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            userProfile = {
              ...userProfile,
              ...(userDoc.data() as Partial<UserProfile>),
            };
          }
        } catch (profileError) {
          console.error("Error fetching user profile from Firestore:", profileError);
          // Si el perfil de Firestore falla, continuamos con el usuario base de Auth.
          // La aplicación no se romperá, aunque algunas funcionalidades pueden ser limitadas.
        } finally {
            // PRIMERO: Establece el usuario (ya sea enriquecido o base).
            // SEGUNDO: Solo después, marca la carga como finalizada.
            dispatch({ type: 'SET_AUTH_STATE', payload: { user: userProfile, loading: false } });
        }
      } else {
        // No hay sesión de usuario.
        // Establece el usuario como nulo y finaliza la carga.
        dispatch({ type: 'SET_AUTH_STATE', payload: { user: null, loading: false } });
      }
    });

    // Limpia la suscripción al desmontar el componente.
    return () => unsubscribe();
  }, []);

  return state;
}
