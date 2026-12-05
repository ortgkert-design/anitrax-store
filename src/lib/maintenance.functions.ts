import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { maintenanceSchema } from './maintenance';

export const getMaintenance = createServerFn({ method: 'GET' }).handler(async () => {
  setResponseHeader('Cache-Control', 'no-store');
  const { readMaintenance } = await import('./maintenance.server');
  const header = getRequestHeader('authorization');
  return readMaintenance(header?.startsWith('Bearer ') ? header.slice(7) : undefined);
});

export const saveMaintenance = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => maintenanceSchema.parse(v))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || role.data !== true) throw new Error('Acceso denegado');
    const result = await context.supabase.from('store_settings').update(data).eq('id', true).select('id').single();
    if (result.error) throw new Error('No se pudo guardar el mantenimiento');
    return true;
  });