"use client";

import { useEffect, useState, useTransition } from "react";

import {
  type ActionResult,
  deleteSubscription,
  toggleSubscriptionStatus,
} from "@/actions/subscription-actions";
import { Card } from "@/components/ui/card";
import { FormMessage } from "@/components/ui/form-message";
import { inputClass } from "@/components/ui/styles";
import {
  BILLING_CYCLE_LABELS,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  formatCurrency,
  formatDate,
} from "@/lib/format";
import { type Category, CATEGORIES, isCategory } from "@/lib/validations/subscription";
import type { Subscription } from "@/services/subscription-service";

type StatusFilter = "all" | "active" | "inactive";
type CategoryFilter = Category | "all";

type Feedback = {
  tone: "success" | "error";
  message: string;
};

const STATUS_FILTERS: readonly { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "active", label: "Activas" },
  { value: "inactive", label: "Inactivas" },
];

const FEEDBACK_TIMEOUT_MS = 4000;

/** Minúsculas y sin tildes para que «Movil» encuentre «Plan móvil». */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function matchesCategory(subscription: Subscription, filter: CategoryFilter): boolean {
  return filter === "all" || subscription.category === filter;
}

function matchesStatus(subscription: Subscription, filter: StatusFilter): boolean {
  if (filter === "active") return subscription.isActive;
  if (filter === "inactive") return !subscription.isActive;
  return true;
}

function toFeedback(result: ActionResult, successMessage: string): Feedback {
  return result.success
    ? { tone: "success", message: successMessage }
    : { tone: "error", message: result.error ?? "No se pudo completar la acción." };
}

type SubscriptionListProps = {
  subscriptions: Subscription[];
  /** `true` al llegar tras crear una suscripción (`?created=1`). */
  justCreated?: boolean;
};

export function SubscriptionList({ subscriptions, justCreated = false }: SubscriptionListProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(
    justCreated ? { tone: "success", message: "Suscripción creada correctamente." } : null,
  );

  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(null), FEEDBACK_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [feedback]);

  // Quita `?created=1` de la URL para que el aviso no reaparezca al recargar.
  useEffect(() => {
    if (justCreated) window.history.replaceState(null, "", "/subscriptions");
  }, [justCreated]);

  const byCategory = subscriptions.filter((s) => matchesCategory(s, categoryFilter));
  const counts: Record<StatusFilter, number> = {
    all: byCategory.length,
    active: byCategory.filter((s) => s.isActive).length,
    inactive: byCategory.filter((s) => !s.isActive).length,
  };

  const normalizedQuery = normalize(query);
  const visible = byCategory.filter(
    (subscription) =>
      matchesStatus(subscription, statusFilter) &&
      normalize(subscription.name).includes(normalizedQuery),
  );
  const hasActiveFilters = statusFilter !== "all" || categoryFilter !== "all" || query !== "";

  function clearFilters(): void {
    setStatusFilter("all");
    setCategoryFilter("all");
    setQuery("");
  }

  return (
    <Card
      title="Todas tus suscripciones"
      description={`Mostrando ${visible.length} de ${subscriptions.length}, ordenadas por próximo cobro.`}
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[auto_1fr_1fr] md:items-center">
        <div
          role="group"
          aria-label="Filtrar por estado"
          className="inline-flex rounded-lg bg-slate-100 p-1"
        >
          {STATUS_FILTERS.map(({ value, label }) => {
            const selected = statusFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() => setStatusFilter(value)}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-600 sm:flex-none ${
                  selected ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
                <span className="ml-1.5 text-xs text-slate-500 tabular-nums">{counts[value]}</span>
              </button>
            );
          })}
        </div>

        <div>
          <label htmlFor="category-filter" className="sr-only">
            Filtrar por categoría
          </label>
          <select
            id="category-filter"
            value={categoryFilter}
            onChange={(event) => {
              const { value } = event.target;
              setCategoryFilter(isCategory(value) ? value : "all");
            }}
            className={inputClass}
          >
            <option value="all">Todas las categorías</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="subscription-search" className="sr-only">
            Buscar por nombre
          </label>
          <input
            id="subscription-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nombre…"
            className={inputClass}
          />
        </div>
      </div>

      {hasActiveFilters ? (
        <button
          type="button"
          onClick={clearFilters}
          className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-500"
        >
          Limpiar filtros
        </button>
      ) : null}

      <div aria-live="polite" className="mt-4 empty:mt-0">
        {feedback ? <FormMessage tone={feedback.tone}>{feedback.message}</FormMessage> : null}
      </div>

      {visible.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
          {subscriptions.length === 0
            ? "Aún no tienes suscripciones registradas."
            : "No hay suscripciones que coincidan con los filtros."}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {visible.map((subscription) => (
            <SubscriptionRow
              key={subscription.id}
              subscription={subscription}
              onFeedback={setFeedback}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

type SubscriptionRowProps = {
  subscription: Subscription;
  onFeedback: (feedback: Feedback) => void;
};

function SubscriptionRow({ subscription, onFeedback }: SubscriptionRowProps) {
  const [isPending, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { id, name, amount, billingCycle, category, nextBillingDate, isActive } = subscription;

  function handleToggle(): void {
    startTransition(async () => {
      const result = await toggleSubscriptionStatus(id);
      onFeedback(
        toFeedback(result, `«${name}» ahora está ${isActive ? "inactiva" : "activa"}.`),
      );
    });
  }

  function handleDelete(): void {
    startTransition(async () => {
      const result = await deleteSubscription(id);
      if (!result.success) setConfirmingDelete(false);
      onFeedback(toFeedback(result, `«${name}» se eliminó.`));
    });
  }

  return (
    <li
      className={`flex flex-col gap-3 py-4 transition-opacity sm:flex-row sm:items-center sm:gap-4 ${
        isPending ? "opacity-50" : ""
      }`}
      aria-busy={isPending}
    >
      <div className="min-w-0 flex-1">
        <p className={`truncate font-medium ${isActive ? "text-slate-900" : "text-slate-500 line-through"}`}>
          {name}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${CATEGORY_COLORS[category]}`} aria-hidden />
            {CATEGORY_LABELS[category]}
          </span>
          <span>Próximo cobro: {formatDate(nextBillingDate)}</span>
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <div className="text-left sm:text-right">
          <p className="font-semibold text-slate-900 tabular-nums">{formatCurrency(amount)}</p>
          <p className="text-xs text-slate-500">
            {BILLING_CYCLE_LABELS[billingCycle]}
            {billingCycle === "YEARLY" ? ` · ≈ ${formatCurrency(amount / 12)}/mes` : null}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label={`Estado de ${name}: ${isActive ? "activa" : "inactiva"}`}
            onClick={handleToggle}
            disabled={isPending}
            className={`inline-flex min-w-20 items-center justify-center rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed ${
              isActive
                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                : "bg-slate-200 text-slate-700 hover:bg-slate-300"
            }`}
          >
            {isActive ? "Activa" : "Inactiva"}
          </button>

          {confirmingDelete ? (
            <div className="flex items-center gap-1" role="group" aria-label={`Confirmar eliminación de ${name}`}>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isPending}
                className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-60"
              >
                {isPending ? "Eliminando…" : "Eliminar"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={isPending}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={isPending}
              aria-label={`Eliminar ${name}`}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600"
            >
              Eliminar
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
