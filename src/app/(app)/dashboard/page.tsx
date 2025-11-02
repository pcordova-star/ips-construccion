
"use client";

import * as React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DollarSign, Package, GanttChartSquare, AlertTriangle, ClipboardList, BadgeCheck, ShieldCheck, Wrench, Users, GraduationCap, Building2, ListChecks, FileText, Banknote, Landmark, HeartHandshake, Download } from 'lucide-react';
import Link from "next/link";
import { RecentActivity } from "./components/recent-activity";
import { collection, getDocs, query, where, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy, collectionGroup, limit } from 'firebase/firestore';
import { db } from "@/lib/firebase";
import { differenceInDays, format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Progress } from '@/components/ui/progress';
import { AppTour, TourStep } from '@/components/shared/app-tour';
import { Icons } from '@/components/icons';
import { motion } from "framer-motion";
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';

type SiteCompliance = {
  id: string;
  name: string;
  compliance: number;
}

type SupportDocument = {
    id: string;
    fileName: string;
    fileUrl: string;
    createdAt: Timestamp;
    siteName: string;
    paymentStatusCorrelative: number;
}

const tourSteps: TourStep[] = [
  {
    title: "¡Bienvenido al Panel de Control!",
    description: (
      <p>Este es tu centro de operaciones. Desde aquí puedes acceder a todos los módulos principales de la aplicación. ¡Demos un vistazo rápido!</p>
    ),
  },
  {
    title: "Gestión de Sitios",
    description: (
      <p>En la sección de <strong className="text-primary">Sitios</strong>, puedes crear y administrar todos tus proyectos, plantas o faenas. Es el punto de partida para todo lo demás.</p>
    ),
  },
  {
    title: "Creación de Presupuestos",
    description: (
       <p>El módulo de <strong className="text_primary">Presupuestos</strong> te permite generar cotizaciones detalladas para tus clientes. Estos presupuestos alimentarán tu base de datos de precios.</p>
    ),
  },
  {
    title: "Programación y Avance",
    description: (
      <p>En <strong className="text-primary">Programación</strong>, podrás crear la carta Gantt de tus proyectos, registrar avances diarios y visualizar la "Curva S" de progreso.</p>
    ),
  },
   {
    title: "¡Todo Listo!",
    description: (
      <p>Has completado el recorrido inicial. Explora los demás módulos para descubrir todo el potencial de la plataforma. ¡Éxito en tus proyectos!</p>
    ),
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      duration: 0.3,
    },
  },
};

