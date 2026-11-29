import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedDatabase } from './seed.js';

async function main() {
  await connectDatabase();
  const summary = await seedDatabase(true);
  console.log('[seed] Trackd database seeded successfully:', summary);
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
