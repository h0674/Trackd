import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Album } from '../models/Album.js';
import { Review, isValidHalfStar } from '../models/Review.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { recomputeAlbumStats } from '../services/albumStats.service.js';

const router = Router();

const reviewListQuerySchema = z.object({
  sort: z.enum(['recent', 'highest', 'lowest', 'popular']).default('popular'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const upsertReviewSchema = z.object({
  rating: z
    .number()
    .refine(isValidHalfStar, 'Rating must be between 0.5 and 5.0 in 0.5-star increments'),
  reviewText: z.string().trim().max(4000).default(''),
  favoriteTrack: z.string().trim().max(120).optional(),
});

router.get('/albums/:slug/reviews', optionalAuth, async (req, res) => {
  const album = await Album.findOne({ slug: req.params.slug }, { _id: 1 }).lean();
  if (!album) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }

  const parsed = reviewListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review query parameters' });
    return;
  }

  const { sort, page, limit } = parsed.data;
  const filter: Record<string, unknown> = { album: album._id };

  let sortStage: Record<string, 1 | -1> = { likesCount: -1, createdAt: -1 };
  if (sort === 'recent') sortStage = { createdAt: -1 };
  else if (sort === 'highest') sortStage = { rating: -1, createdAt: -1 };
  else if (sort === 'lowest') sortStage = { rating: 1, createdAt: -1 };

  const [items, total] = await Promise.all([
    Review.find(filter)
      .sort(sortStage)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user', 'username displayName role avatarColor')
      .lean(),
    Review.countDocuments(filter),
  ]);

  const viewerId = req.currentUser?._id.toString();
  const formatted = items.map((r) => ({
    ...r,
    likesCount: (r.likes ?? []).length > 0 ? (r.likes ?? []).length : (r.likesCount ?? 0),
    likedByViewer: viewerId
      ? (r.likes ?? []).some((id) => id.toString() === viewerId)
      : false,
  }));

  res.json({
    items: formatted,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.put('/albums/:slug/reviews', requireAuth, async (req, res) => {
  const album = await Album.findOne({ slug: req.params.slug });
  if (!album) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }

  const parsed = upsertReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid review payload',
    });
    return;
  }

  const user = req.currentUser!;
  const review = await Review.findOneAndUpdate(
    { user: user._id, album: album._id },
    {
      $set: {
        rating: parsed.data.rating,
        reviewText: parsed.data.reviewText,
        favoriteTrack: parsed.data.favoriteTrack,
        authorRoleSnapshot: user.role,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).populate('user', 'username displayName role avatarColor');

  await recomputeAlbumStats(album._id);
  const updatedAlbum = await Album.findById(album._id).lean();

  res.json({
    review,
    albumStats: updatedAlbum?.stats ?? null,
  });
});

router.delete('/reviews/:id', requireAuth, async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) {
    res.status(404).json({ error: 'Review not found' });
    return;
  }

  const isOwner = review.user.toString() === req.currentUser!._id.toString();
  if (!isOwner) {
    res.status(403).json({ error: 'Cannot delete another user’s review' });
    return;
  }

  const albumId = review.album;
  await review.deleteOne();
  await recomputeAlbumStats(albumId);
  const updatedAlbum = await Album.findById(albumId).lean();

  res.json({ ok: true, albumStats: updatedAlbum?.stats ?? null });
});

router.post('/reviews/:id/like', requireAuth, async (req, res) => {
  const reviewId = String(req.params.id || '');
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    res.status(400).json({ error: 'Invalid review id' });
    return;
  }

  const review = await Review.findById(reviewId, { _id: 1, likes: 1 }).lean();
  if (!review) {
    res.status(404).json({ error: 'Review not found' });
    return;
  }

  const uid = req.currentUser!._id;
  const alreadyLiked = (review.likes ?? []).some((id) => id.toString() === uid.toString());

  const updated = await Review.findByIdAndUpdate(
    review._id,
    alreadyLiked ? { $pull: { likes: uid } } : { $addToSet: { likes: uid } },
    { new: true }
  ).lean();

  const likesCount = (updated?.likes ?? []).length;
  await Review.updateOne({ _id: review._id }, { $set: { likesCount } });

  res.json({
    liked: !alreadyLiked,
    likesCount,
  });
});

export default router;
