
"use client";

import { Building2, GanttChartSquare, BadgeCheck, DollarSign, Users, Package, ArrowRight, MessageSquare, ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Link from 'next/link';
import Image from 'next/image';

const features = [
  {
    icon: Building2,
    title: 'Gestión de Obras',
    description: 'Centraliza toda la información de tus proyectos, desde la creación hasta el seguimiento y control de cada detalle.',
  },
  {
    icon: DollarSign,
    title: 'Presupuestos Detallados',
    description: 'Crea presupuestos precisos y profesionales, alimentando una base de datos histórica para futuras cotizaciones.',
  },
  {
    icon: GanttChartSquare,
    title: 'Programación y Avance',
    description: 'Define la carta Gantt de tus obras, registra avances diarios y visualiza la Curva S para un control total del progreso.',
  },
  {
    icon: BadgeCheck,
    title: 'Control de Calidad',
    description: 'Implementa protocolos de calidad, gestiona no conformidades y utiliza listas de chequeo para asegurar la excelencia.',
  },
  {
    icon: MessageSquare,
    title: 'Comunicación con Clientes',
    description: 'Ofrece a tus clientes un portal exclusivo para el seguimiento de sus proyectos, con comunicación directa y transparente.',
  },
  {
    icon: Users,
    title: 'Administración de Personal',
    description: 'Lleva un registro completo del personal propio y de subcontratos, controlando accesos y documentación.',
  },
];

export default function MarketingHomePage() {
  return (
    <div className="flex-1">
      <section className="relative h-[60vh] min-h-[500px] flex items-center justify-center text-center text-white overflow-hidden">
        <Image 
            src="https://picsum.photos/seed/architecture-blue/1800/1000"
            alt="Fondo de arquitectura moderna"
            fill
            className="object-cover brightness-50"
            data-ai-hint="modern architecture"
        />
        <div className="relative z-10 p-4">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-headline animate-fade-in-up">
            PCG: Plataforma de Gestión y Construcción
          </h1>
          <p className="mt-4 max-w-2xl mx-auto text-lg md:text-xl text-primary-foreground/90 animate-fade-in-up animation-delay-300">
            La solución integral para digitalizar y optimizar cada fase de tus proyectos de construcción. Control total, desde el presupuesto hasta la entrega.
          </p>
          <div className="mt-8 animate-fade-in-up animation-delay-600">
            <Button size="lg" asChild>
                <Link href="/login">
                    Acceder a la Plataforma <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="features" className="py-16 md:py-24 bg-background">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold font-headline">Características Principales</h2>
            <p className="mt-2 text-lg text-muted-foreground">Todo lo que necesitas para llevar tu constructora al siguiente nivel.</p>
          </div>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow duration-300 transform hover:-translate-y-1">
                <CardHeader>
                  <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary text-primary-foreground mb-4">
                    <feature.icon className="w-6 h-6" />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>
      <style jsx>{`
        @keyframes fade-in-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in-up {
          animation: fade-in-up 0.8s ease-out forwards;
          opacity: 0;
        }
        .animation-delay-300 {
          animation-delay: 0.3s;
        }
        .animation-delay-600 {
          animation-delay: 0.6s;
        }
      `}</style>
    </div>
  );
}
