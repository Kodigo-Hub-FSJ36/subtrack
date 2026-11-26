"use client";

import { updateBudgetLimitAction } from "@/actions/subscription-actions";
import { Card } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field-error";
import { FormMessage } from "@/components/ui/form-message";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/hooks/use-form-action";
import { formatCurrency } from "@/lib/format";

type BudgetFormProps = {
  monthlyLimit: number;
};

export function BudgetForm({ monthlyLimit }: BudgetFormProps) {
  const { state, formAction, isPending, handleSubmit } = useFormAction(updateBudgetLimitAction);
  const errors = state.fieldErrors?.["monthlyLimit"];

  return (
    <Card title="Límite mensual" description={`Límite actual: ${formatCurrency(monthlyLimit)}.`}>
      <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <label htmlFor="monthlyLimit" className={labelClass}>
            Nuevo límite (USD)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="monthlyLimit"
              name="monthlyLimit"
              type="number"
              inputMode="decimal"
              min={1}
              step="0.01"
              defaultValue={monthlyLimit}
              required
              aria-invalid={errors ? true : undefined}
              aria-describedby={errors ? "monthlyLimit-error" : undefined}
              className={inputClass}
            />
            <button type="submit" disabled={isPending} className={`${primaryButtonClass} shrink-0`}>
              {isPending ? "Guardando…" : "Guardar"}
            </button>
          </div>
          <FieldError id="monthlyLimit-error" messages={errors} />
        </div>

        {state.success ? <FormMessage tone="success">Límite mensual actualizado.</FormMessage> : null}
        {!state.success && state.error && !errors ? (
          <FormMessage tone="error">{state.error}</FormMessage>
        ) : null}
      </form>
    </Card>
  );
}
