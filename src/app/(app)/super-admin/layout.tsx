

"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";


export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
       <div className="flex flex-col space-y-2">
         <Button variant="ghost" onClick={() => router.push('/dashboard')} className="w-fit -ml-4">
            <ChevronLeft className="mr-2 h-4 w-4"/>
            Volver al Panel Principal
        </Button>
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Panel de Súper Administrador
        </h2>
        <p className="text-muted-foreground">
          Gestión centralizada de la plataforma, empresas y usuarios.
        </p>
      </div>
      <div className="mt-8">
        {children}
      </div>
    </div>
  );
}
