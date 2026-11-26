"use server";

import { revalidatePath } from "next/cache";
import { type ZodError } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  budgetSchema,
  subscriptionIdSchema,
  subscriptionSchema,
} from "@/lib/validations/subscription";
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

/** Convierte los issues de Zod en `{ campo: [mensajes] }`. */
function toFieldErrors(error: ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    const messages = fieldErrors[key];
    if (messages) {
      messages.push(issue.message);
    } else {
      fieldErrors[key] = [issue.message];
    }
  }

  return fieldErrors;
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
    await prisma.subscription.create({ data: parsed.data });
  } catch (error: unknown) {
    return unexpectedFailure("createSubscription", error);
  }

  revalidatePath("/");
  return { success: true };
}

export async function toggleSubscriptionStatus(id: string): Promise<ActionResult> {
  const parsedId = subscriptionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return invalidIdFailure(parsedId.error);
  }

  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: parsedId.data },
      select: { isActive: true },
    });

    if (!subscription) {
      return { success: false, error: NOT_FOUND_ERROR };
    }

    await prisma.subscription.update({
      where: { id: parsedId.data },
      data: { isActive: !subscription.isActive },
    });
  } catch (error: unknown) {
    if (isRecordNotFound(error)) {
      return { success: false, error: NOT_FOUND_ERROR };
    }
    return unexpectedFailure("toggleSubscriptionStatus", error);
  }

  revalidatePath("/");
  return { success: true };
}

export async function deleteSubscription(id: string): Promise<ActionResult> {
  const parsedId = subscriptionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return invalidIdFailure(parsedId.error);
  }

  try {
    await prisma.subscription.delete({ where: { id: parsedId.data } });
  } catch (error: unknown) {
    if (isRecordNotFound(error)) {
      return { success: false, error: NOT_FOUND_ERROR };
    }
    return unexpectedFailure("deleteSubscription", error);
  }

  revalidatePath("/");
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
    await prisma.budgetSettings.upsert({
      where: { id: DEFAULT_BUDGET_ID },
      create: { id: DEFAULT_BUDGET_ID, monthlyLimit: parsed.data.monthlyLimit },
      update: { monthlyLimit: parsed.data.monthlyLimit },
    });
  } catch (error: unknown) {
    return unexpectedFailure("updateBudgetLimit", error);
  }

  revalidatePath("/");
  return { success: true };
}
