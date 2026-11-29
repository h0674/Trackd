import { Router } from 'express';
import { z } from 'zod';
import { Album, COVER_MOTIFS } from '../models/Album.js';
import { AlbumSubmission } from '../models/AlbumSubmission.js';
import { User } from '../models/User.js';
import { Review } from '../models/Review.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { generateUniqueSlug } from '../utils/slug.js';
import { recomputeAlbumStats } from '../services/albumStats.service.js';

const router = Router();

router.use(requireAuth, requireRole('moderator'));

const queueQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'all']).default('pending'),
});

const approveSchema = z.object({
  reviewerNote: z.string().trim().max(600).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  artist: z.string().trim().min(1).max(120).optional(),
  releaseYear: z.coerce.number().int().min(1920).max(2030).optional(),
  label: z.string().trim().min(1).max(100).optional(),
  runtimeMinutes: z.coerce.number().int().min(5).max(400).optional(),
  genres: z.array(z.string().trim().min(1)).min(1).max(3).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  tracklist: z
    .array(
      z.object({
        number: z.coerce.number().int().min(1),
        title: z.string().trim().min(1).max(160),
        duration: z.string().trim().min(1).max(12),
        isHighlight: z.boolean().default(false),
        previewUrl: z.string().url().optional(),
      })
    )
    .optional(),
  coverImageUrl: z.string().url().optional(),
  spotifyId: z.string().trim().max(80).optional(),
  spotifyUrl: z.string().url().optional(),
  externalId: z.string().trim().max(120).optional(),
  externalSource: z.enum(['spotify', 'itunes', 'community']).optional(),
  coverArt: z
    .object({
      primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      motif: z.enum(COVER_MOTIFS),
      labelCode: z.string().trim().max(16).optional(),
    })
    .optional(),
});

const rejectSchema = z.object({
  reviewerNote: z.string().trim().min(3).max(600),
});

const roleUpdateSchema = z.object({
  role: z.enum(['user', 'critic', 'moderator']),
  criticPublication: z.string().trim().max(60).optional(),
});

router.get('/stats', async (_req, res) => {
  const [
    pendingCount,
    approvedCount,
    rejectedCount,
    totalAlbums,
    totalReviews,
    roleCounts,
  ] = await Promise.all([
    AlbumSubmission.countDocuments({ status: 'pending' }),
    AlbumSubmission.countDocuments({ status: 'approved' }),
    AlbumSubmission.countDocuments({ status: 'rejected' }),
    Album.countDocuments(),
    Review.countDocuments(),
    User.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]),
  ]);

  const roleMap = new Map(roleCounts.map((r) => [r._id, r.count]));
  res.json({
    pendingCount,
    approvedCount,
    rejectedCount,
    totalAlbums,
    totalReviews,
    usersByRole: {
      user: roleMap.get('user') ?? 0,
      critic: roleMap.get('critic') ?? 0,
      moderator: roleMap.get('moderator') ?? 0,
    },
  });
});

router.get('/queue', async (req, res) => {
  const parsed = queueQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid queue filter' });
    return;
  }

  const filter =
    parsed.data.status === 'all' ? {} : { status: parsed.data.status };

  const items = await AlbumSubmission.find(filter)
    .sort({ createdAt: -1 })
    .populate('submittedBy', 'username displayName role avatarColor')
    .populate('reviewedBy', 'username displayName')
    .populate('createdAlbumId', 'slug title artist')
    .lean();

  res.json({ items });
});

