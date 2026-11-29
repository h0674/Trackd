import { Router } from 'express';
import { z } from 'zod';
import { Album } from '../models/Album.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { generateUniqueSlug } from '../utils/slug.js';
import {
  fetchExternalAlbumDetails,
  getMetadataProviderStatus,
  searchExternalAlbums,
} from '../services/musicMetadata.service.js';

const router = Router();

const searchSchema = z.object({
  q: z.string().trim().min(2, 'Search query must be at least 2 characters').max(160),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

const importSchema = z.object({
  provider: z.enum(['spotify', 'itunes']),
  externalId: z.string().trim().min(1).max(120),
});

router.get('/status', (_req, res) => {
  res.json(getMetadataProviderStatus());
});

router.get('/search', async (req, res) => {
  const parsed = searchSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid metadata search query',
    });
    return;
  }

  const result = await searchExternalAlbums(parsed.data.q, parsed.data.limit);
  res.json(result);
});

router.get('/album/:provider/:externalId', async (req, res) => {
  const provider = req.params.provider;
  if (provider !== 'spotify' && provider !== 'itunes') {
    res.status(400).json({ error: 'Provider must be spotify or itunes' });
    return;
  }

  const album = await fetchExternalAlbumDetails(provider, req.params.externalId);
  res.json({ album });
});

router.post('/import', optionalAuth, async (req, res) => {
  const parsed = importSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid import payload' });
    return;
  }

  const { provider, externalId } = parsed.data;
  const compositeId = `${provider}:${externalId}`;

  // 1. Check existing by externalId
  let existing = await Album.findOne({ externalId: compositeId });
  if (existing) {
    res.json({ album: existing, created: false });
    return;
  }

  // 2. Fetch full normalized metadata from Spotify/iTunes
  const details = await fetchExternalAlbumDetails(provider, externalId);

  // 3. Also deduplicate by case-insensitive title + artist
  const titleRx = new RegExp(
    `^${details.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i'
  );
  const artistRx = new RegExp(
    `^${details.artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i'
  );
  existing = await Album.findOne({ title: titleRx, artist: artistRx });

  if (existing) {
    let changed = false;
    if (!existing.coverImageUrl && details.coverImageUrl) {
      existing.coverImageUrl = details.coverImageUrl;
      changed = true;
    }
    if (!existing.spotifyUrl && details.spotifyUrl) {
      existing.spotifyUrl = details.spotifyUrl;
      existing.spotifyId = details.spotifyId;
      changed = true;
    }
    if (!existing.externalId) {
      existing.externalId = details.compositeExternalId;
      changed = true;
    }
    if (details.tracklist.length > existing.tracklist.length) {
      existing.tracklist = details.tracklist;
      existing.runtimeMinutes = details.runtimeMinutes;
      changed = true;
    }
    if (changed) await existing.save();
    res.json({ album: existing, created: false });
    return;
  }

  // 4. Create new live album in catalog
  const slug = await generateUniqueSlug(Album, `${details.title}-${details.artist}`);
  const created = await Album.create({
    slug,
    title: details.title,
    artist: details.artist,
    releaseYear: details.releaseYear,
    label: details.label,
    runtimeMinutes: details.runtimeMinutes,
    genres: details.genres,
    secondaryGenres: details.secondaryGenres,
    description: details.description,
    tracklist: details.tracklist,
    coverArt: details.coverArt,
    coverImageUrl: details.coverImageUrl || undefined,
    spotifyId: details.spotifyId,
    spotifyUrl: details.spotifyUrl,
    externalId: details.compositeExternalId,
    externalSource: details.provider,
    submittedBy: req.currentUser?._id,
  });

  res.status(201).json({ album: created, created: true });
});

router.post('/enrich/:slug', requireAuth, async (req, res) => {
  const album = await Album.findOne({ slug: req.params.slug });
  if (!album) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }

  const searchRes = await searchExternalAlbums(
    `${album.title} ${album.artist}`,
    5
  );
  if (searchRes.items.length === 0) {
    res.status(404).json({
      error: 'No matching album metadata found on external provider',
    });
    return;
  }

  // Prefer exact title match, else first result
  const best =
    searchRes.items.find(
      (i) => i.title.toLowerCase() === album.title.toLowerCase()
    ) || searchRes.items[0];

  const details = await fetchExternalAlbumDetails(best.provider, best.externalId);

  if (details.coverImageUrl) album.coverImageUrl = details.coverImageUrl;
  if (details.tracklist.length > 0) album.tracklist = details.tracklist;
  if (details.runtimeMinutes > 0) album.runtimeMinutes = details.runtimeMinutes;
  if (details.spotifyId) album.spotifyId = details.spotifyId;
  if (details.spotifyUrl) album.spotifyUrl = details.spotifyUrl;
  if (!album.externalId) album.externalId = details.compositeExternalId;

  await album.save();
  res.json({ album, provider: best.provider });
});

export default router;
