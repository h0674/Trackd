import { Router } from 'express';
import { z } from 'zod';
import { Album, CANONICAL_GENRES, COVER_MOTIFS } from '../models/Album.js';
import { AlbumSubmission } from '../models/AlbumSubmission.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const submissionSchema = z.object({
  title: z.string().trim().min(1).max(160),
  artist: z.string().trim().min(1).max(120),
  releaseYear: z.coerce.number().int().min(1920).max(2030),
  label: z.string().trim().min(1).max(100),
  runtimeMinutes: z.coerce.number().int().min(5).max(400),
  genres: z.array(z.string().trim().min(1)).min(1).max(3),
  secondaryGenres: z.array(z.string().trim().min(1)).max(4).default([]),
  description: z.string().trim().min(10).max(2000),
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
    .min(1)
    .max(60),
  coverArt: z
    .object({
      primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#131826'),
      secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#243554'),
      accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#E5A93C'),
      motif: z.enum(COVER_MOTIFS).default('swiss-grid'),
      labelCode: z.string().trim().max(16).optional(),
    })
    .default({
      primaryColor: '#131826',
      secondaryColor: '#243554',
      accentColor: '#E5A93C',
      motif: 'swiss-grid',
    }),
  coverImageUrl: z.string().url().optional(),
  spotifyId: z.string().trim().max(80).optional(),
  spotifyUrl: z.string().url().optional(),
  externalId: z.string().trim().max(120).optional(),
  externalSource: z.enum(['spotify', 'itunes', 'community']).optional(),
  submissionNotes: z.string().trim().max(600).default(''),
});

router.get('/meta', (_req, res) => {
  res.json({
    genres: CANONICAL_GENRES,
    motifs: COVER_MOTIFS,
  });
});

router.post('/', requireAuth, async (req, res) => {
  const parsed = submissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid album submission',
    });
    return;
  }

  const titleRx = new RegExp(
    `^${parsed.data.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i'
  );
  const artistRx = new RegExp(
    `^${parsed.data.artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i'
  );

  const [inCatalog, inQueue] = await Promise.all([
    Album.findOne({ title: titleRx, artist: artistRx }, { _id: 1, slug: 1 }).lean(),
    AlbumSubmission.findOne(
      { title: titleRx, artist: artistRx, status: 'pending' },
      { _id: 1 }
    ).lean(),
  ]);

  if (inCatalog) {
    res.status(409).json({
      error: 'This album already exists in the Trackd catalog',
      existingSlug: inCatalog.slug,
    });
    return;
  }
  if (inQueue) {
    res.status(409).json({
      error: 'A pending submission for this album is already awaiting moderator review',
    });
    return;
  }

  const submission = await AlbumSubmission.create({
    ...parsed.data,
    submittedBy: req.currentUser!._id,
    status: 'pending',
  });

  res.status(201).json({ submission });
});

router.get('/mine', requireAuth, async (req, res) => {
  const items = await AlbumSubmission.find({ submittedBy: req.currentUser!._id })
    .sort({ createdAt: -1 })
    .populate('reviewedBy', 'username displayName')
    .populate('createdAlbumId', 'slug title artist')
    .lean();

  res.json({ items });
});

export default router;
