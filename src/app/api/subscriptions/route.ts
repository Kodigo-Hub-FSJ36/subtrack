import { connection, type NextRequest } from "next/server";

import { type ApiError, type SubscriptionsResponse } from "@/lib/validations/api";
import { toFieldErrors } from "@/lib/validations/errors";
import { subscriptionFiltersSchema } from "@/lib/validations/subscription";
import { getSubscriptions, summarizeSubscriptions } from "@/services/subscription-service";

/** Lee un query param; vacío o ausente se trata como `undefined` (sin filtro). */
function getParam(searchParams: URLSearchParams, key: string): string | undefined {
  const value = searchParams.get(key)?.trim();
  return value ? value : undefined;
}

function jsonError(status: number, body: ApiError): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * GET /api/subscriptions?status=active|inactive&category=ENTERTAINMENT|...
 *
 * - 200: `{ subscriptions, summary }` (fechas en ISO 8601).
 * - 400: query params inválidos, con `fieldErrors`.
 * - 500: error inesperado al consultar los datos.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const { searchParams } = request.nextUrl;

  const filters = subscriptionFiltersSchema.safeParse({
    status: getParam(searchParams, "status"),
    category: getParam(searchParams, "category"),
  });

  if (!filters.success) {
    return jsonError(400, {
      error: "Parámetros de consulta inválidos.",
      fieldErrors: toFieldErrors(filters.error),
    });
  }

  try {
    // Lectura sin caché de la base de datos: se difiere explícitamente a la petición.
    await connection();
    const subscriptions = await getSubscriptions(filters.data);

    const body: SubscriptionsResponse = {
      subscriptions: subscriptions.map((subscription) => ({
        ...subscription,
        nextBillingDate: subscription.nextBillingDate.toISOString(),
        createdAt: subscription.createdAt.toISOString(),
      })),
      summary: summarizeSubscriptions(subscriptions),
    };

    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error: unknown) {
    console.error("[GET /api/subscriptions]", error);
    return jsonError(500, { error: "No se pudieron obtener las suscripciones." });
  }
}
