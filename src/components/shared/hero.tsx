
"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { type Container, type ISourceOptions } from "@tsparticles/engine";
import { loadSlim } from "@tsparticles/slim";
import { Button } from '@/components/ui/button';
import { ArrowRight, Download, PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';

export function Hero() {
  const [init, setInit] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => {
      setInit(true);
    });
  }, []);

  const particlesLoaded = async (container?: Container): Promise<void> => {
    // console.log(container);
  };

  const options: ISourceOptions = useMemo(
    () => ({
      background: {
        color: {
          value: "hsl(var(--background))",
        },
      },
      fpsLimit: 60,
      interactivity: {
        events: {
          onHover: {
            enable: true,
            mode: "grab",
          },
          resize: true,
        },
        modes: {
          grab: {
            distance: 140,
            links: {
                opacity: 0.3
            }
          },
        },
      },
      particles: {
        color: {
          value: "hsl(var(--primary))",
        },
        links: {
          color: "hsl(var(--primary))",
          distance: 150,
          enable: true,
          opacity: 0.1,
          width: 1,
        },
        move: {
          direction: "none",
          enable: true,
          outModes: {
            default: "bounce",
          },
          random: false,
          speed: 1,
          straight: false,
        },
        number: {
          density: {
            enable: true,
            area: 800,
          },
          value: 80,
        },
        opacity: {
          value: 0.1,
        },
        shape: {
          type: "circle",
        },
        size: {
          value: { min: 1, max: 3 },
        },
      },
      detectRetina: true,
    }),
    [],
  );

  if (init) {
    return (
      <section className="relative h-svh min-h-[700px] flex items-center justify-center text-center text-foreground overflow-hidden">
        <div className="absolute inset-0 z-0">
            <Particles
                id="tsparticles"
                particlesLoaded={particlesLoaded}
                options={options}
            />
        </div>
        <div className="relative z-10 p-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          >
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-headline">
              Revoluciona la gestión de tu constructora con tecnología de otro nivel
            </h1>
            <p className="mt-6 max-w-3xl mx-auto text-lg md:text-xl text-muted-foreground">
              PCG es la plataforma integral que digitaliza y optimiza cada fase de tus proyectos. Control total, desde el presupuesto hasta la entrega.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease: 'easeOut' }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Button size="lg" asChild className="shadow-lg shadow-primary/20">
              <a href="mailto:paulo@ipsconstruccion.cl">
                Solicitar Demo
                <ArrowRight className="ml-2 h-5 w-5" />
              </a>
            </Button>
             <Button size="lg" variant="outline" asChild>
                <Link href="#modulos">
                    <Download className="ml-2 h-5 w-5" />
                    Explorar Módulos
                </Link>
            </Button>
          </motion.div>
        </div>
      </section>
    );
  }

  return <div className="h-svh w-full bg-background" />;
}
