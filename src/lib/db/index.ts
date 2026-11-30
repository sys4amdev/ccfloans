import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// prepare: false is required for Supabase transaction-mode pooling
const client = postgres(url, { prepare: false });

export const db = drizzle(client);
