import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://budexpense:budexpense@localhost:5433/budexpense";

declare global {
  // eslint-disable-next-line no-var
  var __budexpensePool: Pool | undefined;
}

const pool =
  globalThis.__budexpensePool ??
  new Pool({ connectionString, max: 10 });

if (process.env.NODE_ENV !== "production") {
  globalThis.__budexpensePool = pool;
}

export const db = drizzle(pool, { schema });
export { pool };
