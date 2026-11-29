import { Router } from 'express';
import { z } from 'zod';
import { Album } from '../models/Album.js';
import { DiaryEntry, LISTEN_FORMATS } from '../models/DiaryEntry.js';
import { Review, isValidHalfStar } from '../models/Review.js';
import { User } from '../models/User.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { recomputeAlbumStats } from '../services/albumStats.service.js';

const router = Router();

const diaryQuerySchema = z.object({
  username: z.string().trim().toLowerCase().optional(),
  format: z.enum(['all', ...LISTEN_FORMATS]).default('all'),
  year: z.coerce.number().int().optional(),
  relistensOnly: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

const createDiarySchema = z.object({
  albumId: z.string().min(1),
  listenedOn: z.string().optional(),
  rating: z
    .number()
    .refine(isValidHalfStar, 'Rating must be 0.5–5.0 in 0.5 increments')
    .optional(),
  format: z.enum(LISTEN_FORMATS).default('Digital'),
  isRelisten: z.boolean().default(false),
  notes: z.string().trim().max(1000).default(''),
  favoriteTrack: z.string().trim().max(120).optional(),
  syncReview: z.boolean().default(true),
});

const updateDiarySchema = z.object({
  listenedOn: z.string().optional(),
  rating: z
    .number()
    .refine(isValidHalfStar, 'Rating must be 0.5–5.0 in 0.5 increments')
    .nullable()
    .optional(),
  format: z.enum(LISTEN_FORMATS).optional(),
  isRelisten: z.boolean().optional(),
  notes: z.string().trim().max(1000).optional(),
});

router.get('/', optionalAuth, async (req, res) => {
  const parsed = diaryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid diary query' });
    return;
  }

  const { username, format, year, relistensOnly, page, limit } = parsed.data;
  let targetUserId = req.currentUser?._id;

  if (username) {
    const targetUser = await User.findOne({ username }, { _id: 1 }).lean();
    if (!targetUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    targetUserId = targetUser._id;
  }

  if (!targetUserId) {
    res.status(401).json({ error: 'Sign in or specify a username to view a diary' });
    return;
  }

  const filter: Record<string, unknown> = { user: targetUserId };
  if (format !== 'all') {
    filter.format = format;
  }
  if (relistensOnly === 'true') {
    filter.isRelisten = true;
  }
  if (year) {
    filter.listenedOn = {
      $gte: new Date(Date.UTC(year, 0, 1)),
      $lte: new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999)),
    };
  }

  const [items, total] = await Promise.all([
    DiaryEntry.find(filter)
      .sort({ listenedOn: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
      .lean(),
    DiaryEntry.countDocuments(filter),
  ]);

  res.json({
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.post('/', requireAuth, async (req, res) => {
  const parsed = createDiarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid diary payload' });
    return;
  }

  const album = await Album.findById(parsed.data.albumId);
  if (!album) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }

  const user = req.currentUser!;
  const listenedOn = parsed.data.listenedOn
    ? new Date(parsed.data.listenedOn)
    : new Date();
  if (Number.isNaN(listenedOn.getTime())) {
    res.status(400).json({ error: 'Invalid listenedOn date' });
    return;
  }

  let reviewRefId: any = undefined;
  if (parsed.data.rating !== undefined && parsed.data.syncReview) {
    const existingReview = await Review.findOne({
      user: user._id,
      album: album._id,
    });
    const review = await Review.findOneAndUpdate(
      { user: user._id, album: album._id },
      {
        $set: {
          rating: parsed.data.rating,
          reviewText: parsed.data.notes || existingReview?.reviewText || '',
          favoriteTrack: parsed.data.favoriteTrack || existingReview?.favoriteTrack,
          authorRoleSnapshot: user.role,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    reviewRefId = review._id;
    await recomputeAlbumStats(album._id);
  }

  const entry = await DiaryEntry.create({
    user: user._id,
    album: album._id,
    listenedOn,
    rating: parsed.data.rating,
    format: parsed.data.format,
    isRelisten: parsed.data.isRelisten,
    notes: parsed.data.notes,
    reviewRef: reviewRefId,
  });

  const populated = await DiaryEntry.findById(entry._id)
    .populate('album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
    .lean();

  res.status(201).json({ entry: populated });
});

router.patch('/:id', requireAuth, async (req, res) => {
  const entry = await DiaryEntry.findById(req.params.id);
  if (!entry) {
    res.status(404).json({ error: 'Diary entry not found' });
    return;
  }
  if (entry.user.toString() !== req.currentUser!._id.toString()) {
    res.status(403).json({ error: 'Cannot edit another user’s diary entry' });
    return;
  }

  const parsed = updateDiarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update' });
    return;
  }

  if (parsed.data.listenedOn) {
    const d = new Date(parsed.data.listenedOn);
    if (!Number.isNaN(d.getTime())) entry.listenedOn = d;
  }
  if (parsed.data.rating !== undefined) {
    entry.rating = parsed.data.rating === null ? undefined : parsed.data.rating;
  }
  if (parsed.data.format !== undefined) entry.format = parsed.data.format;
  if (parsed.data.isRelisten !== undefined) entry.isRelisten = parsed.data.isRelisten;
  if (parsed.data.notes !== undefined) entry.notes = parsed.data.notes;

  await entry.save();
  const populated = await DiaryEntry.findById(entry._id)
    .populate('album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
    .lean();

  res.json({ entry: populated });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const entry = await DiaryEntry.findById(req.params.id);
  if (!entry) {
    res.status(404).json({ error: 'Diary entry not found' });
    return;
  }
  if (
    entry.user.toString() !== req.currentUser!._id.toString() &&
    req.currentUser!.role !== 'moderator'
  ) {
    res.status(403).json({ error: 'Cannot delete another user’s diary entry' });
    return;
  }

  await entry.deleteOne();
  res.json({ ok: true });
});

export default router;
