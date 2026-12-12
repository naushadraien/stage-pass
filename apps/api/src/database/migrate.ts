import 'dotenv/config';
import path from 'path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

/**
 * Ensures the target PostgreSQL database exists before applying Drizzle migrations
 * (similar to Prisma Migrate's automatic database creation).
 * Non-destructive: if the database already exists, it leaves it untouched.
 */
export async function ensureDatabaseExists(databaseUrl: string): Promise<void> {
  const parsedUrl = new URL(databaseUrl);
  const dbName = decodeURIComponent(parsedUrl.pathname.replace(/^\//, ''));

  if (!dbName || !/^[a-zA-Z0-9_-]+$/.test(dbName)) {
    throw new Error(`Invalid PostgreSQL database name in connection URL: "${dbName}"`);
  }

  // If the target already points to the default maintenance DB, skip creation check
  if (dbName === 'postgres') {
    console.log(`[migrate] Using maintenance database "${dbName}".`);
    return;
  }

  const adminUrl = new URL(parsedUrl.toString());
  adminUrl.pathname = '/postgres';

  const adminPool = new Pool({ connectionString: adminUrl.toString() });
  try {
    console.log(`[migrate] Checking if database "${dbName}" exists...`);
    const existing = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      dbName,
    ]);

    if (existing.rowCount === 0) {
      try {
        await adminPool.query(`CREATE DATABASE "${dbName}"`);
        console.log(`[migrate] Database "${dbName}" did not exist — created successfully.`);
      } catch (createErr: unknown) {
        if (getPgErrorCode(createErr) === '42P04') {
          console.log(`[migrate] Database "${dbName}" already exists.`);
        } else {
          throw createErr;
        }
      }
    } else {
      console.log(`[migrate] Database "${dbName}" already exists.`);
    }
  } catch (err: unknown) {
    // Allow managed Postgres environments (e.g. RDS/Neon) where CREATEDB or /postgres access
    // may be restricted when the target database was already provisioned out-of-band.
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[migrate] Could not verify/create database "${dbName}" automatically (${message}). Proceeding with migration attempt...`,
    );
  } finally {
    await adminPool.end();
  }
}

export async function runMigrations(databaseUrl?: string): Promise<void> {
  const url =
    databaseUrl ||
    process.env.DATABASE_URL ||
    'postgres://postgres:postgres@localhost:5432/concert_booking';

  await ensureDatabaseExists(url);

  const pool = new Pool({ connectionString: url });
  try {
    const db = drizzle(pool);
    const migrationsFolder = path.resolve(__dirname, '../../drizzle');
    console.log(`[migrate] Applying Drizzle SQL migrations from ${migrationsFolder}...`);
    await migrate(db, { migrationsFolder });
    console.log('[migrate] Database migrations applied successfully.');
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      process.exit(0);
    })
    .catch((err: unknown) => {
      console.error('[migrate] Migration failed:', err);
      process.exit(1);
    });
}
