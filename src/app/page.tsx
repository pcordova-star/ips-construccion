
"use client";

import React from "react";
import { 
  Building2, GanttChartSquare, BadgeCheck, DollarSign, Users, Package, ArrowRight, ShieldCheck, 
  MessageSquare, Banknote, ListChecks, Landmark, Wrench, GraduationCap, XCircle, BrainCircuit, TrendingUp, BarChart, Layers, Book
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from "framer-motion";
import { Hero } from "@/components/shared/hero";
import { FeatureCard } from "@/components/shared/feature-card";
import Link from "next/link";
import { Icons } from "@/components/icons";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

function MarketingLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    const navItems = [
      { href: "#modulos", label: "Módulos", icon: Layers },
      { href: "#beneficios", label: "Beneficios", icon: GanttChartSquare },
      { href: "#testimonios", label: "Clientes", icon: Users },
      { href: "mailto:paulo@ipsconstruccion.cl", label: "Contacto", icon: Book },
    ];

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center">
            <div className="mr-4 hidden md:flex">
                <Link href="/" className="mr-6 flex items-center space-x-2">
                    <Icons.logo width={36} height={36}/>
                    <span className="hidden font-bold sm:inline-block">
                        IPS Constructora
                    </span>
                </Link>
                <nav className="flex items-center space-x-6 text-sm font-medium">
                   {navItems.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={cn("transition-colors hover:text-foreground/80",
                         pathname === item.href ? "text-foreground" : "text-foreground/60"
                        )}
                        >
                        {item.label}
                    </Link>
                   ))}
                </nav>
            </div>
             <div className="flex flex-1 items-center justify-between space-x-2 md:justify-end">
                <div className="w-full flex-1 md:w-auto md:flex-none">
                    {/* Mobile nav could go here */}
                </div>
                <nav className="flex items-center">
                    <Button asChild>
                       <Link href="/login">
                         Acceder a la Plataforma <ArrowRight className="ml-2 h-4 w-4" />
                       </Link>
                    </Button>
                </nav>
             </div>
        </div>
      </header>
      <main className="flex-1">
          {children}
      </main>
      <footer className="py-12 bg-muted/20 border-t">
        <div className="container flex flex-col items-center justify-between gap-4 md:flex-row">
            <div className="flex items-center gap-2">
                <Icons.logo width={28} height={28}/>
                <p className="text-center text-sm leading-loose text-muted-foreground md:text-left">
                    © {new Date().getFullYear()} Constructora IPS. Todos los derechos reservados.
                </p>
            </div>
            <p className="text-center text-sm text-muted-foreground md:text-left">
                Innovación y eficiencia para la construcción del futuro.
            </p>
        </div>
      </footer>
    </div>
  );
}


const modules = [
  { icon: Building2, title: 'Gestión de Obras', description: 'Centraliza y administra todos tus proyectos de construcción e ingeniería en un solo lugar.' },
  { icon: MessageSquare, title: 'Portal de Clientes', description: 'Ofrece seguimiento en tiempo real, descarga de documentos y mensajería directa a tus mandantes.' },
  { icon: Banknote, title: 'Gestión de Requerimientos', description: 'Recibe solicitudes de trabajo y cotizaciones de clientes con notificación automática e integrada.' },
  { icon: DollarSign, title: 'Gestión de Presupuestos', description: 'Genera presupuestos detallados por partidas, con costeos precisos y exportación a PDF profesional.' },
  { icon: BarChart, title: 'Maestro de Precios Históricos', description: 'Analiza precios de proyectos anteriores para optimizar costos y generar cotizaciones más competitivas.' },
  { icon: GanttChartSquare, title: 'Programación y Control (Gantt)', description: 'Controla cada fase con cartas Gantt interactivas y seguimiento del avance con la Curva S.' },
  { icon: TrendingUp, title: 'Estados de Pago', description: 'Genera automáticamente estados de pago basados en el avance real, incluyendo IVA y descuentos.' },
  { icon: BadgeCheck, title: 'Gestión de Calidad (ISO 9001)', description: 'Administra y versiona documentos críticos de calidad como planos, EETT, FI y RDI.' },
  { icon: XCircle, title: 'Producto No Conforme', description: 'Registra, sigue y gestiona los costos de productos o servicios no conformes hasta su resolución.' },
  { icon: ListChecks, title: 'Listas de Chequeo Digitales', description: 'Utiliza protocolos y listas de chequeo digitales en terreno, con registro y exportación de evidencia.' },
  { icon: Package, title: 'Gestión de Inventario', description: 'Controla el stock en tiempo real de materiales, herramientas y EPP en tu bodega central.' },
  { icon: Landmark, title: 'Asignación de Recursos', description: 'Transfiere materiales y equipos desde la bodega a cada obra, manteniendo la trazabilidad completa.' },
  { icon: Wrench, title: 'Control de Maquinaria', description: 'Lleva un registro detallado de tus equipos y programa mantenciones para asegurar su operatividad.' },
  { icon: Users, title: 'Administración de Personal', description: 'Gestiona la acreditación y documentación de tu personal y subcontratistas en cada proyecto.' },
  { icon: BrainCircuit, title: 'Mitigación de Riesgos con IA', description: 'Recibe sugerencias de acciones correctivas generadas por IA para mitigar riesgos y no conformidades.' },
];

