import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { Album } from './models/Album.js';
import { Review } from './models/Review.js';
import { User } from './models/User.js';

async function bootstrap() {
  await connectDatabase();

  // Ensure any legacy non-standard roles from older DB runs are normalized to 'user'
  await Promise.all([
    User.updateMany({ role: { $ne: 'user' } }, { $set: { role: 'user' } }),
    Review.updateMany({ authorRoleSnapshot: { $ne: 'user' } }, { $set: { authorRoleSnapshot: 'user' } }),
  ]);

  const [existingUsers, existingAlbums] = await Promise.all([
    User.countDocuments(),
    Album.countDocuments(),
  ]);
  console.log(`[db] Ready: ${existingUsers} users, ${existingAlbums} cataloged releases.`);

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
