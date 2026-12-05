import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Read-only foundation. No account provisioning or financial mutations on page load.
export const getFinanceOverview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase;
    const [profile, customer, modules] = await Promise.all([
      db.from('profiles').select('customer_code,username').eq('id', context.userId).single(),
      db.from('finance_customers').select('id,status').eq('profile_id', context.userId).maybeSingle(),
      db.from('finance_modules').select('code,enabled').order('code'),
    ]);
    if (profile.error || customer.error || modules.error) {
      throw new Error('No se pudo cargar ANITRAX FINANCE');
    }
    if (!customer.data) {
      return { profile: profile.data, customer: null, modules: modules.data, operations: [], requests: [] };
    }
    const [operations, requests] = await Promise.all([
      db.from('finance_operations').select('id,module,operation_type,status,created_at')
        .eq('customer_id', customer.data.id).order('created_at', { ascending: false }).limit(50),
      db.from('finance_requests').select('id,module,request_type,status,created_at')
        .eq('customer_id', customer.data.id).order('created_at', { ascending: false }).limit(50),
    ]);
    if (operations.error || requests.error) throw new Error('No se pudo cargar tu historial financiero');
    return { profile: profile.data, customer: customer.data, modules: modules.data,
      operations: operations.data, requests: requests.data };
  });