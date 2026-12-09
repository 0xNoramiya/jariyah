import "server-only";

import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { getConfig } from "@/lib/env";
import * as schema from "@/lib/db/schema";

type Sql = ReturnType<typeof postgres>;

const globalForDb = globalThis as unknown as {
  jariyahDb?: PostgresJsDatabase<typeof schema>;
  jariyahSql?: Sql;
};

/** One pool per server instance; survives dev hot reloads. */
export const getSql = (): Sql => {
  if (!globalForDb.jariyahSql) {
    globalForDb.jariyahSql = postgres(getConfig().databaseUrl, {
      idle_timeout: 20,
      max: 5,
      onnotice: () => {},
    });
  }

  return globalForDb.jariyahSql;
};

export const getDb = (): PostgresJsDatabase<typeof schema> => {
  if (!globalForDb.jariyahDb) {
    globalForDb.jariyahDb = drizzle(getSql(), { schema });
  }

  return globalForDb.jariyahDb;
};

export { schema };
