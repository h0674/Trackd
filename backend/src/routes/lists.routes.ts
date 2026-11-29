import { Router } from 'express';
import { z } from 'zod';
import { AlbumList } from '../models/AlbumList.js';
import { User } from '../models/User.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { generateUniqueSlug } from '../utils/slug.js';

const router = Router();

const listQuerySchema = z.object({
  q: z.string().trim().optional(),
  tag: z.string().trim().optional(),
  owner: z.string().trim().toLowerCase().optional(),
  sort: z.enum(['popular', 'recent']).default('popular'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(18),
});

const listPayloadSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1200).default(''),
  isRanked: z.boolean().default(true),
  tags: z.array(z.string().trim().min(1).max(30)).max(6).default([]),
  items: z
    .array(
      z.object({
        albumId: z.string().min(1),
        note: z.string().trim().max(500).default(''),
      })
    )
    .min(1)
    .max(50),
});

router.get('/', optionalAuth, async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid list query' });
    return;
  }

  const { q, tag, owner, sort, page, limit } = parsed.data;
  const filter: Record<string, unknown> = {};

  if (q && q.length > 0) {
    const safeRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: safeRegex }, { description: safeRegex }, { tags: safeRegex }];
  }
  if (tag && tag !== 'all') {
    filter.tags = tag;
  }
  if (owner) {
    const ownerUser = await User.findOne({ username: owner }, { _id: 1 }).lean();
    if (!ownerUser) {
      res.json({ items: [], total: 0, page, totalPages: 1 });
      return;
    }
    filter.owner = ownerUser._id;
  }

  const sortStage: Record<string, 1 | -1> =
    sort === 'recent'
      ? { createdAt: -1 }
      : { likesCount: -1, createdAt: -1 };

  const [items, total] = await Promise.all([
    AlbumList.find(filter)
      .sort(sortStage)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('owner', 'username displayName role avatarColor')
      .populate('items.album', 'slug title artist releaseYear coverArt coverImageUrl stats')
      .lean(),
    AlbumList.countDocuments(filter),
  ]);

  const viewerId = req.currentUser?._id.toString();
  res.json({
    items: items.map((l) => ({
      ...l,
      likedByViewer: viewerId
        ? (l.likes ?? []).some((id) => id.toString() === viewerId)
        : false,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.get('/:slug', optionalAuth, async (req, res) => {
  const list = await AlbumList.findOne({ slug: req.params.slug })
    .populate('owner', 'username displayName role avatarColor bio')
    .populate('items.album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
    .lean();

  if (!list) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  const viewerId = req.currentUser?._id.toString();
  res.json({
    list: {
      ...list,
      likedByViewer: viewerId
        ? (list.likes ?? []).some((id) => id.toString() === viewerId)
        : false,
    },
  });
});

router.post('/', requireAuth, async (req, res) => {
  const parsed = listPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid list payload' });
    return;
  }

  const slug = await generateUniqueSlug(AlbumList, parsed.data.title);
  const items = parsed.data.items.map((item, idx) => ({
    album: item.albumId,
    rank: idx + 1,
    note: item.note,
  }));

  const created = await AlbumList.create({
    slug,
    owner: req.currentUser!._id,
    title: parsed.data.title,
    description: parsed.data.description,
    isRanked: parsed.data.isRanked,
    tags: parsed.data.tags,
    items,
  });

  const populated = await AlbumList.findById(created._id)
    .populate('owner', 'username displayName role avatarColor')
    .populate('items.album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
    .lean();

  res.status(201).json({ list: populated });
});

router.patch('/:slug', requireAuth, async (req, res) => {
  const list = await AlbumList.findOne({ slug: req.params.slug });
  if (!list) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  const isOwner = list.owner.toString() === req.currentUser!._id.toString();
  const isMod = req.currentUser!.role === 'moderator';
  if (!isOwner && !isMod) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const parsed = listPayloadSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid list update' });
    return;
  }

  if (parsed.data.title !== undefined) list.title = parsed.data.title;
  if (parsed.data.description !== undefined) list.description = parsed.data.description;
  if (parsed.data.isRanked !== undefined) list.isRanked = parsed.data.isRanked;
  if (parsed.data.tags !== undefined) list.tags = parsed.data.tags;
  if (parsed.data.items !== undefined) {
    list.items = parsed.data.items.map((item, idx) => ({
      album: item.albumId as any,
      rank: idx + 1,
      note: item.note,
    }));
  }

  await list.save();
  const populated = await AlbumList.findById(list._id)
    .populate('owner', 'username displayName role avatarColor')
    .populate('items.album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
    .lean();

  res.json({ list: populated });
});

router.delete('/:slug', requireAuth, async (req, res) => {
  const list = await AlbumList.findOne({ slug: req.params.slug });
  if (!list) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  const isOwner = list.owner.toString() === req.currentUser!._id.toString();
  const isMod = req.currentUser!.role === 'moderator';
  if (!isOwner && !isMod) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  await list.deleteOne();
  res.json({ ok: true });
});

const addItemSchema = z.object({
  albumId: z.string().min(1),
  note: z.string().trim().max(500).default(''),
});

router.post('/:slug/items', requireAuth, async (req, res) => {
  const list = await AlbumList.findOne({ slug: req.params.slug });
  if (!list) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  const isOwner = list.owner.toString() === req.currentUser!._id.toString();
  const isMod = req.currentUser!.role === 'moderator';
  if (!isOwner && !isMod) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const parsed = addItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid item payload' });
    return;
  }

  const alreadyExists = list.items.some(
    (it) => it.album.toString() === parsed.data.albumId
  );
  if (alreadyExists) {
    const populated = await AlbumList.findById(list._id)
      .populate('owner', 'username displayName role avatarColor')
      .populate('items.album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
      .lean();
    res.json({ list: populated, added: false, alreadyExists: true });
    return;
  }

  if (list.items.length >= 50) {
    res.status(400).json({ error: 'List is full (max 50 items)' });
    return;
  }

  list.items.push({
    album: parsed.data.albumId as any,
    rank: list.items.length + 1,
    note: parsed.data.note,
  });
  await list.save();

  const populated = await AlbumList.findById(list._id)
    .populate('owner', 'username displayName role avatarColor')
    .populate('items.album', 'slug title artist releaseYear genres coverArt coverImageUrl stats')
    .lean();

  res.json({ list: populated, added: true, alreadyExists: false });
});

router.post('/:slug/like', requireAuth, async (req, res) => {
  const list = await AlbumList.findOne({ slug: req.params.slug });
  if (!list) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  const uid = req.currentUser!._id;
  const already = list.likes.some((id) => id.toString() === uid.toString());
  if (already) {
    list.likes = list.likes.filter((id) => id.toString() !== uid.toString());
  } else {
    list.likes.push(uid);
  }
  list.likesCount = list.likes.length;
  await list.save();

  res.json({ liked: !already, likesCount: list.likesCount });
});

export default router;
