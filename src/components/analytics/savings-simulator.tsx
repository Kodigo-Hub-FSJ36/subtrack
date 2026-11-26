"use client";

import { useEffect, useState } from "react";

import { Card } from "@/components/ui/card";
import { FormMessage } from "@/components/ui/form-message";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { inputClass, secondaryButtonClass } from "@/components/ui/styles";
import { roundCurrency, toMonthlyAmount } from "@/lib/billing";
import {
  BILLING_CYCLE_LABELS,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  formatCurrency,
  formatPercent,
} from "@/lib/format";
import {
  apiErrorSchema,
  type SubscriptionDto,
  type SubscriptionsResponse,
  subscriptionsResponseSchema,
} from "@/lib/validations/api";
import { type Category, CATEGORIES, isCategory } from "@/lib/validations/subscription";

type CategoryFilter = Category | "all";

type RequestState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: SubscriptionsResponse };

type SavingsSimulatorProps = {
  /** Gasto mensual prorrateado actual de todas las activas. */
  currentMonthlyTotal: number;
  monthlyLimit: number;
};

/** Pide las suscripciones activas al Route Handler y valida la respuesta. */
async function fetchActiveSubscriptions(
  category: CategoryFilter,
  signal: AbortSignal,
): Promise<SubscriptionsResponse> {
  const params = new URLSearchParams({ status: "active" });
  if (category !== "all") params.set("category", category);

  const response = await fetch(`/api/subscriptions?${params.toString()}`, {
    signal,
    cache: "no-store",
  });
  const json: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const apiError = apiErrorSchema.safeParse(json);
    throw new Error(
      apiError.success
        ? apiError.data.error
        : `El servidor respondió con un error (${response.status}).`,
    );
  }

  const parsed = subscriptionsResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error("La respuesta del servidor no tiene el formato esperado.");
  }
  return parsed.data;
}

function monthlyOf(subscription: SubscriptionDto): number {
  return toMonthlyAmount(subscription.amount, subscription.billingCycle);
}

