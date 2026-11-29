import { Router } from 'express';
import { z } from 'zod';
import { Album, CANONICAL_GENRES } from '../models/Album.js';
import { Review } from '../models/Review.js';
import { DiaryEntry } from '../models/DiaryEntry.js';
import { AlbumList } from '../models/AlbumList.js';
import { optionalAuth } from '../middleware/auth.js';
import { renderAlbumCoverSvg } from '../services/coverSvg.service.js';
import {
  fetchGenreRecommendations,
  fetchRelatedForRelease,
} from '../services/musicMetadata.service.js';

const router = Router();

const listQuerySchema = z.object({
  q: z.string().trim().optional(),
  genre: z.string().trim().optional(),
  decade: z.coerce.number().int().optional(),
  year: z.coerce.number().int().optional(),
  mine: z.enum(['true', 'false']).optional(),
  sort: z
    .enum([
      'weighted',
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

router.get('/', optionalAuth, async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid album filter parameters' });
    return;
  }

  const { q, genre, decade, year, mine, sort, page, limit } = parsed.data;
  const filter: Record<string, unknown> = {};
  const userRatingMap = new Map<string, { rating: number; reviewText: string }>();

  if (mine === 'true') {
    if (!req.currentUser) {
      res.json({
        items: [],
        total: 0,
        page: 1,
        totalPages: 1,
        genres: CANONICAL_GENRES,
        requiresAuth: true,
      });
      return;
    }

    const userReviews = await Review.find(
      { user: req.currentUser._id },
      { album: 1, rating: 1, reviewText: 1 }
    ).lean();

    if (userReviews.length === 0) {
      res.json({
        items: [],
        total: 0,
        page: 1,
        totalPages: 1,
        genres: CANONICAL_GENRES,
      });
      return;
    }

    const reviewedIds = userReviews.map((r) => {
      userRatingMap.set(r.album.toString(), {
        rating: r.rating,
        reviewText: r.reviewText || '',
      });
      return r.album;
    });
    filter._id = { $in: reviewedIds };
  }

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

  const [rawItems, total] = await Promise.all([
    Album.find(filter)
      .sort(sortStage)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Album.countDocuments(filter),
  ]);

  const items = rawItems.map((alb) => {
    const mineInfo = userRatingMap.get(alb._id.toString());
    return mineInfo
      ? {
          ...alb,
          viewerRating: mineInfo.rating,
          viewerReviewText: mineInfo.reviewText,
        }
      : alb;
  });

  res.json({
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    genres: CANONICAL_GENRES,
  });
});

router.get('/discover/recommendations', optionalAuth, async (req, res) => {
  const requestedGenre =
    typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
  const requestedCountry =
    typeof req.query.country === 'string' ? req.query.country.trim().toUpperCase() : undefined;
  const offset = Math.max(0, Number.parseInt(String(req.query.offset || '0'), 10) || 0);
  const forceRefresh = req.query.refresh === 'true';

  const excludeKeys = new Set<string>();
  const genreCounts = new Map<string, number>();
  const artistCounts = new Map<string, number>();

  if (req.currentUser) {
    const [reviews, diaryEntries, userLists] = await Promise.all([
      Review.find({ user: req.currentUser._id })
        .sort({ updatedAt: -1 })
        .populate('album', 'title artist genres')
        .lean(),
      DiaryEntry.find({ user: req.currentUser._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .populate('album', 'title artist genres')
        .lean(),
      AlbumList.find({ owner: req.currentUser._id })
        .sort({ updatedAt: -1 })
        .limit(10)
        .populate('items.album', 'title artist genres')
        .lean(),
    ]);

    for (const r of reviews) {
      const alb = r.album as unknown as {
        title?: string;
        artist?: string;
        genres?: string[];
      } | null;
      if (!alb) continue;
      if (alb.title && alb.artist) {
        excludeKeys.add(`${alb.title.toLowerCase()}::${alb.artist.toLowerCase()}`);
      }
      if (r.rating < 3) continue;

      const baseWeight =
        r.rating >= 4.5 ? 4 : r.rating >= 4 ? 3 : r.rating >= 3.5 ? 2 : 1;
      const textBonus = (r.reviewText || '').trim().length > 0 ? 1 : 0;
      const weight = baseWeight + textBonus;

      for (const g of alb.genres ?? []) {
        genreCounts.set(g, (genreCounts.get(g) ?? 0) + weight);
      }
      if (alb.artist) {
        artistCounts.set(alb.artist, (artistCounts.get(alb.artist) ?? 0) + weight);
      }
    }

    for (const d of diaryEntries) {
      const alb = d.album as unknown as {
        title?: string;
        artist?: string;
        genres?: string[];
      } | null;
      if (!alb) continue;
      for (const g of alb.genres ?? []) {
        genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
      }
      if (alb.artist) {
        artistCounts.set(alb.artist, (artistCounts.get(alb.artist) ?? 0) + 1);
      }
    }

    for (const lst of userLists) {
      for (const item of lst.items ?? []) {
        const alb = item.album as unknown as {
          title?: string;
          artist?: string;
          genres?: string[];
        } | null;
        if (!alb) continue;
        if (alb.title && alb.artist) {
          excludeKeys.add(`${alb.title.toLowerCase()}::${alb.artist.toLowerCase()}`);
        }
        for (const g of alb.genres ?? []) {
          genreCounts.set(g, (genreCounts.get(g) ?? 0) + 2);
        }
        if (alb.artist) {
          artistCounts.set(alb.artist, (artistCounts.get(alb.artist) ?? 0) + 2);
        }
      }
    }

    if ((req.currentUser.topFourAlbums ?? []).length > 0) {
      const top4 = await Album.find(
        { _id: { $in: req.currentUser.topFourAlbums } },
        { title: 1, artist: 1, genres: 1 }
      ).lean();
      for (const alb of top4) {
        excludeKeys.add(`${alb.title.toLowerCase()}::${alb.artist.toLowerCase()}`);
        for (const g of alb.genres ?? []) {
          genreCounts.set(g, (genreCounts.get(g) ?? 0) + 4);
        }
        if (alb.artist) {
          artistCounts.set(alb.artist, (artistCounts.get(alb.artist) ?? 0) + 4);
        }
      }
    }
  }

  const sortedGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g);
  const sortedArtists = [...artistCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([a]) => a);

  const explicitGenre =
    requestedGenre && requestedGenre.toLowerCase() !== 'for-you'
      ? requestedGenre
      : '';

  const personalized = !explicitGenre && (sortedArtists.length > 0 || sortedGenres.length > 0);
  const activeGenres = explicitGenre
    ? [explicitGenre]
    : sortedGenres.length > 0
    ? sortedGenres.slice(0, 3)
    : [];
  const activeArtists = explicitGenre ? [] : sortedArtists.slice(0, 4);

  try {
    const result = await fetchGenreRecommendations(
      activeGenres,
      activeArtists,
      excludeKeys,
      12,
      requestedCountry,
      offset,
      forceRefresh
    );
    res.json({
      personalized,
      activeGenre: explicitGenre || (personalized ? 'for-you' : 'top-charts'),
      basedOnGenres: activeGenres,
      basedOnArtists: activeArtists,
      items: result.items,
      totalPool: result.totalPool,
      nextOffset: result.nextOffset,
    });
  } catch (err: any) {
    res.json({
      personalized,
      activeGenre: explicitGenre || (personalized ? 'for-you' : 'top-charts'),
      basedOnGenres: activeGenres,
      basedOnArtists: activeArtists,
      items: [],
      totalPool: 0,
      nextOffset: 0,
      error: err?.message,
    });
  }
});

router.get('/spotlight/home', optionalAuth, async (req, res) => {
  const followingIds = req.currentUser?.following ?? [];

  const [
    topRated,
    recentReviews,
    featuredLists,
    totalAlbums,
    totalReviews,
    totalDiaryEntries,
  ] = await Promise.all([
    Album.find({ 'stats.totalRatings': { $gte: 1 } })
      .sort({ 'stats.overallAvgStars': -1, 'stats.totalRatings': -1 })
      .limit(6)
      .lean(),
    followingIds.length > 0
      ? Review.find({
          reviewText: { $ne: '' },
          user: { $in: followingIds },
        })
          .sort({ createdAt: -1 })
          .limit(8)
          .populate('user', 'username displayName role avatarColor')
          .populate('album', 'slug title artist releaseYear coverArt coverImageUrl')
          .lean()
      : Promise.resolve([]),
    AlbumList.find()
      .sort({ likesCount: -1, createdAt: -1 })
      .limit(4)
      .populate('owner', 'username displayName role avatarColor')
      .populate('items.album', 'slug title artist releaseYear coverArt coverImageUrl')
      .lean(),
    Album.countDocuments(),
    Review.countDocuments(),
    DiaryEntry.countDocuments(),
  ]);

  res.json({
    heroAlbum: topRated[0] ?? null,
    topRated,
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

router.get('/:slug/related', async (req, res) => {
  const album = await Album.findOne(
    { slug: req.params.slug },
    { title: 1, artist: 1, genres: 1, secondaryGenres: 1 }
  ).lean();

  if (!album) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }

  const rawLimit = Number(req.query.limit ?? 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(12, Math.max(1, Math.trunc(rawLimit)))
    : 10;

  const items = await fetchRelatedForRelease(
    album.artist,
    album.title,
    album.genres ?? [],
    album.secondaryGenres ?? [],
    limit
  );

  res.json({ items });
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
