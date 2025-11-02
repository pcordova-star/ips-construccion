
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/hooks/use-auth";

import {
  GanttChartSquare,
  LayoutDashboard,
  ShieldAlert,
  Package,
  Wrench,
  GraduationCap,
  Users,
  LogOut,
  Menu,
  BadgeCheck,
  ChevronDown,
  ArrowRightLeft,
  Building2,
  ListChecks,
  Loader2,
  DollarSign,
  Banknote,
  Landmark,
  MessageSquare,
  HeartHandshake,
  FileArchive,
  BrainCircuit,
  Truck,
  Settings,
  BookCopy,
  BookMarked,
  Presentation,
  ShieldCheck,
} from "lucide-react";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarTrigger,
  SidebarMenuSubItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Icons } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";


const menuItems = [
  { href: "/dashboard", label: "Panel de Control", icon: LayoutDashboard },
  { href: "/obras", label: "Obras", icon: Building2 },
  { href: "/requerimientos", label: "Requerimientos", icon: MessageSquare },
  { href: "/presupuestos", label: "Presupuestos", icon: Banknote },
  { href: "/programacion", label: "Programación", icon: GanttChartSquare },
  { href: "/precios", label: "Maestro de Precios", icon: DollarSign },
  { 
    label: "Calidad", 
    icon: BadgeCheck,
    href: "/calidad",
    subItems: [
        { href: "/calidad/planos", label: "Planos" },
        { href: "/calidad/fichas", label: "Fichas" },
        { href: "/calidad/eett", label: "EETT" },
        { href: "/calidad/rdi", label: "RDI" },
        { href: "/calidad/no-conforme", label: "No Conforme" },
        { href: "/calidad/checklists", label: "Listas de Chequeo" },
        { href: "/calidad/protocolos", label: "Protocolos y Registros" },
        { href: "/calidad/otros", label: "Otros Documentos" },
    ]
  },
  { 
    label: "Prevención de Riesgos", 
    icon: ShieldAlert,
    href: "/riesgos",
    subItems: [
        { href: "/riesgos/checklists", label: "Listas de Chequeo" },
        { href: "/riesgos/mitigacion-ia", label: "Mitigación con IA" },
    ]
  },
  { href: "/ley-karin", label: "Convivencia Laboral", icon: HeartHandshake },
  { href: "/inventario", label: "Inventario", icon: Package },
  { href: "/equipos", label: "Equipos", icon: Wrench },
  { href: "/logistica", label: "Logística", icon: Truck },
  { href: "/personal", label: "Control de Personal", icon: Users },
  { href: "/legal", label: "Doc. Legal", icon: Landmark },
  { 
    label: "Capacitación", 
    icon: GraduationCap,
    href: "/capacitacion",
    subItems: [
        { href: "/capacitacion", label: "Charlas y Firmas" },
        { href: "/capacitacion/charlas", label: "Charlas por Obra" },
        { href: "/admin/capacitacion/catalogo", label: "Catálogo de Cursos" },
    ]
  },
];

const adminMenuItems = [
    { href: "/super-admin", label: "Super Admin", icon: ShieldCheck },
]