export function SavingsSimulator({ currentMonthlyTotal, monthlyLimit }: SavingsSimulatorProps) {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [request, setRequest] = useState<RequestState>({ status: "loading" });
  // La selección se guarda por id con sus datos, así se mantiene al cambiar de categoría.
  const [selected, setSelected] = useState<ReadonlyMap<string, SubscriptionDto>>(new Map());

  useEffect(() => {
    const controller = new AbortController();

    fetchActiveSubscriptions(category, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setRequest({ status: "success", data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setRequest({
          status: "error",
          message: error instanceof Error ? error.message : "No se pudieron cargar los datos.",
        });
      },
    );

    // Cancela la petición si cambia la categoría o se desmonta el componente.
    return () => controller.abort();
  }, [category, reloadKey]);

  function changeCategory(next: CategoryFilter): void {
    setRequest({ status: "loading" });
    setCategory(next);
  }

  function retry(): void {
    setRequest({ status: "loading" });
    setReloadKey((key) => key + 1);
  }

  function toggleSelected(subscription: SubscriptionDto): void {
    setSelected((previous) => {
      const next = new Map(previous);
      if (next.has(subscription.id)) {
        next.delete(subscription.id);
      } else {
        next.set(subscription.id, subscription);
      }
      return next;
    });
  }

  const monthlySavings = roundCurrency(
    [...selected.values()].reduce((total, subscription) => total + monthlyOf(subscription), 0),
  );
  const yearlySavings = roundCurrency(monthlySavings * 12);
  const newMonthlyTotal = Math.max(currentMonthlyTotal - monthlySavings, 0);
  const newUsage = monthlyLimit > 0 ? (newMonthlyTotal / monthlyLimit) * 100 : 0;
  const isOverNow = currentMonthlyTotal > monthlyLimit;
  const isOverAfter = newMonthlyTotal > monthlyLimit;

  return (
    <Card
      title="Simulador de ahorro"
      description="Marca las suscripciones activas que dejarías de pagar y mira cuánto ahorrarías."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Selección */}
        <div className="lg:col-span-3">
          <label htmlFor="simulator-category" className="mb-1 block text-sm font-medium text-slate-700">
            Categoría
          </label>
          <select
            id="simulator-category"
            value={category}
            onChange={(event) => {
              const { value } = event.target;
              changeCategory(isCategory(value) ? value : "all");
            }}
            className={inputClass}
          >
            <option value="all">Todas las categorías</option>
            {CATEGORIES.map((option) => (
              <option key={option} value={option}>
                {CATEGORY_LABELS[option]}
              </option>
            ))}
          </select>

          <div className="mt-4" aria-live="polite" aria-busy={request.status === "loading"}>
            {request.status === "loading" ? (
              <div role="status" aria-label="Cargando suscripciones" className="space-y-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <SkeletonBlock key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : null}

            {request.status === "error" ? (
              <div className="space-y-3">
                <FormMessage tone="error">{request.message}</FormMessage>
                <button type="button" onClick={retry} className={secondaryButtonClass}>
                  Reintentar
                </button>
              </div>
            ) : null}

            {request.status === "success" ? (
              <>
                <p className="mb-2 text-xs text-slate-500">
                  {request.data.summary.activeCount} activa
                  {request.data.summary.activeCount === 1 ? "" : "s"} ·{" "}
                  {formatCurrency(request.data.summary.monthlyTotal)}/mes en esta vista
                </p>
                {request.data.subscriptions.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
                    No hay suscripciones activas en esta categoría.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {request.data.subscriptions.map((subscription) => {
                      const isChecked = selected.has(subscription.id);
                      return (
                        <li key={subscription.id}>
                          <label
                            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                              isChecked
                                ? "border-indigo-300 bg-indigo-50"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelected(subscription)}
                              className="size-4 accent-indigo-600"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-slate-900">
                                {subscription.name}
                              </span>
                              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                                <span
                                  aria-hidden
                                  className={`size-2 rounded-full ${CATEGORY_COLORS[subscription.category]}`}
                                />
                                {CATEGORY_LABELS[subscription.category]} ·{" "}
                                {BILLING_CYCLE_LABELS[subscription.billingCycle]}
                              </span>
                            </span>
                            <span className="text-right text-sm font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(monthlyOf(subscription))}
                              <span className="block text-xs font-normal text-slate-500">/mes</span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : null}
          </div>
        </div>

        {/* Resultado */}
        <aside className="rounded-xl bg-slate-50 p-4 lg:col-span-2" aria-live="polite">
          <h3 className="text-sm font-semibold text-slate-900">Si las desactivas</h3>
          <dl className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-1">
            <div>
              <dt className="text-xs text-slate-500">Ahorro mensual</dt>
              <dd className="text-2xl font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(monthlySavings)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Ahorro anual</dt>
              <dd className="text-2xl font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(yearlySavings)}
              </dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-slate-200 pt-4 text-sm text-slate-700">
            <p>
              Gasto mensual:{" "}
              <span className="tabular-nums">{formatCurrency(currentMonthlyTotal)}</span> →{" "}
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatCurrency(newMonthlyTotal)}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {formatPercent(newUsage)} de tu límite de {formatCurrency(monthlyLimit)}.
            </p>
            {selected.size > 0 && isOverNow && !isOverAfter ? (
              <p className="mt-2 font-semibold text-emerald-700">✓ Volverías a estar dentro del presupuesto.</p>
            ) : null}
            {isOverAfter ? (
              <p className="mt-2 font-semibold text-red-700">⚠ Seguirías por encima del presupuesto.</p>
            ) : null}
          </div>

          {selected.size > 0 ? (
            <div className="mt-4 border-t border-slate-200 pt-4">
              <p className="text-xs font-medium text-slate-500">
                {selected.size} seleccionada{selected.size === 1 ? "" : "s"}:
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {[...selected.values()].map((subscription) => (
                  <li key={subscription.id}>
                    <button
                      type="button"
                      onClick={() => toggleSelected(subscription)}
                      aria-label={`Quitar ${subscription.name} de la simulación`}
                      className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                    >
                      {subscription.name} ✕
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setSelected(new Map())}
                className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-500"
              >
                Limpiar selección
              </button>
            </div>
          ) : null}
        </aside>
      </div>
    </Card>
  );
}
