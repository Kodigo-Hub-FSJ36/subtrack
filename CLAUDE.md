# SubTrack — Reglas de arquitectura

@AGENTS.md

## Dominio

**SubTrack** es un gestor de suscripciones y gastos recurrentes con control de presupuesto mensual.
Conceptos centrales: suscripciones/gastos recurrentes (monto, moneda, ciclo de cobro, próxima fecha de cobro, categoría) y presupuesto mensual (límite, gasto proyectado vs. disponible).
Todo el código, nombres y textos de UI deben responder a este dominio.

## Stack

- Next.js (App Router) + React, TypeScript estricto, Tailwind CSS v4, ESLint, Zod.
- Alias de importación: `@/*` → `src/*`. Usar siempre el alias en lugar de rutas relativas largas.

## TypeScript estricto

- **Prohibido `any`** (explícito o implícito). Usar `unknown` y estrechar con type guards o Zod.
- **Prohibidas las aserciones de tipo inseguras**: nada de `as SomeType` para "forzar" tipos, `as unknown as T`, `<T>valor`, ni el operador de aserción no nula `!`. Permitido: `as const` y `satisfies`.
- Prohibido `@ts-ignore` / `@ts-nocheck`. `@ts-expect-error` solo con descripción justificada.
- Los datos externos (formularios, params, searchParams, respuestas de BD/API) se tratan como `unknown` hasta validarlos con Zod.
- Tipos de dominio derivados de los esquemas Zod (`z.infer<typeof schema>`) cuando aplique, para tener una sola fuente de verdad.
- `tsconfig.json` activa `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noImplicitOverride` y `noFallthroughCasesInSwitch`. No relajar estas opciones.

## Arquitectura por capas

| Responsabilidad | Ubicación | Reglas |
| --- | --- | --- |
| Rutas y UI de página | `src/app/` | Server Components por defecto. Las páginas leen datos llamando a `src/services/`, nunca acceden a la fuente de datos directamente. |
| Lectura de datos | `src/services/` | Funciones de solo lectura (consultas). Se usan desde Server Components. Sin mutaciones. Código exclusivo de servidor (`import "server-only"`). |
| Validación de esquemas | `src/lib/validations/` | Esquemas Zod por entidad (p. ej. `subscription.ts`, `budget.ts`). Sin efectos secundarios ni acceso a datos. |
| Mutaciones | `src/actions/` | Server Actions (`"use server"`). Validan la entrada con los esquemas de `src/lib/validations/` (`safeParse`), ejecutan la mutación, revalidan la caché necesaria y devuelven un resultado tipado (éxito / errores por campo). Nunca lanzan errores de validación sin controlar al cliente. |
| Componentes reutilizables | `src/components/` | Server Components salvo que necesiten interactividad. |

Flujo: **lectura** → Server Component → `services/`; **escritura** → formulario (Client Component) → Server Action en `actions/` → validación Zod en `lib/validations/`.

## UI

- Tailwind CSS limpio y **mobile-first**: estilos base para móvil y breakpoints (`sm:`, `md:`, `lg:`) para pantallas mayores.
- Sin CSS ad hoc salvo tokens globales en `src/app/globals.css`. Evitar valores arbitrarios (`[...]`) cuando exista una utilidad equivalente.
- **Client Components (`"use client"`) solo donde haya interactividad real**: formularios, modales, filtros y controles con estado. Mantenerlos pequeños y en las hojas del árbol; la página y el layout siguen siendo Server Components.
- Accesibilidad básica: HTML semántico, `label` en todos los campos, estados de foco visibles.

## Git

- Hacer commits solo cuando se solicite.
- Usar **Conventional Commits**: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `style:`, `test:`, `perf:`, `build:`, `ci:` (opcionalmente con ámbito, p. ej. `feat(subscriptions): ...`).

## Verificación

Antes de dar una tarea por terminada, ejecutar y dejar en verde:

```bash
npm run lint
npm run typecheck
npm run build
```

(`npm run check` ejecuta los tres en secuencia.)
