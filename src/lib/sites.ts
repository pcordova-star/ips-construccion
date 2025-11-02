
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type SiteTipo = 'obra'|'planta'|'faena';

interface CreateSiteInput {
  orgId: string; // orgId is now a required parameter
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
  // The orgId is now passed directly, ensuring it's never undefined here.
  if (!input.orgId) {
    throw new Error('El ID de la organización es obligatorio para crear un sitio.');
  }

  const payload = {
    orgId: input.orgId,
    name: input.name?.trim(),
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
    createdAt: serverTimestamp(),
  };

  // Final sanity check to ensure no undefined values are sent to Firestore.
  // Although the input type should prevent this, it's a good safeguard.
  for (const key in payload) {
    if (payload[key as keyof typeof payload] === undefined) {
      // Allow undefined for optional fields that are not part of the base payload
      if (['latitude', 'longitude'].includes(key)) continue;
      throw new Error(`Error de desarrollo: El campo '${key}' es indefinido. Todos los campos deben tener un valor válido.`);
    }
  }

  return addDoc(collection(db, 'sites'), payload);
}
