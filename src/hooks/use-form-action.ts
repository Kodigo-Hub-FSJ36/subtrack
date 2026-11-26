import { type FormEvent, startTransition, useActionState } from "react";

import type { ActionResult } from "@/actions/subscription-actions";

type FormStateAction = (prevState: ActionResult, formData: FormData) => Promise<ActionResult>;

const INITIAL_STATE: ActionResult = { success: false };

/**
 * `useActionState` + envío manual del formulario.
 *
 * Con `<form action={fn}>` React reinicia el formulario al terminar la acción,
 * también cuando hay errores de validación, y el usuario pierde lo escrito.
 * Despachando desde `onSubmit` dentro de `startTransition` se conservan los
 * valores; `action={formAction}` se mantiene para la mejora progresiva (sin JS).
 */
export function useFormAction(action: FormStateAction) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => {
      formAction(formData);
    });
  }

  return { state, formAction, isPending, handleSubmit };
}
