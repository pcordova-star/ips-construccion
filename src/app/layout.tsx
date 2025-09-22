
"use client";

import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Icons } from "@/components/icons";
import { Button } from "@/components/ui/button";

const fontBody = Inter({
  subsets: ["latin"],
  variable: "--font-body",
});

const fontHeadline = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-headline",
});

// export const metadata: Metadata = {
//   title: "IPS Constructora",
//   description: "ERP para la constructora IPS",
// };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const isMarketingPage = pathname === "/";

  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <title>PCG - Plataforma de Gestión y Construcción</title>
        <meta name="description" content="ERP para la constructora IPS" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className={cn("font-body antialiased", fontBody.variable, fontHeadline.variable)}>
        <div className="flex flex-col min-h-screen bg-background">
          {isMarketingPage && (
            <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
              <div className="container flex h-16 items-center">
                  <div className="mr-4 flex">
                      <Link href="/" className="mr-6 flex items-center space-x-2">
                          <Icons.logo width={40} height={40} />
                          <span className="font-bold sm:inline-block text-lg">
                              PCG
                          </span>
                      </Link>
                  </div>
                  <nav className="flex-1 items-center space-x-6 hidden md:flex">
                      <Link href="#modulos" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">Módulos</Link>
                      <Link href="#beneficios" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">Beneficios</Link>
                  </nav>
                  <div className="flex flex-1 items-center justify-end space-x-2">
                      <Button asChild>
                        <Link href="/login">Acceder a la Plataforma</Link>
                      </Button>
                  </div>
              </div>
          </header>
          )}
          <main className="flex-1">
            {children}
          </main>
          {isMarketingPage && (
             <footer className="py-6 md:px-8 md:py-0 bg-background border-t">
                <div className="container flex flex-col items-center justify-between gap-4 md:h-24 md:flex-row">
                    <p className="text-balance text-center text-sm leading-loose text-muted-foreground md:text-left">
                    © {new Date().getFullYear()} IPS Constructora. Todos los derechos reservados.
                    </p>
                    <p className="text-balance text-center text-sm leading-loose text-muted-foreground md:text-left">
                        Contacto: <a href="mailto:paulo@ipsconstruccion.cl" className="font-medium underline underline-offset-4">paulo@ipsconstruccion.cl</a> | <a href="https://www.ipsconstruccion.cl" target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">www.ipsconstruccion.cl</a>
                    </p>
                </div>
            </footer>
          )}
        </div>
        <Toaster />
      </body>
    </html>
  );
}
