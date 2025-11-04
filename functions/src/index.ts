
'use server';
/**
 * @fileOverview Main Cloud Functions file for the project.
 * All Cloud Functions are defined and exported from this file.
 */
import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { Timestamp } from 'firebase-admin/firestore';
import type { Curricula, UserDoc, Site, Course, Enrollment } from './types/capacitacion';
import * as cors from 'cors';

const corsMiddleware = cors({ origin: true });

// Initialize Firebase Admin SDK
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();
const storage = admin.storage();


// --- Helper Functions ---

function isNonEmptyString(v: any): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

function uniq<T>(arr:T[]) { return Array.from(new Set(arr)); }

function pickDeterministicIndex(total: number, seed: string): number {
  if (total <= 0) return 0;
  let h = 2166136261;
  for (let i=0; i<seed.length; i++) h = (h ^ seed.charCodeAt(i)) * 16777619;
  return Math.abs(h) % total;
}


// --- Callable Functions (V2) ---

export const assignCourses = onCall({ region: "us-central1" }, async (req) => {
    const caller = req.auth?.token as any;
    if (!caller) throw new HttpsError("unauthenticated","No autenticado");
    const orgId = (caller.orgs?.[0] as string) || "";
    if (!orgId) throw new HttpsError("permission-denied","Sin organización activa");

    const { userId, siteId } = (req.data ?? {}) as { userId: string; siteId: string; };
    if (!userId || !siteId) throw new HttpsError("invalid-argument","userId y siteId son obligatorios");

    const [userDoc, siteDoc] = await Promise.all([
      db.collection('users').doc(userId).get(),
      db.collection('obras').doc(siteId).get()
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

    const cursoIds = Array.from(cursosSet);
    if (!cursoIds.length) return { ok:true, assigned: [], updated: [], reason:'no_rules_match' };
    
    const coursePromises = cursoIds.map(id => db.collection('courses').doc(id).get());
    const courseSnapshots = await Promise.all(coursePromises);
    const allCourses = courseSnapshots
      .filter(d => d.exists)
      .map(d=> ({ id:d.id, ...d.data() as any }));

    const prereqIds = uniq(allCourses.flatMap(c=> c.prerequisitos||[]));
    for (const id of prereqIds) cursosSet.add(id);

    const finalIds = Array.from(cursosSet);
    const now = admin.firestore.Timestamp.now();

    const existingEnrollmentsMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    const idChunks: string[][] = [];
    for (let i = 0; i < finalIds.length; i += 30) {
        idChunks.push(finalIds.slice(i, i + 30));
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

    const getVenceAt = (aprobadoAt: admin.firestore.Timestamp | undefined, vigenciaDias?: number) => {
      if (!aprobadoAt || !vigenciaDias) return undefined;
      const ms = aprobadoAt.toMillis() + (vigenciaDias*24*60*60*1000);
      return admin.firestore.Timestamp.fromMillis(ms);
    };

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
          estado: 'pendiente' as const,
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

        if (est === 'aprobado' && venceAt && now.toMillis() > venceAt.toMillis()) {
          batch.update(ex.ref, { estado:'vencido', venceAt, updatedAt: now });
          updated.push(cid);
        }
      }
    }
    
    await batch.commit();

    await userDoc.ref.set({ siteIdActual: siteId }, { merge: true });

    return { ok:true, assigned, updated };
});

export const markAttendance = onCall({ region:'us-central1', cors: true }, async (req) => {
  try {
    if (!req.auth?.token) throw new HttpsError('unauthenticated','No autenticado');
    const claims = req.auth.token as any;
    const orgId = claims.orgs?.[0] as string;
    if (!orgId) throw new HttpsError('permission-denied','Sin organización');

    const { sessionId, signatureDataUrl, metodo } = (req.data ?? {}) as {
      sessionId:string; signatureDataUrl?: string; metodo?: 'qr'|'manual'|'nfc';
    };
    if (!sessionId) throw new HttpsError('invalid-argument','sessionId requerido');

    const sessionDoc = await db.collection('sessions').doc(sessionId).get();
    if (!sessionDoc.exists) throw new HttpsError('not-found','Sesión no existe');
    const session = sessionDoc.data() as any;
    if (session.orgId !== orgId) throw new HttpsError('permission-denied','Sesión de otra organización');

    const userId = (req.auth.token as any).user_id || req.auth.uid;

    const dup = await db.collection('attendance')
      .where('orgId','==',orgId).where('sessionId','==',sessionId)
      .where('userId','==',userId).limit(1).get();
    if (!dup.empty) {
      return { ok:true, already:true, docId: dup.docs[0].id };
    }
    
    let firmaUrl: string | null = null;
    if (signatureDataUrl) {
        const matches = signatureDataUrl.match(/^data:(.+);base64,(.+)$/);
        if (matches) {
            const contentType = matches[1];
            const base64Data = matches[2];
            const buffer = Buffer.from(base64Data, 'base64');
            const filePath = `evidence/${orgId}/${sessionId}/firmas/${userId}.png`;
            const file = storage.bucket().file(filePath);

            await file.save(buffer, {
                metadata: { contentType },
                public: true,
            });
            firmaUrl = file.publicUrl();
        }
    }

    const newDocRef = await db.collection('attendance').add({
      orgId, sessionId, userId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metodo: metodo ?? 'qr',
      firmaUrl: firmaUrl
    });

    return { ok:true, docId: newDocRef.id };
  } catch (e:any) {
    console.error('markAttendance> error:', { code:e?.code, msg:e?.message, details:e?.details, data:req?.data });
    if (e instanceof HttpsError) throw e;
    throw new HttpsError('internal','Error interno en asistencia', e?.message ?? String(e));
  }
});

export const sendWelcomeEmail = onCall({ region: "us-central1", cors: true }, async (req) => {
    if (!req.data.email || !req.data.displayName) {
        throw new HttpsError('invalid-argument', 'El email y el nombre son requeridos.');
    }
    const { email, displayName, companyName } = req.data;
    try {
        await admin.firestore().collection('mail').add({
            to: [email],
            message: {
                subject: '¡Bienvenido a la Plataforma de Gestión IPS!',
                html: `<h1>¡Bienvenido a bordo, ${displayName}!</h1><p>Tu cuenta para la empresa <strong>${companyName}</strong> ha sido creada exitosamente. Ahora tienes acceso a nuestras herramientas de gestión de proyectos.</p><p>Inicia sesión y explora todo lo que puedes hacer.</p>`,
            },
        });
        return { success: true };
    } catch (error: any) {
        console.error('Error creating welcome email doc:', error);
        throw new HttpsError('internal', `No se pudo programar el envío del correo de bienvenida: ${error.message}`);
    }
});

export const createSite = onCall({ region: "us-central1", cors: true }, async (req) => {
  try {
    if (!req.auth?.uid) {
      throw new HttpsError("unauthenticated", "El usuario no está autenticado.");
    }
    
    const userDocSnap = await admin.firestore().collection('users').doc(req.auth.uid).get();
    if (!userDocSnap.exists || !userDocSnap.data()?.orgIds?.[0]) {
        throw new HttpsError("failed-precondition", "El usuario no tiene una organización asignada.");
    }
    const orgId = userDocSnap.data()!.orgIds[0];
    
    const { name, description, clientName, clientEmail, address, city, amount, status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo } = req.data ?? {};

    if (!isNonEmptyString(name) || !["obra", "planta", "faena"].includes(tipo as any)) {
      throw new HttpsError("invalid-argument", "El nombre y el tipo de sitio son obligatorios.");
    }

    const payload = stripUndefined({
      orgId,
      name: name.trim(),
      description: (description || '').trim(),
      clientName: (clientName || '').trim(),
      clientEmail: (clientEmail || '').trim(),
      address: (address || "").trim(),
      city: (city || "").trim(),
      amount: Number(amount) || 0,
      status: status || "En Estudio",
      solicitaAnticipo: !!solicitaAnticipo,
      anticipoPorcentaje: Number(anticipoPorcentaje) || 0,
      latitude, longitude, tipo,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: req.auth.uid,
    });
    
    const ref = await admin.firestore().collection("obras").add(payload);
    return { id: ref.id };

  } catch (e: any) {
    console.error("Error en createSite:", { message: e?.message, code: e?.code });
    if (e instanceof HttpsError) throw e;
    throw new HttpsError("unknown", "Ocurrió un error inesperado al crear el sitio.");
  }
});


export const uploadFile = onCall({ region: "us-central1", cors: true }, async (req) => {
    try {
      console.log(
        "uploadFile data recibido:",
        JSON.stringify(req.data).substring(0, 200) + "..."
      );

      const {
        siteId,
        fileBase64,
        fileName,
        contentType,
        description,
        photoDate,
      } = req.data || {};

      if (
        !siteId ||
        !fileBase64 ||
        typeof fileBase64 !== "string" ||
        !fileName ||
        !contentType
      ) {
        console.error("Datos inválidos:", {
          siteId,
          fileBase64Len: (fileBase64 as string | undefined)?.length,
          fileName,
          contentType,
        });

        throw new HttpsError(
          "invalid-argument",
          "Faltan siteId, fileBase64, fileName o contentType"
        );
      }

      const base64Clean = fileBase64.includes(",")
        ? fileBase64.split(",")[1]
        : fileBase64;

      const buffer = Buffer.from(base64Clean, "base64");

      const bucket = admin.storage().bucket();
      const path = `projectPhotos/${siteId}/${Date.now()}-${fileName}`;
      const file = bucket.file(path);

      await file.save(buffer, {
        contentType,
        resumable: false,
      });

      await file.makePublic();
      const url = file.publicUrl();

      let photoDateValue:
        | FirebaseFirestore.Timestamp
        | FirebaseFirestore.FieldValue;

      if (photoDate) {
        const d = new Date(photoDate);
        if (isNaN(d.getTime())) {
          console.warn("photoDate inválida, se usará serverTimestamp:", photoDate);
          photoDateValue = admin.firestore.FieldValue.serverTimestamp();
        } else {
          photoDateValue = admin.firestore.Timestamp.fromDate(d);
        }
      } else {
        photoDateValue = admin.firestore.FieldValue.serverTimestamp();
      }

      await admin.firestore().collection("projectPhotos").add({
        siteId,
        fileUrl: url,
        storagePath: path,
        fileName,
        description: description || "",
        photoDate: photoDateValue,
        createdBy: req.auth?.uid || null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log("Foto subida OK:", { path, url });

      return { success: true, url, path };
    } catch (err: any) {
      console.error("Error en uploadFile:", {
        message: err?.message,
        stack: err?.stack,
        code: err?.code,
      });

      if (err instanceof HttpsError) {
        throw err;
      }

      throw new HttpsError(
        "internal",
        err?.message || "Error interno en uploadFile"
      );
    }
  });

export const deletePhoto = onCall({ region: "us-central1", cors: true }, async (req) => {
    if (!req.auth?.uid) {
        throw new HttpsError("unauthenticated", "El usuario no está autenticado.");
    }

    const { photoId } = req.data;
    if (!photoId || typeof photoId !== 'string') {
        throw new HttpsError("invalid-argument", "Se requiere el ID de la foto (photoId).");
    }

    const photoRef = db.collection("projectPhotos").doc(photoId);

    try {
        const photoDoc = await photoRef.get();
        if (!photoDoc.exists) {
            throw new HttpsError("not-found", "El registro de la foto no existe en la base de datos.");
        }
        
        const { storagePath } = photoDoc.data() as { storagePath?: string };

        if (storagePath) {
            try {
                await storage.bucket().file(storagePath).delete();
            } catch (storageError: any) {
                if (storageError.code !== 404) { // 404 means Not Found
                    console.error(`Error al eliminar el archivo de Storage (${storagePath}), pero se procederá a eliminar el registro de Firestore.`, storageError);
                }
            }
        }
        
        await photoRef.delete();

        return { success: true, message: "Foto eliminada correctamente." };

    } catch (error: any) {
        console.error("Error eliminando la foto:", error);
        if (error instanceof HttpsError) {
            throw error;
        }
        throw new HttpsError("internal", "Ocurrió un error inesperado al eliminar la foto.");
    }
});


// --- Scheduled Functions (V2) ---

export const planDailyTalks = onSchedule({
    schedule: '0 6 * * *',
    timeZone: 'America/Santiago',
    region: 'us-central1'
  }, async () => {
    const sites = await db.collection('obras').get();
    const today = new Date();
    const iso = today.toISOString().slice(0,10);

    for (const s of sites.docs) {
      const site = s.data() as any;
      const orgId = site.orgId as string;
      const peligros: string[] = site.peligrosCriticos ?? [];

      const snaps = await Promise.all([
        db.collection('talkTemplates').where('orgId','==',orgId).where('activo','==',true).get(),
        db.collection('talkTemplates').where('orgId','==','global').where('activo','==',true).get()
      ]);
      const templates = [...snaps[0].docs, ...snaps[1].docs]
        .map(d=> ({ id:d.id, ...d.data() as any }))
        .filter(t => !t.peligro || peligros.includes(t.peligro));

      if (!templates.length) {
        const glob = await db.collection('talkTemplates').where('orgId','==','global').where('activo','==',true).get();
        if (!glob.empty) templates.push({ id: glob.docs[0].id, ...glob.docs[0].data() as any });
      }
      
      if (!templates.length) continue;

      const idx = pickDeterministicIndex(templates.length, `${s.id}-${iso}`);
      const chosen = templates[idx];

      await db.collection('sessions').add({
        orgId,
        siteId: s.id,
        tipo: 'charla_diaria',
        fecha: Timestamp.fromDate(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 8, 0, 0)),
        courseId: null,
        tema: chosen ? chosen.titulo : `Charla general ${iso}`,
        peligros: chosen?.peligro ? [chosen.peligro] : (peligros.slice(0,1) ?? ['general']),
        plannedBy: 'system',
        tplId: chosen?.id ?? null
      });
    }
});

export const recertCheck = onSchedule({
    schedule: "every day 03:30",
    region: "us-central1"
}, async () => {
  const now = admin.firestore.Timestamp.now();
  const snap = await db.collection('enrollments')
    .where('estado','==','aprobado')
    .where('venceAt','<=', now)
    .get();

  if (snap.empty) {
    return; // No work to do
  }

  const batch = db.batch();
  snap.docs.forEach(doc => {
    batch.update(doc.ref, { estado: 'vencido', updatedAt: now });
  });
  
  await batch.commit();
});

