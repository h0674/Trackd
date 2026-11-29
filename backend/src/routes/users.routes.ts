import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Album } from '../models/Album.js';
import { Review } from '../models/Review.js';
import { AlbumList } from '../models/AlbumList.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { getUserInsights } from '../services/userInsights.service.js';
import { computeTasteMatch, getKindredListeners } from '../services/tasteMatch.service.js';

const router = Router();

const directoryQuerySchema = z.object({
  q: z.string().trim().optional(),
  following: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(60).default(30),
});

const topFourSchema = z.object({
  albumIds: z.array(z.string().min(1)).max(4),
});

router.get('/', optionalAuth, async (req, res) => {
  const parsed = directoryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid directory query' });
    return;
  }

  const viewerFollowingSet = new Set(
    (req.currentUser?.following ?? []).map((id) => id.toString())
  );

  const filter: Record<string, unknown> = {};
  if (parsed.data.following === 'true') {
    if (!req.currentUser || viewerFollowingSet.size === 0) {
      res.json({ items: [] });
      return;
    }
    filter._id = { $in: req.currentUser.following };
  } else if (req.currentUser) {
    filter._id = { $ne: req.currentUser._id };
  }

  if (parsed.data.q && parsed.data.q.length > 0) {
    const safeRegex = new RegExp(
      parsed.data.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    filter.$or = [
      { username: safeRegex },
      { displayName: safeRegex },
    ];
  }

  const users = await User.find(filter)
    .select(
      'username displayName bio role avatarColor topFourAlbums followers following createdAt'
    )
    .populate('topFourAlbums', 'slug title artist releaseYear coverArt coverImageUrl')
    .sort({ createdAt: -1 })
    .limit(parsed.data.limit)
    .lean();

  // Attach rating count per user
  const counts = await Review.aggregate<{ _id: any; count: number }>([
    { $match: { user: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$user', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

  res.json({
    items: users.map((u) => ({
      ...u,
      ratingsCount: countMap.get(u._id.toString()) ?? 0,
      followersCount: (u.followers ?? []).length,
      followingCount: (u.following ?? []).length,
      isFollowing: req.currentUser ? viewerFollowingSet.has(u._id.toString()) : false,
    })),
  });
});

router.get('/discover/kindred', requireAuth, async (req, res) => {
  const followingSet = new Set(
    (req.currentUser!.following ?? []).map((id) => id.toString())
  );
  if (followingSet.size === 0) {
    res.json({ items: [] });
    return;
  }
  const all = await getKindredListeners(req.currentUser!._id, 20);
  const items = all.filter((k) => followingSet.has(k.user._id)).slice(0, 8);
  res.json({ items });
});

router.put('/me/top-four', requireAuth, async (req, res) => {
  const parsed = topFourSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Top Four must contain at most 4 album IDs' });
    return;
  }

  const uniqueIds = [...new Set(parsed.data.albumIds)];
  const existingAlbums = await Album.find({ _id: { $in: uniqueIds } }, { _id: 1 }).lean();
  if (existingAlbums.length !== uniqueIds.length) {
    res.status(400).json({ error: 'One or more album IDs do not exist' });
    return;
  }

  // Preserve requested ordering
  req.currentUser!.topFourAlbums = uniqueIds as any;
  await req.currentUser!.save();

  const updated = await User.findById(req.currentUser!._id).populate(
    'topFourAlbums',
    'slug title artist releaseYear coverArt coverImageUrl stats'
  );
  res.json({ topFourAlbums: updated?.topFourAlbums ?? [] });
});

router.get('/:username', optionalAuth, async (req, res) => {
  const username = String(req.params.username).toLowerCase();
  const user = await User.findOne({ username })
    .select('-passwordHash -email')
    .populate('topFourAlbums', 'slug title artist releaseYear coverArt coverImageUrl stats')
    .lean();

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const [insights, recentReviews, lists] = await Promise.all([
    getUserInsights(user._id),
    Review.find({ user: user._id })
      .sort({ createdAt: -1 })
      .limit(24)
      .populate('album', 'slug title artist releaseYear coverArt coverImageUrl genres stats')
      .lean(),
    AlbumList.find({ owner: user._id })
      .sort({ likesCount: -1, createdAt: -1 })
      .populate('items.album', 'slug title artist releaseYear coverArt coverImageUrl')
      .lean(),
  ]);

  const viewerId = req.currentUser?._id.toString();
  const isFollowing = viewerId
    ? (user.followers ?? []).some((id) => id.toString() === viewerId)
    : false;

  res.json({
    user: {
      ...user,
      followersCount: (user.followers ?? []).length,
      followingCount: (user.following ?? []).length,
      isFollowing,
    },
    insights,
    recentReviews,
    lists,
  });
});

router.post('/:username/follow', requireAuth, async (req, res) => {
  const username = String(req.params.username).toLowerCase();
  const target = await User.findOne({ username });
  if (!target) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const viewer = req.currentUser!;
  if (target._id.toString() === viewer._id.toString()) {
    res.status(400).json({ error: 'You cannot follow yourself' });
    return;
  }

  const already = viewer.following.some(
    (id) => id.toString() === target._id.toString()
  );

  if (already) {
    viewer.following = viewer.following.filter(
      (id) => id.toString() !== target._id.toString()
    );
    target.followers = target.followers.filter(
      (id) => id.toString() !== viewer._id.toString()
    );
  } else {
    viewer.following.push(target._id);
    target.followers.push(viewer._id);
  }

  await Promise.all([viewer.save(), target.save()]);

  res.json({
    following: !already,
    followersCount: target.followers.length,
  });
});

router.get('/:username/taste-match', optionalAuth, async (req, res) => {
  const targetUsername = String(req.params.username).toLowerCase();
  const targetUser = await User.findOne({ username: targetUsername }, { _id: 1, username: 1, displayName: 1, role: 1, avatarColor: 1 }).lean();
  if (!targetUser) {
    res.status(404).json({ error: 'Target user not found' });
    return;
  }

  const againstParam = typeof req.query.against === 'string' ? req.query.against.trim().toLowerCase() : null;
  let sourceUser: { _id: any; username: string; displayName: string; role: string; avatarColor: string } | null = null;

  if (againstParam) {
    sourceUser = await User.findOne(
      { username: againstParam },
      { _id: 1, username: 1, displayName: 1, role: 1, avatarColor: 1 }
    ).lean();
    if (!sourceUser) {
      res.status(404).json({ error: 'Comparison user not found' });
      return;
    }
  } else if (req.currentUser) {
    sourceUser = {
      _id: req.currentUser._id,
      username: req.currentUser.username,
      displayName: req.currentUser.displayName,
      role: req.currentUser.role,
      avatarColor: req.currentUser.avatarColor,
    };
  }

  if (!sourceUser) {
    res.status(401).json({ error: 'Sign in or pass ?against=<username> to compute Taste-Match' });
    return;
  }

  if (sourceUser._id.toString() === targetUser._id.toString()) {
    res.status(400).json({ error: 'Cannot compute Taste-Match against the same user' });
    return;
  }

  const match = await computeTasteMatch(sourceUser._id, targetUser._id);
  res.json({
    sourceUser,
    targetUser,
    match,
  });
});

export default router;
