import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

declare global {
  // `var` es necesario para extender `globalThis` y reutilizar la instancia
  // entre recargas en caliente (HMR) durante el desarrollo.
  var __prisma: PrismaClient | undefined;
}

/**
 * Crea el cliente de la app. Usa `DATABASE_URL`, que en Supabase apunta al
 * pooler (Supavisor, puerto 6543): en Vercel cada invocación serverless abre su
 * propia conexión y el pooler evita agotar el límite de conexiones de PostgreSQL.
 */
function createPrismaClient(): PrismaClient {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) {
    throw new Error("DATABASE_URL no está definida. Revisa tu archivo .env.");
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

let client: PrismaClient | undefined;

/**
 * Devuelve el cliente singleton y lo crea en la primera consulta.
 *
 * Es perezoso a propósito: `next build` importa este módulo al recolectar las
 * rutas, y así el build no exige credenciales de base de datos. Las variables
 * solo se leen en tiempo de petición. En desarrollo la instancia se guarda en
 * `globalThis` para sobrevivir a las recargas en caliente.
 */
export function getPrisma(): PrismaClient {
  client ??= globalThis.__prisma ?? createPrismaClient();
  if (process.env.NODE_ENV !== "production") {
    globalThis.__prisma = client;
  }
  return client;
}
