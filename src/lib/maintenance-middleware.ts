import { createMiddleware } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { canAccessStore } from './maintenance';

export const maintenanceGuard = createMiddleware({ type: 'function' }).server(async ({ next, serverFnMeta }) => {
  // Compiler metadata, never a client-supplied exemption.
  if (serverFnMeta.name === 'getMaintenance' && serverFnMeta.filename.endsWith('lib/maintenance.functions.ts')) return next();
  const { readMaintenance } = await import('./maintenance.server');
  const header = getRequestHeader('authorization');
  const status = await readMaintenance(header?.startsWith('Bearer ') ? header.slice(7) : undefined);
  if (!canAccessStore(status.enabled, status.isAdmin)) throw new Error('Tienda en mantenimiento');
  return next();
});