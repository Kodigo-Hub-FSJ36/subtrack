import "server-only";

import {
  type BudgetSettings,
  type Subscription as SubscriptionRecord,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  type BillingCycle,
  type Category,
  CATEGORIES,
  isBillingCycle,
  isCategory,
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

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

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

/** Importe mensual equivalente de un cobro según su ciclo. */
export function toMonthlyAmount(amount: number, billingCycle: BillingCycle): number {
  switch (billingCycle) {
    case "MONTHLY":
      return amount;
    case "YEARLY":
      return amount / 12;
  }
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
  const existing = await prisma.budgetSettings.findUnique({
    where: { id: DEFAULT_BUDGET_ID },
  });
  if (existing) return existing;

  return prisma.budgetSettings.upsert({
    where: { id: DEFAULT_BUDGET_ID },
    create: { id: DEFAULT_BUDGET_ID, monthlyLimit: DEFAULT_MONTHLY_LIMIT },
    update: {},
  });
}

/** Datos del dashboard: suscripciones por próximo cobro, presupuesto y métricas. */
export async function getDashboardData(): Promise<DashboardData> {
  const [records, budget] = await Promise.all([
    prisma.subscription.findMany({ orderBy: { nextBillingDate: "asc" } }),
    getOrCreateBudget(),
  ]);

  const subscriptions = records.map(toDomainSubscription);

  return {
    subscriptions,
    budget,
    metrics: calculateMetrics(subscriptions, budget.monthlyLimit),
  };
}
