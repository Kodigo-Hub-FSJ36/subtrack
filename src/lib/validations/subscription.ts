import { z } from "zod";

/** Ciclos de cobro admitidos (se guardan como String en SQLite). */
export const BILLING_CYCLES = ["MONTHLY", "YEARLY"] as const;

/** Categorías admitidas (se guardan como String en SQLite). */
export const CATEGORIES = [
  "ENTERTAINMENT",
  "SOFTWARE",
  "UTILITIES",
  "HEALTH",
  "OTHER",
] as const;

export const billingCycleSchema = z.enum(BILLING_CYCLES);
export const categorySchema = z.enum(CATEGORIES);

export type BillingCycle = z.infer<typeof billingCycleSchema>;
export type Category = z.infer<typeof categorySchema>;