function DashboardContent() {
  const { user } = useAuth();
  const [programCompliance, setProgramCompliance] = React.useState<SiteCompliance[]>([]);
  const [openRisks, setOpenRisks] = React.useState(0);
  const [totalBudget, setTotalBudget] = React.useState(0);
  const [stockStatus, setStockStatus] = React.useState({ percentage: 100, label: "Niveles normales" });
  const [recentDocs, setRecentDocs] = React.useState<SupportDocument[]>([]);
  
  React.useEffect(() => {
    const fetchDashboardData = async () => {
      // Program Compliance per Site
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const sitesQuery = query(collection(db, "sites"));
      const tasksQuery = query(collection(db, "tasks"));

      const [sitesSnapshot, tasksSnapshot] = await Promise.all([getDocs(sitesQuery), getDocs(tasksQuery)]);

      const sites = sitesSnapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as {name: string}) }));
      const tasks = tasksSnapshot.docs.map(doc => doc.data() as { siteId: string; start: Timestamp; end: Timestamp; progress: number; });
      
      const complianceBySite = sites.map(site => {
        const siteTasks = tasks.filter(t => t.siteId === site.id);
        if (siteTasks.length === 0) {
            return { id: site.id, name: site.name, compliance: 100 };
        }
        
        let totalPlannedProgress = 0;
        let totalActualProgress = 0;

        siteTasks.forEach(task => {
            const startDate = task.start.toDate();
            const endDate = task.end.toDate();
            
            if (today >= startDate) {
                const duration = differenceInDays(endDate, startDate) + 1;
                const daysPassed = differenceInDays(today, startDate) + 1;
                const plannedProgress = duration > 0 ? Math.min(1, daysPassed / duration) * 100 : (today >= endDate ? 100 : 0);
                totalPlannedProgress += plannedProgress;
                totalActualProgress += task.progress;
            }
        });

        const compliance = totalPlannedProgress > 0 ? Math.round((totalActualProgress / totalPlannedProgress) * 100) : 100;
        return { id: site.id, name: site.name, compliance };
      });

      setProgramCompliance(complianceBySite);


      // Open Risks
      const risksQuery = query(
          collection(db, "nonConformities"),
          where("status", "==", "Abierta")
      );
      const risksSnapshot = await getDocs(risksQuery);
      setOpenRisks(risksSnapshot.size);
      
      // Total Budget from all sites
      const totalBudgetFromSites = sitesSnapshot.docs.reduce((sum, doc) => sum + (doc.data().amount || 0), 0);
      setTotalBudget(totalBudgetFromSites);

      // Stock Status
      const inventoryQuery = query(collection(db, "inventoryItems"), where("category", "in", ["Material", "EPP"]));
      const inventorySnapshot = await getDocs(inventoryQuery);
      const totalItems = inventorySnapshot.size;
      if (totalItems > 0) {
        const lowStockItems = inventorySnapshot.docs.filter(doc => (doc.data().stock || 0) <= 5).length;
        const healthyStockPercentage = Math.round(((totalItems - lowStockItems) / totalItems) * 100);
        setStockStatus({
            percentage: healthyStockPercentage,
            label: healthyStockPercentage < 80 ? "Revisar niveles" : "Niveles normales"
        });
      }

      // Recent Support Documents
      const recentDocsQuery = query(collectionGroup(db, 'supportDocuments'), orderBy('createdAt', 'desc'), limit(5));
      const recentDocsSnapshot = await getDocs(recentDocsQuery);
      const recentDocsList = recentDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SupportDocument));
      setRecentDocs(recentDocsList);
    };

    fetchDashboardData();
  }, []);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <AppTour steps={tourSteps} storageKey="dashboardTourCompleted" />
      <div className="flex items-center justify-between space-y-2">
        <div className="flex items-center gap-4">
            
            <div>
                <h2 className="text-2xl font-bold tracking-tight font-headline">
                    ¡Bienvenido, {user?.displayName || user?.email || 'Usuario'}!
                </h2>
                <p className="text-muted-foreground">
                    Este es el panel de control. Desde aquí puedes acceder a todos los módulos.
                </p>
            </div>
        </div>
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="outline" disabled>
                        <Download className="mr-2 h-4 w-4" />
                        Descargar Código (Próximamente)
                    </Button>
                </TooltipTrigger>
                <TooltipContent>
                    <p>Esta función se encuentra en el menú principal de la plataforma de Studio.</p>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
      </div>
      
      <motion.div 
        className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 pt-4"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={itemVariants}>
            <Link href="/obras" className="block">
                <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
                    <Building2 className="h-8 w-8 mb-3 text-primary" />
                    <div className="text-xl font-bold">Sitios</div>
                    <p className="text-xs text-muted-foreground mt-1">
                    Gestión y seguimiento de proyectos.
                    </p>
                </Card>
            </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
            <Link href="/presupuestos" className="block">
                <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
                    <Banknote className="h-8 w-8 mb-3 text-primary" />
                    <div className="text-xl font-bold">Presupuestos</div>
                    <p className="text-xs text-muted-foreground mt-1">
                    Creación y gestión de presupuestos.
                    </p>
                </Card>
            </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/programacion" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <ClipboardList className="h-8 w-8 text-primary" />
              <div className="text-xl font-bold">Programación</div>
              <p className="text-xs text-muted-foreground mt-1">
                Planificación y seguimiento de obras.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
            <Link href="/programacion/estado-pago" className="block">
                <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
                    <FileText className="h-8 w-8 mb-3 text-primary" />
                    <div className="text-xl font-bold">Estados de Pago</div>
                    <p className="text-xs text-muted-foreground mt-1">
                    Generación y control de cobros.
                    </p>
                </Card>
            </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
            <Link href="/precios" className="block">
                <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
                    <DollarSign className="h-8 w-8 mb-3 text-primary" />
                    <div className="text-xl font-bold">Maestro de Precios</div>
                    <p className="text-xs text-muted-foreground mt-1">
                    Base de datos histórica de costos.
                    </p>
                </Card>
            </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/calidad" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <BadgeCheck className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Calidad</div>
              <p className="text-xs text-muted-foreground mt-1">
                Gestión de no conformidades y mejoras.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/calidad/checklists" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <ListChecks className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Listas de Chequeo</div>
              <p className="text-xs text-muted-foreground mt-1">
                Protocolos y verificación de calidad.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/riesgos" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <ShieldCheck className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Prevención de Riesgos</div>
              <p className="text-xs text-muted-foreground mt-1">
                Identificación y mitigación de riesgos.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/ley-karin" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <HeartHandshake className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Convivencia Laboral</div>
              <p className="text-xs text-muted-foreground mt-1">
                Protocolos y gestión de Ley Karin.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/inventario" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <Package className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Inventario</div>
              <p className="text-xs text-muted-foreground mt-1">
                Control de materiales y bodega.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/equipos" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <Wrench className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Equipos</div>
              <p className="text-xs text-muted-foreground mt-1">
                Gestión de maquinaria y herramientas.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/personal" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <Users className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Personal</div>
              <p className="text-xs text-muted-foreground mt-1">
                Control de personal propio y subcontratos.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/legal" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <Landmark className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Documentación Legal</div>
              <p className="text-xs text-muted-foreground mt-1">
                Gestión de contratos y documentos legales.
              </p>
            </Card>
          </Link>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Link href="/capacitacion" className="block">
            <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
              <GraduationCap className="h-8 w-8 mb-3 text-primary" />
              <div className="text-xl font-bold">Capacitación</div>
              <p className="text-xs text-muted-foreground mt-1">
                Registro y seguimiento de capacitaciones.
              </p>
            </Card>
          </Link>
        </motion.div>
      </motion.div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Actividad Reciente</CardTitle>
          </CardHeader>
          <CardContent>
            <RecentActivity />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Últimos Documentos de Respaldo</CardTitle>
            <CardDescription>Documentos recientemente subidos a los Estados de Pago.</CardDescription>
          </CardHeader>
          <CardContent>
              <div className="space-y-4">
                  {recentDocs.length > 0 ? (
                      recentDocs.map(doc => (
                          <div key={doc.id} className="flex items-center justify-between">
                              <div className="flex-1 truncate">
                                  <p className="text-sm font-medium truncate" title={doc.fileName}>{doc.fileName}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {doc.siteName} - EEPP N°{doc.paymentStatusCorrelative}
                                  </p>
                              </div>
                               <Button asChild variant="outline" size="sm">
                                  <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                                      <Download className="mr-2 h-3 w-3" />
                                      Descargar
                                  </a>
                               </Button>
                          </div>
                      ))
                  ) : (
                      <p className="text-sm text-muted-foreground text-center py-8">No hay documentos de respaldo recientes.</p>
                  )}
              </div>
          </CardContent>
        </Card>
      </div>
      <Card>
          <CardHeader>
              <CardTitle>Cumplimiento de Plazo por Sitio</CardTitle>
              <CardDescription>Comparación entre el avance real y el avance planificado para cada proyecto activo.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
              {programCompliance.length > 0 ? programCompliance.map(site => (
                  <div key={site.id}>
                      <div className="flex justify-between items-center mb-1">
                          <Link href={`/programacion?siteId=${site.id}`} className="text-sm font-medium hover:underline truncate" title={site.name}>
                              {site.name}
                          </Link>
                          <span className="text-sm font-bold">{site.compliance}%</span>
                      </div>
                      <Progress value={site.compliance} aria-label={`Cumplimiento de ${site.name}`} />
                  </div>
              )) : (
                  <p className="text-sm text-muted-foreground text-center py-4 md:col-span-2">No hay datos de programación para mostrar.</p>
              )}
          </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  const { userProfile, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading) {
      if (userProfile?.superadmin) {
        router.replace('/super-admin');
      }
    }
  }, [userProfile, loading, router]);

  if (loading || userProfile?.superadmin) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Verificando credenciales...</p>
      </div>
    );
  }
  
  if (!userProfile) {
     return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Cargando perfil de usuario...</p>
      </div>
    );
  }

  return <DashboardContent />;
}

    