import dotenv from 'dotenv';

dotenv.config();

const rawOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const clientOrigins = rawOrigins
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/trackd',
  mongoFallbackMemory: (process.env.MONGO_FALLBACK_MEMORY ?? 'true') !== 'false',
  jwtSecret: process.env.JWT_SECRET || 'trackd-local-vinyl-sleeve-secret-2026',
  clientOrigin: clientOrigins[0] || 'http://localhost:5173',
  clientOrigins,
  nodeEnv: process.env.NODE_ENV || 'development',
  spotifyClientId: process.env.SPOTIFY_CLIENT_ID || '',
  spotifyClientSecret: process.env.SPOTIFY_CLIENT_SECRET || '',
  geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  aiBaseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
  aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
};
