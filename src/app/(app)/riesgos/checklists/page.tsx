
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { HardHat, ShieldCheck, Digging } from "lucide-react";
import Link from "next/link";

const checklistTemplates = [
    {
        title: "Análisis de Riesgo del Trabajo (ART)",
        href: "/riesgos/checklists/analisis-riesgo-trabajo",
        icon: ShieldCheck,
        description: "Identificación de peligros y medidas de control para tareas específicas."
    },
    {
        title: "Inspección de EPP",
        href: "/riesgos/checklists/inspeccion-epp",
        icon: HardHat,
        description: "Verificación de estado y entrega de Elementos de Protección Personal."
    },
    {
        title: "Procedimiento de Excavaciones",
        href: "/riesgos/checklists/procedimiento-excavaciones",
        icon: Digging,
        description: "Protocolo de seguridad para todas las fases de trabajos en excavaciones."
    },
    // Future checklists can be added here
]

export default function RiesgosChecklistsDashboardPage() {
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Listas de Chequeo de Prevención de Riesgos
        </h2>
        <p className="text-muted-foreground">
          Selecciona una plantilla para iniciar un nuevo protocolo de seguridad.
        </p>
      </div>
      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3">
        {checklistTemplates.map((template) => (
          <Link href={template.disabled ? "#" : template.href} key={template.title} aria-disabled={template.disabled} tabIndex={template.disabled ? -1 : undefined}>
            <Card className={`hover:shadow-md transition-shadow ${template.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-lg font-semibold">
                  {template.title}
                </CardTitle>
                <template.icon className="h-6 w-6 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {template.description}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
