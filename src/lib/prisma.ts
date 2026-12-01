import { PrismaClient } from "@/generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

/**
 * Prisma singleton.
 *
 * Next.js dev mode re-evaluates modules on every HMR pass; caching the client on
 * `globalThis` prevents an unbounded number of connection pools.
 *
 * The Neon driver adapter talks to Postgres over the pooled WebSocket proxy, so
 * no native `libquery_engine-*.so.node` binary is needed on Vercel.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Node.js has no global WebSocket server-side; `ws` supplies the constructor.
neonConfig.webSocketConstructor = ws;

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
