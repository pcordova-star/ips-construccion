
"use client";

import Link from "next/link";
import { Icons } from "@/components/icons";
import { usePathname } from "next/navigation";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    
    // Only apply this layout to the root marketing page
    if (pathname !== '/') {
        return <>{children}</>;
    }

    return (
        <div className="flex flex-col min-h-screen">
        <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container flex h-16 items-center">
            <div className="mr-4 flex">
                <Link href="/" className="mr-6 flex items-center space-x-2">
                <Icons.logo width={40} height={40} />
                <span className="font-bold sm:inline-block text-lg">PCG</span>
                </Link>
            </div>
            <nav className="flex-1 items-center space-x-6 hidden md:flex">
                <Link
                href="#modulos"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                Módulos
                </Link>
                <Link
                href="#beneficios"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                Beneficios
                </Link>
            </nav>
            <div className="flex flex-1 items-center justify-end space-x-2">
                <Link href="/login" className="px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90">
                    Acceder a la Plataforma
                </Link>
            </div>
            </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="py-6 md:px-8 md:py-0 bg-background border-t">
            <div className="container flex flex-col items-center justify-between gap-4 md:h-24 md:flex-row">
            <p className="text-balance text-center text-sm leading-loose text-muted-foreground md:text-left">
                © {new Date().getFullYear()} IPS Constructora. Todos los derechos
                reservados.
            </p>
            <p className="text-balance text-center text-sm leading-loose text-muted-foreground md:text-left">
                Contacto:{" "}
                <a
                href="mailto:paulo@ipsconstruccion.cl"
                className="font-medium underline underline-offset-4"
                >
                paulo@ipsconstruccion.cl
                </a>{" "}
                |{" "}
                <a
                href="https://www.ipsconstruccion.cl"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-4"
                >
                www.ipsconstruccion.cl
                </a>
            </p>
            </div>
        </footer>
        </div>
    )
}
