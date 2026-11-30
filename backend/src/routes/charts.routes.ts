import { Router } from 'express';
import { z } from 'zod';
import {
  getFilteredAnalytics,
  getWeightedCharts,
} from '../services/charts.service.js';
import {
  fetchGlobalTop50Songs,
  fetchIndiaTop50Songs,
} from '../services/musicMetadata.service.js';
import { Album, CANONICAL_GENRES } from '../models/Album.js';
import { Review } from '../models/Review.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

const chartsQuerySchema = z.object({
  genre: z.string().trim().optional(),
  decade: z.coerce.number().int().optional(),
  yearFrom: z.coerce.number().int().optional(),
  yearTo: z.coerce.number().int().optional(),
  releaseType: z.enum(['all', 'album', 'song']).optional(),
  minRatings: z.coerce.number().int().min(1).max(50).default(1),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const analyticsQuerySchema = z.object({
  genre: z.string().trim().optional(),
  decade: z.coerce.number().int().optional(),
  releaseType: z.enum(['all', 'album', 'song']).optional(),
  days: z.coerce.number().int().min(1).max(3650).optional(),
  minRating: z.coerce.number().min(0.5).max(5).optional(),
  scope: z.enum(['community', 'mine']).optional(),
});

router.get('/global-50', async (_req, res) => {
  try {
    const data = await fetchGlobalTop50Songs();
    res.json(data);
  } catch (err: any) {
    res.status(502).json({
      error: err?.message || 'Unable to fetch Global Top 50 songs right now',
    });
  }
});

router.get('/india-50', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const data = await fetchIndiaTop50Songs(forceRefresh);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({
      error: err?.message || 'Unable to fetch India Top 50 songs right now',
    });
  }
});

router.get('/analytics', optionalAuth, async (req, res) => {
  const parsed = analyticsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics filter parameters' });
    return;
  }

  const data = await getFilteredAnalytics(parsed.data, req.currentUser?._id);
  res.json(data);
});

router.get('/', async (req, res) => {
  const parsed = chartsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chart parameters' });
    return;
  }

  const data = await getWeightedCharts(parsed.data);
  res.json(data);
});

router.get('/meta', async (_req, res) => {
  const [totalAlbums, totalReviews, decades] = await Promise.all([
    Album.countDocuments(),
    Review.countDocuments(),
    Album.aggregate<{ _id: number; count: number }>([
      {
        $group: {
          _id: { $multiply: [{ $floor: { $divide: ['$releaseYear', 10] } }, 10] },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
    ]),
  ]);

  res.json({
    genres: CANONICAL_GENRES,
    decades: decades.map((d) => ({ decade: d._id, count: d.count })),
    totalAlbums,
    totalReviews,
  });
});

export default router;