router.post('/submissions/:id/approve', async (req, res) => {
  const submission = await AlbumSubmission.findById(req.params.id);
  if (!submission) {
    res.status(404).json({ error: 'Submission not found' });
    return;
  }
  if (submission.status !== 'pending') {
    res.status(400).json({ error: `Submission is already ${submission.status}` });
    return;
  }

  const parsed = approveSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid approval payload' });
    return;
  }

  const title = parsed.data.title ?? submission.title;
  const artist = parsed.data.artist ?? submission.artist;
  const slug = await generateUniqueSlug(Album, `${title}-${artist}`);
  const totalAlbums = await Album.countDocuments();

  const cover = parsed.data.coverArt ?? submission.coverArt;
  const album = await Album.create({
    slug,
    title,
    artist,
    releaseYear: parsed.data.releaseYear ?? submission.releaseYear,
    label: parsed.data.label ?? submission.label,
    runtimeMinutes: parsed.data.runtimeMinutes ?? submission.runtimeMinutes,
    genres: parsed.data.genres ?? submission.genres,
    secondaryGenres: submission.secondaryGenres,
    description: parsed.data.description ?? submission.description,
    tracklist: parsed.data.tracklist ?? submission.tracklist,
    coverArt: {
      primaryColor: cover.primaryColor,
      secondaryColor: cover.secondaryColor,
      accentColor: cover.accentColor,
      motif: cover.motif,
      labelCode: cover.labelCode || `TRK-${String(totalAlbums + 1).padStart(3, '0')}`,
    },
    coverImageUrl: parsed.data.coverImageUrl ?? submission.coverImageUrl,
    spotifyId: parsed.data.spotifyId ?? submission.spotifyId,
    spotifyUrl: parsed.data.spotifyUrl ?? submission.spotifyUrl,
    externalId: parsed.data.externalId ?? submission.externalId,
    externalSource: parsed.data.externalSource ?? submission.externalSource ?? 'community',
    submittedBy: submission.submittedBy,
    approvedBy: req.currentUser!._id,
  });

  submission.status = 'approved';
  submission.reviewedBy = req.currentUser!._id;
  submission.reviewerNote = parsed.data.reviewerNote || 'Approved and added to catalog.';
  submission.reviewedAt = new Date();
  submission.createdAlbumId = album._id;
  await submission.save();

  res.json({ submission, album });
});

router.post('/submissions/:id/reject', async (req, res) => {
  const submission = await AlbumSubmission.findById(req.params.id);
  if (!submission) {
    res.status(404).json({ error: 'Submission not found' });
    return;
  }
  if (submission.status !== 'pending') {
    res.status(400).json({ error: `Submission is already ${submission.status}` });
    return;
  }

  const parsed = rejectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'A rejection reason (at least 3 characters) is required' });
    return;
  }

  submission.status = 'rejected';
  submission.reviewedBy = req.currentUser!._id;
  submission.reviewerNote = parsed.data.reviewerNote;
  submission.reviewedAt = new Date();
  await submission.save();

  res.json({ submission });
});

router.get('/users', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const filter: Record<string, unknown> = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ username: rx }, { displayName: rx }, { email: rx }];
  }

  const users = await User.find(filter)
    .select('-passwordHash')
    .sort({ role: 1, createdAt: 1 })
    .lean();

  const reviewCounts = await Review.aggregate<{ _id: any; count: number }>([
    { $group: { _id: '$user', count: { $sum: 1 } } },
  ]);
  const map = new Map(reviewCounts.map((r) => [r._id.toString(), r.count]));

  res.json({
    items: users.map((u) => ({
      ...u,
      reviewsCount: map.get(u._id.toString()) ?? 0,
    })),
  });
});

router.patch('/users/:id/role', async (req, res) => {
  const parsed = roleUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid role payload' });
    return;
  }

  const targetUser = await User.findById(req.params.id);
  if (!targetUser) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  if (
    targetUser._id.toString() === req.currentUser!._id.toString() &&
    parsed.data.role !== 'moderator'
  ) {
    res.status(400).json({ error: 'Cannot demote your own moderator account' });
    return;
  }

  targetUser.role = parsed.data.role;
  if (parsed.data.role === 'critic') {
    targetUser.criticPublication =
      parsed.data.criticPublication?.trim() ||
      targetUser.criticPublication ||
      'Independent Critic';
  } else {
    targetUser.criticPublication = undefined;
  }
  await targetUser.save();

  // Propagate role change to existing reviews & recompute affected albums
  const affectedReviews = await Review.find(
    { user: targetUser._id },
    { album: 1 }
  ).lean();

  if (affectedReviews.length > 0) {
    await Review.updateMany(
      { user: targetUser._id },
      { $set: { authorRoleSnapshot: targetUser.role } }
    );
    const uniqueAlbumIds = [
      ...new Set(affectedReviews.map((r) => r.album.toString())),
    ];
    for (const aid of uniqueAlbumIds) {
      await recomputeAlbumStats(aid);
    }
  }

  res.json({ user: targetUser.toJSON() });
});

export default router;
