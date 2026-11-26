import { type BillingCycle } from "@/lib/validations/subscription";

/*
 * Cálculos de facturación puros, compartidos por el servidor (métricas) y el
 * cliente (vista previa del formulario y simulador de ahorro).
 */

/** Importe mensual equivalente de un cobro según su ciclo. */
export function toMonthlyAmount(amount: number, billingCycle: BillingCycle): number {
  switch (billingCycle) {
    case "MONTHLY":
      return amount;
    case "YEARLY":
      return amount / 12;
  }
}

/** Importe anual equivalente de un cobro según su ciclo. */
export function toYearlyAmount(amount: number, billingCycle: BillingCycle): number {
  return toMonthlyAmount(amount, billingCycle) * 12;
}

/** Redondea a 2 decimales (céntimos). */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
