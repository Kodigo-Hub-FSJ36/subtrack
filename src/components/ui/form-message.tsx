type FormMessageProps = {
  tone: "success" | "error";
  children: string;
};

/** Mensaje de resultado de un formulario o acción, anunciado por lectores de pantalla. */
export function FormMessage({ tone, children }: FormMessageProps) {
  const styles =
    tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-red-200 bg-red-50 text-red-800";

  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2 text-sm ${styles}`}
    >
      {children}
    </p>
  );
}
