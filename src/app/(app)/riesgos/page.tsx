
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BrainCircuit, ListChecks, ShieldCheck } from "lucide-react";
import Link from "next/link";

export default function RiesgosPage() {
  const riskModules = [
    { 
        title: "Listas de Chequeo de Riesgos", 
        href: "/riesgos/checklists", 
        icon: ListChecks, 
        description: "Formularios de control como ART, inspecciones de EPP, etc." 
    },
    { 
        title: "Mitigación de Riesgos con IA", 
        href: "/riesgos/mitigacion-ia", 
        icon: BrainCircuit, 
        description: "Sugerencias de IA para el tratamiento de riesgos y no conformidades." 
    },
    // { 
    //     title: "Matriz IPER", 
    //     href: "/riesgos/iper", 
    //     icon: ShieldCheck, 
    //     description: "Identificación de peligros y evaluación de riesgos de la obra." 
    // },
  ]
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Prevención de Riesgos
        </h2>
        <p className="text-muted-foreground">
          Herramientas para la gestión de la seguridad y salud ocupacional en el proyecto.
        </p>
      </div>
      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {riskModules.map((doc) => (
          <Link href={doc.href} key={doc.title}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-lg font-semibold">
                  {doc.title}
                </CardTitle>
                <doc.icon className="h-6 w-6 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {doc.description}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
