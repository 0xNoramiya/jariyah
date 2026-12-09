#!/usr/bin/env node
// Applies db/migrations/*.sql in order, once each.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

import postgres from "postgres";

const require = createRequire(import.meta.url);
require("@next/env").loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
const dir = path.join(process.cwd(), "db", "migrations");

try {
  await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const applied = new Set(
    (await sql`select name from schema_migrations`).map((row) => row.name),
  );

  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (applied.has(file)) {
      continue;
    }

    const body = fs.readFileSync(path.join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (name) values (${file})`;
    });
    console.log(`applied ${file}`);
  }

  console.log("migrations up to date");
} finally {
  await sql.end();
}
