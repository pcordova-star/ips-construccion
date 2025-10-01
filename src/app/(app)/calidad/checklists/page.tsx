
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { HardHat, CheckSquare, Layers } from "lucide-react";
import Link from "next/link";

const checklistTemplates = [
    {
        title: "Movimiento de Tierras",
        href: "/calidad/checklists/movimiento-tierra",
        icon: HardHat,
        description: "Protocolo de control para actividades de excavación, relleno y compactación."
    },
    {
        title: "Excavaciones y Zanjas",
        href: "/calidad/checklists/excavaciones-y-zanjas",
        icon: HardHat,
        description: "Verificación de seguridad para la preparación y ejecución de excavaciones."
    },
    {
        title: "Pavimentos Asfálticos",
        href: "/calidad/checklists/pavimentos-asfalticos",
        icon: HardHat,
        description: "Revisión y aceptación para imprimación y concreto asfáltico."
    },
    {
        title: "Fabricación de Calzada",
        href: "/calidad/checklists/fabricacion-calzada",
        icon: HardHat,
        description: "Verificación para la fabricación de calzadas de hormigón."
    },
    {
        title: "Rotura y Reposición de Pavimentos",
        href: "/calidad/checklists/rotura-reposicion-pavimentos",
        icon: Layers,
        description: "Control de calidad para trabajos de bacheo y reparación de pavimentos."
    },
    // Future checklists can be added here
    {
        title: "Próximamente...",
        href: "#",
        icon: CheckSquare,
        description: "Más plantillas de checklist estarán disponibles aquí.",
        disabled: true
    }
]

export default function ChecklistsDashboardPage() {
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Listas de Chequeo de Calidad
        </h2>
        <p className="text-muted-foreground">
          Selecciona una plantilla para iniciar un nuevo protocolo de verificación.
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
