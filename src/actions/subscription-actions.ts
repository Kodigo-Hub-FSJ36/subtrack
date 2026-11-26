"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ZodError } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import {
  budgetSchema,
  subscriptionIdSchema,
  subscriptionSchema,
} from "@/lib/validations/subscription";
import { toFieldErrors } from "@/lib/validations/errors";
import { DEFAULT_BUDGET_ID } from "@/services/subscription-service";

export type ActionResult = {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

const VALIDATION_ERROR = "Revisa los campos marcados.";
const NOT_FOUND_ERROR = "La suscripción no existe o ya fue eliminada.";

/** Lee un campo del formulario; los campos ausentes se tratan como `undefined`. */
function getField(formData: FormData, key: string): FormDataEntryValue | undefined {
  const value = formData.get(key);
  return value === null ? undefined : value;
}

/**
 * Las métricas se muestran en varias rutas (`/`, `/subscriptions`, `/analytics`),
 * así que se revalida todo el árbol desde el layout raíz.
 */
function revalidateApp(): void {
  revalidatePath("/", "layout");
}

function validationFailure(error: ZodError): ActionResult {
  return { success: false, error: VALIDATION_ERROR, fieldErrors: toFieldErrors(error) };
}

/** Error de un identificador inválido: no hay campos de formulario que marcar. */
function invalidIdFailure(error: ZodError): ActionResult {
  return {
    success: false,
    error: error.issues[0]?.message ?? "Identificador inválido.",
  };
}

/** Prisma lanza P2025 cuando el registro a actualizar/eliminar no existe. */
function isRecordNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025"
  );
}

function unexpectedFailure(action: string, error: unknown): ActionResult {
  console.error(`[subscription-actions] ${action}:`, error);
  return {
    success: false,
    error: "Ocurrió un error inesperado. Inténtalo de nuevo.",
  };
}

export async function createSubscription(formData: FormData): Promise<ActionResult> {
  const parsed = subscriptionSchema.safeParse({
    name: getField(formData, "name"),
    amount: getField(formData, "amount"),
    billingCycle: getField(formData, "billingCycle"),
    category: getField(formData, "category"),
    nextBillingDate: getField(formData, "nextBillingDate"),
    isActive: getField(formData, "isActive"),
  });

  if (!parsed.success) {
    return validationFailure(parsed.error);
  }

  try {
    await getPrisma().subscription.create({ data: parsed.data });
  } catch (error: unknown) {
    return unexpectedFailure("createSubscription", error);
  }

  revalidateApp();
  return { success: true };
}

export async function toggleSubscriptionStatus(id: string): Promise<ActionResult> {
  const parsedId = subscriptionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return invalidIdFailure(parsedId.error);
  }

  try {
    const subscription = await getPrisma().subscription.findUnique({
      where: { id: parsedId.data },
      select: { isActive: true },
    });

    if (!subscription) {
      return { success: false, error: NOT_FOUND_ERROR };
    }

    await getPrisma().subscription.update({
      where: { id: parsedId.data },
      data: { isActive: !subscription.isActive },
    });
  } catch (error: unknown) {
    if (isRecordNotFound(error)) {
      return { success: false, error: NOT_FOUND_ERROR };
    }
    return unexpectedFailure("toggleSubscriptionStatus", error);
  }

  revalidateApp();
  return { success: true };
}

export async function deleteSubscription(id: string): Promise<ActionResult> {
  const parsedId = subscriptionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return invalidIdFailure(parsedId.error);
  }

  try {
    await getPrisma().subscription.delete({ where: { id: parsedId.data } });
  } catch (error: unknown) {
    if (isRecordNotFound(error)) {
      return { success: false, error: NOT_FOUND_ERROR };
    }
    return unexpectedFailure("deleteSubscription", error);
  }

  revalidateApp();
  return { success: true };
}

export async function updateBudgetLimit(formData: FormData): Promise<ActionResult> {
  const parsed = budgetSchema.safeParse({
    monthlyLimit: getField(formData, "monthlyLimit"),
  });

  if (!parsed.success) {
    return validationFailure(parsed.error);
  }

  try {
    await getPrisma().budgetSettings.upsert({
      where: { id: DEFAULT_BUDGET_ID },
      create: { id: DEFAULT_BUDGET_ID, monthlyLimit: parsed.data.monthlyLimit },
      update: { monthlyLimit: parsed.data.monthlyLimit },
    });
  } catch (error: unknown) {
    return unexpectedFailure("updateBudgetLimit", error);
  }

  revalidateApp();
  return { success: true };
}

/*
 * Adaptadores para `useActionState`: React invoca la acción con
 * `(prevState, formData)`. Se exponen como Server Actions propias (y no como
 * wrappers en el cliente) para conservar la mejora progresiva de los
 * formularios, sin cambiar la firma directa `(formData)` de las acciones.
 */

/**
 * Crea la suscripción y, si todo va bien, vuelve al listado. La redirección se
 * hace en el servidor para que funcione también sin JavaScript; con errores se
 * devuelve el resultado para mostrar `fieldErrors` en el formulario.
 */
export async function createSubscriptionAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const result = await createSubscription(formData);
  if (!result.success) return result;

  redirect("/subscriptions?created=1");
}

export async function updateBudgetLimitAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return updateBudgetLimit(formData);
}
