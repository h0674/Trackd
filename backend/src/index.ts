import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { Album } from './models/Album.js';
import { User } from './models/User.js';
import { seedDemoUsers } from './seed/seed.js';

async function bootstrap() {
  await connectDatabase();

  const existingUsers = await User.countDocuments();
  if (existingUsers === 0) {
    console.log('[seed] Empty database detected — initializing demo role accounts (0 hardcoded albums)...');
    const summary = await seedDemoUsers(false);
    console.log('[seed] Bootstrap complete:', summary);
  } else {
    const existingAlbums = await Album.countDocuments();
    console.log(`[db] Loaded ${existingUsers} users and ${existingAlbums} cataloged albums.`);
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[trackd] Backend API listening at http://localhost:${env.port}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[trackd] ${signal} received, closing cleanly...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[trackd] Fatal startup error:', err);
  process.exit(1);
});
