
"use client";

import { Building2, GanttChartSquare, BadgeCheck, DollarSign, Users, Package, ArrowRight, TrendingUp, ShieldCheck, MessageSquare, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import Link from 'next/link';
import { Progress } from '@/components/ui/progress';

const features = [
  {
    icon: Building2,
    title: 'Gestión de Obras',
    description: 'Centraliza todos tus proyectos de construcción e ingeniería, desde la planificación hasta la entrega, en un solo lugar.',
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

const AnimatedCurveS = () => (
    <div className="simulation-container group aspect-[4/3] w-full rounded-lg bg-gray-800/80 backdrop-blur-sm p-6 flex flex-col justify-between shadow-2xl border border-gray-700">
        <div className="flex justify-between items-center text-gray-400 text-xs">
            <span>Curva S de Avance</span>
            <div className="flex gap-4">
                <div className="flex items-center gap-2"><div className="w-3 h-0.5 rounded-full bg-blue-500"></div><span>Proyectado</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-0.5 rounded-full bg-green-500"></div><span>Real</span></div>
            </div>
        </div>
        <div className="w-full h-full relative flex items-end">
            {/* Grid Lines */}
            <div className="absolute inset-0 grid grid-cols-6 grid-rows-4 gap-4">
                {[...Array(6)].map((_, i) => <div key={i} className="w-full h-full border-r border-gray-700/50"></div>)}
                {[...Array(4)].map((_, i) => <div key={i} className="w-full h-full border-t border-gray-700/50 col-span-6"></div>)}
            </div>
            {/* Chart Lines */}
            <svg className="absolute inset-0" preserveAspectRatio="none" viewBox="0 0 100 100">
                <path d="M 0 100 Q 25 80, 50 50 T 100 0" stroke="hsl(var(--primary) / 0.7)" fill="none" strokeWidth="2" className="draw-on-hover" style={{ strokeDasharray: 200, strokeDashoffset: 200 }} />
                <path d="M 0 100 Q 30 90, 55 60 T 100 30" stroke="hsl(var(--accent))" fill="none" strokeWidth="2.5" className="draw-on-hover-delay" style={{ strokeDasharray: 200, strokeDashoffset: 200 }} />
            </svg>
        </div>
        <div className="flex justify-between text-gray-400 text-xs pt-1">
            <span>Inicio</span>
            <span>Fecha Actual</span>
            <span>Fin</span>
        </div>
    </div>
);


const AnimatedClientDashboard = () => (
    <div className="simulation-container group aspect-[4/3] w-full rounded-lg bg-gray-800/80 backdrop-blur-sm p-4 flex flex-col gap-4 shadow-2xl border border-gray-700 overflow-hidden">
        <div className="flex justify-between items-center animate-slide-in-up animation-delay-100">
            <h3 className="text-white font-bold">Panel de Cliente: Obra Central</h3>
            <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-gray-600"></div>
                <div className="w-20 h-4 rounded-md bg-gray-600"></div>
            </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
            <div className="p-3 rounded-lg bg-gray-700/50 animate-slide-in-up animation-delay-200 space-y-2">
                <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>Progreso General</span>
                    <TrendingUp className="h-4 w-4" />
                </div>
                <div className="text-xl font-bold text-white">72.5%</div>
                <Progress value={72.5} className="h-1.5" />
            </div>
             <div className="p-3 rounded-lg bg-gray-700/50 animate-slide-in-up animation-delay-300 space-y-2">
                 <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>Días Restantes</span>
                    <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="text-xl font-bold text-white">42</div>
                <div className="w-full h-1.5 rounded-full bg-gray-600"></div>
            </div>
        </div>
         <div className="p-3 rounded-lg bg-gray-700/50 flex-grow animate-slide-in-up animation-delay-400">
             <div className="text-xs text-gray-400 mb-2 flex items-center gap-2"><Bell className="h-4 w-4" />Alertas</div>
             <div className="space-y-2">
                <div className="flex justify-between items-center text-sm opacity-0 group-hover:opacity-100 animate-alert-item animation-delay-100">
                    <span className="text-orange-400">Partida Retrasada: H-102</span>
                    <span className="text-xs font-mono py-0.5 px-1.5 rounded bg-orange-500/20 text-orange-400">-2d</span>
                </div>
                 <div className="flex justify-between items-center text-sm opacity-0 group-hover:opacity-100 animate-alert-item animation-delay-200">
                    <span className="text-blue-400">Nuevo Documento: EP-05</span>
                    <span className="text-xs font-mono py-0.5 px-1.5 rounded bg-blue-500/20 text-blue-400">Hoy</span>
                </div>
                 <div className="flex justify-between items-center text-sm opacity-0 group-hover:opacity-100 animate-alert-item animation-delay-300">
                    <span className="text-gray-300">Próximo Hito: Entrega Obra Gruesa</span>
                    <span className="text-xs font-mono py-0.5 px-1.5 rounded bg-gray-500/20 text-gray-400">+5d</span>
                </div>
             </div>
        </div>
    </div>
);


export default function MarketingHomePage() {
  return (
    <div className="flex-1 bg-background">
       <section className="relative h-[70vh] min-h-[550px] flex items-center justify-center text-center text-white overflow-hidden">
        <div className="absolute inset-0 bg-gray-900 animate-gradient-bg"></div>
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
                <div className="grid md:grid-cols-2 gap-10 lg:gap-20 items-center">
                    <div>
                        <h3 className="text-2xl font-bold font-headline mb-4">Curva S de Avance en Tiempo Real</h3>
                        <p className="text-muted-foreground mb-6">Compara el avance programado con el avance real de tu obra de un solo vistazo. Detecta desviaciones a tiempo y toma decisiones informadas para mantener tu proyecto en curso y dentro del presupuesto.</p>
                    </div>
                     <AnimatedCurveS />
                </div>

                {/* Simulación 2: Portal de Cliente */}
                 <div className="grid md:grid-cols-2 gap-10 lg:gap-20 items-center">
                     <div className="order-last md:order-first">
                        <AnimatedClientDashboard />
                    </div>
                    <div className="md:pl-8">
                        <h3 className="text-2xl font-bold font-headline mb-4">Portal de Clientes Transparente</h3>
                        <p className="text-muted-foreground mb-6">Ofrece a tus mandantes un dashboard exclusivo donde pueden seguir el progreso, ver informes, revisar estados de pago y comunicarse directamente contigo. Transparencia que genera confianza.</p>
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
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slide-in-up {
            from { opacity: 0; transform: translateY(30px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes gradient-bg {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }
        @keyframes draw {
            to { stroke-dashoffset: 0; }
        }
        .text-shadow-lg { text-shadow: 0px 4px 6px rgba(0, 0, 0, 0.4); }
        .text-shadow-md { text-shadow: 0px 2px 4px rgba(0, 0, 0, 0.3); }
        
        .animate-fade-in-up { animation: fade-in-up 0.8s ease-out forwards; opacity: 0; }
        .animate-slide-in-up { animation: slide-in-up 0.6s ease-out forwards; opacity: 0; }
        
        .animate-gradient-bg {
            background: linear-gradient(-45deg, #1a202c, #2d3748, #4a5568, #2d3748);
            background-size: 400% 400%;
            animation: gradient-bg 15s ease infinite;
        }

        .simulation-container:hover .draw-on-hover {
            animation: draw 1.5s ease-out forwards;
        }
        .simulation-container:hover .draw-on-hover-delay {
            animation: draw 1.5s ease-out forwards 0.3s;
        }

        .animate-alert-item {
          animation: fade-in-up 0.5s ease-out forwards;
        }

        .animation-delay-100 { animation-delay: 0.1s; }
        .animation-delay-200 { animation-delay: 0.2s; }
        .animation-delay-300 { animation-delay: 0.3s; }
        .animation-delay-400 { animation-delay: 0.4s; }
        .animation-delay-600 { animation-delay: 0.6s; }
      `}</style>
    </div>
  );
}
