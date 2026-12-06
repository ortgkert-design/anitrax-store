import { z } from 'zod';

export const payOverviewSchema = z.object({
  enabled: z.boolean(),
  account: z.any().nullable(), tier: z.any().nullable(), tiers: z.array(z.any()), plans: z.array(z.any()),
  contracts: z.array(z.any()), installments: z.array(z.any()), requests: z.array(z.any()),
  evaluations: z.array(z.any()), statements: z.array(z.any()), delinquencies: z.array(z.any()), restructures: z.array(z.any()),
});
export type PayOverview = z.infer<typeof payOverviewSchema>;
export const payRequestSchema = z.object({
  idempotencyKey: z.string().min(8).max(100),
  details: z.record(z.string(), z.unknown()).default({}),
});
export const payPlanRequestSchema = z.object({
  planCode: z.string().min(2).max(50), principal: z.number().positive().max(100000),
  initialPayment: z.number().min(0).max(100000), idempotencyKey: z.string().min(8).max(100),
});
