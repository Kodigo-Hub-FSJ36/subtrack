import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Configuración del CLI de Prisma (migrate, db seed, studio).
 *
 * Las migraciones necesitan una conexión directa a PostgreSQL: el pooler de
 * Supabase en modo transacción (puerto 6543) no admite los bloqueos que usa
 * `prisma migrate`. Por eso el CLI usa `DIRECT_URL` (puerto 5432) y solo cae a
 * `DATABASE_URL` si la primera no está definida.
 *
 * La URL es opcional a propósito: `prisma generate` (postinstall y build en
 * Vercel) no se conecta a la base de datos y no debe fallar si faltan variables.
 */
const url = process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"];

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: url ? { url } : {},
});