const benefits = [
  "Ahorro de tiempo y reducción de costos operativos.",
  "Profesionalización de procesos y estandarización de calidad.",
  "Imagen innovadora y transparente frente a tus clientes.",
  "Centralización total de la información, eliminando silos de datos.",
  "Toma de decisiones basada en datos con IA y análisis históricos."
];

export default function MarketingPage() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        duration: 0.5,
      },
    },
  };
  
  return (
    <MarketingLayout>
      <div className="flex-1 bg-background text-foreground">
        <Hero />

        <section id="modulos" className="py-20 md:py-28">
          <div className="container">
            <div className="text-center mb-16 max-w-3xl mx-auto">
              <h2 className="text-3xl md:text-4xl font-bold font-headline tracking-tight">Una Plataforma Completa para la Construcción Moderna</h2>
              <p className="mt-4 text-lg text-muted-foreground">PCG integra cada aspecto de la gestión de obras en módulos especializados, diseñados para trabajar en conjunto y potenciar tu eficiencia.</p>
            </div>
            <motion.div 
              className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              variants={containerVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.1 }}
            >
              {modules.map((feature, index) => (
                <motion.div key={index} variants={itemVariants}>
                  <FeatureCard 
                    icon={feature.icon}
                    title={feature.title}
                    description={feature.description}
                  />
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        <section id="beneficios" className="py-20 md:py-28 bg-muted/30">
          <div className="container">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div className="max-w-xl">
                <h2 className="text-3xl md:text-4xl font-bold font-headline tracking-tight">Transforma tu Operación, Maximiza tu Rentabilidad</h2>
                <p className="mt-4 text-lg text-muted-foreground">PCG no es solo un software, es un socio estratégico que impulsa el crecimiento y la eficiencia de tu constructora.</p>
                <motion.ul 
                  className="mt-8 space-y-4"
                  variants={containerVariants}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.3 }}
                >
                  {benefits.map((benefit, index) => (
                    <motion.li key={index} className="flex items-start gap-3" variants={itemVariants}>
                      <BadgeCheck className="h-6 w-6 text-primary flex-shrink-0 mt-1" />
                      <span className="text-lg text-muted-foreground">{benefit}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              </div>
              <div className="relative flex items-center justify-center h-96">
                  <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.7, delay: 0.2 }}
                      viewport={{ once: true }}
                      className="absolute w-full h-full bg-primary/10 rounded-full blur-3xl"
                  />
                  <BrainCircuit className="h-48 w-48 text-primary/80 relative" />
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 md:py-28 text-center bg-background">
            <div className="container">
                <h2 className="text-3xl md:text-4xl font-bold font-headline">Lleva tu Constructora al Siguiente Nivel</h2>
                <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">Descubre cómo PCG puede optimizar tus procesos, reducir costos y mejorar la relación con tus clientes.</p>
                <motion.div 
                  className="mt-8"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                  viewport={{ once: true }}
                >
                   <Button size="lg" asChild className="shadow-lg shadow-primary/30">
                      <a href="mailto:paulo@ipsconstruccion.cl">
                          Solicita una Demo Gratuita Hoy
                          <ArrowRight className="ml-2 h-5 w-5" />
                      </a>
                  </Button>
                </motion.div>
            </div>
        </section>
      </div>
    </MarketingLayout>
  );
}
