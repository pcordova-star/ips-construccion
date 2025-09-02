"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Package, GanttChartSquare, AlertTriangle, ClipboardList, BadgeCheck, ShieldCheck, Wrench, Users, GraduationCap } from 'lucide-react';
import Link from "next/link";
import { RecentActivity } from "./components/recent-activity";
import { collection, getDocs, query, where, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { differenceInDays } from 'date-fns';

export default function Dashboard() {
  const [programCompliance, setProgramCompliance] = React.useState(0);
  const [openRisks, setOpenRisks] = React.useState(0);
  const [totalBudget, setTotalBudget] = React.useState(0);
  const [stockStatus, setStockStatus] = React.useState({ percentage: 100, label: "Niveles normales" });

  React.useEffect(() => {
    const fetchDashboardData = async () => {
      // Program Compliance
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const tasksQuery = query(collection(db, "tasks"));
      const tasksSnapshot = await getDocs(tasksQuery);
      let totalPlannedProgress = 0;
      let totalActualProgress = 0;

      tasksSnapshot.docs.forEach(doc => {
          const task = doc.data();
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
      setProgramCompliance(compliance);


      // Open Risks
      const risksQuery = query(
          collection(db, "nonConformities"),
          where("status", "==", "Abierta")
      );
      const risksSnapshot = await getDocs(risksQuery);
      setOpenRisks(risksSnapshot.size);
      
      // Total Budget from all obras
      const obrasQuery = query(collection(db, "obras"));
      const obrasSnapshot = await getDocs(obrasQuery);
      const budget = obrasSnapshot.docs.reduce((sum, doc) => sum + (doc.data().amount || 0), 0);
      setTotalBudget(budget);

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
    };

    fetchDashboardData();
  }, []);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">Panel de Control</h2>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <Link href="/programacion" className="block">
          <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
             <ClipboardList className="h-8 w-8 text-primary" />
            <div className="text-xl font-bold">Programación</div>
            <p className="text-xs text-muted-foreground mt-1">
              Planificación y seguimiento de obras.
            </p>
          </Card>
        </Link>
        <Link href="/calidad" className="block">
           <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
             <BadgeCheck className="h-8 w-8 mb-3 text-primary" />
            <div className="text-xl font-bold">Calidad</div>
            <p className="text-xs text-muted-foreground mt-1">
              Gestión de no conformidades y mejoras.
            </p>
          </Card>
        </Link>
        <Link href="/riesgos" className="block">
          <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
            <ShieldCheck className="h-8 w-8 mb-3 text-primary" />
            <div className="text-xl font-bold">Prevención de Riesgos</div>
            <p className="text-xs text-muted-foreground mt-1">
              Identificación y mitigación de riesgos.
            </p>
          </Card>
        </Link>
         <Link href="/inventario" className="block">
          <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
            <Package className="h-8 w-8 mb-3 text-primary" />
            <div className="text-xl font-bold">Inventario</div>
            <p className="text-xs text-muted-foreground mt-1">
              Control de materiales y bodega.
            </p>
          </Card>
        </Link>
         <Link href="/equipos" className="block">
          <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
            <Wrench className="h-8 w-8 mb-3 text-primary" />
            <div className="text-xl font-bold">Equipos</div>
            <p className="text-xs text-muted-foreground mt-1">
              Gestión de maquinaria y herramientas.
            </p>
          </Card>
        </Link>
        <Link href="/personal" className="block">
          <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
            <Users className="h-8 w-8 mb-3 text-primary" />
            <div className="text-xl font-bold">Personal</div>
            <p className="text-xs text-muted-foreground mt-1">
              Control de personal propio y subcontratos.
            </p>
          </Card>
        </Link>
         <Link href="/capacitacion" className="block">
          <Card className="h-full bg-muted hover:bg-muted/50 transition-colors flex flex-col justify-center items-center p-6 text-center">
            <GraduationCap className="h-8 w-8 mb-3 text-primary" />
            <div className="text-xl font-bold">Capacitación</div>
            <p className="text-xs text-muted-foreground mt-1">
              Registro y seguimiento de capacitaciones.
            </p>
          </Card>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Presupuesto del Proyecto
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalBudget.toLocaleString('es-CL')}</div>
            <p className="text-xs text-muted-foreground">
              Suma de montos de todas las obras.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Cumplimiento del Programa
            </CardTitle>
            <GanttChartSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{programCompliance}%</div>
            <p className="text-xs text-muted-foreground">
              Avance real vs. avance planificado.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Riesgos Abiertos</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">+{openRisks}</div>
            <p className="text-xs text-muted-foreground">
              No Conformidades abiertas.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Stock de Materiales
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stockStatus.percentage}%</div>
            <p className="text-xs text-muted-foreground">
              {stockStatus.label}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="col-span-full">
          <CardHeader>
            <CardTitle>Actividad Reciente</CardTitle>
          </CardHeader>
          <CardContent>
            <RecentActivity />
          </CardContent>
        </Card>
    </div>
  );
}

    