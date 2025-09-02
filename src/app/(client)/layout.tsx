
"use client";

import * as React from 'react';
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { AppShell } from "@/components/app-shell";
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { LogOut } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { AuthGuard } from '@/components/auth-guard';


function ClientLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { toast } = useToast();

    const handleLogout = async () => {
        try {
          await signOut(auth);
          toast({
            title: "Sesión cerrada",
            description: "Has cerrado sesión exitosamente.",
          });
          router.push('/login');
        } catch (error) {
          toast({
            title: "Error",
            description: "No se pudo cerrar la sesión.",
            variant: "destructive",
          });
        }
    };

    return (
        <div className="flex flex-col min-h-screen">
            <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="container flex h-14 items-center">
                    <div className="mr-4 flex">
                        <Link href="/portal" className="mr-6 flex items-center space-x-2">
                            <Icons.logo className="h-6 w-6 text-primary" />
                            <span className="font-bold sm:inline-block">
                                IPS Constructora
                            </span>
                        </Link>
                    </div>
                    <div className="flex flex-1 items-center justify-end space-x-2">
                         <Button onClick={handleLogout} variant="outline" size="sm">
                            <LogOut className="mr-2 h-4 w-4"/>
                            Cerrar Sesión
                        </Button>
                    </div>
                </div>
            </header>
            <main className="flex-1">
                {children}
            </main>
        </div>
    );
}


export default function ProtectedClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <ClientLayout>{children}</ClientLayout>
    </AuthGuard>
  )
}
