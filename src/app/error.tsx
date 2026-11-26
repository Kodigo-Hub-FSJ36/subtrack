"use client";

import Link from "next/link";
import { useEffect } from "react";

import { primaryButtonClass } from "@/components/ui/styles";

type ErrorPageProps = {
  /** Lo lanzado puede no ser un `Error` (p. ej. desde un Client Component). */
  error: unknown;
  /** Vuelve a pedir los datos al servidor y re-renderiza el segmento. */
  retry: () => void;
};

function getDigest(error: unknown): string | undefined {
  if (error instanceof Error && "digest" in error && typeof error.digest === "string") {
    return error.digest;
  }
  return undefined;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  const digest = getDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section
      role="alert"
      className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm sm:p-8"
    >
      <div
        aria-hidden
        className="mx-auto grid size-12 place-items-center rounded-full bg-red-100 text-xl text-red-600"
      >
        !
      </div>
      <h1 className="mt-4 text-xl font-semibold text-slate-900">No pudimos cargar esta página</h1>
      <p className="mt-2 text-sm text-slate-600">
        Ocurrió un problema al obtener tus datos. Puede ser algo temporal: inténtalo de nuevo y, si
        persiste, revisa que la base de datos esté disponible.
      </p>
      {digest ? (
        <p className="mt-3 font-mono text-xs text-slate-400">Código de referencia: {digest}</p>
      ) : null}
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <button type="button" onClick={() => retry()} className={primaryButtonClass}>
          Reintentar
        </button>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          Ir al dashboard
        </Link>
      </div>
    </section>
  );
}
