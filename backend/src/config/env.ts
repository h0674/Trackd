import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/trackd',
  mongoFallbackMemory: (process.env.MONGO_FALLBACK_MEMORY ?? 'true') !== 'false',
  jwtSecret: process.env.JWT_SECRET || 'trackd-local-vinyl-sleeve-secret-2026',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
  spotifyClientId: process.env.SPOTIFY_CLIENT_ID || '',
  spotifyClientSecret: process.env.SPOTIFY_CLIENT_SECRET || '',
};
