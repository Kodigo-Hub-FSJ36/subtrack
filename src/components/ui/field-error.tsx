type FieldErrorProps = {
  id: string;
  messages: readonly string[] | undefined;
};

/** Mensajes de error de un campo, enlazados al input mediante `aria-describedby`. */
export function FieldError({ id, messages }: FieldErrorProps) {
  if (!messages || messages.length === 0) return null;

  return (
    <p id={id} className="mt-1 text-sm text-red-600">
      {messages.join(" ")}
    </p>
  );
}
