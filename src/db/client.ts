import "server-only";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { databaseUrlSchema } from "@/schemas/database";
import * as schema from "./schema";

const configuredDatabaseUrl = process.env.DATABASE_URL;

if (!configuredDatabaseUrl) {
  throw new Error("DATABASE_URL must be set before using the database.");
}

const databaseUrl = databaseUrlSchema.parse(configuredDatabaseUrl);
export const sqlClient = neon(databaseUrl);

export const db = drizzle({ client: sqlClient, schema });
export type Database = typeof db;
