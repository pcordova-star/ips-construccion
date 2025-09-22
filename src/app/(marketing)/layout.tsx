
"use client";

import { Button } from "@/components/ui/button";
import { Icons } from "@/components/icons";
import Link from "next/link";
import { ArrowRight, Book, Users, Layers, GanttChartSquare } from "lucide-react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";


export default function MarketingLayout({ children }: { children: React.ReactNode }) {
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
