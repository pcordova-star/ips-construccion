
"use client";

import { cn } from "@/lib/utils";
import { Briefcase, Check, FileText, Gavel, Hourglass, Scale, Search, Send } from "lucide-react";

const timelineSteps = [
    {
        title: "Recepción de la Denuncia",
        days: "2 días",
        description: "El empleador recibe la denuncia y activa el protocolo. Se debe garantizar la confidencialidad.",
        icon: FileText
    },
    {
        title: "Adopción de Medidas Cautelares",
        days: "Inmediato",
        description: "Si es necesario, se adoptan medidas de resguardo para la víctima, como la separación de espacios o la redistribución de turnos.",
        icon: Scale
    },
    {
        title: "Inicio de Investigación Interna",
        days: "2 días",
        description: "Se inicia una investigación interna para recabar hechos y antecedentes. Este proceso debe ser ágil y confidencial.",
        icon: Search
    },
    {
        title: "Derivación a la Inspección del Trabajo (Opcional)",
        days: "3 días",
        description: "Si no hay investigación interna, el empleador debe derivar la denuncia a la Inspección del Trabajo.",
        icon: Briefcase
    },
    {
        title: "Plazo de Investigación",
        days: "30 días",
        description: "La investigación interna (o de la Inspección) tiene un plazo máximo para concluir y entregar un informe.",
        icon: Hourglass
    },
     {
        title: "Informe y Conclusiones",
        days: "5 días",
        description: "Se elabora un informe con las conclusiones y se envía a la Gerencia y a la Inspección del Trabajo.",
        icon: Send
    },
    {
        title: "Aplicación de Sanciones",
        days: "15 días",
        description: "Si se comprueban los hechos, el empleador tiene un plazo para aplicar las medidas y sanciones correspondientes.",
        icon: Gavel
    },
     {
        title: "Finalización del Proceso",
        days: "Total: ~45-50 días",
        description: "Cierre del caso con las medidas adoptadas y notificadas a las partes.",
        icon: Check
    }
]

export function ProtocolTimeline() {
    return (
        <div className="relative">
            <div className="hidden md:block absolute left-1/2 -translate-x-1/2 h-full w-px bg-border"></div>
            <div className="space-y-8 md:space-y-0">
                {timelineSteps.map((step, index) => {
                    const isEven = index % 2 === 0;
                    return (
                         <div key={index} className={cn("flex flex-col md:flex-row items-center md:gap-8", isEven ? "md:flex-row-reverse" : "")}>
                            <div className="flex-1 min-w-0">
                               <div className={cn("p-4 border rounded-lg", isEven ? "md:text-right" : "")}>
                                    <h4 className="font-bold text-primary">{step.title}</h4>
                                    <p className="text-sm text-muted-foreground">{step.description}</p>
                               </div>
                            </div>
                            <div className="relative my-4 md:my-0">
                                <div className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-border hidden md:block"></div>
                                <div className="relative z-10 flex items-center justify-center h-12 w-12 rounded-full bg-primary text-primary-foreground">
                                    <step.icon className="h-6 w-6"/>
                                </div>
                            </div>
                            <div className="flex-1">
                                <p className={cn("text-sm font-semibold", isEven ? "md:text-left" : "md:text-right")}>
                                    Plazo: <span className="text-destructive">{step.days}</span>
                                </p>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    );
}

