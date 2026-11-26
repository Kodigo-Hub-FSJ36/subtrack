import "server-only";

import {
  type BudgetSettings,
  type Subscription as SubscriptionRecord,
} from "@/generated/prisma/client";
import { roundCurrency, toMonthlyAmount } from "@/lib/billing";
import { getPrisma } from "@/lib/prisma";
import { type SubscriptionSummary } from "@/lib/validations/api";
import {
  type BillingCycle,
  type Category,
  CATEGORIES,
  isBillingCycle,
  isCategory,
  type SubscriptionFilters,
} from "@/lib/validations/subscription";

/** Id de la única fila de configuración de presupuesto. */
export const DEFAULT_BUDGET_ID = "default";
/** Límite mensual con el que se crea la configuración si no existe. */
export const DEFAULT_MONTHLY_LIMIT = 120;

/** Suscripción con `billingCycle` y `category` estrechados a los tipos de dominio. */
export type Subscription = Omit<SubscriptionRecord, "billingCycle" | "category"> & {
  billingCycle: BillingCycle;
  category: Category;
};

export type Budget = BudgetSettings;

export type CategoryBreakdown = Record<Category, number>;

export type DashboardMetrics = {
  /** Gasto mensual equivalente de las suscripciones activas. */
  monthlyTotal: number;
  /** Proyección anual (`monthlyTotal * 12`). */
  yearlyProjected: number;
  /** Porcentaje del límite mensual consumido (puede superar 100). */
  budgetUsagePercentage: number;
  isOverBudget: boolean;
  /** Gasto mensual equivalente agrupado por categoría. */
  categoryBreakdown: CategoryBreakdown;
};

export type DashboardData = {
  subscriptions: Subscription[];
  budget: Budget;
  metrics: DashboardMetrics;
};

function toDomainSubscription(record: SubscriptionRecord): Subscription {
  const { billingCycle, category } = record;

  if (!isBillingCycle(billingCycle)) {
    throw new Error(
      `La suscripción ${record.id} tiene un ciclo de cobro inválido: "${billingCycle}".`,
    );
  }
  if (!isCategory(category)) {
    throw new Error(
      `La suscripción ${record.id} tiene una categoría inválida: "${category}".`,
    );
  }

  return { ...record, billingCycle, category };
}

function createEmptyBreakdown(): CategoryBreakdown {
  return {
    ENTERTAINMENT: 0,
    SOFTWARE: 0,
    UTILITIES: 0,
    HEALTH: 0,
    OTHER: 0,
  };
}

/** Calcula las métricas del dashboard considerando solo las suscripciones activas. */
export function calculateMetrics(
  subscriptions: readonly Subscription[],
  monthlyLimit: number,
): DashboardMetrics {
  const breakdown = createEmptyBreakdown();
  let rawMonthlyTotal = 0;

  for (const subscription of subscriptions) {
    if (!subscription.isActive) continue;

    const monthlyAmount = toMonthlyAmount(subscription.amount, subscription.billingCycle);
    rawMonthlyTotal += monthlyAmount;
    breakdown[subscription.category] += monthlyAmount;
  }

  const categoryBreakdown = createEmptyBreakdown();
  for (const category of CATEGORIES) {
    categoryBreakdown[category] = roundCurrency(breakdown[category]);
  }

  const monthlyTotal = roundCurrency(rawMonthlyTotal);
  const budgetUsagePercentage =
    monthlyLimit > 0 ? roundCurrency((rawMonthlyTotal / monthlyLimit) * 100) : 0;

  return {
    monthlyTotal,
    yearlyProjected: roundCurrency(rawMonthlyTotal * 12),
    budgetUsagePercentage,
    isOverBudget: monthlyTotal > monthlyLimit,
    categoryBreakdown,
  };
}

/** Obtiene la configuración de presupuesto, creándola con el límite por defecto si no existe. */
async function getOrCreateBudget(): Promise<Budget> {
  const existing = await getPrisma().budgetSettings.findUnique({
    where: { id: DEFAULT_BUDGET_ID },
  });
  if (existing) return existing;

  return getPrisma().budgetSettings.upsert({
    where: { id: DEFAULT_BUDGET_ID },
    create: { id: DEFAULT_BUDGET_ID, monthlyLimit: DEFAULT_MONTHLY_LIMIT },
    update: {},
  });
}

/** Suscripciones ordenadas por próximo cobro, con filtros opcionales por estado y categoría. */
export async function getSubscriptions(filters: SubscriptionFilters = {}): Promise<Subscription[]> {
  const { status, category } = filters;

  const records = await getPrisma().subscription.findMany({
    where: {
      ...(status ? { isActive: status === "active" } : {}),
      ...(category ? { category } : {}),
    },
    orderBy: { nextBillingDate: "asc" },
  });

  return records.map(toDomainSubscription);
}

/** Resumen de un conjunto de suscripciones; los importes cuentan solo las activas. */
export function summarizeSubscriptions(subscriptions: readonly Subscription[]): SubscriptionSummary {
  let activeCount = 0;
  let rawMonthlyTotal = 0;

  for (const subscription of subscriptions) {
    if (!subscription.isActive) continue;
    activeCount += 1;
    rawMonthlyTotal += toMonthlyAmount(subscription.amount, subscription.billingCycle);
  }

  return {
    count: subscriptions.length,
    activeCount,
    inactiveCount: subscriptions.length - activeCount,
    monthlyTotal: roundCurrency(rawMonthlyTotal),
    yearlyProjected: roundCurrency(rawMonthlyTotal * 12),
  };
}

/** Próximos cobros de suscripciones activas a partir del inicio del día de `from`. */
export function selectUpcomingCharges(
  subscriptions: readonly Subscription[],
  from: Date,
  count: number,
): Subscription[] {
  const startOfDay = new Date(from);
  startOfDay.setHours(0, 0, 0, 0);

  return subscriptions
    .filter((s) => s.isActive && s.nextBillingDate.getTime() >= startOfDay.getTime())
    .sort((a, b) => a.nextBillingDate.getTime() - b.nextBillingDate.getTime())
    .slice(0, count);
}

/** Datos del dashboard: suscripciones por próximo cobro, presupuesto y métricas. */
export async function getDashboardData(): Promise<DashboardData> {
  const [subscriptions, budget] = await Promise.all([getSubscriptions(), getOrCreateBudget()]);

  return {
    subscriptions,
    budget,
    metrics: calculateMetrics(subscriptions, budget.monthlyLimit),
  };
}
