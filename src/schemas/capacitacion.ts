import { z } from 'zod';
export const EnrollmentZ = z.object({
  orgId: z.string(), 
  userId: z.string(), 
  courseId: z.string(),
  estado: z.enum(['pendiente','en_curso','aprobado','vencido']),
  progreso: z.number().min(0).max(100), 
  updatedAt: z.any(),
  aprobadoAt: z.any().optional(),
  venceAt: z.any().optional(),
  origen: z.enum(['malla', 'manual', 'sence']).optional()
});
