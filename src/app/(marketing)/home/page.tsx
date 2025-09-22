
"use client";

import { Building2, GanttChartSquare, BadgeCheck, DollarSign, Users, Package, ArrowRight, TrendingUp, ShieldCheck, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import Link from 'next/link';
import Image from 'next/image';

const features = [
  {
    icon: Building2,
    title: 'Gestión de Obras',
    description: 'Centraliza proyectos como la nueva Línea 7 del Metro o el Hospital de Puente Alto, todo en un solo lugar.',
  },
  {
    icon: DollarSign,
    title: 'Presupuestos y Costos',
    description: 'Genera cotizaciones para obras civiles con precisión histórica, utilizando datos de proyectos anteriores para optimizar costos.',
  },
  {
    icon: GanttChartSquare,
    title: 'Programación y Avance',
    description: 'Controla cada fase de tu proyecto con cartas Gantt interactivas y seguimiento del avance con la Curva S en tiempo real.',
  },
  {
    icon: BadgeCheck,
    title: 'Control de Calidad',
    description: 'Asegura los más altos estándares con protocolos digitales, listas de chequeo y gestión de no conformidades al instante.',
  },
   {
    icon: MessageSquare,
    title: 'Portal de Clientes',
    description: 'Ofrece a tus mandantes un acceso transparente para ver el avance, descargar informes y comunicarse directamente con el equipo.',
  },
  {
    icon: Users,
    title: 'Administración de Personal',
    description: 'Gestiona la documentación y acreditación de todo tu personal y subcontratistas, cumpliendo con la normativa vigente.',
  },
];

export default function MarketingHomePage() {
  return (
    <div className="flex-1 bg-background">
      <section className="relative h-[70vh] min-h-[550px] flex items-center justify-center text-center text-white overflow-hidden">
        <Image 
            src="https://picsum.photos/seed/santiago-chile/1800/1000"
            alt="Skyline de Santiago de Chile al atardecer"
            fill
            className="object-cover brightness-[.6]"
            data-ai-hint="Santiago chile cityscape"
            priority
        />
        <div className="relative z-10 p-4">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-headline animate-fade-in-up text-shadow-lg">
            PCG: Plataforma de Gestión y Construcción
          </h1>
          <p className="mt-4 max-w-3xl mx-auto text-lg md:text-xl text-primary-foreground/90 animate-fade-in-up animation-delay-300 text-shadow-md">
            La solución integral para digitalizar y optimizar cada fase de tus proyectos. Control total, desde el presupuesto hasta la entrega, con la confianza que tu constructora necesita.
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

      <section id="features" className="py-20 md:py-28">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold font-headline">Una Herramienta para Cada Desafío</h2>
            <p className="mt-3 text-lg text-muted-foreground max-w-2xl mx-auto">PCG integra cada aspecto de la gestión de obras en una única plataforma inteligente.</p>
          </div>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Card key={index} className="group relative overflow-hidden transition-shadow duration-300 hover:shadow-xl">
                 <CardHeader className="p-8">
                  <div className="flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 text-primary mb-5 border-2 border-primary/20">
                    <feature.icon className="w-7 h-7" />
                  </div>
                  <CardTitle className="text-xl">{feature.title}</CardTitle>
                  <CardDescription className="pt-1 h-16">{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="simulation" className="py-20 md:py-28 bg-muted/50">
        <div className="container">
            <div className="text-center mb-16">
                <h2 className="text-3xl md:text-4xl font-bold font-headline">PCG en Acción</h2>
                <p className="mt-3 text-lg text-muted-foreground max-w-2xl mx-auto">Visualiza cómo nuestras herramientas transforman la gestión de tus proyectos.</p>
            </div>
            
            <div className="space-y-20">
                {/* Simulación 1: Curva S */}
                <div className="grid md:grid-cols-2 gap-10 items-center">
                    <div>
                        <h3 className="text-2xl font-bold font-headline mb-4">Curva S de Avance en Tiempo Real</h3>
                        <p className="text-muted-foreground mb-6">Compara el avance programado con el avance real de tu obra de un solo vistazo. Detecta desviaciones a tiempo y toma decisiones informadas para mantener tu proyecto en curso y dentro del presupuesto.</p>
                        <Button variant="outline" asChild>
                            <Link href="/login">Explorar Programación <ArrowRight className="ml-2 h-4 w-4"/></Link>
                        </Button>
                    </div>
                    <Card className="overflow-hidden shadow-lg">
                        <Image src="https://picsum.photos/seed/gantt-chart/800/600" alt="Simulación de Curva S" width={800} height={600} className="w-full" data-ai-hint="gantt chart"/>
                    </Card>
                </div>

                {/* Simulación 2: Portal de Cliente */}
                 <div className="grid md:grid-cols-2 gap-10 items-center">
                     <div className="order-last md:order-first">
                        <Card className="overflow-hidden shadow-lg">
                            <Image src="https://picsum.photos/seed/client-dashboard/800/600" alt="Simulación del Portal de Clientes" width={800} height={600} className="w-full" data-ai-hint="client dashboard"/>
                        </Card>
                    </div>
                    <div className="md:pl-8">
                        <h3 className="text-2xl font-bold font-headline mb-4">Portal de Clientes Transparente</h3>
                        <p className="text-muted-foreground mb-6">Ofrece a tus mandantes un dashboard exclusivo donde pueden seguir el progreso, ver informes, revisar estados de pago y comunicarse directamente contigo. Transparencia que genera confianza.</p>
                         <Button variant="outline" asChild>
                            <Link href="/login">Ver Portal de Ejemplo <ArrowRight className="ml-2 h-4 w-4"/></Link>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
      </section>

      <section className="py-20 md:py-28 text-center">
          <div className="container">
              <h2 className="text-3xl md:text-4xl font-bold font-headline">Digitaliza tu Constructora Hoy</h2>
              <p className="mt-3 text-lg text-muted-foreground max-w-2xl mx-auto">Deja atrás las planillas y el papeleo. Toma el control total de tus obras con PCG.</p>
              <div className="mt-8">
                 <Button size="lg" asChild>
                    <Link href="/login">
                        Solicitar una Demostración
                    </Link>
                </Button>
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
        .text-shadow-lg {
            text-shadow: 0px 4px 6px rgba(0, 0, 0, 0.4);
        }
         .text-shadow-md {
            text-shadow: 0px 2px 4px rgba(0, 0, 0, 0.3);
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
