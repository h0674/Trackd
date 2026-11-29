import { Album, CANONICAL_GENRES, COVER_MOTIFS, type ICoverArt, type ITrackItem } from '../models/Album.js';
import { env } from '../config/env.js';

export type MetadataProvider = 'spotify' | 'itunes';

export interface ExternalAlbumSearchItem {
  provider: MetadataProvider;
  externalId: string;
  title: string;
  artist: string;
  releaseYear: number;
  coverImageUrl: string;
  trackCount: number;
  spotifyId?: string;
  spotifyUrl?: string;
  existingSlug?: string;
  existingAlbumId?: string;
}

export interface NormalizedExternalAlbum {
  provider: MetadataProvider;
  externalId: string;
  compositeExternalId: string;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  runtimeMinutes: number;
  genres: string[];
  secondaryGenres: string[];
  description: string;
  tracklist: ITrackItem[];
  coverArt: ICoverArt;
  coverImageUrl: string;
  spotifyId?: string;
  spotifyUrl?: string;
}

interface SpotifyTokenCache {
  token: string;
  expiresAt: number;
}

let tokenCache: SpotifyTokenCache | null = null;

function getSpotifyCredentials(): { clientId: string; clientSecret: string } {
  return {
    clientId: process.env.SPOTIFY_CLIENT_ID || env.spotifyClientId || '',
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET || env.spotifyClientSecret || '',
  };
}

export function clearSpotifyTokenCache(): void {
  tokenCache = null;
}

export function getMetadataProviderStatus(): {
  activeProvider: MetadataProvider;
  spotifyConfigured: boolean;
} {
  const { clientId, clientSecret } = getSpotifyCredentials();
  const spotifyConfigured = Boolean(clientId && clientSecret);
  return {
    activeProvider: spotifyConfigured ? 'spotify' : 'itunes',
    spotifyConfigured,
  };
}

export function formatMsToDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function parseSpotifyAlbumIdFromInput(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/open\.spotify\.com\/album\/([a-zA-Z0-9]{10,40})/);
  if (urlMatch) return urlMatch[1];
  const uriMatch = trimmed.match(/^spotify:album:([a-zA-Z0-9]{10,40})$/);
  if (uriMatch) return uriMatch[1];
  return null;
}

export function mapToCanonicalGenres(rawGenres: string[]): {
  genres: string[];
  secondaryGenres: string[];
} {
  const matched = new Set<string>();
  const secondary: string[] = [];

  for (const raw of rawGenres) {
    const clean = raw.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();

    const exact = CANONICAL_GENRES.find((g) => g.toLowerCase() === lower);
    if (exact) {
      matched.add(exact);
      continue;
    }

    secondary.push(clean);

    if (lower.includes('jazz') || lower.includes('bossa')) matched.add('Jazz');
    else if (lower.includes('hip-hop') || lower.includes('hip hop') || lower.includes('rap'))
      matched.add('Hip-Hop');
    else if (lower.includes('shoegaze') || lower.includes('dream pop'))
      matched.add('Shoegaze');
    else if (lower.includes('post-punk') || lower.includes('goth') || lower.includes('new wave'))
      matched.add('Post-Punk');
    else if (lower.includes('r&b') || lower.includes('soul') || lower.includes('funk'))
      matched.add('R&B / Neo-Soul');
    else if (lower.includes('ambient') || lower.includes('drone') || lower.includes('new age'))
      matched.add('Ambient');
    else if (lower.includes('art pop') || lower.includes('synthpop') || lower.includes('pop'))
      matched.add('Art Pop');
    else if (lower.includes('prog') || lower.includes('post-rock') || lower.includes('krautrock'))
      matched.add('Progressive Rock');
    else if (lower.includes('folk') || lower.includes('singer/songwriter') || lower.includes('acoustic'))
      matched.add('Folk');
    else if (lower.includes('metal') || lower.includes('doom') || lower.includes('thrash'))
      matched.add('Metal');
    else if (
      lower.includes('electronic') ||
      lower.includes('house') ||
      lower.includes('techno') ||
      lower.includes('idm') ||
      lower.includes('dance') ||
      lower.includes('trip hop')
    )
      matched.add('Electronic');
    else if (lower.includes('indie') || lower.includes('alternative') || lower.includes('rock'))
      matched.add('Indie Rock');
  }

  if (matched.size === 0) {
    matched.add('Indie Rock');
  }

  return {
    genres: [...matched].slice(0, 3),
    secondaryGenres: [...new Set(secondary)].slice(0, 4),
  };
}

