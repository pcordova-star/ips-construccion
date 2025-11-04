
import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import type { Curricula, UserDoc, Site, Course, Enrollment } from '../../src/types/capacitacion';

if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

type Estado = 'pendiente'|'en_curso'|'aprobado'|'vencido';

function uniq<T>(arr:T[]) { return Array.from(new Set(arr)); }

export const assignCourses = onCall(
  { region: "us-central1" },
  async (req) => {
    const caller = req.auth?.token as any;
    if (!caller) throw new HttpsError("unauthenticated","No autenticado");
    const orgId = (caller.orgs?.[0] as string) || "";
    if (!orgId) throw new HttpsError("permission-denied","Sin organización activa");

    const { userId, siteId } = (req.data ?? {}) as { userId: string; siteId: string; };
    if (!userId || !siteId) throw new HttpsError("invalid-argument","userId y siteId son obligatorios");

    const [userDoc, siteDoc] = await Promise.all([
      db.collection('users').doc(userId).get(),
      db.collection('obras').doc(siteId).get() // <-- CHANGED
    ]);

    if (!userDoc.exists) throw new HttpsError("not-found","Usuario no existe");
    if (!siteDoc.exists) throw new HttpsError("not-found","Obra no existe");

    const user = userDoc.data() as UserDoc;
    const site = siteDoc.data() as Site;
    if (user.orgIds && !user.orgIds.includes(orgId)) {
      throw new HttpsError("permission-denied","Usuario no pertenece a la org");
    }

    const cargoId = user.cargoId || null;
    const procesos: string[] = Array.isArray(user.procesos) ? user.procesos : [];
    const peligrosSite: string[] = Array.isArray(site.peligrosCriticos) ? site.peligrosCriticos : [];

    // Carga mallas activas de la org
    const mallasSnap = await db.collection('curricula')
      .where('orgId','==',orgId).where('activo','==',true).get();

    const cursosSet = new Set<string>();

    for (const m of mallasSnap.docs) {
      const malla = m.data() as Curricula;
      const reglas = malla.reglas || [];
      for (const r of reglas) {
        const matchCargo = !r.cargos?.length || (cargoId && r.cargos.includes(cargoId));
        const matchProceso = !r.procesos?.length || (r.procesos.some((p:string)=> procesos.includes(p)));
        const matchPeligro = !r.peligrosCriticos?.length || (r.peligrosCriticos.some((p:string)=> peligrosSite.includes(p)));
        if (matchCargo && matchProceso && matchPeligro) {
          (r.cursosObligatorios||[]).forEach((c:string)=> cursosSet.add(c));
        }
      }
    }

    // Cargar detalles de cursos (vigencia/prerequisitos/habilitante)
    const cursoIds = Array.from(cursosSet);
    if (!cursoIds.length) return { ok:true, assigned: [], updated: [], reason:'no_rules_match' };
    
    // Firestore 'in' query has a limit of 10 elements. We will handle batches if needed, but for now let's keep it simple.
    const coursePromises = cursoIds.map(id => db.collection('courses').doc(id).get());
    const courseSnapshots = await Promise.all(coursePromises);
    const allCourses = courseSnapshots
      .filter(d => d.exists)
      .map(d=> ({ id:d.id, ...d.data() as any }));

    // agregar prerequisitos transitivamente (simple: una pasada)
    const prereqIds = uniq(allCourses.flatMap(c=> c.prerequisitos||[]));
    for (const id of prereqIds) cursosSet.add(id);

    // Releer final
    const finalIds = Array.from(cursosSet);
    const now = admin.firestore.Timestamp.now();

    // Handle 'in' query limit by chunking
    const existingEnrollmentsMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    const idChunks: string[][] = [];
    for (let i = 0; i < finalIds.length; i += 10) {
        idChunks.push(finalIds.slice(i, i + 10));
    }
    
    for (const chunk of idChunks) {
        if (chunk.length > 0) {
            const enrQuery = await db.collection('enrollments')
                .where('orgId', '==', orgId)
                .where('userId', '==', userId)
                .where('courseId', 'in', chunk)
                .get();
            enrQuery.docs.forEach(d => existingEnrollmentsMap.set(d.get('courseId'), d));
        }
    }

    const assigned:string[] = [];
    const updated:string[] = [];
    const batch = db.batch();

    // función para calcular vencimiento
    const getVenceAt = (aprobadoAt: admin.firestore.Timestamp | undefined, vigenciaDias?: number) => {
      if (!aprobadoAt || !vigenciaDias) return undefined;
      const ms = aprobadoAt.toMillis() + (vigenciaDias*24*60*60*1000);
      return admin.firestore.Timestamp.fromMillis(ms);
    };

    // Para cada curso requerido, crear/ajustar enrollment
    const allRequiredCoursesSnap = await Promise.all(finalIds.map(id => db.collection('courses').doc(id).get()));
    for (const courseDoc of allRequiredCoursesSnap) {
      if (!courseDoc.exists) continue;
      const course = courseDoc.data() as Course;
      const cid = courseDoc.id;
      const vig = course.vigenciaDias as number|undefined;

      const ex = existingEnrollmentsMap.get(cid);
      if (!ex) {
        const newEnrollmentRef = db.collection('enrollments').doc();
        batch.set(newEnrollmentRef, {
          orgId, userId, courseId: cid,
          estado: 'pendiente' as Estado,
          progreso: 0,
          updatedAt: now,
          origen: 'malla'
        });
        assigned.push(cid);
      } else {
        const enrollmentData = ex.data() as Enrollment;
        const est = enrollmentData.estado;
        const aprobAt = enrollmentData.aprobadoAt;
        const venceAt = getVenceAt(aprobAt, vig);

        // si está aprobado pero vencido -> marcar vencido
        if (est === 'aprobado' && venceAt && now.toMillis() > venceAt.toMillis()) {
          batch.update(ex.ref, { estado:'vencido', venceAt, updatedAt: now });
          updated.push(cid);
        }
      }
    }
    
    await batch.commit();

    // Actualiza siteIdActual del usuario (opcional)
    await userDoc.ref.set({ siteIdActual: siteId }, { merge: true });

    return { ok:true, assigned, updated };
  }
);
