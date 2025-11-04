
import * as admin from 'firebase-admin';
if (!admin.apps.length) admin.initializeApp();

export const seedDemo = async () => {
  const db = admin.firestore();
  const orgId = 'org_demo';

  console.log('Seeding database for org_demo...');

  await db.collection('orgs').doc(orgId).set({
    name: 'PCG Demo', rut:'76.123.456-7', settings:{ senceEnabled:false },
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  console.log('Created org: PCG Demo');

  const siteRef = await db.collection('obras').add({
    orgId, name:'Faena Mina Norte', address:'—', tipo:'faena',
    peligrosCriticos:['caída','energía','atrapamiento']
  });
  console.log(`Created site: Faena Mina Norte (ID: ${siteRef.id})`);

  const courseRef = await db.collection('courses').add({
    orgId, titulo:'Inducción General Minería', tipo:'induccion', horas:2,
    peligrosAsociados:['caída','energía'], habilitante:false
  });
  console.log(`Created course: Inducción General Minería (ID: ${courseRef.id})`);

  await db.collection('modules').add({
    courseId: courseRef.id, titulo:'Reglas de Oro', formato:'ppt',
    duracionMin:12, urlContenido:'gs://.../induccion/1.pptx'
  });
  console.log('Added module: Reglas de Oro');

  const sessionRef = await db.collection('sessions').add({
    orgId, siteId: siteRef.id, tipo:'charla_diaria',
    fecha: admin.firestore.FieldValue.serverTimestamp(),
    tema:'Orden y Aseo en frente de trabajo', peligros:['caída'], plannedBy:'system'
  });
  console.log(`Created session: Charla Diaria (ID: ${sessionRef.id})`);

  await db.collection('evidence').add({
    orgId, sessionId: sessionRef.id, tipo:'pdf',
    storagePath:`evidence/${orgId}/${sessionRef.id}/acta.pdf`, metadata:{ origen:'plantilla' }
  });
  console.log('Added evidence record.');
  
  console.log('Seeding complete!');
};

export const seedCharlas = async () => {
  const db = admin.firestore();
  const orgId = 'global';

  console.log('Seeding global talk templates...');

  const plantillas = [
    {
      titulo:'Trabajo en Altura: Tres puntos de anclaje',
      peligro:'caída', rubro:'construccion', duracionMin:8, activo:true,
      bullets:[
        'Inspección de arnés y líneas antes de uso',
        'Anclaje certificado y punto “a prueba de caída”',
        'Mantener 3 puntos de contacto en ascenso/descenso',
        'Orden y limpieza en plataformas y andamios',
        'Permiso de trabajo en altura vigente'
      ],
      eppRecordatorio:['Arnés certificado','Anclaje','Casco con barboquejo']
    },
    {
      titulo:'Bloqueo y Etiquetado (LOTO) básico',
      peligro:'energía', rubro:'mineria', duracionMin:10, activo:true,
      bullets:[
        'Identificar todas las fuentes de energía',
        'Aplicar dispositivo de bloqueo personal',
        'Verificación de cero energía antes de intervenir',
        'Retiro del bloqueo solo por quien lo colocó',
        'Comunicación al supervisor'
      ],
      eppRecordatorio:['Guantes','Casco','Protección ocular']
    }
  ];

  for (const p of plantillas) {
    // Usamos el título como ID para evitar duplicados en re-ejecuciones
    const safeId = p.titulo.toLowerCase().replace(/\s+/g, '-');
    await db.collection('talkTemplates').doc(safeId).set({ orgId, ...p });
    console.log(`Seeded talk template: ${p.titulo}`);
  }
  console.log('Talk templates seeding complete!');
};

export const setSuperAdmin = async (email: string) => {
    if (!email) {
        console.error("Error: se requiere un email.");
        return;
    }
    try {
        const user = await admin.auth().getUserByEmail(email);
        const currentClaims = user.customClaims || {};
        const newClaims = { ...currentClaims, superadmin: true };
        await admin.auth().setCustomUserClaims(user.uid, newClaims);
        console.log(`¡Éxito! El usuario ${email} (UID: ${user.uid}) ahora es súper administrador.`);
    } catch (error: any) {
        if (error.code === 'auth/user-not-found') {
            console.error(`Error: No se encontró ningún usuario con el email "${email}".`);
        } else {
            console.error("Ocurrió un error al asignar el rol:", error);
        }
    }
};


// To run from shell:
// cd functions
// tsx src/seed.ts [command] [args]
// e.g. tsx src/seed.ts set-super-admin pcordova@woken.cl
// e.g. tsx src/seed.ts seed-all
if (require.main === module) {
  const [,, command, ...args] = process.argv;

  const run = async () => {
    switch(command) {
        case 'seed-all':
            await seedDemo();
            await seedCharlas();
            break;
        case 'set-super-admin':
            await setSuperAdmin(args[0]);
            break;
        default:
            console.log('Comando no reconocido. Comandos disponibles: seed-all, set-super-admin <email>');
    }
  };

  run().then(() => {
    console.log("Script finalizado.");
    process.exit(0);
  }).catch(error => {
    console.error("El script falló:", error);
    process.exit(1);
  });
}
