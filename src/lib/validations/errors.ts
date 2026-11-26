import { type ZodError } from "zod";

/** Convierte los issues de Zod en `{ campo: [mensajes] }` (clave `form` si no hay ruta). */
export function toFieldErrors(error: ZodError): Record<string, string[]> {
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
