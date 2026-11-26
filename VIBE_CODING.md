# Vibe Coding en SubTracker

Este documento describe cómo se construyó SubTracker con asistencia de IA: la metodología, los prompts de cada fase, las iteraciones de alcance y los problemas técnicos que surgieron por el camino.

Volver al [README](README.md).

## Contenido

1. [Metodología de trabajo con IA](#1-metodología-de-trabajo-con-ia-vibe-coding-estructurado)
2. [Prompts principales por fase](#2-prompts-principales-utilizados-por-fases)
3. [Iteraciones realizadas con la IA](#3-iteraciones-realizadas-con-la-ia)
4. [Desafíos técnicos y cómo se resolvieron](#4-desafíos-técnicos-encontrados-y-cómo-se-resolvieron-con-apoyo-de-ia)

---

## 1. Metodología de trabajo con IA (Vibe Coding estructurado)

El proyecto no se construyó con un único prompt grande ni pidiendo «hazme una app». Se siguió un **Vibe Coding estructurado**: la IA escribe la mayor parte del código, pero dentro de fases acotadas, con reglas fijas y verificación al final de cada paso.

### Dos IAs con roles distintos

| Herramienta | Rol | Qué hacía |
| --- | --- | --- |
| **Gemini** | Arquitecto y copiloto de planificación | Diseñar el plan por fases, auditar que cada fase cumpliera los requisitos del proyecto (App Router multiruta, Route Handlers, hooks de cliente, Server Actions…) y redactar **prompts acotados**: un objetivo por fase, archivos concretos, restricciones explícitas y comandos de verificación. |
| **Claude Code** | Agente ejecutor en el repositorio local | Recibir cada prompt y ejecutarlo en el repositorio: instalar dependencias, crear y editar archivos, correr migraciones y el seed, ejecutar `tsc`, `lint` y `build`, probar en el navegador y hacer los commits cuando se pedían. |

El ciclo de cada fase fue:

```text
Requisitos ──► Gemini: diseña la fase y redacta el prompt
                  │
                  ▼
           Claude Code: ejecuta en el repo y verifica (tsc, lint, build, navegador)
                  │
                  ▼
           Revisión humana del resultado ──► commit (Conventional Commits) ──► siguiente fase
```

Mantener a Gemini fuera del repositorio sirvió para separar el *qué* (alcance, requisitos, orden) del *cómo* (implementación). Así ningún prompt pedía más de lo que se podía verificar en una sesión.

### Reglas de arquitectura desde el primer commit: `CLAUDE.md`

El **primer prompt**, antes de escribir lógica de negocio, creó el proyecto base y un archivo [`CLAUDE.md`](CLAUDE.md) con las reglas que Claude Code carga en cada sesión. Esas reglas fueron la principal defensa contra el código espagueti:

- **Dominio fijo:** SubTrack es un gestor de suscripciones y gastos recurrentes con presupuesto mensual. Todos los nombres y textos responden a ese dominio.
- **TypeScript estricto sin atajos:**
  - Prohibidos `any`, las aserciones inseguras (`as T`, `as unknown as T`) y el operador `!`.
  - Los datos externos se tratan como `unknown` hasta validarlos con Zod.
  - El `tsconfig.json` activa `strict`, `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`.
  - ESLint hace cumplir estas reglas, de modo que una violación rompe `npm run lint`.
- **Separación estricta de capas:**
  - Lectura en Server Components a través de `src/services/`.
  - Validación en `src/lib/validations/`.
  - Mutaciones como Server Actions en `src/actions/`.
- **UI:** Tailwind mobile-first; Client Components solo donde hay interactividad real.
- **Git:** Conventional Commits, y commits solo cuando se piden.
- **Verificación obligatoria:** `npm run lint`, `npm run typecheck` y `npm run build` en verde antes de dar una tarea por terminada.

Como las reglas estaban escritas desde el inicio, los prompts de fases posteriores podían ser cortos («siguiendo `CLAUDE.md`…») sin perder consistencia. Cuando la interfaz se reestructuró por completo en la fase 3, las capas de servicios, validación y acciones se reutilizaron sin cambios.

**Prompt inicial (fase 0):**

```text
Inicializa una aplicación Next.js con App Router, TypeScript estricto, Tailwind CSS y ESLint
en el directorio actual (usando carpeta `src/` y alias `@/*`).

Además, crea un archivo `CLAUDE.md` en la raíz con las siguientes reglas de arquitectura para
todo el proyecto:
- Dominio: SubTrack, un gestor de suscripciones y gastos recurrentes con control de
  presupuesto mensual.
- TypeScript estricto: Prohibido usar `any` o aserciones de tipo inseguras.
- Arquitectura: Separar lectura de datos (Server Components + `src/services/`), validación de
  esquemas (`src/lib/validations/` con Zod) y mutaciones (`src/actions/` con Server Actions).
- UI: Tailwind CSS limpio, mobile-first. Los Client Components deben ubicarse solo donde haya
  interactividad real (formularios, modales, filtros).
- Git: Usar Conventional Commits (`feat:`, `fix:`, `chore:`, etc.) cuando se solicite hacer
  commits.

No crees aún páginas de negocio ni base de datos; solo configura el proyecto base, verifica
que compile limpiamente y muéstrame la estructura de archivos generada.
```

---

## 2. Prompts principales utilizados (por fases)

Cada fase terminó con un commit propio, lo que deja el historial de Git como registro del proceso:

| Fase | Commit |
| --- | --- |
| 0. Proyecto base y reglas | `944f72e chore: initialize Next.js 16 project with CLAUDE.md rules` |
| 1. Base de datos y seed | `79d7a8e feat(db): add Prisma with SQLite, initial schema and seed` |
| 2. Lógica de negocio y Server Actions | `faf16c2 feat(subscriptions): add validation schemas, dashboard service and server actions` |
| 3. Interfaz multiruta y API interna | `339221d feat(ui): add multi-route SubTracker interface and subscriptions API` |
| 4. PostgreSQL y producción | `1b57252 feat: migrate Prisma 7.10 configuration from SQLite to PostgreSQL (Supabase)` |

Los prompts se reproducen tal como se enviaron a Claude Code.

### Fase 1: Base de datos y seed

**Objetivo:**

- Configurar Prisma con SQLite local.
- Definir los modelos `Subscription` y `BudgetSettings`.
- Crear un cliente singleton seguro para *hot reload*.
- Poblar la base con datos realistas (12 suscripciones, al menos una anual y una inactiva) para validar los cálculos.

<details>
<summary>Prompt de la fase 1</summary>

```text
Instala `prisma`, `@prisma/client` y `zod` (además de `tsx` como dependencia de desarrollo para
ejecutar scripts de seed).

Configura Prisma con SQLite (`file:./dev.db`) y crea el esquema en `prisma/schema.prisma` con
dos modelos:
1. `Subscription`:
   - `id`: String (cuid)
   - `name`: String
   - `amount`: Float
   - `billingCycle`: String ("MONTHLY" o "YEARLY")
   - `category`: String ("ENTERTAINMENT", "SOFTWARE", "UTILITIES", "HEALTH", "OTHER")
   - `nextBillingDate`: DateTime
   - `isActive`: Boolean (default true)
   - `createdAt`: DateTime (default now)
2. `BudgetSettings`:
   - `id`: String (default "default")
   - `monthlyLimit`: Float
   - `updatedAt`: DateTime (updatedAt)

Crea también:
- Un cliente singleton de Prisma en `src/lib/prisma.ts` seguro para hot-reload en desarrollo.
- Un script `prisma/seed.ts` que limpie e inserte 1 configuración de presupuesto
  (`monthlyLimit: 120`) y 12 suscripciones realistas variadas (algunas mensuales, al menos una
  anual y una inactiva) y configúralo en `package.json` para poder ejecutar `npx prisma db seed`.

Ejecuta la migración inicial y el seed para comprobar que la base de datos queda poblada sin
errores. No crees todavía componentes de UI.
```

</details>

**Resultado:**

- Un presupuesto de 120 USD y 12 suscripciones: 11 activas, 1 inactiva y 3 anuales.
- Gasto mensual prorrateado de **135.09 USD**, por encima del presupuesto a propósito, para poder probar la alerta.

### Fase 2: Lógica de negocio y Server Actions

**Objetivo:**

- Escribir los esquemas Zod.
- Crear el servicio `getDashboardData()` con las métricas calculadas solo sobre suscripciones activas, prorrateando las anuales como `amount / 12`.
- Implementar mutaciones seguras: `safeParse`, `try/catch`, resultado tipado y `revalidatePath`.

Todo esto sin interfaz todavía, para probar la lógica de forma aislada.

<details>
<summary>Prompt de la fase 2</summary>

```text
Crea la capa de validación, servicios y Server Actions siguiendo las reglas de `CLAUDE.md`
(sin usar `any` ni crear componentes de UI todavía):

1. `src/lib/validations/subscription.ts`:
   - Define constantes tipadas para `BILLING_CYCLES` (`["MONTHLY", "YEARLY"] as const`) y
     `CATEGORIES` (`["ENTERTAINMENT", "SOFTWARE", "UTILITIES", "HEALTH", "OTHER"] as const`).
   - Crea `subscriptionSchema` con Zod: `name` (string mín. 2 caracteres), `amount` (número
     positivo mayor a 0), `billingCycle`, `category`, `nextBillingDate` (fecha válida),
     `isActive` (boolean).
   - Crea `budgetSchema` con Zod: `monthlyLimit` (número positivo mayor o igual a 1).

2. `src/services/subscription-service.ts`:
   - `getDashboardData()`: Consulta todas las suscripciones ordenadas por `nextBillingDate`
     ascendente y obtiene el `BudgetSettings` (si no existe, lo crea con `monthlyLimit: 120`).
   - Calcula las métricas solo sobre las suscripciones activas (`isActive: true`):
     - `monthlyTotal`: suma de las mensuales (`amount`) + las anuales divididas entre 12
       (`amount / 12`).
     - `yearlyProjected`: `monthlyTotal * 12`.
     - `budgetUsagePercentage`: porcentaje usado respecto a `monthlyLimit`.
     - `isOverBudget`: booleano (`monthlyTotal > monthlyLimit`).
     - `categoryBreakdown`: total mensual agrupado por categoría.
   - Devuelve `{ subscriptions, budget, metrics }`.

3. `src/actions/subscription-actions.ts`:
   - Marca el archivo con `'use server'`.
   - Implementa `createSubscription(formData: FormData)`, `toggleSubscriptionStatus(id: string)`,
     `deleteSubscription(id: string)` y `updateBudgetLimit(formData: FormData)`.
   - Valida siempre en el servidor usando `.safeParse()`.
   - Maneja errores con `try/catch`, devuelve objetos tipados
     `{ success: boolean; error?: string; fieldErrors?: Record<string, string[]> }` y ejecuta
     `revalidatePath('/')` tras cada mutación exitosa.

Verifica que `npx tsc --noEmit` pase sin ningún error de tipos.
```

</details>

**Resultado:**

- Los tipos de dominio (`BillingCycle`, `Category`) se derivan de los esquemas Zod, que son la única fuente de verdad.
- El cálculo de montos se extrajo después a `src/lib/billing.ts` para compartirlo entre servidor y cliente.
- Las acciones nunca lanzan errores de validación al cliente: siempre devuelven `{ success, error?, fieldErrors? }`.

### Fase 3: Arquitectura multiruta y API interna

Esta fase tuvo dos prompts: primero una interfaz en una sola vista y después la reestructuración a 4 rutas (ver [iteración 1](#iteración-1-de-una-sola-vista-a-arquitectura-de-4-rutas)).

<details>
<summary>Prompt 3a: primera interfaz (una sola vista)</summary>

```text
Crea la interfaz visual de SubTracker en `src/app/` y los componentes necesarios siguiendo
`CLAUDE.md` y estas consideraciones técnicas:
- Usa `useActionState` en los formularios de crear suscripción y actualizar presupuesto
  (adaptando la firma `(prevState, formData)` hacia las Server Actions sin romper su firma
  directa).
- Envuelve la lectura de datos de `getDashboardData()` en un `<Suspense>` con un fallback visual
  limpio (skeleton) por tener Cache Components habilitado.
- No uses `any` ni aserciones inseguras en TypeScript.

Incluye en la vista principal:
1. Encabezado con el nombre SubTracker y una breve descripción del control de suscripciones y
   presupuesto mensual.
2. Tarjetas de métricas: Gasto mensual prorrateado, Proyección anual, Porcentaje del presupuesto
   usado (con indicador visual claro si `isOverBudget` es true) y cantidad de suscripciones
   activas vs. totales.
3. Desglose por categoría (total mensual por categoría) y formulario para actualizar el límite
   mensual de presupuesto (`monthlyLimit`) mostrando feedback de éxito o error.
4. Formulario para crear una nueva suscripción (nombre, monto, ciclo `MONTHLY`/`YEARLY`,
   categoría, fecha de próximo cobro y estado activo) con mensajes `fieldErrors` por campo.
5. Tabla o lista de suscripciones con filtros rápidos por estado (`Todas`, `Activas`,
   `Inactivas`) y búsqueda por nombre en el cliente, permitiendo alternar estado
   (`Activa`/`Inactiva`) y eliminar cada suscripción con feedback claro.

Al terminar, ejecuta `npx tsc --noEmit` y `npm run lint` para verificar que no haya errores de
tipos ni de lint.
```

</details>

<details>
<summary>Prompt 3b: reestructuración a 4 rutas, Route Handler y simulador</summary>

```text
Reestructura la interfaz de SubTracker en 4 rutas completas usando Next.js App Router,
reutilizando `subscription-service.ts`, `subscription-actions.ts` y los esquemas de Zod
existentes (sin usar `any`):

1. Navegación global y manejo de errores/carga:
   - Actualiza `src/app/layout.tsx` con una barra de navegación responsiva (menú hamburguesa
     móvil con `useState` y links activos con `usePathname`) conectando las 4 rutas: `/`,
     `/subscriptions`, `/subscriptions/new` y `/analytics`.
   - Crea `src/app/loading.tsx` (skeleton UI limpio) y `src/app/error.tsx` (Client Component con
     mensaje claro y botón para reintentar usando `reset()`).

2. Route Handler interno:
   - Crea `src/app/api/subscriptions/route.ts` exponiendo un método `GET` que acepte query
     params opcionales (`?status=active|inactive&category=...`), consulte los datos mediante
     `subscription-service.ts` y devuelva JSON tipado (`{ subscriptions, summary }`) con manejo
     de errores y códigos HTTP adecuados.

3. Las 4 rutas funcionales:
   - `/` (Dashboard): Resumen de KPIs (gasto mensual prorrateado en USD, proyección anual,
     porcentaje de presupuesto con alerta visual si `isOverBudget` es true), formulario para
     actualizar `monthlyLimit` con `useActionState`, y listado de los próximos 3 cobros.
   - `/subscriptions` (Listado y gestión): Lista completa de suscripciones con filtros en
     cliente (`useState`) por estado (`Todas`, `Activas`, `Inactivas`), categoría y búsqueda por
     texto, más botones para alternar estado (`isActive`) y eliminar.
   - `/subscriptions/new` (Nueva suscripción): Página dedicada con el formulario de creación
     usando `useActionState` (mostrando `fieldErrors` por campo), cálculo previo en tiempo real
     (`useState`) del costo mensual equivalente y anual antes de guardar, y navegación de vuelta
     al listado tras guardar.
   - `/analytics` (Análisis y simulador de ahorro): Muestra el desglose visual por categoría
     (barras de progreso con peso porcentual) y un componente cliente que consuma el Route
     Handler `/api/subscriptions` mediante `useState` y `useEffect` (con estados explícitos de
     carga y error al hacer `fetch`), permitiendo filtrar por categoría y simular cuánto
     ahorrarías al mes y al año si desactivas suscripciones seleccionadas.

Recuerda envolver las lecturas de datos asíncronas en `<Suspense>` por tener Cache Components
habilitado. Al terminar, ejecuta `npx tsc --noEmit` y `npm run lint`.
```

</details>

**Resultado:**

- Las 4 rutas se sirven con Partial Prerendering: el *shell* es estático y los datos llegan en streaming dentro de `<Suspense>`.
- El Route Handler `GET /api/subscriptions` responde 200, 400 (con `fieldErrors`) o 500.
- `loading.tsx` y `error.tsx` funcionan; `error.tsx` usa `retry()` en lugar del `reset()` pedido (ver [desafíos](#particularidades-de-nextjs-164-cache-components-y-errortsx)).
- El simulador de ahorro en cliente es cancelable con `AbortController`.
- Se verificó en el navegador, en escritorio y en móvil, además de `tsc` y `lint`.

### Fase 4: Migración a PostgreSQL y producción

**Objetivo:**

- Sustituir SQLite por PostgreSQL en Supabase.
- Preparar el build para Vercel.
- Crear las tablas, cargar el seed en la base remota y publicar el repositorio.

<details>
<summary>Prompt 4a: migración de la configuración</summary>

```text
Migra la configuración de Prisma de SQLite a PostgreSQL (Supabase) para despliegue en Vercel:

1. Actualiza `prisma/schema.prisma` para usar `provider = "postgresql"`, con
   `url = env("DATABASE_URL")` y `directUrl = env("DIRECT_URL")`.
2. En `prisma.config.ts` y `src/lib/prisma.ts`, reemplaza la configuración de SQLite
   (`better-sqlite3`) por el adaptador estándar de PostgreSQL en Prisma 7 (`@prisma/adapter-pg`
   y `pg`, instalando `@types/pg` como dependencia de desarrollo) usando `DATABASE_URL`.
3. Elimina la carpeta antigua `prisma/migrations` de SQLite (y el archivo `dev.db` si existe).
4. Actualiza `.env.example` documentando tanto `DATABASE_URL` (pooler de Supabase, puerto 6543)
   como `DIRECT_URL` (conexión directa, puerto 5432), verificando que `.env` esté en
   `.gitignore`.
5. Actualiza el script `build` en `package.json` a `prisma generate && next build` para que
   Vercel genere el cliente en cada despliegue.
6. Ejecuta `npx prisma generate`, `npm run typecheck` y `npm run lint` para verificar que todo
   compila limpio sin errores.
```

</details>

<details>
<summary>Prompts 4b y 4c: migración en Supabase, commit y push</summary>

```text
Ya configuré `DATABASE_URL` y `DIRECT_URL` en `.env`. Ejecuta
`npx prisma migrate dev --name init_postgres` para crear las tablas en Supabase, luego corre
`npx prisma db seed` para cargar los datos iniciales y verifica en consola que la conexión y los
registros se crearon sin errores.
```

```text
Revisa `git status` para confirmar que `.env` no esté rastreado y que
`prisma/migrations/20261126214804_init_postgres/` sí esté incluido. Haz commit con el mensaje
`feat: migrate Prisma 7.10 configuration from SQLite to PostgreSQL (Supabase)` y haz `git push`
a la rama principal del repositorio.
```

</details>

**Resultado:**

- La migración `init_postgres` se aplicó en Supabase y el seed cargó los mismos datos que en SQLite.
- Se verificó la conexión por los dos *poolers*, y las métricas coincidieron con las de SQLite (135.09 USD al mes, 1,621.08 al año).
- El repositorio se publicó en GitHub y se desplegó en Vercel.

---

## 3. Iteraciones realizadas con la IA

### Iteración 1: De una sola vista a arquitectura de 4 rutas

La primera interfaz (prompt 3a) reunía todo en una sola página: métricas, desglose, formularios y listado. Funcionaba, pero al auditar los requisitos con Gemini se vio que el proyecto debía demostrar también:

- App Router con varias rutas reales.
- Un Route Handler propio.
- Hooks de cliente (`useState`, `useEffect`, `usePathname`).

Se ajustó el alcance con el prompt 3b, con una condición explícita: **reutilizar intactas** las capas ya probadas (`subscription-service.ts`, `subscription-actions.ts` y los esquemas Zod). Gracias a la separación de capas de `CLAUDE.md`, la reestructuración solo tocó `src/app/` y `src/components/`:

- La lógica de negocio solo cambió para añadir lo que pedían las nuevas pantallas (filtros en `getSubscriptions()`, `summarizeSubscriptions()` para la API y `selectUpcomingCharges()` para los próximos cobros).
- Los cálculos de prorrateo y las validaciones no se modificaron.

### Iteración 2: Contextualización del dominio

En la planificación inicial con Gemini se propuso un **conversor de divisas** como funcionalidad cliente. Al contrastarlo con el dominio se descartó: SubTracker está pensado para usuarios de El Salvador, donde la moneda de uso es el dólar estadounidense, así que convertir divisas no aportaba valor real al control de un presupuesto mensual.

En su lugar se diseñó la ruta `/analytics`, que cumple el mismo requisito técnico (un Client Component que consume datos con `fetch`, `useState` y `useEffect`) con una funcionalidad alineada al dominio:

- **Análisis por categoría:** barras con el peso porcentual de cada categoría en el gasto mensual.
- **Simulador de ahorro:** consulta el Route Handler interno `GET /api/subscriptions`, filtra por categoría y calcula cuánto se ahorraría al mes y al año desactivando las suscripciones seleccionadas. Indica además si así se volvería a estar dentro del presupuesto.

Toda la aplicación formatea montos en USD (`Intl.NumberFormat("es-SV", { currency: "USD" })`).

### Iteración 3: Prototipado rápido vs. producción

El desarrollo se dividió en dos etapas de persistencia:

1. **Prototipado con SQLite local** (`file:./dev.db` con `@prisma/adapter-better-sqlite3`), sin cuentas, red ni latencia. Se iteró rápido sobre el esquema, el seed, el prorrateo anual (`amount / 12`) y las métricas del dashboard, con pruebas en tiempo de ejecución en cada fase.
2. **Producción con Supabase PostgreSQL**, una vez estables los cálculos y la interfaz.

Como Prisma abstrae el motor y la app nunca usó SQL específico de SQLite, la migración solo tocó:

- La configuración: `schema.prisma`, `prisma.config.ts` y el adaptador en `src/lib/prisma.ts`.
- El seed y la migración inicial.

No hubo que cambiar ninguna consulta ni cálculo. La prueba fue que, tras el seed en Supabase, las métricas dieron exactamente los mismos valores que en SQLite.

---

## 4. Desafíos técnicos encontrados y cómo se resolvieron con apoyo de IA

### Conflicto de versiones en Prisma 7 (`8.0.0-rc` vs `7.10.1`)

- **Problema:** en la fase 1, `npm install prisma` instaló `8.0.0-rc.36`, porque la etiqueta `latest` de npm apuntaba a una *release candidate*. `@prisma/client` quedó en la estable `7.10.1`, y esa mezcla de CLI y cliente de versiones mayores distintas no es compatible.
- **Solución:** Claude Code revisó las *dist-tags* de npm y fijó todas las dependencias de Prisma en la versión exacta `7.10.1`: `prisma`, `@prisma/client` y, después, los adaptadores.
- **Segundo ajuste de Prisma 7:** la configuración del seed ya no va en `package.json`, sino en `prisma.config.ts` (`migrations.seed: "tsx prisma/seed.ts"`). Así `npx prisma db seed` funciona como pedía el prompt.

### Separación de URLs y `prisma.config.ts` en Prisma 7

- **Problema:** el prompt 4a pedía declarar `url = env("DATABASE_URL")` y `directUrl = env("DIRECT_URL")` en `schema.prisma`, como en Prisma 5 y 6. Antes de aplicarlo, Claude Code lo probó con `prisma validate` y Prisma 7.10 lo rechazó con el error P1012 (*«The datasource property `directUrl` is no longer supported in schema files. Move connection URLs to `prisma.config.ts`»*). Además, `defineConfig` ya no acepta `directUrl`, solo `url` y `shadowDatabaseUrl`.
- **Solución:** `schema.prisma` declara solo `provider = "postgresql"` y cada conexión se usa donde corresponde:

| Variable | Conexión de Supabase | Puerto | Dónde se usa |
| --- | --- | --- | --- |
| `DATABASE_URL` | Transaction Pooler | 6543 | Runtime de la app: `new PrismaPg({ connectionString })` en `src/lib/prisma.ts`. Multiplexa conexiones, lo que es clave en serverless. |
| `DIRECT_URL` | Session Pooler (compatible con IPv4) | 5432 | CLI de Prisma en `prisma.config.ts`: `migrate`, `db seed`, `studio`. `prisma migrate` necesita una sesión persistente que el modo transacción no ofrece. |

  En `prisma.config.ts` la URL es opcional (`DIRECT_URL`, con `DATABASE_URL` como respaldo). Así `prisma generate`, que no se conecta a la base de datos, funciona aunque no haya variables definidas.

### Fallo en compilación de Vercel por inicialización temprana de Prisma

- **Problema:** con la nueva configuración, `npm run build` falló en la etapa *Collecting page data* con `DATABASE_URL no está definida`. `next build` importa los módulos de cada ruta para recolectar su configuración, y `src/lib/prisma.ts` creaba el cliente en el momento de la importación. Sin credenciales disponibles en el build (como podría pasar en Vercel), la compilación se rompía.
- **Solución:** se refactorizó a **inicialización diferida**. El módulo ya no exporta una instancia, sino la función `getPrisma()`, que crea el cliente en la primera consulta, ya en tiempo de petición, y lo reutiliza después. En desarrollo se guarda en `globalThis` para sobrevivir al HMR.
- **Verificación:** se actualizaron los servicios y las acciones (`getPrisma().subscription…`), se comprobó `prisma generate` sin ninguna variable de entorno y `npm run check` (lint, typecheck y build) pasó en verde.

### Particularidades de Next.js 16.4 (Cache Components y `error.tsx`)

Esta versión de Next.js trae cambios que no coinciden con la documentación más difundida. Por eso `AGENTS.md` obliga a consultar la documentación incluida en `node_modules/next/dist/docs/` antes de escribir código.

- **`retry()` en lugar de `reset()`:** el prompt 3b pedía `reset()`. En Next.js 16.4 el límite de error recibe las dos funciones, pero:
  - `reset()` solo limpia el estado del límite y vuelve a renderizar en el cliente.
  - `retry()` vuelve a solicitar el segmento al servidor y re-ejecuta sus Server Components.

  Como los errores esperables vienen de la base de datos, `reset()` volvería a mostrar el mismo error. Se usó `retry()` y se explicó el cambio.
- **`<Suspense>` granular:** con `cacheComponents: true`, cualquier lectura no cacheada debe ir dentro de `<Suspense>`. Cada página envuelve solo su sección de datos, con un *skeleton* propio, y deja el encabezado fuera para que forme parte del *shell* estático (Partial Prerendering).
- **`connection()` antes de consultar:** en la etapa SQLite, `better-sqlite3` resolvía las consultas de forma síncrona y Next las ejecutaba durante el prerender, lo que congelaba los datos en el build. Las secciones dinámicas llaman a `await connection()` para declarar explícitamente que sus datos son de tiempo de petición. Se mantuvo tras migrar a PostgreSQL.
- **`next typegen` antes de `tsc`:** los tipos globales `PageProps<"/ruta">` y `LayoutProps` se generan con `next typegen`. Al ejecutar `tsc --noEmit` en limpio fallaban por no existir todavía. El script `typecheck` quedó como `next typegen && tsc --noEmit`.

### Condiciones de carrera en el simulador de `/analytics`

- **Problema:** el simulador pide `/api/subscriptions?status=active&category=…` cada vez que cambia la categoría. Si el usuario cambia rápido, una respuesta lenta anterior puede llegar después de la más reciente y pintar datos de la categoría equivocada.
- **Solución con `AbortController`:**
  - Cada ejecución del `useEffect` crea un controlador y pasa su `signal` a `fetch`.
  - La limpieza del efecto llama a `abort()`, y el resultado de una petición abortada se descarta.
  - El estado de carga se fija en los manejadores de eventos (cambio de categoría y *Reintentar*), no de forma síncrona dentro del efecto.
  - La petición se modela como una unión discriminada: `loading`, `error` o `success`.
- **Validación dual con Zod:**
  - En el **servidor**, el Route Handler valida los *query params* con `subscriptionFiltersSchema` y responde `400` con `fieldErrors` ante valores desconocidos.
  - En el **cliente**, el simulador trata el JSON recibido como `unknown` y lo valida con `subscriptionsResponseSchema` (o con `apiErrorSchema` si es un error) antes de usarlo.

  Una respuesta malformada se muestra como un error controlado, con opción de reintentar, en vez de romper la interfaz. El estado de error se probó simulando una respuesta 500 en el navegador.
