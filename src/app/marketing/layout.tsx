"use client";

import React from "react";
import { 
  Building2, GanttChartSquare, BadgeCheck, DollarSign, Users, Package, ArrowRight, ShieldCheck, 
  MessageSquare, Banknote, ListChecks, Landmark, Wrench, GraduationCap, XCircle, BrainCircuit, TrendingUp, BarChart
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from "framer-motion";
import { Hero } from "@/components/shared/hero";
import { FeatureCard } from "@/components/shared/feature-card";
import Link from "next/link";
import { Icons } from "@/components/icons";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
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
                   <Link href="#modulos" className="transition-colors hover:text-foreground/80 text-foreground/60">Módulos</Link>
                   <Link href="#beneficios" className="transition-colors hover:text-foreground/80 text-foreground/60">Beneficios</Link>
                   <Link href="mailto:paulo@ipsconstruccion.cl" className="transition-colors hover:text-foreground/80 text-foreground/60">Contacto</Link>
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