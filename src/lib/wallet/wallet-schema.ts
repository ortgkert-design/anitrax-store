import { z } from 'zod';
import { pointsQuoteSchema } from '@/lib/points/points-schema';

export const walletConfigSchema = z.object({
  recharge_min: z.number().positive().max(100000000),
  recharge_max: z.number().positive().max(100000000),
  promo_max_percent: z.number().min(0).max(100),
  promo_first: z.boolean(),
  max_pending_requests: z.number().int().min(1).max(20),
}).refine(c => c.recharge_max >= c.recharge_min, 'El máximo debe ser mayor o igual al mínimo');
export type WalletConfig = z.infer<typeof walletConfigSchema>;

export const walletBuckets = z.enum(['recharged', 'promotional']);
export const walletKinds = z.enum(['manual_adjustment', 'reward', 'promotion']);

const movementSchema = z.object({
  id: z.string(), amount_delta: z.number(), created_at: z.string(), bucket: walletBuckets, currency: z.string(),
  operation_id: z.string(), operation_type: z.string(), status: z.string(), reason: z.string(),
  order_id: z.string().nullable(), order_number: z.number().nullable(),
});
const requestSchema = z.object({
  id: z.string(), status: z.string(), created_at: z.string(), reviewed_at: z.string().nullable(), resolution: z.string(),
  amount: z.number(), currency: z.string(), method_name: z.string(), reference: z.string(), receipt_path: z.string(),
});
export const walletOverviewSchema = z.object({
  customer_id: z.string(), enabled: z.boolean(), config: walletConfigSchema,
  recharged: z.number(), promotional: z.number(),
  movements: z.array(movementSchema), requests: z.array(requestSchema),
});
export const walletAdminSchema = z.object({
  config: walletConfigSchema,
  customers: z.array(z.object({ id: z.string(), username: z.string(), customer_code: z.string(), recharged: z.number(), promotional: z.number() })),
  movements: z.array(movementSchema.extend({ customer_id: z.string() })),
  requests: z.array(requestSchema.extend({ customer_id: z.string() })),
  audit: z.array(z.object({
    id: z.string(), created_at: z.string(), table_name: z.string(), action: z.string(), record_id: z.string(),
    customer_id: z.string().nullable(), actor: z.string().nullable(), database_role: z.string(),
    kind: z.string(), status: z.string(), amount: z.string(), note: z.string(),
  })),
  stats: z.object({ recharged: z.number(), promotional: z.number(), pending: z.number() }),
});
export const walletQuoteSchema = pointsQuoteSchema.extend({
  wallet: z.object({
    active: z.boolean(), recharged_balance: z.number(), promotional_balance: z.number(),
    recharged: z.number(), promotional: z.number(), due: z.number(), promo_max_percent: z.number().nullable(),
    native: z.object({
      MXN: z.object({ recharged: z.number(), promotional: z.number() }),
      USD: z.object({ recharged: z.number(), promotional: z.number() }),
    }),
  }),
});

export const bucketLabels: Record<string, string> = { recharged: 'Saldo real', promotional: 'Saldo promocional' };
export const walletMovementLabels: Record<string, string> = {
  recharge: 'Recarga', purchase: 'Compra', purchase_refund: 'Devolución de compra',
  reward: 'Recompensa', promotion: 'Promoción', manual_adjustment: 'Ajuste administrativo',
};
export const walletStatusLabels: Record<string, string> = {
  pending: 'Pendiente de revisión', in_review: 'En revisión', approved: 'Aprobada', rejected: 'Rechazada',
  cancelled: 'Cancelada', completed: 'Completada', prepared: 'Preparada',
};
export const auditTableLabels: Record<string, string> = {
  finance_wallet_accounts: 'Cartera', finance_wallet_movements: 'Movimiento', finance_operations: 'Operación',
  finance_requests: 'Solicitud', finance_modules: 'Módulo',
};
/** Referencia corta y estable de una operación, para soporte y conciliación. */
export const walletReference = (operationId: string) => 'WLT-' + operationId.slice(0, 8).toUpperCase();
