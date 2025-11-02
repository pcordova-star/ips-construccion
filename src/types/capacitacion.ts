
import type { Timestamp } from "firebase/firestore";

export type Rol = 'admin'|'prevencionista'|'jefe_obra'|'trabajador'|'contratista';

export interface Org {
  name: string;
  rut: string;
  settings: { senceEnabled:boolean };
  createdAt: Timestamp;
}

export interface Site {
  orgId: string;
  name: string;
  address: string;
  tipo: 'obra'|'planta'|'faena';
  peligrosCriticos: string[];
}

export interface UserDoc {
  orgIds: string[];
  rolesPorOrg: Record<string, Rol>;
  rut: string;
  phone?: string;
  createdAt: Timestamp;
  cargoId?: string;
  procesos?: string[];
  siteIdActual?: string;
}

export interface Course {
  orgId: string;
  titulo: string;
  tipo: 'induccion'|'charla'|'habilitante'|'simulacro';
  horas: number;
  peligrosAsociados: string[];
  habilitante: boolean;
  prerequisitos?: string[];
  vigenciaDias?: number;
  recertDiasAntes?: number;
}

export interface Module {
  courseId: string;
  titulo: string;
  formato: 'video'|'ppt'|'pdf'|'quiz';
  duracionMin: number;
  urlContenido: string;
}

export interface TalkTemplate {
  id?: string;
  orgId: string;
  titulo: string;
  peligro: string;
  rubro?: string;
  duracionMin: number;
  bullets: string[];
  eppRecordatorio?: string[];
  recursos?: { tipo: 'pdf' | 'img' | 'video'; url: string }[];
  activo: boolean;
}

export interface Cargo {
  id?: string;
  orgId: string;
  nombre: string;
  descripcion?: string;
  activo: boolean;
}

export interface Proceso {
  id?: string;
  orgId: string;
  nombre: string;
  descripcion?: string;
  activo: boolean;
}

export interface Curricula {
  id?: string;
  orgId: string;
  nombre: string;
  reglas: Array<{
    cargos: string[];
    procesos: string[];
    peligrosCriticos: string[];
    cursosObligatorios: string[];
  }>;
  version: number;
  activo: boolean;
}

export interface Enrollment {
  id: string;
  orgId: string;
  userId: string;
  courseId: string;
  estado: 'pendiente'|'en_curso'|'aprobado'|'vencido';
  progreso: number; // 0..100
  updatedAt: Timestamp;
  aprobadoAt?: Timestamp;
  venceAt?: Timestamp;
  origen?: 'malla'|'manual'|'sence';
}

export interface Session {
  orgId: string;
  siteId: string;
  tipo: 'charla_diaria'|'curso'|'simulacro';
  fecha: Timestamp;
  courseId?: string;
  tema: string;
  peligros: string[];
  plannedBy: string; // uid o 'system'
}

export interface Attendance {
  orgId: string;
  sessionId: string;
  userId: string;
  timestamp: Timestamp;
  metodo: 'qr'|'manual'|'nfc';
  firmaUrl?: string; // evidencias
}

export interface Evidence {
  orgId: string;
  sessionId: string;
  tipo: 'foto'|'pdf'|'quiz'|'video';
  storagePath: string;
  metadata: any;
}

export interface Contractor {
  orgId: string;
  razonSocial: string;
  rut: string;
  contactos: Array<{
    nombre: string;
    email?: string;
    phone?: string;
  }>;
  habilitantesRequeridos: string[]; // ids de course habilitantes
}

export interface Accreditation {
  orgId: string;
  contractorId: string;
  userId: string;
  requisitosCumplidos: string[];
  estado: 'apto'|'bloqueado';
}
