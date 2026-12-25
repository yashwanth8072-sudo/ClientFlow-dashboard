import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';

const port = Number(process.env.EMBEDDED_PG_PORT || 54329);
const dbName = 'clientflow';
const user = 'clientflow';
const password = 'clientflow_dev_password';
const dataDir = path.resolve(process.cwd(), '.pgdata');

async function main() {
  const isNew = !fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user,
    password,
    port,
    persistent: true,
    onLog: () => {},
  });

  if (isNew) {
    console.log(`[pg-local] Initializing PostgreSQL cluster at ${dataDir}...`);
    await pg.initialise();
  }

  console.log(`[pg-local] Starting PostgreSQL on port ${port}...`);
  await pg.start();

  try {
    await pg.createDatabase(dbName);
    console.log(`[pg-local] Created database "${dbName}".`);
  } catch {
    // Database already exists on subsequent starts
  }

  const url = `postgresql://${user}:${password}@127.0.0.1:${port}/${dbName}?schema=public`;
  console.log(`[pg-local] PostgreSQL is ready!`);
  console.log(`[pg-local] DATABASE_URL=${url}`);

  const shutdown = async () => {
    console.log('\n[pg-local] Stopping PostgreSQL...');
    try {
      await pg.stop();
    } finally {
      process.exit(0);
    }
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[pg-local] Failed:', err);
  process.exit(1);
});
