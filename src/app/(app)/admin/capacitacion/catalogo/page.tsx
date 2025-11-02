
"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CursosTab } from "./components/cursos-tab";
import { CargosTab } from "./components/cargos-tab";
import { ProcesosTab } from "./components/procesos-tab";
import { MallasTab } from "./components/mallas-tab";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function CatalogoCapacitacionPage() {
  const router = useRouter();
  
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
       <div className="flex flex-col space-y-2">
         <Button variant="ghost" onClick={() => router.back()} className="w-fit -ml-4">
            <ChevronLeft className="mr-2 h-4 w-4"/>
            Volver a Capacitación
        </Button>
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Catálogo de Capacitación
        </h2>
        <p className="text-muted-foreground">
          Administra los cursos, cargos, procesos y mallas de capacitación de la organización.
        </p>
      </div>

      <Tabs defaultValue="cursos" className="space-y-4">
        <TabsList>
          <TabsTrigger value="cursos">Cursos</TabsTrigger>
          <TabsTrigger value="cargos">Cargos</TabsTrigger>
          <TabsTrigger value="procesos">Procesos</TabsTrigger>
          <TabsTrigger value="mallas">Mallas Curriculares</TabsTrigger>
        </TabsList>
        <TabsContent value="cursos" className="space-y-4">
          <CursosTab />
        </TabsContent>
        <TabsContent value="cargos" className="space-y-4">
          <CargosTab />
        </TabsContent>
         <TabsContent value="procesos" className="space-y-4">
          <ProcesosTab />
        </TabsContent>
         <TabsContent value="mallas" className="space-y-4">
          <MallasTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
