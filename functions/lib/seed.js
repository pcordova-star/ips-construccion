"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.setSuperAdmin = exports.seedCharlas = exports.seedDemo = void 0;
const admin = __importStar(require("firebase-admin"));
if (!admin.apps.length)
    admin.initializeApp();
const seedDemo = async () => {
    const db = admin.firestore();
    const orgId = 'org_demo';
    console.log('Seeding database for org_demo...');
    await db.collection('orgs').doc(orgId).set({
        name: 'PCG Demo', rut: '76.123.456-7', settings: { senceEnabled: false },
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    console.log('Created org: PCG Demo');
    const siteRef = await db.collection('obras').add({
        orgId, name: 'Faena Mina Norte', address: '—', tipo: 'faena',
        peligrosCriticos: ['caída', 'energía', 'atrapamiento']
    });
    console.log(`Created site: Faena Mina Norte (ID: ${siteRef.id})`);
    const courseRef = await db.collection('courses').add({
        orgId, titulo: 'Inducción General Minería', tipo: 'induccion', horas: 2,
        peligrosAsociados: ['caída', 'energía'], habilitante: false
    });
    console.log(`Created course: Inducción General Minería (ID: ${courseRef.id})`);
    await db.collection('modules').add({
        courseId: courseRef.id, titulo: 'Reglas de Oro', formato: 'ppt',
        duracionMin: 12, urlContenido: 'gs://.../induccion/1.pptx'
    });
    console.log('Added module: Reglas de Oro');
    const sessionRef = await db.collection('sessions').add({
        orgId, siteId: siteRef.id, tipo: 'charla_diaria',
        fecha: admin.firestore.FieldValue.serverTimestamp(),
        tema: 'Orden y Aseo en frente de trabajo', peligros: ['caída'], plannedBy: 'system'
    });
    console.log(`Created session: Charla Diaria (ID: ${sessionRef.id})`);
    await db.collection('evidence').add({
        orgId, sessionId: sessionRef.id, tipo: 'pdf',
        storagePath: `evidence/${orgId}/${sessionRef.id}/acta.pdf`, metadata: { origen: 'plantilla' }
    });
    console.log('Added evidence record.');
    console.log('Seeding complete!');
};
exports.seedDemo = seedDemo;
const seedCharlas = async () => {
    const db = admin.firestore();
    const orgId = 'global';
    console.log('Seeding global talk templates...');
    const plantillas = [
        {
            titulo: 'Trabajo en Altura: Tres puntos de anclaje',
            peligro: 'caída', rubro: 'construccion', duracionMin: 8, activo: true,
            bullets: [
                'Inspección de arnés y líneas antes de uso',
                'Anclaje certificado y punto “a prueba de caída”',
                'Mantener 3 puntos de contacto en ascenso/descenso',
                'Orden y limpieza en plataformas y andamios',
                'Permiso de trabajo en altura vigente'
            ],
            eppRecordatorio: ['Arnés certificado', 'Anclaje', 'Casco con barboquejo']
        },
        {
            titulo: 'Bloqueo y Etiquetado (LOTO) básico',
            peligro: 'energía', rubro: 'mineria', duracionMin: 10, activo: true,
            bullets: [
                'Identificar todas las fuentes de energía',
                'Aplicar dispositivo de bloqueo personal',
                'Verificación de cero energía antes de intervenir',
                'Retiro del bloqueo solo por quien lo colocó',
                'Comunicación al supervisor'
            ],
            eppRecordatorio: ['Guantes', 'Casco', 'Protección ocular']
        }
    ];
    for (const p of plantillas) {
        // Usamos el título como ID para evitar duplicados en re-ejecuciones
        const safeId = p.titulo.toLowerCase().replace(/\s+/g, '-');
        await db.collection('talkTemplates').doc(safeId).set(Object.assign({ orgId }, p));
        console.log(`Seeded talk template: ${p.titulo}`);
    }
    console.log('Talk templates seeding complete!');
};
exports.seedCharlas = seedCharlas;
const setSuperAdmin = async (email) => {
    if (!email) {
        console.error("Error: se requiere un email.");
        return;
    }
    try {
        const user = await admin.auth().getUserByEmail(email);
        const currentClaims = user.customClaims || {};
        const newClaims = Object.assign(Object.assign({}, currentClaims), { superadmin: true });
        await admin.auth().setCustomUserClaims(user.uid, newClaims);
        console.log(`¡Éxito! El usuario ${email} (UID: ${user.uid}) ahora es súper administrador.`);
    }
    catch (error) {
        if (error.code === 'auth/user-not-found') {
            console.error(`Error: No se encontró ningún usuario con el email "${email}".`);
        }
        else {
            console.error("Ocurrió un error al asignar el rol:", error);
        }
    }
};
exports.setSuperAdmin = setSuperAdmin;
// To run from shell:
// cd functions
// tsx src/seed.ts [command] [args]
// e.g. tsx src/seed.ts set-super-admin pcordova@woken.cl
// e.g. tsx src/seed.ts seed-all
if (require.main === module) {
    const [, , command, ...args] = process.argv;
    const run = async () => {
        switch (command) {
            case 'seed-all':
                await (0, exports.seedDemo)();
                await (0, exports.seedCharlas)();
                break;
            case 'set-super-admin':
                await (0, exports.setSuperAdmin)(args[0]);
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
//# sourceMappingURL=seed.js.map