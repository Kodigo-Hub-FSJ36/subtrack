# SubTracker

Gestor de suscripciones y gastos recurrentes con control de presupuesto mensual.

SubTracker centraliza los servicios que pagas de forma periódica (streaming, software, internet, gimnasio…), prorratea los cobros anuales a su equivalente mensual y compara el gasto proyectado con un límite de presupuesto que tú defines. Incluye un análisis por categoría y un simulador para calcular cuánto ahorrarías desactivando suscripciones.

**Producción:** <https://subtrack-l8u5i31e9-javidev1.vercel.app/>

> 📘 El proceso de desarrollo asistido por IA (metodología, prompts por fase, iteraciones y desafíos técnicos) está documentado en [VIBE_CODING.md](VIBE_CODING.md).

## Funcionalidades

- **Dashboard:**
  - Indicadores principales: gasto mensual, proyección anual, uso del presupuesto (con alerta al superar el 80 % y al excederlo) y número de suscripciones activas.
  - Formulario para ajustar el límite mensual.
  - Los 3 próximos cobros.
- **Suscripciones:** listado con filtros por estado, categoría y búsqueda de texto (insensible a tildes). Permite activar o desactivar cada suscripción y eliminarla con confirmación en línea.
- **Nueva suscripción:**
  - Formulario validado con errores por campo.
  - Vista previa en tiempo real del costo mensual y anual, y de su impacto en el presupuesto.
- **Análisis:**
  - Desglose del gasto por categoría.
  - Simulador de ahorro que consulta la API y mantiene la selección al cambiar de categoría.

Todas las métricas se calculan **solo con suscripciones activas**. Los cobros anuales cuentan como `monto / 12` en el gasto mensual.

## Stack tecnológico

