
import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import type { Curricula, UserDoc, Site, Course, Enrollment } from '../../src/types/capacitacion';

if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

export const assignCourses = onCall({ region: "us-central1" }, async (req) => {
  if (!req.auth?.token) {
    throw new HttpsError("unauthenticated", "No autenticado.");
  }

  const { userId, siteId } = req.data;
  if (!userId || !siteId) {
    throw new HttpsError("invalid-argument", "Se requieren userId y siteId.");
  }

  const claims = req.auth.token as any;
  const orgId = (claims.orgs?.[0] as string) || "";
  if (!orgId) {
    throw new HttpsError("permission-denied", "Usuario sin organización.");
  }

  try {
    // 1. Cargar contexto
    const userDocSnap = await db.collection('users').doc(userId).get();
    if (!userDocSnap.exists) throw new HttpsError("not-found", "Usuario no encontrado.");
    const user = userDocSnap.data() as UserDoc;

    const siteDocSnap = await db.collection('sites').doc(siteId).get();
    if (!siteDocSnap.exists) throw new HttpsError("not-found", "Sitio no encontrado.");
    const site = siteDocSnap.data() as Site;

    // 2. Cargar Mallas y Cursos
    const curriculaQuery = db.collection('curricula').where('orgId', '==', orgId).where('activo', '==', true);
    const coursesQuery = db.collection('courses').where('orgId', '==', orgId);
    
    const [curriculaSnap, coursesSnap] = await Promise.all([curriculaQuery.get(), coursesQuery.get()]);
    
    const allCurricula = curriculaSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Curricula);
    const allCourses = coursesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Course);
    const coursesMap = new Map(allCourses.map(c => [c.id, c]));

    // 3. Evaluar reglas y recolectar cursos requeridos
    const requiredCourseIds = new Set<string>();
    const userCargoId = user.cargoId;
    const userProcesos = user.procesos || [];
    const sitePeligros = site.peligrosCriticos || [];

    for (const curricula of allCurricula) {
      for (const rule of curricula.reglas) {
        const cargoMatch = rule.cargos.length === 0 || (userCargoId && rule.cargos.includes(userCargoId));
        const procesoMatch = rule.procesos.length === 0 || userProcesos.some(p => rule.procesos.includes(p));
        const peligroMatch = rule.peligrosCriticos.length === 0 || sitePeligros.some(p => rule.peligrosCriticos.includes(p));
        
        if (cargoMatch && procesoMatch && peligroMatch) {
          rule.cursosObligatorios.forEach(courseId => requiredCourseIds.add(courseId));
        }
      }
    }
    
    // 4. Crear/actualizar enrollments
    const enrollmentsRef = db.collection('enrollments');
    const userEnrollmentsQuery = enrollmentsRef.where('orgId', '==', orgId).where('userId', '==', userId);
    const userEnrollmentsSnap = await userEnrollmentsQuery.get();
    const existingEnrollments = userEnrollmentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Enrollment);
    const existingEnrollmentsMap = new Map(existingEnrollments.map(e => [e.courseId, e]));

    const batch = db.batch();
    const changes = [];

    for (const courseId of requiredCourseIds) {
      const existing = existingEnrollmentsMap.get(courseId);
      const course = coursesMap.get(courseId);

      if (!course) continue; // Skip if course doesn't exist

      if (!existing) {
        // Crear nuevo enrollment
        const newEnrollmentRef = enrollmentsRef.doc();
        const newEnrollment: Omit<Enrollment, 'id'> = {
          orgId, userId, courseId,
          estado: 'pendiente',
          progreso: 0,
          updatedAt: admin.firestore.FieldValue.serverTimestamp() as admin.firestore.Timestamp,
          origen: 'malla'
        };
        batch.set(newEnrollmentRef, newEnrollment);
        changes.push({ action: 'created', courseId, courseTitle: course.titulo });

      } else if (existing.estado === 'vencido') {
        // Recertificación: Crear un nuevo enrollment pendiente
        const newEnrollmentRef = enrollmentsRef.doc();
        const newEnrollment: Omit<Enrollment, 'id'> = {
           orgId, userId, courseId,
           estado: 'pendiente',
           progreso: 0,
           updatedAt: admin.firestore.FieldValue.serverTimestamp() as admin.firestore.Timestamp,
           origen: 'malla'
        };
        batch.set(newEnrollmentRef, newEnrollment);
        changes.push({ action: 're-assigned', courseId, courseTitle: course.titulo });

      } else if (existing.estado === 'aprobado' && course.vigenciaDias && existing.aprobadoAt) {
        // Verificar si está por vencer o ya venció
        const venceAt = new Date(existing.aprobadoAt.toMillis());
        venceAt.setDate(venceAt.getDate() + course.vigenciaDias);

        if (new Date() > venceAt) {
          // Marcar como vencido
          const enrollmentRef = enrollmentsRef.doc(existing.id);
          batch.update(enrollmentRef, { estado: 'vencido', venceAt: admin.firestore.Timestamp.fromDate(venceAt) });
          changes.push({ action: 'expired', courseId, courseTitle: course.titulo });
        }
      }
    }

    await batch.commit();

    return { success: true, message: "Asignación de cursos completada.", changes };

  } catch (error: any) {
    console.error("assignCourses error:", { code: error?.code, message: error?.message, stack: error?.stack });
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", "Error interno al asignar cursos.", error.message);
  }
});
