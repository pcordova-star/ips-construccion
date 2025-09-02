
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  SidebarMenuSubItem,
  SidebarTrigger,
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
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import React from "react";
import { useAuth } from "@/hooks/use-auth";


const menuItems = [
  { href: "/dashboard", label: "Panel de Control", icon: LayoutDashboard },
  { href: "/programacion", label: "Programación", icon: GanttChartSquare },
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
        { href: "/calidad/otros", label: "Otros Documentos" },
    ]
  },
  { href: "/riesgos", label: "Riesgos", icon: ShieldAlert },
  { href: "/inventario", label: "Inventario", icon: Package },
  { href: "/equipos", label: "Equipos", icon: Wrench },
  { href: "/personal", label: "Control de Personal", icon: Users },
  { href: "/capacitacion", label: "Capacitación", icon: GraduationCap },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const userFallback = user?.email?.charAt(0).toUpperCase() || 'U';

  const sidebarContent = (
    <>
      <SidebarHeader className="flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Icons.logo className="w-8 h-8 text-primary" />
          <span className="text-xl font-bold font-headline text-primary-foreground group-data-[collapsible=icon]:hidden">
            IPS Constructora
          </span>
        </Link>
         <div className="group-data-[collapsible=icon]:hidden">
           <SidebarTrigger/>
         </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {menuItems.map((item) => (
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
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton>
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={`https://placehold.co/40x40.png?text=${userFallback}`} alt={user?.email || ""} />
                    <AvatarFallback>{userFallback}</AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col items-start text-left group-data-[collapsible=icon]:hidden">
                    <span className="font-medium">Jefe de Proyecto</span>
                    <span className="text-xs text-muted-foreground">{user?.email}</span>
                  </div>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="mb-2 w-56" side="top" align="start">
                <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem>Perfil</DropdownMenuItem>
                <DropdownMenuItem>Configuración</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Cerrar Sesión</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );

  return (
    <SidebarProvider>
      <div className="md:flex">
        <Sidebar variant="sidebar" collapsible="icon" className="group-data-[state=expanded]:border-r">
          {sidebarContent}
        </Sidebar>
        <div className="flex-1 flex flex-col">
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6 md:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button size="icon" variant="outline" className="md:hidden">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Alternar Menú</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[280px] flex">
                 <Sidebar variant="sidebar" className="!flex border-0">
                    {sidebarContent}
                  </Sidebar>
              </SheetContent>
            </Sheet>
            <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
              <Icons.logo className="w-6 h-6 text-primary" />
              <span className="font-bold font-headline">IPS Constructora</span>
            </Link>
          </header>
          <main>
             <div className="hidden md:block pl-4 pt-4">
               <SidebarTrigger/>
             </div>
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
