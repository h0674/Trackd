import { Router } from 'express';
import { z } from 'zod';
import { getWeightedCharts } from '../services/charts.service.js';
import { Album, CANONICAL_GENRES } from '../models/Album.js';
import { Review } from '../models/Review.js';

const router = Router();

const chartsQuerySchema = z.object({
  genre: z.string().trim().optional(),
  decade: z.coerce.number().int().optional(),
  yearFrom: z.coerce.number().int().optional(),
  yearTo: z.coerce.number().int().optional(),
  scoreMode: z.enum(['blended', 'critic', 'audience']).default('blended'),
  minRatings: z.coerce.number().int().min(1).max(50).default(1),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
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
