import { type BillingCycle, type Category } from "@/lib/validations/subscription";

const LOCALE = "es-SV";

const currencyFormatter = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "USD",
});

/*
 * Las fechas de cobro se guardan al mediodía, así que formatearlas en UTC da el
 * mismo día en servidor y navegador (evita desajustes de hidratación).
 */
const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const percentFormatter = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatDate(value: Date): string {
  return dateFormatter.format(value);
}

export function formatPercent(value: number): string {
  return `${percentFormatter.format(value)} %`;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  ENTERTAINMENT: "Entretenimiento",
  SOFTWARE: "Software",
  UTILITIES: "Servicios",
  HEALTH: "Salud",
  OTHER: "Otros",
};

/** Clases de color por categoría (cadenas completas para que Tailwind las detecte). */
export const CATEGORY_COLORS: Record<Category, string> = {
  ENTERTAINMENT: "bg-violet-500",
  SOFTWARE: "bg-sky-500",
  UTILITIES: "bg-amber-500",
  HEALTH: "bg-emerald-500",
  OTHER: "bg-slate-400",
};

export const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  MONTHLY: "Mensual",
  YEARLY: "Anual",
};