export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const { user, userProfile, loading } = useAuth();
  
  React.useEffect(() => {
    if (!loading) {
      if (userProfile?.superadmin && !pathname.startsWith('/super-admin')) {
        router.replace('/super-admin');
      } else if (!userProfile?.superadmin && pathname.startsWith('/super-admin')) {
        router.replace('/dashboard');
      } else if (!userProfile) {
        // This case handles when user might be logged in but has no profile data (e.g. not in a company)
        // You might want to redirect them to a specific page or log them out.
        // For now, we'll let the login page handle it if they get redirected.
      }
    }
  }, [userProfile, loading, pathname, router]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast({
        title: "Sesión cerrada",
        description: "Has cerrado sesión exitosamente.",
      });
      router.push('/login');
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo cerrar la sesión.",
        variant: "destructive",
      });
    }
  };
  
  const renderMenuItems = (items: typeof menuItems) => {
    return items.map((item) => (
       item.subItems ? (
           <Collapsible key={item.label} className="w-full" defaultOpen={pathname.startsWith(item.href)}>
              <CollapsibleTrigger asChild>
                  <SidebarMenuButton className="justify-between w-full" isActive={pathname.startsWith(item.href)}>
                      <div className="flex items-center gap-2">
                          <item.icon />
                          <span>{item.label}</span>
                      </div>
                      <ChevronDown className="h-4 w-4 data-[state=open]:rotate-180 transition-transform group-data-[collapsible=icon]:hidden" />
                  </SidebarMenuButton>
              </CollapsibleTrigger>
              <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.subItems.map(subItem => (
                      <SidebarMenuSubItem key={subItem.href}>
                          <SidebarMenuSubButton asChild isActive={pathname === subItem.href}>
                            <Link href={subItem.href}>{subItem.label}</Link>
                          </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
              </CollapsibleContent>
          </Collapsible>
      ) : (
          <SidebarMenuItem key={item.href}>
          <SidebarMenuButton
              asChild
              isActive={pathname === item.href}
              tooltip={{ children: item.label }}
          >
              <Link href={item.href}>
              <item.icon />
              <span>{item.label}</span>
              </Link>
          </SidebarMenuButton>
          </SidebarMenuItem>
      )
    ));
  }

  const sidebarContent = (
    <>
      <SidebarHeader className="flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="text-xl font-bold font-headline text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            PCG
          </span>
        </Link>
         <div className="group-data-[collapsible=icon]:hidden">
           <SidebarTrigger/>
         </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {renderMenuItems(menuItems)}
          {userProfile?.superadmin && <SidebarSeparator />}
          {userProfile?.superadmin && renderMenuItems(adminMenuItems)}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={handleLogout}>
              <LogOut />
              <span>Cerrar Sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando credenciales...</p>
      </div>
    );
  }

  // If user is superadmin but not on a super-admin page yet, show a redirecting state
  if (userProfile?.superadmin && !pathname.startsWith('/super-admin')) {
      return (
        <div className="flex h-screen w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="ml-2">Redirigiendo al panel de administrador...</p>
        </div>
      );
  }


  return (
    <SidebarProvider>
    <div className="md:flex">
        <Sidebar variant="sidebar" collapsible="icon" className="group-data-[state=expanded]:border-r">
        {sidebarContent}
        </Sidebar>
        <div className="flex-1 flex flex-col">
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background px-4 sm:px-6">
             <div className="md:hidden">
                <Sheet>
                    <SheetTrigger asChild>
                        <Button size="icon" variant="outline">
                            <Menu className="h-5 w-5" />
                            <span className="sr-only">Abrir menú</span>
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="left" className="sm:max-w-xs p-0">
                        <SheetTitle className="sr-only">Menú de Navegación</SheetTitle>
                        {sidebarContent}
                    </SheetContent>
                </Sheet>
             </div>

            <div className="flex w-full items-center gap-4 md:ml-auto md:gap-2 lg:gap-4">
                <div className="ml-auto flex-1 sm:flex-initial">
                    <div className="relative">
                        <SidebarTrigger className="hidden md:flex"/>
                    </div>
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                    <Button variant="secondary" size="icon" className="rounded-full">
                        <Avatar>
                            <AvatarImage src={user?.photoURL || ''} alt="Avatar de usuario"/>
                            <AvatarFallback>{user?.email?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                        </Avatar>
                        <span className="sr-only">Toggle user menu</span>
                    </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                    <DropdownMenuLabel>{user?.displayName || user?.email}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem>Configuración</DropdownMenuItem>
                    <DropdownMenuItem>Soporte</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout}>
                        <LogOut className="mr-2 h-4 w-4"/>
                        Cerrar Sesión
                    </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
          </header>
          <main className="flex-1 overflow-auto">
              {children}
          </main>
        </div>
    </div>
    </SidebarProvider>
  );
}
