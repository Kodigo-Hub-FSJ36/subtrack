import { z } from "zod";

import { billingCycleSchema, categorySchema } from "@/lib/validations/subscription";

/*
 * Contrato JSON de `GET /api/subscriptions`. El servidor construye la respuesta
 * con estos tipos y el cliente la valida con los mismos esquemas, así que
 * `response.json()` nunca se usa sin tipar.
 */

/** Suscripción serializada: las fechas viajan como strings ISO 8601. */
export const subscriptionDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  amount: z.number(),
  billingCycle: billingCycleSchema,
  category: categorySchema,
  nextBillingDate: z.iso.datetime(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
});

export const subscriptionSummarySchema = z.object({
  /** Suscripciones devueltas (tras aplicar filtros). */
  count: z.number().int().nonnegative(),
  activeCount: z.number().int().nonnegative(),
  inactiveCount: z.number().int().nonnegative(),
  /** Gasto mensual prorrateado de las activas del resultado. */
  monthlyTotal: z.number(),
  /** `monthlyTotal * 12`. */
  yearlyProjected: z.number(),
});

export const subscriptionsResponseSchema = z.object({
  subscriptions: z.array(subscriptionDtoSchema),
  summary: subscriptionSummarySchema,
});

export const apiErrorSchema = z.object({
  error: z.string(),
  fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
});

export type SubscriptionDto = z.infer<typeof subscriptionDtoSchema>;
export type SubscriptionSummary = z.infer<typeof subscriptionSummarySchema>;
export type SubscriptionsResponse = z.infer<typeof subscriptionsResponseSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
