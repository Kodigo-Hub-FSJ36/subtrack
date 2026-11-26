import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import {
  type BillingCycle,
  type Category,
} from "../src/lib/validations/subscription";

type SeedSubscription = {
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  category: Category;
  /** Días desde hoy hasta el próximo cobro. */
  nextBillingInDays: number;
  isActive?: boolean;
};

const MONTHLY_LIMIT = 120;

const subscriptions: readonly SeedSubscription[] = [
  { name: "Netflix", amount: 15.49, billingCycle: "MONTHLY", category: "ENTERTAINMENT", nextBillingInDays: 3 },
  { name: "Spotify Premium", amount: 10.99, billingCycle: "MONTHLY", category: "ENTERTAINMENT", nextBillingInDays: 9 },
  { name: "Disney+", amount: 7.99, billingCycle: "MONTHLY", category: "ENTERTAINMENT", nextBillingInDays: 17 },
  { name: "YouTube Premium", amount: 13.99, billingCycle: "MONTHLY", category: "ENTERTAINMENT", nextBillingInDays: 22, isActive: false },
  { name: "GitHub Copilot", amount: 10, billingCycle: "MONTHLY", category: "SOFTWARE", nextBillingInDays: 5 },
  { name: "Notion Plus", amount: 96, billingCycle: "YEARLY", category: "SOFTWARE", nextBillingInDays: 140 },
  { name: "1Password Familias", amount: 59.88, billingCycle: "YEARLY", category: "SOFTWARE", nextBillingInDays: 47 },
  { name: "Google One 100 GB", amount: 1.99, billingCycle: "MONTHLY", category: "SOFTWARE", nextBillingInDays: 12 },
  { name: "Internet fibra 300 Mbps", amount: 29.9, billingCycle: "MONTHLY", category: "UTILITIES", nextBillingInDays: 1 },
  { name: "Plan móvil", amount: 15, billingCycle: "MONTHLY", category: "UTILITIES", nextBillingInDays: 14 },
  { name: "Gimnasio", amount: 24.99, billingCycle: "MONTHLY", category: "HEALTH", nextBillingInDays: 6 },
  { name: "Amazon Prime", amount: 69, billingCycle: "YEARLY", category: "OTHER", nextBillingInDays: 210 },
];

function daysFromToday(days: number): Date {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

/** El seed corre desde el CLI: usa la conexión directa, igual que las migraciones. */
function createClient(): PrismaClient {
  const connectionString = process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"];
  if (!connectionString) {
    throw new Error("DIRECT_URL / DATABASE_URL no están definidas. Revisa tu archivo .env.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

async function main(): Promise<void> {
  const prisma = createClient();

  try {
    await prisma.$transaction([
      prisma.subscription.deleteMany(),
      prisma.budgetSettings.deleteMany(),
      prisma.budgetSettings.create({
        data: { id: "default", monthlyLimit: MONTHLY_LIMIT },
      }),
      prisma.subscription.createMany({
        data: subscriptions.map(({ nextBillingInDays, isActive = true, ...rest }) => ({
          ...rest,
          isActive,
          nextBillingDate: daysFromToday(nextBillingInDays),
        })),
      }),
    ]);

    const [total, active, yearly] = await Promise.all([
      prisma.subscription.count(),
      prisma.subscription.count({ where: { isActive: true } }),
      prisma.subscription.count({ where: { billingCycle: "YEARLY" } }),
    ]);

    console.log(
      `✔ Seed completado: presupuesto mensual ${MONTHLY_LIMIT}, ` +
        `${total} suscripciones (${active} activas, ${total - active} inactivas, ${yearly} anuales).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("✖ Error ejecutando el seed:", error);
  process.exit(1);
});