| Tecnología | Versión | Uso |
| --- | --- | --- |
| [Next.js](https://nextjs.org) | 16.4.6 | App Router, Server Components, Server Actions, Route Handlers, **Cache Components** (`cacheComponents: true`) y **Partial Prerendering**. Compilación con Turbopack. |
| [React](https://react.dev) | 19.3.0 | `useActionState`, `useTransition`, `<Suspense>`. |
| [TypeScript](https://www.typescriptlang.org) | 5.x | Modo estricto: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noImplicitOverride`, `noFallthroughCasesInSwitch`. |
| [Tailwind CSS](https://tailwindcss.com) | 4.3.3 | Estilos utilitarios mobile-first, tokens en `src/app/globals.css`. |
| [Prisma ORM](https://www.prisma.io) | 7.10.1 | Generador `prisma-client` (salida en `src/generated/prisma`), configuración en `prisma.config.ts` y driver adapter `@prisma/adapter-pg` sobre `pg`. |
| [Zod](https://zod.dev) | 4.6.x | Validación de formularios, query params y respuestas de la API. Los tipos de dominio se derivan de los esquemas. |
| [Supabase](https://supabase.com) | PostgreSQL | Base de datos en producción, accedida a través de Supavisor (pooler). |
| [ESLint](https://eslint.org) | 9 | `eslint-config-next` más reglas que prohíben `any`, aserciones de tipo inseguras, `!` no nulo y `@ts-ignore`. |
| [Vercel](https://vercel.com) | — | Hosting y despliegue continuo desde `main`. |

## Arquitectura

### Separación de capas

```text
src/
├── app/                     Rutas (App Router). Server Components por defecto.
│   ├── page.tsx             /                    Dashboard
│   ├── subscriptions/
│   │   ├── page.tsx         /subscriptions       Listado y filtros
│   │   └── new/page.tsx     /subscriptions/new   Alta de suscripción
│   ├── analytics/page.tsx   /analytics           Desglose y simulador
│   ├── api/subscriptions/
│   │   └── route.ts         GET /api/subscriptions
│   ├── layout.tsx           Layout raíz con la navegación
│   ├── loading.tsx          Skeleton de carga entre rutas
│   └── error.tsx            Límite de error con reintento
├── services/                Lectura de datos (solo servidor, sin mutaciones)
│   └── subscription-service.ts
├── actions/                 Mutaciones como Server Actions ("use server")
│   └── subscription-actions.ts
├── lib/
│   ├── validations/         Esquemas Zod (sin efectos secundarios)
│   │   ├── subscription.ts  Suscripción, presupuesto, id y filtros
│   │   ├── api.ts           Contrato de respuesta de /api/subscriptions
│   │   └── errors.ts        ZodError → errores por campo
│   ├── billing.ts           Cálculo de montos mensual/anual (compartido cliente/servidor)
│   ├── format.ts            Formato de moneda, fechas, porcentajes y etiquetas
│   └── prisma.ts            Cliente Prisma singleton con inicialización diferida
├── components/              UI reutilizable (Client Components solo donde hay interactividad)
├── hooks/use-form-action.ts Envoltorio de useActionState para los formularios
└── generated/prisma/        Cliente generado por Prisma (no versionado)
```

| Capa | Responsabilidad |
| --- | --- |
| `src/services/` | Consultas de solo lectura, con `import "server-only"`. `getSubscriptions(filters)` y `getDashboardData()` devuelven datos ya estrechados a los tipos de dominio, y las métricas se calculan aquí: `monthlyTotal`, `yearlyProjected`, `budgetUsagePercentage`, `isOverBudget` y `categoryBreakdown`. |
| `src/actions/` | Server Actions `createSubscription`, `toggleSubscriptionStatus`, `deleteSubscription` y `updateBudgetLimit`. Cada acción: (1) valida la entrada con `safeParse`, (2) ejecuta la mutación dentro de `try/catch`, (3) llama a `revalidatePath("/", "layout")` y (4) devuelve un resultado tipado `{ success, error?, fieldErrors? }`. Nunca lanza errores de validación al cliente. Existen adaptadores `(prevState, formData)` para `useActionState` que no cambian la firma de las acciones. |
| `src/lib/validations/` | Fuente única de verdad de los datos. Los tipos (`BillingCycle`, `Category`, `SubscriptionDto`…) se derivan con `z.infer`. |
| `src/lib/billing.ts` | `toMonthlyAmount`, `toYearlyAmount` y `roundCurrency`. Lo usan el servicio en el servidor y la vista previa y el simulador en el cliente, de modo que los cálculos coinciden siempre. |

**Flujo de datos:**

- **Lectura:** Server Component → `services/` → Prisma.
- **Escritura:** formulario (Client Component) → Server Action en `actions/` → validación Zod en `lib/validations/` → Prisma → revalidación.

### Rutas

| Ruta | Tipo | Contenido |
| --- | --- | --- |
| `/` | Partial Prerender | KPIs, formulario de presupuesto y próximos 3 cobros. |
| `/subscriptions` | Partial Prerender | Listado con filtros por estado, categoría y texto; activar/desactivar y eliminar. |
| `/subscriptions/new` | Partial Prerender | Formulario con `useActionState`, errores por campo, vista previa en vivo y redirección al listado tras guardar. |
| `/analytics` | Partial Prerender | Barras por categoría y simulador de ahorro (cliente). |
| `/api/subscriptions` | Dinámica | Route Handler `GET`. |

En cada página, el encabezado y el *shell* se prerenderizan como HTML estático. La parte que depende de la base de datos se transmite en streaming dentro de `<Suspense>`.

La navegación es responsive: en móvil usa un menú hamburguesa (`useState`) y marca el enlace activo con `usePathname` y `aria-current`.

### Route Handler `GET /api/subscriptions`

```http
GET /api/subscriptions?status=active&category=SOFTWARE
```

| Parámetro | Valores | Opcional |
| --- | --- | --- |
| `status` | `active`, `inactive` | Sí |
| `category` | `ENTERTAINMENT`, `SOFTWARE`, `UTILITIES`, `HEALTH`, `OTHER` | Sí |

| Código | Cuerpo |
| --- | --- |
| `200` | `{ subscriptions: SubscriptionDto[], summary: { count, activeCount, inactiveCount, monthlyTotal, yearlyProjected } }` (fechas en ISO 8601) |
| `400` | `{ error, fieldErrors }` si los parámetros no son válidos |
| `500` | `{ error }` ante un fallo inesperado al consultar los datos |

Todas las respuestas llevan `Cache-Control: no-store`.

**Validación dual.** El contrato se valida con Zod en los dos extremos:

1. **Servidor:** los *query params* se validan con `subscriptionFiltersSchema` antes de consultar la base de datos. Un valor desconocido devuelve `400` con el detalle por campo.
2. **Cliente:** el simulador de ahorro trata el JSON recibido como `unknown` y lo valida con `subscriptionsResponseSchema` (o con `apiErrorSchema` si la respuesta es un error) antes de usarlo. Así, una respuesta con formato inesperado se muestra como error y no rompe la interfaz.

**Cancelación con `AbortController`.** El simulador hace la petición en un `useEffect` que depende de la categoría seleccionada. Cada ejecución crea un `AbortController` y la limpieza del efecto llama a `abort()`. Si el usuario cambia de categoría antes de que llegue la respuesta anterior, esa petición se cancela y su resultado se descarta, de modo que nunca se pinta una respuesta obsoleta. Los estados de carga, error (con botón *Reintentar*) y éxito se modelan como una unión discriminada.

## Decisiones técnicas

### 1. De SQLite local a PostgreSQL en Supabase

El proyecto empezó con **SQLite** local (`file:./dev.db`) y el adaptador `@prisma/adapter-better-sqlite3`. Así se iteró rápido sobre el esquema, el seed y la interfaz sin depender de servicios externos.

Para desplegar en Vercel se migró a **PostgreSQL en Supabase** con `@prisma/adapter-pg`. Se sustituyó la migración de SQLite por una nueva (`init_postgres`) y se separaron dos conexiones:

| Variable | Conexión | Puerto | Quién la usa | Motivo |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | Transaction Pooler (Supavisor) | 6543 | La aplicación en runtime (`src/lib/prisma.ts`) | En serverless cada invocación abre su propia conexión. El pooler en modo transacción las multiplexa y evita agotar el límite de conexiones de PostgreSQL. |
| `DIRECT_URL` | Session Pooler (compatible con IPv4) | 5432 | El CLI de Prisma (`prisma.config.ts`): `migrate`, `db seed`, `studio` | `prisma migrate` necesita una sesión persistente (bloqueos *advisory*) que el modo transacción no ofrece. El Session Pooler da esa sesión sobre IPv4, a diferencia de la conexión directa `db.[ref].supabase.co`, que solo es IPv6. |

En Prisma 7 las URLs **ya no se declaran en `schema.prisma`**: `url` y `directUrl` producen el error P1012. Por eso `schema.prisma` solo indica `provider = "postgresql"`:

- `prisma.config.ts` toma `DIRECT_URL` (o `DATABASE_URL` si falta). La URL es opcional, de modo que `prisma generate` funciona sin variables de entorno.
- `src/lib/prisma.ts` crea `new PrismaPg({ connectionString: DATABASE_URL })`.

### 2. Inicialización diferida del cliente (`getPrisma()`)

`next build` importa los módulos de cada ruta para recolectar su configuración. Si el cliente Prisma se creara al importar `src/lib/prisma.ts`, el build fallaría cuando no hay credenciales o conexión disponibles.

Por eso el módulo exporta `getPrisma()`, que crea el cliente en la primera consulta, ya en tiempo de petición, y lo reutiliza después. En desarrollo la instancia se guarda en `globalThis` para sobrevivir a las recargas en caliente (HMR) sin abrir conexiones nuevas.

El script `build` ejecuta `prisma generate && next build`, de modo que Vercel regenera el cliente en cada despliegue. `postinstall` también lo genera.

### 3. Cache Components, `<Suspense>` y manejo de errores

- **`<Suspense>` y `connection()`.** Con `cacheComponents: true`, cualquier lectura no cacheada debe ir dentro de `<Suspense>`. Cada página envuelve su sección de datos en `<Suspense>` con un *skeleton* propio y llama a `await connection()` antes de consultar la base de datos. Así se declara explícitamente que esos datos son de tiempo de petición y no se congelan en el prerender del build.
- **`retry()` en `error.tsx`.** En Next.js 16.4 el límite de error recibe dos funciones:
  - `reset()` solo vuelve a renderizar el segmento en el cliente, sin pedir datos nuevos.
  - `retry()` vuelve a solicitar el segmento al servidor.

  Como los fallos típicos vienen de la base de datos, el botón *Reintentar* usa `retry()`. La página de error muestra un mensaje en español y, si existe, el `digest` del error.
- **`loading.tsx`.** Muestra un *skeleton* durante la navegación entre rutas.

### 4. Otras decisiones

- **Formularios:** `useActionState` con un hook propio (`useFormAction`) que envía el formulario dentro de `startTransition`. Así React no limpia los campos cuando la acción devuelve errores. Los formularios conservan además `action={formAction}` como mejora progresiva.
- **Fechas:** se guardan a las 12:00 y se formatean en UTC, para evitar desfases de un día y errores de hidratación entre servidor y cliente.
- **Moneda:** `Intl.NumberFormat("es-SV", { currency: "USD" })`.
- **Accesibilidad:** HTML semántico, `label` en todos los campos, `aria-invalid` y `aria-describedby` en los errores, regiones `aria-live`, estados de foco visibles.

## Instalación local

### Requisitos

- Node.js 20.9 o superior (probado con Node.js 24).
- Un proyecto de Supabase (o cualquier PostgreSQL accesible).

### 1. Clonar e instalar

```bash
git clone https://github.com/Kodigo-Hub-FSJ36/subtrack.git
cd subtrack
npm install
```

`npm install` ejecuta `prisma generate` automáticamente (`postinstall`).

### 2. Variables de entorno

Copia la plantilla y completa los valores. En Supabase están en **Connect** (o **Project Settings → Database → Connection string**).

```bash
cp .env.example .env
```

```dotenv
# Runtime de la app: Transaction Pooler, puerto 6543
DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"

# CLI de Prisma (migrate, seed, studio): puerto 5432
# Si tu red no tiene IPv6, usa el Session Pooler:
# postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres
DIRECT_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres"
```

`.env` está en `.gitignore`: nunca subas credenciales reales. Solo se versiona `.env.example`.

### 3. Migraciones y datos iniciales

```bash
# Aplica las migraciones existentes (crea las tablas Subscription y BudgetSettings)
npx prisma migrate deploy

# Carga los datos de ejemplo
npx prisma db seed
```

El seed **borra los datos existentes** y crea un presupuesto mensual de 120 USD y 12 suscripciones realistas: 9 mensuales y 3 anuales, una de ellas inactiva. Resultado esperado:

```text
✔ Seed completado: presupuesto mensual 120, 12 suscripciones (11 activas, 1 inactivas, 3 anuales).
```

Si cambias `prisma/schema.prisma`, crea una nueva migración con `npm run db:migrate -- --name <nombre>`, que ejecuta `prisma migrate dev`.

### 4. Ejecutar

```bash
npm run dev
```

Abre <http://localhost:3000>.

## Scripts

| Script | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (Turbopack). |
| `npm run build` | `prisma generate && next build`. |
| `npm run start` | Sirve el build de producción. |
| `npm run lint` / `npm run lint:fix` | ESLint (con corrección automática en el segundo). |
| `npm run typecheck` | `next typegen && tsc --noEmit`: genera los tipos de rutas (`PageProps`, `LayoutProps`) y comprueba tipos. |
| `npm run check` | Lint, typecheck y build en secuencia. Debe quedar en verde antes de dar una tarea por terminada. |
| `npm run db:generate` | `prisma generate`. |
| `npm run db:migrate` | `prisma migrate dev`. |
| `npm run db:seed` | `prisma db seed`. |
| `npm run db:reset` | `prisma migrate reset`: borra la base de datos, reaplica migraciones y ejecuta el seed. |
| `npm run db:studio` | Prisma Studio. |

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework: Next.js; los comandos por defecto sirven).
2. En **Project Settings → Environment Variables**, define `DATABASE_URL` (puerto 6543) y `DIRECT_URL` (puerto 5432).
3. Cada push a `main` despliega automáticamente. El build ejecuta `prisma generate` y no necesita conexión a la base de datos.
4. Las migraciones no se aplican en el build. Ejecútalas desde tu máquina con `npx prisma migrate deploy`; el CLI usa `DIRECT_URL`.

## Modelo de datos

```prisma
model Subscription {
  id              String   @id @default(cuid())
  name            String
  amount          Float
  billingCycle    String   // "MONTHLY" | "YEARLY"
  category        String   // "ENTERTAINMENT" | "SOFTWARE" | "UTILITIES" | "HEALTH" | "OTHER"
  nextBillingDate DateTime
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now())
}

model BudgetSettings {
  id           String   @id @default("default")  // fila única
  monthlyLimit Float
  updatedAt    DateTime @updatedAt
}
```

`billingCycle` y `category` se guardan como texto y se validan con Zod (`src/lib/validations/subscription.ts`). Al leerlos, el servicio los estrecha a los tipos de dominio.

## Proceso de desarrollo

SubTracker se construyó con un flujo de *Vibe Coding* estructurado: Gemini como arquitecto para planificar fases y redactar prompts, y Claude Code como agente ejecutor en el repositorio, siempre bajo las reglas de [`CLAUDE.md`](CLAUDE.md). El detalle completo está en [VIBE_CODING.md](VIBE_CODING.md).
