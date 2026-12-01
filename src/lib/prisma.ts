import { PrismaClient } from "@/generated/prisma/client";

/**
 * Prisma singleton.
 *
 * Next.js dev mode re-evaluates modules on every HMR pass; caching the client on
 * `globalThis` prevents an unbounded number of connection pools / SQLite handles.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
