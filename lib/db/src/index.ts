import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

type Schema = typeof schema;

let _pool: pg.Pool | null = null;
let _db: NodePgDatabase<Schema> | null = null;
let _initError: Error | null = null;
let _triedInit = false;

function ensureInitialized(): { pool: pg.Pool; db: NodePgDatabase<Schema> } {
  if (_pool && _db) return { pool: _pool, db: _db };
  if (_initError) throw _initError;

  if (_triedInit) {
    throw new Error("DATABASE_URL is not set. Database operations are unavailable.");
  }
  _triedInit = true;

  const url = process.env.DATABASE_URL;
  if (!url) {
    _initError = new Error(
      "DATABASE_URL environment variable is missing. Configure it in .env to use database features.",
    );
    console.warn("[db] " + _initError.message);
    throw _initError;
  }

  try {
    const { Pool } = pg;
    _pool = new Pool({ connectionString: url });
    _db = drizzle(_pool, { schema });
    return { pool: _pool, db: _db };
  } catch (err) {
    _initError = err instanceof Error ? err : new Error(String(err));
    console.error("[db] failed to initialize pool:", _initError);
    throw _initError;
  }
}

export const pool = new Proxy({} as pg.Pool, {
  get(_target, prop) {
    const { pool } = ensureInitialized();
    return (pool as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export const db = new Proxy({} as NodePgDatabase<Schema>, {
  get(_target, prop) {
    const { db } = ensureInitialized();
    return (db as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export * from "./schema";
