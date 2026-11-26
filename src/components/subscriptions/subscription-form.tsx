"use client";

import Link from "next/link";
import { useState } from "react";

import { createSubscriptionAction } from "@/actions/subscription-actions";
import { Card } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field-error";
import { FormMessage } from "@/components/ui/form-message";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import { useFormAction } from "@/hooks/use-form-action";
import { toMonthlyAmount, toYearlyAmount } from "@/lib/billing";
import { BILLING_CYCLE_LABELS, CATEGORY_LABELS, formatCurrency, formatPercent } from "@/lib/format";
import {
  BILLING_CYCLES,
  type BillingCycle,
  CATEGORIES,
  isBillingCycle,
} from "@/lib/validations/subscription";

type SubscriptionFormProps = {
  /** Fecha por defecto del próximo cobro en formato `YYYY-MM-DD`. */
  defaultDate: string;
  /** Gasto mensual prorrateado actual (solo activas), para estimar el impacto. */
  currentMonthlyTotal: number;
  monthlyLimit: number;
};

/** Convierte el texto del input en un monto válido (> 0) o `null`. */
function parseAmount(value: string): number | null {
  if (value.trim() === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function SubscriptionForm({
  defaultDate,
  currentMonthlyTotal,
  monthlyLimit,
}: SubscriptionFormProps) {
  // Si la acción tiene éxito redirige a /subscriptions; aquí solo llegan errores.
  const { state, formAction, isPending, handleSubmit } = useFormAction(createSubscriptionAction);
  const fieldErrors = state.fieldErrors;

  // Campos controlados solo para la vista previa en tiempo real.
  const [amountInput, setAmountInput] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [isActive, setIsActive] = useState(true);

  const amount = parseAmount(amountInput);
  const monthly = amount === null ? null : toMonthlyAmount(amount, billingCycle);
  const yearly = amount === null ? null : toYearlyAmount(amount, billingCycle);
  const projectedMonthlyTotal = currentMonthlyTotal + (isActive && monthly !== null ? monthly : 0);
  const projectedUsage = monthlyLimit > 0 ? (projectedMonthlyTotal / monthlyLimit) * 100 : 0;
  const wouldExceed = projectedMonthlyTotal > monthlyLimit;

  /** Atributos comunes de cada campo, enlazando el mensaje de error para accesibilidad. */
  function fieldProps(name: string) {
    const hasError = Boolean(fieldErrors?.[name]);
    return {
      id: name,
      name,
      "aria-invalid": hasError ? true : undefined,
      "aria-describedby": hasError ? `${name}-error` : undefined,
    };
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card title="Datos de la suscripción" className="lg:col-span-2">
        <form
          action={formAction}
          onSubmit={handleSubmit}
          noValidate
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label htmlFor="name" className={labelClass}>
              Nombre
            </label>
            <input
              {...fieldProps("name")}
              type="text"
              autoComplete="off"
              placeholder="Ej. Netflix"
              required
              minLength={2}
              className={inputClass}
            />
            <FieldError id="name-error" messages={fieldErrors?.["name"]} />
          </div>

          <div>
            <label htmlFor="amount" className={labelClass}>
              Monto (USD)
            </label>
            <input
              {...fieldProps("amount")}
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              required
              value={amountInput}
              onChange={(event) => setAmountInput(event.target.value)}
              className={inputClass}
            />
            <FieldError id="amount-error" messages={fieldErrors?.["amount"]} />
          </div>

          <div>
            <label htmlFor="billingCycle" className={labelClass}>
              Ciclo de cobro
            </label>
            <select
              {...fieldProps("billingCycle")}
              value={billingCycle}
              onChange={(event) => {
                const { value } = event.target;
                if (isBillingCycle(value)) setBillingCycle(value);
              }}
              className={inputClass}
            >
              {BILLING_CYCLES.map((cycle) => (
                <option key={cycle} value={cycle}>
                  {BILLING_CYCLE_LABELS[cycle]}
                </option>
              ))}
            </select>
            <FieldError id="billingCycle-error" messages={fieldErrors?.["billingCycle"]} />
          </div>

          <div>
            <label htmlFor="category" className={labelClass}>
              Categoría
            </label>
            <select {...fieldProps("category")} defaultValue="ENTERTAINMENT" className={inputClass}>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
            <FieldError id="category-error" messages={fieldErrors?.["category"]} />
          </div>

          <div>
            <label htmlFor="nextBillingDate" className={labelClass}>
              Próximo cobro
            </label>
            <input
              {...fieldProps("nextBillingDate")}
              type="date"
              defaultValue={defaultDate}
              required
              className={inputClass}
            />
            <FieldError id="nextBillingDate-error" messages={fieldErrors?.["nextBillingDate"]} />
          </div>

          <fieldset className="sm:col-span-2">
            <legend className={labelClass}>Estado</legend>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="radio"
                  name="isActive"
                  value="true"
                  checked={isActive}
                  onChange={() => setIsActive(true)}
                  className="size-4 accent-indigo-600"
                />
                Activa
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="radio"
                  name="isActive"
                  value="false"
                  checked={!isActive}
                  onChange={() => setIsActive(false)}
                  className="size-4 accent-indigo-600"
                />
                Inactiva
              </label>
            </div>
            <FieldError id="isActive-error" messages={fieldErrors?.["isActive"]} />
          </fieldset>

          {!state.success && state.error ? (
            <div className="sm:col-span-2">
              <FormMessage tone="error">{state.error}</FormMessage>
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:col-span-2 sm:flex-row sm:justify-end">
            <Link href="/subscriptions" className={secondaryButtonClass}>
              Cancelar
            </Link>
            <button type="submit" disabled={isPending} className={primaryButtonClass}>
              {isPending ? "Guardando…" : "Guardar suscripción"}
            </button>
          </div>
        </form>
      </Card>

      <Card title="Vista previa del costo" description="Se calcula mientras escribes, antes de guardar.">
        <dl className="space-y-4" aria-live="polite">
          <div>
            <dt className="text-sm text-slate-500">Equivalente mensual</dt>
            <dd className="text-2xl font-semibold text-slate-900 tabular-nums">
              {monthly === null ? "—" : formatCurrency(monthly)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Costo anual</dt>
            <dd className="text-2xl font-semibold text-slate-900 tabular-nums">
              {yearly === null ? "—" : formatCurrency(yearly)}
            </dd>
          </div>
          <div className="border-t border-slate-100 pt-4">
            <dt className="text-sm text-slate-500">Tu gasto mensual pasaría a</dt>
            <dd className="mt-1 text-sm text-slate-700">
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatCurrency(projectedMonthlyTotal)}
              </span>{" "}
              ({formatPercent(projectedUsage)} de {formatCurrency(monthlyLimit)})
            </dd>
            {!isActive ? (
              <dd className="mt-1 text-xs text-slate-500">
                Al guardarla inactiva no suma a tu gasto mensual.
              </dd>
            ) : null}
            {wouldExceed ? (
              <dd className="mt-2 text-sm font-semibold text-red-700">
                ⚠ Superarías tu presupuesto mensual.
              </dd>
            ) : null}
          </div>
        </dl>
      </Card>
    </div>
  );
}