const FALLBACK_PALETTES: [string, string, string][] = [
  ['#131826', '#243554', '#E5A93C'],
  ['#1B1418', '#3E1F2D', '#E86F52'],
  ['#101C18', '#1F4236', '#34C77B'],
  ['#161422', '#312A52', '#9D8DF1'],
  ['#121A1F', '#203E4D', '#5AC8FA'],
];

export function buildFallbackCoverArt(title: string, externalId: string): ICoverArt {
  let hash = 0;
  const seed = `${title}:${externalId}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const [primaryColor, secondaryColor, accentColor] =
    FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
  const motif = COVER_MOTIFS[hash % COVER_MOTIFS.length];
  const labelCode = `EXT-${String(hash % 1000).padStart(3, '0')}`;
  return { primaryColor, secondaryColor, accentColor, motif, labelCode };
}

async function getSpotifyAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 15_000) {
    return tokenCache.token;
  }

  const { clientId, clientSecret } = getSpotifyCredentials();
  if (!clientId || !clientSecret) {
    throw new Error('Spotify credentials are not configured');
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }).toString(),
  });

  if (!res.ok) {
    throw new Error(`Spotify token request failed (${res.status})`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  return tokenCache.token;
}

function parseReleaseYear(dateStr?: string): number {
  if (!dateStr) return new Date().getFullYear();
  const year = Number(dateStr.slice(0, 4));
  return Number.isFinite(year) && year >= 1900 ? year : new Date().getFullYear();
}

async function searchSpotify(
  query: string,
  limit: number
): Promise<ExternalAlbumSearchItem[]> {
  const token = await getSpotifyAccessToken();
  const directAlbumId = parseSpotifyAlbumIdFromInput(query);

  if (directAlbumId) {
    const res = await fetch(`https://api.spotify.com/v1/albums/${directAlbumId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Spotify album lookup failed (${res.status})`);
    }
    const alb = (await res.json()) as any;
    return [
      {
        provider: 'spotify',
        externalId: alb.id,
        title: alb.name,
        artist: (alb.artists || []).map((a: any) => a.name).join(', '),
        releaseYear: parseReleaseYear(alb.release_date),
        coverImageUrl: alb.images?.[0]?.url || '',
        trackCount: alb.total_tracks || alb.tracks?.items?.length || 0,
        spotifyId: alb.id,
        spotifyUrl: alb.external_urls?.spotify,
      },
    ];
  }

  const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(
    query
  )}&type=album&limit=${limit}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Spotify search failed (${res.status})`);
  }
  const data = (await res.json()) as any;
  const items = data?.albums?.items ?? [];

  return items.map((alb: any) => ({
    provider: 'spotify' as const,
    externalId: alb.id,
    title: alb.name,
    artist: (alb.artists || []).map((a: any) => a.name).join(', '),
    releaseYear: parseReleaseYear(alb.release_date),
    coverImageUrl: alb.images?.[0]?.url || alb.images?.[1]?.url || '',
    trackCount: alb.total_tracks || 0,
    spotifyId: alb.id,
    spotifyUrl: alb.external_urls?.spotify,
  }));
}

async function getSpotifyAlbum(albumId: string): Promise<NormalizedExternalAlbum> {
  const token = await getSpotifyAccessToken();
  const res = await fetch(`https://api.spotify.com/v1/albums/${albumId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Spotify album fetch failed (${res.status})`);
  }

  const alb = (await res.json()) as any;
  let trackItems: any[] = alb.tracks?.items ?? [];

  if (alb.tracks?.next) {
    try {
      const nextRes = await fetch(alb.tracks.next, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (nextRes.ok) {
        const nextData = (await nextRes.json()) as any;
        trackItems = [...trackItems, ...(nextData.items ?? [])];
      }
    } catch {
      // keep initial page
    }
  }

  let rawGenres: string[] = Array.isArray(alb.genres) ? [...alb.genres] : [];
  const primaryArtistId = alb.artists?.[0]?.id;
  if (rawGenres.length === 0 && primaryArtistId) {
    try {
      const artistRes = await fetch(
        `https://api.spotify.com/v1/artists/${primaryArtistId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (artistRes.ok) {
        const artistData = (await artistRes.json()) as any;
        if (Array.isArray(artistData.genres)) {
          rawGenres = artistData.genres;
        }
      }
    } catch {
      // ignore artist genre fallback error
    }
  }

  const { genres, secondaryGenres } = mapToCanonicalGenres(rawGenres);
  const artist = (alb.artists || []).map((a: any) => a.name).join(', ') || 'Unknown Artist';
  const releaseYear = parseReleaseYear(alb.release_date);

  const totalMs = trackItems.reduce(
    (sum, t) => sum + (Number(t.duration_ms) || 0),
    0
  );
  const runtimeMinutes = Math.max(1, Math.round(totalMs / 60_000));

  const tracklist: ITrackItem[] = trackItems.map((t, idx) => ({
    number: t.track_number || idx + 1,
    title: t.name,
    duration: formatMsToDuration(Number(t.duration_ms) || 0),
    isHighlight: idx < 2,
    previewUrl: t.preview_url || undefined,
  }));

  const label = (alb.label || 'Independent').slice(0, 100);
  const coverImageUrl = alb.images?.[0]?.url || '';
  const compositeExternalId = `spotify:${alb.id}`;

  return {
    provider: 'spotify',
    externalId: alb.id,
    compositeExternalId,
    title: alb.name,
    artist,
    releaseYear,
    label,
    runtimeMinutes,
    genres,
    secondaryGenres,
    description: `${alb.name} by ${artist} (${releaseYear}, ${label}). ${tracklist.length} tracks · ${runtimeMinutes} min.`,
    tracklist,
    coverArt: buildFallbackCoverArt(alb.name, compositeExternalId),
    coverImageUrl,
    spotifyId: alb.id,
    spotifyUrl: alb.external_urls?.spotify,
  };
}

function upgradeItunesArtwork(url?: string): string {
  if (!url) return '';
  return url.replace(/\/\d+x\d+bb\./, '/600x600bb.');
}

async function searchItunes(
  query: string,
  limit: number
): Promise<ExternalAlbumSearchItem[]> {
  const fetchLimit = Math.min(25, Math.max(limit * 2, 12));
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    query
  )}&entity=album&limit=${fetchLimit}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`iTunes metadata search failed (${res.status})`);
  }
  const data = (await res.json()) as { results?: any[] };
  const lowerQuery = query.toLowerCase();
  const wantsMinor =
    lowerQuery.includes('remix') ||
    lowerQuery.includes('b-side') ||
    lowerQuery.includes('single') ||
    lowerQuery.includes('ep') ||
    lowerQuery.includes('karaoke');

  const mapped = (data.results ?? [])
    .filter((r) => r.collectionId && r.collectionName)
    .map((r, idx) => {
      const title = String(r.collectionName);
      const lowerTitle = title.toLowerCase();
      const trackCount = Number(r.trackCount) || 0;

      // Demote singles, EPs, remixes, B-sides, and karaoke releases below studio LPs
      let penalty = 0;
      if (!wantsMinor) {
        if (trackCount > 0 && trackCount < 5) penalty += 20;
        if (
          lowerTitle.includes('b-sides') ||
          lowerTitle.includes('remix') ||
          lowerTitle.includes('karaoke') ||
          lowerTitle.includes(' - single') ||
          lowerTitle.includes(' - ep')
        ) {
          penalty += 30;
        }
      }

      return {
        penalty,
        idx,
        item: {
          provider: 'itunes' as const,
          externalId: String(r.collectionId),
          title,
          artist: r.artistName || 'Unknown Artist',
          releaseYear: parseReleaseYear(r.releaseDate),
          coverImageUrl: upgradeItunesArtwork(r.artworkUrl100),
          trackCount,
        },
      };
    });

  mapped.sort((a, b) => a.penalty - b.penalty || a.idx - b.idx);
  return mapped.slice(0, limit).map((m) => m.item);
}

function cleanCopyrightLabel(copyright?: string): string {
  if (!copyright) return 'Independent';
  const cleaned = copyright
    .replace(/^℗\s*\d{4}\s*/i, '')
    .replace(/^©\s*\d{4}\s*/i, '')
    .replace(/under exclusive license to\s+/i, '')
    .trim();
  return (cleaned || 'Independent').slice(0, 100);
}

async function getItunesAlbum(collectionId: string): Promise<NormalizedExternalAlbum> {
  const url = `https://itunes.apple.com/lookup?id=${encodeURIComponent(
    collectionId
  )}&entity=song`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`iTunes album lookup failed (${res.status})`);
  }

  const data = (await res.json()) as { results?: any[] };
  const results = data.results ?? [];
  const collection =
    results.find((r) => r.wrapperType === 'collection') || results[0];

  if (!collection) {
    throw new Error('Album not found on external metadata provider');
  }

  const tracksRaw = results
    .filter((r) => r.wrapperType === 'track' && r.kind === 'song')
    .sort(
      (a, b) =>
        (a.discNumber || 1) - (b.discNumber || 1) ||
        (a.trackNumber || 0) - (b.trackNumber || 0)
    );

  const totalMs = tracksRaw.reduce(
    (sum, t) => sum + (Number(t.trackTimeMillis) || 0),
    0
  );
  const runtimeMinutes = Math.max(
    1,
    totalMs > 0 ? Math.round(totalMs / 60_000) : Math.max(10, tracksRaw.length * 4)
  );

  const tracklist: ITrackItem[] = tracksRaw.map((t, idx) => ({
    number: idx + 1,
    title: t.trackName,
    duration: formatMsToDuration(Number(t.trackTimeMillis) || 0),
    isHighlight: idx < 2,
    previewUrl: t.previewUrl || undefined,
  }));

  const rawGenres = [collection.primaryGenreName].filter(Boolean);
  const { genres, secondaryGenres } = mapToCanonicalGenres(rawGenres);
  const releaseYear = parseReleaseYear(collection.releaseDate);
  const artist = collection.artistName || 'Unknown Artist';
  const title = collection.collectionName || 'Untitled Album';
  const label = cleanCopyrightLabel(collection.copyright);
  const coverImageUrl = upgradeItunesArtwork(collection.artworkUrl100);
  const compositeExternalId = `itunes:${collectionId}`;

  return {
    provider: 'itunes',
    externalId: String(collectionId),
    compositeExternalId,
    title,
    artist,
    releaseYear,
    label,
    runtimeMinutes,
    genres,
    secondaryGenres,
    description: `${title} by ${artist} (${releaseYear}, ${label}). ${tracklist.length} tracks · ${runtimeMinutes} min.`,
    tracklist,
    coverArt: buildFallbackCoverArt(title, compositeExternalId),
    coverImageUrl,
  };
}

async function attachCatalogMatches(
  items: ExternalAlbumSearchItem[]
): Promise<ExternalAlbumSearchItem[]> {
  if (items.length === 0) return items;

  const compositeIds = items.map((i) => `${i.provider}:${i.externalId}`);
  const existingByExternal = await Album.find(
    { externalId: { $in: compositeIds } },
    { _id: 1, slug: 1, externalId: 1 }
  ).lean();

  const extMap = new Map(
    existingByExternal.map((a) => [a.externalId, { id: a._id.toString(), slug: a.slug }])
  );

  // Also check by normalized title+artist so seeded albums match cleanly
  const titleArtistOr = items.map((i) => ({
    title: new RegExp(`^${i.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    artist: new RegExp(`^${i.artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  }));

  const existingByName =
    titleArtistOr.length > 0
      ? await Album.find({ $or: titleArtistOr }, { _id: 1, slug: 1, title: 1, artist: 1 }).lean()
      : [];

  return items.map((item) => {
    const extMatch = extMap.get(`${item.provider}:${item.externalId}`);
    if (extMatch) {
      return {
        ...item,
        existingAlbumId: extMatch.id,
        existingSlug: extMatch.slug,
      };
    }

    const nameMatch = existingByName.find(
      (a) =>
        a.title.toLowerCase() === item.title.toLowerCase() &&
        a.artist.toLowerCase() === item.artist.toLowerCase()
    );
    if (nameMatch) {
      return {
        ...item,
        existingAlbumId: nameMatch._id.toString(),
        existingSlug: nameMatch.slug,
      };
    }
    return item;
  });
}

export async function searchExternalAlbums(
  query: string,
  limit = 8
): Promise<{
  provider: MetadataProvider;
  spotifyConfigured: boolean;
  items: ExternalAlbumSearchItem[];
}> {
  const { spotifyConfigured } = getMetadataProviderStatus();
  const cleanQuery = query.trim();

  let provider: MetadataProvider = spotifyConfigured ? 'spotify' : 'itunes';
  let rawItems: ExternalAlbumSearchItem[] = [];

  if (spotifyConfigured) {
    try {
      rawItems = await searchSpotify(cleanQuery, limit);
    } catch (err) {
      console.warn('[metadata] Spotify search failed, falling back to iTunes:', err);
      provider = 'itunes';
      rawItems = await searchItunes(cleanQuery, limit);
    }
  } else {
    rawItems = await searchItunes(cleanQuery, limit);
  }

  const items = await attachCatalogMatches(rawItems);
  return { provider, spotifyConfigured, items };
}

export async function fetchExternalAlbumDetails(
  provider: MetadataProvider,
  externalId: string
): Promise<NormalizedExternalAlbum> {
  if (provider === 'spotify') {
    return getSpotifyAlbum(externalId);
  }
  return getItunesAlbum(externalId);
}
