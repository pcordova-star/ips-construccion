
import * as admin from 'firebase-admin';
import { onCall } from 'firebase-functions/v2/https';
if (!admin.apps.length) admin.initializeApp();

type Rol = 'admin'|'prevencionista'|'jefe_obra'|'trabajador'|'contratista';

export const setUserOrgRole = onCall<{ uid:string; orgId:string; rol:Rol }>(async (req) => {
  if (!req.auth?.token) {
    throw new Error('No autenticado');
  }

  const { uid, orgId, rol } = req.data;
  // Seguridad: solo admins podrán llamar esto
  const caller = req.auth?.token as any;
  if (!caller?.rolesPorOrg || !caller?.orgs?.includes(orgId) || !['admin','prevencionista'].includes(caller.rolesPorOrg[orgId])) {
    throw new Error('No autorizado');
  }

  const user = await admin.auth().getUser(uid);
  const current = (user.customClaims as any) || {};
  const orgs: string[] = Array.from(new Set([...(current.orgs||[]), orgId]));
  const rolesPorOrg = { ...(current.rolesPorOrg||{}), [orgId]: rol };

  await admin.auth().setCustomUserClaims(uid, { ...current, orgs, rolesPorOrg });

  await admin.firestore().collection('users').doc(uid).set({
    orgIds: orgs, rolesPorOrg, createdAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  return { ok: true, orgs, rolesPorOrg };
});
