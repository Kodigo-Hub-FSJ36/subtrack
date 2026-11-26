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

export type BillingCycle = (typeof BILLING_CYCLES)[number];
export type Category = (typeof CATEGORIES)[number];

export const billingCycleSchema = z.enum(BILLING_CYCLES, {
  error: "Selecciona un ciclo de cobro válido.",
});

export const categorySchema = z.enum(CATEGORIES, {
  error: "Selecciona una categoría válida.",
});

/** Type guards para estrechar los String que llegan desde la base de datos. */
export function isBillingCycle(value: string): value is BillingCycle {
  return BILLING_CYCLES.some((cycle) => cycle === value);
}

export function isCategory(value: string): value is Category {
  return CATEGORIES.some((category) => category === value);
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Acepta un `Date` o un string de fecha. Las fechas `YYYY-MM-DD` (las de
 * `<input type="date">`) se fijan al mediodía local para que la diferencia de
 * zona horaria no las desplace al día anterior o siguiente.
 */
const dateInputSchema = z.preprocess(
  (value) => {
    if (typeof value === "string" && DATE_ONLY_PATTERN.test(value)) {
      return new Date(`${value}T12:00:00`);
    }
    if (typeof value === "string" && value.trim() !== "") {
      return new Date(value);
    }
    return value;
  },
  z.date({ error: "Introduce una fecha válida." }),
);

/** Valores booleanos admitidos desde formularios (checkbox, select, hidden). */
const booleanInputSchema = z.preprocess(
  (value) => {
    if (value === "true" || value === "on" || value === "1") return true;
    if (value === "false" || value === "off" || value === "0") return false;
    return value;
  },
  z.boolean({ error: "El estado debe ser verdadero o falso." }),
);

export const subscriptionSchema = z.object({
  name: z
    .string({ error: "El nombre es obligatorio." })
    .trim()
    .min(2, { error: "El nombre debe tener al menos 2 caracteres." })
    .max(100, { error: "El nombre no puede superar los 100 caracteres." }),
  amount: z.coerce
    .number({ error: "El monto debe ser un número." })
    .positive({ error: "El monto debe ser mayor a 0." })
    .max(1_000_000, { error: "El monto es demasiado alto." }),
  billingCycle: billingCycleSchema,
  category: categorySchema,
  nextBillingDate: dateInputSchema,
  isActive: booleanInputSchema.default(true),
});

export const budgetSchema = z.object({
  monthlyLimit: z.coerce
    .number({ error: "El límite debe ser un número." })
    .min(1, { error: "El límite mensual debe ser mayor o igual a 1." })
    .max(1_000_000, { error: "El límite mensual es demasiado alto." }),
});

export const subscriptionIdSchema = z.cuid({
  error: "Identificador de suscripción inválido.",
});

/** Datos ya validados y transformados (salida del esquema). */
export type SubscriptionInput = z.output<typeof subscriptionSchema>;
export type BudgetInput = z.output<typeof budgetSchema>;

/** Filtros por estado admitidos en listados y en `/api/subscriptions`. */
export const SUBSCRIPTION_STATUSES = ["active", "inactive"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/** Query params de `/api/subscriptions` (`?status=active|inactive&category=...`). */
export const subscriptionFiltersSchema = z.object({
  status: z
    .enum(SUBSCRIPTION_STATUSES, { error: 'El estado debe ser "active" o "inactive".' })
    .optional(),
  category: z
    .enum(CATEGORIES, { error: `La categoría debe ser una de: ${CATEGORIES.join(", ")}.` })
    .optional(),
});

export type SubscriptionFilters = z.output<typeof subscriptionFiltersSchema>;
