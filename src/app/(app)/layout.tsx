"use client";

import * as React from "react";
import { AppShell } from "@/components/app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  // Temporalmente eliminado el guard de autenticación para depuración
  console.log("[AppLayout] AUTH GUARD TEMPORARILY DISABLED FOR DEBUGGING");
  return <AppShell>{children}</AppShell>;
}
