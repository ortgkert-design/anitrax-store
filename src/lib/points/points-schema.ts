import { z } from 'zod';
export const pointsConfigSchema = z.object({
  purchase_mxn:z.number().positive().max(100000000),purchase_points:z.number().int().positive().max(100000000),
  redemption_points:z.number().int().positive().max(100000000),redemption_mxn:z.number().positive().max(100000000),
  redemption_min_mxn:z.number().positive().max(100000000),max_discount_percent:z.number().positive().max(100),
  referrer_points:z.number().int().positive().max(100000000),new_customer_points:z.number().int().positive().max(100000000),
  referral_min_mxn:z.number().positive().max(100000000),referrals_enabled:z.boolean(),
  expiry_days:z.number().int().min(1).max(36500).nullable(),usd_rate:z.number().positive().max(1000000).nullable(),
});
export type PointsConfig=z.infer<typeof pointsConfigSchema>;
const movementSchema=z.object({id:z.string(),points_delta:z.number(),created_at:z.string(),operation_type:z.string(),reason:z.string(),order_id:z.string().nullable()});
export const pointsOverviewSchema=z.object({customer_id:z.string(),referral_code:z.string(),balance:z.number(),debt:z.number(),earned:z.number(),used:z.number(),config:pointsConfigSchema,movements:z.array(movementSchema.extend({expires_at:z.string().nullable()})),referrals:z.array(z.object({id:z.string(),status:z.string(),created_at:z.string(),invited_by_me:z.boolean(),used_count:z.number(),points_generated:z.number(),invited_user:z.object({username:z.string(),display_name:z.string(),avatar_url:z.string().nullable().optional()}).optional(),reward_snapshot:pointsConfigSchema.partial()}))});
export const pointsAdminSchema=z.object({config:pointsConfigSchema,customers:z.array(z.object({id:z.string(),username:z.string(),customer_code:z.string(),balance:z.number(),debt:z.number()})),movements:z.array(movementSchema.extend({customer_id:z.string()})),stats:z.object({earned:z.number(),used:z.number(),referrals:z.number(),confirmed:z.number()})});
export const pointsQuoteSchema=z.object({subtotal:z.number(),subtotal_mxn:z.number().nullable(),discount_mxn:z.number(),discount:z.number(),total:z.number(),points:z.number(),balance:z.number(),max_points:z.number(),currency:z.string(),usd_rate:z.number().nullable(),incompatible:z.boolean(),config:pointsConfigSchema});
export const movementLabels:Record<string,string>={purchase:'Compra completada',redemption:'Canje',redemption_refund:'Devolución de canje',referral_inviter:'Bono de invitación',referral_new:'Bono de bienvenida',manual_adjustment:'Ajuste administrativo',expiration:'Vencimiento',reversal:'Compensación'};
