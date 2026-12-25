import { createApp } from './app.js';
import { config } from './config.js';
import { prisma } from './lib/prisma.js';

async function bootstrap() {
  const app = createApp();

  await prisma.$connect();
  console.log('[clientflow-api] Connected to PostgreSQL via Prisma.');

  const server = app.listen(config.port, () => {
    console.log(
      `[clientflow-api] Listening on http://localhost:${config.port} (${config.env})`
    );
  });

  const shutdown = async () => {
    console.log('\n[clientflow-api] Shutting down...');
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[clientflow-api] Fatal startup error:', err);
  process.exit(1);
});
