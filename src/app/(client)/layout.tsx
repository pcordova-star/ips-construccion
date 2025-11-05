
"use client";

import * as React from 'react';
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { LogOut, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { toast } = useToast();
    const { user, loading } = useAuth();

    React.useEffect(() => {
        if (!loading && !user) {
            router.replace('/login');
        }
    }, [user, loading, router]);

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

    if (loading) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="ml-2">Verificando sesión de cliente...</p>
            </div>
        );
    }
    
    if (!user) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="ml-2">Redirigiendo...</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen">
            <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="container flex h-14 items-center">
                    <div className="mr-4 flex">
                        <a href="https://www.ipsconstruccion.cl" target="_blank" rel="noopener noreferrer" className="mr-6 flex items-center space-x-2">
                            <Icons.logo width={36} height={36}/>
                            <span className="font-bold sm:inline-block">
                                IPS Constructora
                            </span>
                        </a>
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
