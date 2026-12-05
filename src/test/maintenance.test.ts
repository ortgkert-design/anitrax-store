import { describe, expect, it } from 'vitest';
import { canAccessStore, maintenanceSchema } from '@/lib/maintenance';

describe('Acceso durante mantenimiento', () => {
  it('bloquea visitantes y clientes cuando está activo', () => {
    expect(canAccessStore(true, false)).toBe(false);
  });
  it('permite acceso a administradores cuando está activo', () => {
    expect(canAccessStore(true, true)).toBe(true);
  });
  it('reabre el acceso al desactivarlo', () => {
    expect(canAccessStore(false, false)).toBe(true);
  });
  it('requiere un estado booleano y un mensaje no vacío', () => {
    expect(maintenanceSchema.safeParse({ maintenance_enabled: 'true', maintenance_message: 'Prueba' }).success).toBe(false);
    expect(maintenanceSchema.safeParse({ maintenance_enabled: true, maintenance_message: ' ' }).success).toBe(false);
  });
});