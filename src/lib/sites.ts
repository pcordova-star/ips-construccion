
'use client';

import { getFunctions, httpsCallable } from "firebase/functions";
import { getApp } from "firebase/app";

// Esta es una forma segura de obtener la app de Firebase inicializada
const app = getApp();
const functions = getFunctions(app, "us-central1");

type SiteStatus = "En Estudio" | "Presupuestada" | "Adjudicada";
type SiteTipo = 'obra' | 'planta' | 'faena';

export interface CreateSiteInput {
  name: string;
  description: string;
  clientName: string;
  clientEmail: string;
  address?: string;
  city?: string;
  amount: number;
  status: SiteStatus;
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
  latitude?: number;
  longitude?: number;
  tipo: SiteTipo;
}
