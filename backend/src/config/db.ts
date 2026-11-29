import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';

let memoryServer: MongoMemoryServer | null = null;
let usingMemoryServer = false;

export function isUsingMemoryServer(): boolean {
  return usingMemoryServer;
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: env.nodeEnv === 'production' ? 15000 : 2500,
    });
    usingMemoryServer = false;
    const redactedUri = env.mongodbUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
    console.log(`[db] Connected to MongoDB at ${redactedUri}`);
    return;
  } catch (err) {
    const canFallback =
      env.mongoFallbackMemory &&
      env.nodeEnv !== 'production' &&
      env.nodeEnv !== 'test';

    if (!canFallback) {
      throw err;
    }

    console.warn(
      `[db] Primary MongoDB (${env.mongodbUri}) unreachable. Launching persistent local MongoMemoryServer...`
    );

    const dbPath = path.resolve(process.cwd(), '.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });

    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbPath,
        storageEngine: 'wiredTiger',
      },
    });
    const uri = memoryServer.getUri('trackd');
    await mongoose.connect(uri);
    usingMemoryServer = true;
    console.log(`[db] Connected to persistent local MongoMemoryServer (${dbPath})`);
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
    usingMemoryServer = false;
  }
}
