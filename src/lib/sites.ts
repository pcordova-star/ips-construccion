
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';

// Helper to get the active organization ID from the user's custom claims
async function getActiveOrgId(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  
  // Force a refresh of the token to get the latest claims
  const tokenResult = await user.getIdTokenResult(true);
  const claims = tokenResult.claims;

  // For now, we assume the user belongs to one organization.
  // In a multi-org setup, this would need to get the currently selected org from UI state.
  const claimOrgs = (claims?.orgs as string[] | undefined) ?? [];
  return claimOrgs[0] ?? null;
}

type SiteTipo = 'obra'|'planta'|'faena';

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
  const orgId = await getActiveOrgId();

  if (!orgId) {
    // This check prevents sending an undefined orgId to Firestore.
    throw new Error('No se pudo determinar la organización activa del usuario. Por favor, asegúrate de haber iniciado sesión correctamente.');
  }

  const payload = {
    orgId,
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
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined) {
      throw new Error(`El campo '${key}' es indefinido. Todos los campos deben tener un valor (o ser nulos/vacíos).`);
    }
  });

  return addDoc(collection(db, 'sites'), payload);
}
