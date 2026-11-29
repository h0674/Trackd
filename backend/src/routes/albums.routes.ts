import { Router } from 'express';
import { z } from 'zod';
import { Album, CANONICAL_GENRES } from '../models/Album.js';
import { Review } from '../models/Review.js';
import { DiaryEntry } from '../models/DiaryEntry.js';
import { AlbumList } from '../models/AlbumList.js';
import { optionalAuth } from '../middleware/auth.js';
import { renderAlbumCoverSvg } from '../services/coverSvg.service.js';

const router = Router();

const listQuerySchema = z.object({
  q: z.string().trim().optional(),
  genre: z.string().trim().optional(),
  decade: z.coerce.number().int().optional(),
  year: z.coerce.number().int().optional(),
  sort: z
    .enum([
      'weighted',
      'critic',
      'audience',
      'popular',
      'year_desc',
      'year_asc',
      'title',
      'recent',
    ])
    .default('weighted'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

router.get('/', async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid album filter parameters' });
    return;
  }

  const { q, genre, decade, year, sort, page, limit } = parsed.data;
  const filter: Record<string, unknown> = {};

  if (q && q.length > 0) {
    const safeRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { title: safeRegex },
      { artist: safeRegex },
      { label: safeRegex },
      { genres: safeRegex },
    ];
  }
  if (genre && genre !== 'all') {
    filter.genres = genre;
  }
  if (year) {
    filter.releaseYear = year;
  } else if (decade) {
    filter.releaseYear = { $gte: decade, $lte: decade + 9 };
  }

  let sortStage: Record<string, 1 | -1> = {
    'stats.overallAvgStars': -1,
    'stats.totalRatings': -1,
  };
  switch (sort) {
    case 'critic':
      sortStage = { 'stats.criticScore': -1, 'stats.criticCount': -1 };
      break;
    case 'audience':
      sortStage = { 'stats.audienceScore': -1, 'stats.audienceCount': -1 };
      break;
    case 'popular':
      sortStage = { 'stats.totalRatings': -1, 'stats.overallAvgStars': -1 };
      break;
    case 'year_desc':
      sortStage = { releaseYear: -1, title: 1 };
      break;
    case 'year_asc':
      sortStage = { releaseYear: 1, title: 1 };
      break;
    case 'title':
      sortStage = { title: 1 };
      break;
    case 'recent':
      sortStage = { createdAt: -1 };
      break;
    default:
      sortStage = { 'stats.overallAvgStars': -1, 'stats.totalRatings': -1 };
  }

  const [items, total] = await Promise.all([
    Album.find(filter)
      .sort(sortStage)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Album.countDocuments(filter),
  ]);

  res.json({
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    genres: CANONICAL_GENRES,
  });
});

router.get('/spotlight/home', async (_req, res) => {
  const [
    topRated,
    debates,
    recentReviews,
    featuredLists,
    totalAlbums,
    totalReviews,
    totalDiaryEntries,
  ] = await Promise.all([
    Album.find({ 'stats.totalRatings': { $gte: 2 } })
      .sort({ 'stats.overallAvgStars': -1, 'stats.totalRatings': -1 })
      .limit(6)
      .lean(),
    Album.aggregate([
      {
        $match: {
          'stats.criticScore': { $ne: null },
          'stats.audienceScore': { $ne: null },
        },
      },
      {
        $addFields: {
          absSpread: { $abs: '$stats.scoreSpread' },
        },
      },
      { $sort: { absSpread: -1, 'stats.totalRatings': -1 } },
      { $limit: 6 },
    ]),
    Review.find({ reviewText: { $ne: '' } })
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('user', 'username displayName role criticPublication avatarColor')
      .populate('album', 'slug title artist releaseYear coverArt coverImageUrl')
      .lean(),
    AlbumList.find()
      .sort({ likesCount: -1, createdAt: -1 })
      .limit(4)
      .populate('owner', 'username displayName role criticPublication avatarColor')
      .populate('items.album', 'slug title artist releaseYear coverArt coverImageUrl')
      .lean(),
    Album.countDocuments(),
    Review.countDocuments(),
    DiaryEntry.countDocuments(),
  ]);

  res.json({
    heroAlbum: topRated[0] ?? null,
    topRated,
    debates,
    recentReviews,
    featuredLists,
    counts: {
      totalAlbums,
      totalReviews,
      totalDiaryEntries,
    },
  });
});

router.get('/:slug/cover.svg', async (req, res) => {
  const album = await Album.findOne(
    { slug: req.params.slug },
    { title: 1, artist: 1, releaseYear: 1, coverArt: 1 }
  ).lean();

  if (!album) {
    res.status(404).send('Album not found');
    return;
  }

  const svg = renderAlbumCoverSvg(album);
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(svg);
});

router.get('/:slug', optionalAuth, async (req, res) => {
  const album = await Album.findOne({ slug: req.params.slug })
    .populate('submittedBy', 'username displayName')
    .populate('approvedBy', 'username displayName')
    .lean();

  if (!album) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }

  const [relatedAlbums, userReview, userDiaryCount] = await Promise.all([
    Album.find({
      _id: { $ne: album._id },
      genres: { $in: album.genres },
    })
      .sort({ 'stats.overallAvgStars': -1 })
      .limit(6)
      .lean(),
    req.currentUser
      ? Review.findOne({ user: req.currentUser._id, album: album._id }).lean()
      : Promise.resolve(null),
    req.currentUser
      ? DiaryEntry.countDocuments({ user: req.currentUser._id, album: album._id })
      : Promise.resolve(0),
  ]);

  res.json({
    album,
    relatedAlbums,
    viewerState: req.currentUser
      ? {
          review: userReview,
          diaryLogCount: userDiaryCount,
          inTopFour: req.currentUser.topFourAlbums.some(
            (id) => id.toString() === album._id.toString()
          ),
        }
      : null,
  });
});

export default router;
