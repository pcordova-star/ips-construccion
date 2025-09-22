
"use client";

import { useRouter } from 'next/navigation';
import React from 'react';
import { Loader2 } from 'lucide-react';

// This is the main entry point of the app.
// It will redirect to the public marketing page.
export default function HomePage() {
  const router = useRouter();

  React.useEffect(() => {
    router.replace('/home');
  }, [router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
    );
}
