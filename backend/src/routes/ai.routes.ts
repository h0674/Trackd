import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import {
  analyzeFilteredDataWithAi,
  chatWithTrackdAi,
  getAiProviderStatus,
} from '../services/aiAssistant.service.js';

const router = Router();

const filtersSchema = z
  .object({
    genre: z.string().trim().max(60).optional(),
    decade: z.coerce.number().int().min(1900).max(2100).optional(),
    releaseType: z.enum(['all', 'album', 'song']).optional(),
    days: z.coerce.number().int().min(1).max(3650).optional(),
    minRating: z.coerce.number().min(0.5).max(5).optional(),
    scope: z.enum(['community', 'mine']).optional(),
  })
  .optional()
  .nullable();

const chatBodySchema = z.object({
  message: z.string().trim().min(1, 'Please enter a message').max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .max(12)
    .optional(),
  filters: filtersSchema,
});

const analyzeBodySchema = z.object({
  filters: filtersSchema,
});

router.get('/status', requireAuth, (_req, res) => {
  res.json(getAiProviderStatus());
});

router.post('/chat', requireAuth, async (req, res) => {
  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid AI chat payload',
    });
    return;
  }

  const result = await chatWithTrackdAi({
    user: req.currentUser!,
    message: parsed.data.message,
    history: parsed.data.history,
    filters: parsed.data.filters ?? undefined,
  });

  res.json(result);
});

router.post('/analyze', requireAuth, async (req, res) => {
  const parsed = analyzeBodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics filter payload' });
    return;
  }

  const result = await analyzeFilteredDataWithAi({
    user: req.currentUser!,
    filters: parsed.data.filters ?? undefined,
  });

  res.json(result);
});

export default router;
