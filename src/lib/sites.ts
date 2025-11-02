'use client';

import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAuth } from 'firebase/auth';

type SiteTipo = 'obra'|'planta'|'faena';

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const copy: any = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) copy[k] = v;
  }
  return copy;
}

async function resolveOrgId(): Promise<string> {
  const u = getAuth().currentUser;
  if (!u) throw new Error('No autenticado');
  // refresca token para traer claims actuales
  await u.reload();
  const token = await u.getIdTokenResult(true);
  const arr = (token.claims?.orgs as string[] | undefined) ?? [];
  const id = arr[0];
  if (!id || typeof id !== 'string') throw new Error('Usuario sin organización activa');
  return id;
}

interface CreateSiteInput {
  name: string;
  description: string;
  clientName: string;
  clientEmail: string;
  address?: string;
  city?: string;
  amount: number;
  status: "En Estudio" | "Presupuestada" | "Adjudicada";
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
  latitude?: number;
  longitude?: number;
  tipo: SiteTipo;
}


export async function createSite(input: CreateSiteInput) {
  const orgId = await resolveOrgId();

  if (!orgId) {
    throw new Error('No hay organización activa. Selecciona una antes de crear el sitio.');
  }

  const payloadBase = {
    name: input.name?.trim() ?? '',
    description: input.description?.trim(),
    clientName: input.clientName?.trim(),
    clientEmail: input.clientEmail?.trim(),
    address: input.address?.trim() ?? '',
    city: input.city?.trim() ?? '',
    amount: input.amount,
    status: input.status,
    solicitaAnticipo: input.solicitaAnticipo ?? false,
    anticipoPorcentaje: input.anticipoPorcentaje ?? 0,
    latitude: input.latitude,
    longitude: input.longitude,
    tipo: input.tipo ?? 'obra',
  };
  
  const clean = stripUndefined(payloadBase);

  const payload = {
    ...clean,
    orgId,
    createdAt: serverTimestamp(),
  };

  // Verificación dura
  if (!payload.orgId) throw new Error('orgId faltante');
  Object.entries(payload).forEach(([k, v]) => {
    if (v === undefined) throw new Error(`Campo ${k} undefined`);
  });

  return addDoc(collection(db, 'sites'), payload);
}