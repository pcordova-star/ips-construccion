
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

  const siteRef = await db.collection('sites').add({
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

// To run from shell:
// cd functions
// npm install -g tsx
// tsx src/seed.ts
if (require.main === module) {
  seedDemo().then(() => {
    console.log("Seed script finished successfully.");
    process.exit(0);
  }).catch(error => {
    console.error("Seed script failed:", error);
    process.exit(1);
  });
}
