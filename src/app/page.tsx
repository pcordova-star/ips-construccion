
"use client";

import { useRouter } from 'next/navigation';
import React from 'react';
import { Loader2 } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';

// This is the main entry point of the app.
// It will check the auth state and redirect accordingly.
export default function HomePage() {
  const router = useRouter();

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      // After auth state is determined, redirect.
      if (user) {
        // If a user is logged in, they should be sent to the main dashboard.
        // The login page itself will handle redirecting clients to the client portal.
        router.replace('/dashboard');
      } else {
        // If no user is logged in, send them to the login page.
        router.replace('/login');
      }
    });
    
    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, [router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
    );
}
