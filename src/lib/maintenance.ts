import { z } from 'zod';

export const maintenanceSchema = z.object({
  maintenance_enabled: z.boolean(),
  maintenance_message: z.string().trim().min(1).max(500),
});

export function canAccessStore(enabled: boolean, isAdmin: boolean) {
  return !enabled || isAdmin;
}