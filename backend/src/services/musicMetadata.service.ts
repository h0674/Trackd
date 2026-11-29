import { Album, CANONICAL_GENRES, COVER_MOTIFS, type ICoverArt, type ITrackItem } from '../models/Album.js';
import { env } from '../config/env.js';

export type MetadataProvider = 'spotify' | 'itunes' | 'deezer';
export type SearchType = 'all' | 'artist';

export interface ExternalAlbumSearchItem {
  provider: MetadataProvider;
  resultType: 'album' | 'song';
  externalId: string;
  title: string;
  artist: string;
  releaseYear: number;
  coverImageUrl: string;
  trackCount: number;
  duration?: string;
  spotifyId?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  deezerUrl?: string;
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
  appleMusicUrl?: string;
  releaseType?: 'album' | 'song';
}

export interface GlobalChartSong {
  rank: number;
  trackId: string;
  collectionId?: string;
  title: string;
  artist: string;
  releaseDate: string;
  releaseYear: number;
  genres: string[];
  coverImageUrl: string;
  appleMusicUrl: string;
  existingSlug?: string;
  existingAlbumId?: string;
  userScore?: number | null;
  avgStars?: number | null;
  totalRatings?: number;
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

    if (
      lower.includes('bollywood') ||
      lower.includes('hindi') ||
      lower.includes('indian') ||
      lower.includes('punjabi') ||
      lower.includes('tamil') ||
      lower.includes('telugu') ||
      lower.includes('kannada') ||
      lower.includes('malayalam') ||
      lower.includes('marathi') ||
      lower.includes('bengali') ||
      lower.includes('tollywood') ||
      lower.includes('kollywood') ||
      lower.includes('sandalwood') ||
      lower.includes('regional indian') ||
      lower.includes('desi') ||
      lower.includes('bhangra') ||
      lower.includes('sufi')
    )
      matched.add('Bollywood');
    else if (
      lower.includes('soundtrack') ||
      lower.includes('film') ||
      lower.includes('score') ||
      lower.includes('ost') ||
      lower.includes('anime')
    )
      matched.add('Soundtrack');
    else if (lower.includes('jazz') || lower.includes('bossa')) matched.add('Jazz');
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
  limit: number,
  searchType: SearchType = 'all'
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
        resultType: 'album',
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

  const spotifyQuery = searchType === 'artist' ? `artist:${query}` : query;
  const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(
    spotifyQuery
  )}&type=album,track&limit=${limit}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Spotify search failed (${res.status})`);
  }
  const data = (await res.json()) as any;
  const lowerQuery = query.toLowerCase();
  const wantsMinor =
    lowerQuery.includes('remix') ||
    lowerQuery.includes('b-side') ||
    lowerQuery.includes('single') ||
    lowerQuery.includes('ep') ||
    lowerQuery.includes('karaoke');

  const seenSongs = new Set<string>();
  const songEntries: { item: ExternalAlbumSearchItem; score: number; order: number }[] = [];
  (data?.tracks?.items ?? []).forEach((tr: any, idx: number) => {
    if (!tr?.name) return;
    const title = String(tr.name);
    const artist = (tr.artists || []).map((a: any) => a.name).join(', ') || 'Unknown Artist';
    const normKey = `${normalizeTitleForMatch(title)}::${artist.toLowerCase()}`;
    if (seenSongs.has(normKey)) return;
    seenSongs.add(normKey);

    const item: ExternalAlbumSearchItem = {
      provider: 'spotify',
      resultType: 'song',
      externalId: tr.album?.id || tr.id,
      title,
      artist,
      releaseYear: parseReleaseYear(tr.album?.release_date),
      coverImageUrl: tr.album?.images?.[0]?.url || tr.album?.images?.[1]?.url || '',
      trackCount: 1,
      duration: formatMsToDuration(Number(tr.duration_ms) || 0),
      spotifyId: tr.album?.id,
      spotifyUrl: tr.external_urls?.spotify,
    };
    const popBonus = Math.round((Number(tr.popularity) || 0) * 0.25);
    songEntries.push({
      item,
      score: scoreSearchCandidate(item, query, idx, wantsMinor, searchType) + popBonus,
      order: idx,
    });
  });

  const seenAlbums = new Set<string>();
  const albumEntries: { item: ExternalAlbumSearchItem; score: number; order: number }[] = [];
  (data?.albums?.items ?? []).forEach((alb: any, idx: number) => {
    if (!alb?.id || !alb?.name) return;
    const title = String(alb.name);
    const artist = (alb.artists || []).map((a: any) => a.name).join(', ') || 'Unknown Artist';
    const trackCount = Number(alb.total_tracks) || 0;
    const normKey = `${normalizeTitleForMatch(title)}::${artist.toLowerCase()}`;
    const isSingleWrapper = trackCount <= 2 || /-\s*(single|ep)\s*$/i.test(title.trim());
    if (isSingleWrapper && seenSongs.has(normKey)) return;
    if (seenAlbums.has(normKey)) return;
    seenAlbums.add(normKey);

    const item: ExternalAlbumSearchItem = {
      provider: 'spotify',
      resultType: 'album',
      externalId: alb.id,
      title,
      artist,
      releaseYear: parseReleaseYear(alb.release_date),
      coverImageUrl: alb.images?.[0]?.url || alb.images?.[1]?.url || '',
      trackCount,
      spotifyId: alb.id,
      spotifyUrl: alb.external_urls?.spotify,
    };
    albumEntries.push({
      item,
      score: scoreSearchCandidate(item, query, idx, wantsMinor, searchType),
      order: idx,
    });
  });

  const merged = [...songEntries, ...albumEntries];
  const filtered =
    searchType === 'artist'
      ? filterArtistSearchMatches(merged, query)
      : merged;

  return filtered
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((entry) => entry.item);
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

function normalizeTitleForMatch(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/\s*-\s*(single|ep)\s*$/i, '')
    .replace(/\s*\([^)]*(remaster|deluxe|anniversary|live|version|edition)[^)]*\)\s*/gi, ' ')
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCoverGroupKey(item: ExternalAlbumSearchItem): string {
  const raw = (item.coverImageUrl || '').toLowerCase().trim();
  if (!raw) return '';
  // Normalize iTunes/Deezer artwork URL size suffix so same album artwork matches reliably
  return raw.replace(/\/\d+x\d+bb\.\w+$/i, '').replace(/\?.*$/, '');
}

export function spreadSameAlbumAndArtist(
  items: ExternalAlbumSearchItem[],
  minGap = 3
): ExternalAlbumSearchItem[] {
  // First deduplicate exact / near-identical title+artist entries
  const seenTitleArtist = new Set<string>();
  const remaining: ExternalAlbumSearchItem[] = [];
  for (const item of items) {
    const key = `${normalizeTitleForMatch(item.title)}::${item.artist.toLowerCase().trim()}`;
    if (seenTitleArtist.has(key)) continue;
    seenTitleArtist.add(key);
    remaining.push(item);
  }

  const ordered: ExternalAlbumSearchItem[] = [];
  const lastCoverPos = new Map<string, number>();
  const lastArtistPos = new Map<string, number>();

  while (remaining.length > 0) {
    const idxNow = ordered.length;
    let chosenIdx = -1;

    // 1. Prefer an item whose cover AND artist have not appeared within the last `minGap` cards
    for (let i = 0; i < remaining.length; i += 1) {
      const cand = remaining[i];
      const coverKey = getCoverGroupKey(cand);
      const artistKey = cand.artist.toLowerCase().trim();
      const coverGapOk = !coverKey || idxNow - (lastCoverPos.get(coverKey) ?? -999) > minGap;
      const artistGapOk = !artistKey || idxNow - (lastArtistPos.get(artistKey) ?? -999) > minGap;
      if (coverGapOk && artistGapOk) {
        chosenIdx = i;
        break;
      }
    }

    // 2. Next fallback: cover has not appeared within the last `minGap` cards
    if (chosenIdx === -1) {
      for (let i = 0; i < remaining.length; i += 1) {
        const coverKey = getCoverGroupKey(remaining[i]);
        if (!coverKey || idxNow - (lastCoverPos.get(coverKey) ?? -999) > minGap) {
          chosenIdx = i;
          break;
        }
      }
    }

    // 3. Final fallback: pick the candidate whose cover appeared furthest back
    if (chosenIdx === -1) {
      let oldestPos = Infinity;
      for (let i = 0; i < remaining.length; i += 1) {
        const coverKey = getCoverGroupKey(remaining[i]);
        const pos = coverKey ? (lastCoverPos.get(coverKey) ?? -999) : -999;
        if (pos < oldestPos) {
          oldestPos = pos;
          chosenIdx = i;
        }
      }
    }

    const picked = remaining.splice(Math.max(0, chosenIdx), 1)[0];
    const pickedCover = getCoverGroupKey(picked);
    const pickedArtist = picked.artist.toLowerCase().trim();
    if (pickedCover) lastCoverPos.set(pickedCover, idxNow);
    if (pickedArtist) lastArtistPos.set(pickedArtist, idxNow);
    ordered.push(picked);
  }

  return ordered;
}

function filterArtistSearchMatches<
  T extends { item: ExternalAlbumSearchItem; score: number; order: number }
>(entries: T[], rawQuery: string): T[] {
  const qLower = rawQuery.toLowerCase().trim();
  const queryWords = qLower.split(/\s+/).filter((w) => w.length >= 2);

  const matching = entries.filter(({ item }) => {
    const artistLower = item.artist.toLowerCase().trim();
    if (artistLower.includes(qLower)) return true;
    return queryWords.length > 0 && queryWords.every((w) => artistLower.includes(w));
  });

  return matching.length > 0 ? matching : entries;
}

function scoreSearchCandidate(
  item: ExternalAlbumSearchItem,
  rawQuery: string,
  providerOrderIdx: number,
  wantsMinor: boolean,
  searchType: SearchType = 'all'
): number {
  const qNorm = normalizeTitleForMatch(rawQuery);
  const titleNorm = normalizeTitleForMatch(item.title);
  const rawLowerTitle = item.title.toLowerCase().trim();
  const rawLowerQuery = rawQuery.toLowerCase().trim();
  const artistLower = item.artist.toLowerCase().trim();
  const primaryArtistLower = extractPrimaryArtist(item.artist).toLowerCase();
  const combined = `${titleNorm} ${artistLower}`;
  const queryWords = qNorm.split(/\s+/).filter((w) => w.length >= 2);
  const rawQueryWords = rawLowerQuery.split(/\s+/).filter((w) => w.length >= 2);

  let score = Math.max(0, 40 - providerOrderIdx * 2);

  if (searchType === 'artist') {
    if (artistLower === rawLowerQuery) {
      score += 160;
    } else if (artistLower.startsWith(rawLowerQuery)) {
      score += 120;
    } else if (
      rawQueryWords.length > 0 &&
      rawQueryWords.every((w) => artistLower.includes(w))
    ) {
      score += 90;
    } else if (artistLower.includes(rawLowerQuery)) {
      score += 60;
    } else {
      score -= 150;
    }

    if (item.resultType === 'album') {
      const tc = item.trackCount || 0;
      if (!wantsMinor && tc > 0 && tc < 5) {
        score -= 25;
      }
      if (
        !wantsMinor &&
        (rawLowerTitle.includes('b-sides') ||
          rawLowerTitle.includes('remix') ||
          rawLowerTitle.includes('karaoke') ||
          rawLowerTitle.includes('tribute') ||
          rawLowerTitle.includes(' - single') ||
          rawLowerTitle.includes(' - ep'))
      ) {
        score -= 35;
      }
      if (tc >= 5) {
        score += 15;
      }
    }

    return score;
  }

  if (rawLowerTitle === rawLowerQuery) {
    score += 135;
  } else if (titleNorm === qNorm) {
    score += 120;
  } else if (`${titleNorm} ${artistLower}` === qNorm || `${artistLower} ${titleNorm}` === qNorm) {
    score += 115;
  } else if (titleNorm.startsWith(qNorm)) {
    score += 60;
  } else if (titleNorm.includes(qNorm)) {
    score += 40;
  }

  if (artistLower === rawLowerQuery || primaryArtistLower === rawLowerQuery) {
    score += 130;
  } else if (
    artistLower.startsWith(rawLowerQuery) ||
    primaryArtistLower.startsWith(rawLowerQuery)
  ) {
    score += 85;
  }

  if (queryWords.length > 0 && queryWords.every((w) => combined.includes(w))) {
    score += 45;
  }

  // Boost clean original studio songs over obscure covers/parodies with extra parenthetical subtitles
  if (rawLowerTitle !== rawLowerQuery && rawLowerTitle.length > rawLowerQuery.length + 12) {
    score -= 28;
  }

  if (item.resultType === 'song') {
    if (titleNorm === qNorm) {
      score += 22;
    }
  } else {
    const tc = item.trackCount || 0;
    if (!wantsMinor && tc > 0 && tc < 5) {
      score -= 25;
    }
    if (
      !wantsMinor &&
      (rawLowerTitle.includes('b-sides') ||
        rawLowerTitle.includes('remix') ||
        rawLowerTitle.includes('karaoke') ||
        rawLowerTitle.includes('tribute') ||
        rawLowerTitle.includes(' - single') ||
        rawLowerTitle.includes(' - ep'))
    ) {
      score -= 35;
    }
    if (
      tc >= 5 &&
      (titleNorm === qNorm ||
        artistLower === rawLowerQuery ||
        primaryArtistLower === rawLowerQuery)
    ) {
      score += 18;
    }
  }

  return score;
}

async function searchItunes(
  query: string,
  limit: number,
  country = 'US',
  searchType: SearchType = 'all'
): Promise<ExternalAlbumSearchItem[]> {
  const fetchLimit = Math.min(25, Math.max(limit * 2, 12));
  const artistLimit = Math.min(10, Math.max(6, limit));
  const artistParam = searchType === 'artist' ? '&attribute=artistTerm' : '';
  const albumUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(
    query
  )}&country=${encodeURIComponent(country)}&entity=album${artistParam}&limit=${fetchLimit}`;
  const songUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(
    query
  )}&country=${encodeURIComponent(country)}&entity=song${artistParam}&limit=${fetchLimit}`;

  const artistAlbumPromise =
    searchType === 'all'
      ? fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(
            query
          )}&country=${encodeURIComponent(country)}&entity=album&attribute=artistTerm&limit=${artistLimit}`,
          { signal: AbortSignal.timeout(8000) }
        )
      : Promise.resolve(null);
  const artistSongPromise =
    searchType === 'all'
      ? fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(
            query
          )}&country=${encodeURIComponent(country)}&entity=song&attribute=artistTerm&limit=${artistLimit}`,
          { signal: AbortSignal.timeout(8000) }
        )
      : Promise.resolve(null);

  const [albumSettled, songSettled, artistAlbumSettled, artistSongSettled] =
    await Promise.allSettled([
      fetch(albumUrl, { signal: AbortSignal.timeout(8000) }),
      fetch(songUrl, { signal: AbortSignal.timeout(8000) }),
      artistAlbumPromise,
      artistSongPromise,
    ]);

  let albumResults: any[] = [];
  if (albumSettled.status === 'fulfilled' && albumSettled.value.ok) {
    const data = (await albumSettled.value.json()) as { results?: any[] };
    albumResults = data.results ?? [];
  } else if (songSettled.status !== 'fulfilled' || !songSettled.value.ok) {
    const status =
      albumSettled.status === 'fulfilled' ? albumSettled.value.status : 502;
    throw new Error(`Music search failed (${status})`);
  }

  let songResults: any[] = [];
  if (songSettled.status === 'fulfilled' && songSettled.value.ok) {
    const data = (await songSettled.value.json()) as { results?: any[] };
    songResults = data.results ?? [];
  }

  if (
    artistAlbumSettled.status === 'fulfilled' &&
    artistAlbumSettled.value &&
    artistAlbumSettled.value.ok
  ) {
    const data = (await artistAlbumSettled.value.json()) as { results?: any[] };
    albumResults = [...albumResults, ...(data.results ?? [])];
  }

  if (
    artistSongSettled.status === 'fulfilled' &&
    artistSongSettled.value &&
    artistSongSettled.value.ok
  ) {
    const data = (await artistSongSettled.value.json()) as { results?: any[] };
    songResults = [...songResults, ...(data.results ?? [])];
  }

  const lowerQuery = query.toLowerCase();
  const wantsMinor =
    lowerQuery.includes('remix') ||
    lowerQuery.includes('b-side') ||
    lowerQuery.includes('single') ||
    lowerQuery.includes('ep') ||
    lowerQuery.includes('karaoke');

  const seenSongs = new Set<string>();
  const songEntries: { item: ExternalAlbumSearchItem; score: number; order: number }[] = [];

  songResults.forEach((r, idx) => {
    if (!r.trackId || !r.trackName) return;
    const title = String(r.trackName);
    const artist = String(r.artistName || 'Unknown Artist');
    const normKey = `${normalizeTitleForMatch(title)}::${artist.toLowerCase()}`;
    if (seenSongs.has(normKey)) return;
    seenSongs.add(normKey);

    const item: ExternalAlbumSearchItem = {
      provider: 'itunes',
      resultType: 'song',
      externalId: String(r.trackId),
      title,
      artist,
      releaseYear: parseReleaseYear(r.releaseDate),
      coverImageUrl: upgradeItunesArtwork(r.artworkUrl100),
      trackCount: 1,
      duration: formatMsToDuration(Number(r.trackTimeMillis) || 0),
      appleMusicUrl: r.trackViewUrl || r.collectionViewUrl || undefined,
    };

    songEntries.push({
      item,
      score: scoreSearchCandidate(item, query, idx, wantsMinor, searchType),
      order: idx,
    });
  });

  const seenAlbums = new Set<string>();
  const albumEntries: { item: ExternalAlbumSearchItem; score: number; order: number }[] = [];

  albumResults.forEach((r, idx) => {
    if (r.wrapperType === 'track' || !r.collectionId || !r.collectionName) return;
    const title = String(r.collectionName);
    const artist = String(r.artistName || 'Unknown Artist');
    const trackCount = Number(r.trackCount) || 0;
    const normKey = `${normalizeTitleForMatch(title)}::${artist.toLowerCase()}`;

    // Skip Single/1-2 track album wrapper duplicates when the actual Song entry already exists
    const isSingleWrapper =
      trackCount <= 2 ||
      /-\s*(single|ep)\s*$/i.test(title.trim());
    if (isSingleWrapper && seenSongs.has(normKey)) return;
    if (seenAlbums.has(normKey)) return;
    seenAlbums.add(normKey);

    const item: ExternalAlbumSearchItem = {
      provider: 'itunes',
      resultType: 'album',
      externalId: String(r.collectionId),
      title,
      artist,
      releaseYear: parseReleaseYear(r.releaseDate),
      coverImageUrl: upgradeItunesArtwork(r.artworkUrl100),
      trackCount,
      appleMusicUrl: r.collectionViewUrl || undefined,
    };

    albumEntries.push({
      item,
      score: scoreSearchCandidate(item, query, idx, wantsMinor, searchType),
      order: idx,
    });
  });

  const merged = [...songEntries, ...albumEntries];
  const filtered =
    searchType === 'artist'
      ? filterArtistSearchMatches(merged, query)
      : merged;

  const ranked = filtered.sort(
    (a, b) => b.score - a.score || a.order - b.order
  );

  return ranked.slice(0, limit).map((entry) => entry.item);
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
    appleMusicUrl: collection.collectionViewUrl || undefined,
    releaseType: 'album',
  };
}

async function attachCatalogMatches(
  items: ExternalAlbumSearchItem[]
): Promise<ExternalAlbumSearchItem[]> {
  if (items.length === 0) return items;

  const compositeIds = items.map((i) =>
    i.resultType === 'song' && i.provider === 'itunes'
      ? `itunes-song:${i.externalId}`
      : `${i.provider}:${i.externalId}`
  );
  const existingByExternal = await Album.find(
    { externalId: { $in: compositeIds } },
    { _id: 1, slug: 1, externalId: 1 }
  ).lean();

  const extMap = new Map(
    existingByExternal.map((a) => [a.externalId, { id: a._id.toString(), slug: a.slug }])
  );

  const titleArtistOr = items.map((i) => ({
    title: new RegExp(`^${i.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    artist: new RegExp(`^${i.artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  }));

  const existingByName =
    titleArtistOr.length > 0
      ? await Album.find({ $or: titleArtistOr }, { _id: 1, slug: 1, title: 1, artist: 1 }).lean()
      : [];

  return items.map((item) => {
    const extKey =
      item.resultType === 'song' && item.provider === 'itunes'
        ? `itunes-song:${item.externalId}`
        : `${item.provider}:${item.externalId}`;
    const extMatch = extMap.get(extKey);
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
  limit = 8,
  searchType: SearchType = 'all'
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
      rawItems = await searchSpotify(cleanQuery, limit, searchType);
    } catch (err) {
      console.warn('[metadata] Spotify search failed, falling back to iTunes:', err);
      provider = 'itunes';
      rawItems = await searchItunes(cleanQuery, limit, 'US', searchType);
    }
  } else {
    rawItems = await searchItunes(cleanQuery, limit, 'US', searchType);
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

interface GlobalFeedCache {
  fetchedAt: number;
  updatedAt: string;
  rawSongs: Omit<
    GlobalChartSong,
    'existingSlug' | 'existingAlbumId' | 'userScore' | 'avgStars' | 'totalRatings'
  >[];
}

const top50CacheByRegion = new Map<'us' | 'in', GlobalFeedCache>();

export function clearGlobalTop50Cache(): void {
  top50CacheByRegion.clear();
}

function parseCollectionIdFromAppleUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const m = url.match(/\/album\/[^/]+\/(\d+)/);
  return m?.[1];
}

export async function fetchTop50Songs(
  region: 'us' | 'in' = 'us',
  forceRefresh = false
): Promise<{
  items: GlobalChartSong[];
  updatedAt: string;
  source: string;
}> {
  const now = Date.now();
  if (forceRefresh) {
    top50CacheByRegion.delete(region);
  }
  const cached = top50CacheByRegion.get(region);

  if (!cached || now - cached.fetchedAt > 10 * 60 * 1000) {
    let rawSongs: GlobalFeedCache['rawSongs'] = [];
    let updatedAt = new Date().toISOString();

    try {
      const res = await fetch(
        `https://rss.applemarketingtools.com/api/v2/${region}/music/most-played/50/songs.json`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          feed?: { updated?: string; results?: any[] };
        };
        updatedAt = data.feed?.updated || updatedAt;
        rawSongs = (data.feed?.results ?? []).slice(0, 50).map((r, idx) => {
          const rawGenreNames = (r.genres ?? [])
            .map((g: any) => String(g?.name || ''))
            .filter((name: string) => name && name.toLowerCase() !== 'music');
          const { genres } = mapToCanonicalGenres(rawGenreNames);
          const appleMusicUrl = String(r.url || '');
          return {
            rank: idx + 1,
            trackId: String(r.id),
            collectionId: parseCollectionIdFromAppleUrl(appleMusicUrl),
            title: String(r.name || 'Untitled Song'),
            artist: String(r.artistName || 'Unknown Artist'),
            releaseDate: String(r.releaseDate || ''),
            releaseYear: parseReleaseYear(r.releaseDate),
            genres: rawGenreNames.length > 0 ? rawGenreNames.slice(0, 2) : genres,
            coverImageUrl: upgradeItunesArtwork(r.artworkUrl100),
            appleMusicUrl,
          };
        });
      }
    } catch (err) {
      console.warn(`[charts] Apple RSS Top 50 (${region}) failed, trying iTunes RSS fallback:`, err);
    }

    if (rawSongs.length === 0) {
      const res2 = await fetch(`https://itunes.apple.com/${region}/rss/topsongs/limit=50/json`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res2.ok) {
        throw new Error(`Top 50 (${region.toUpperCase()}) chart fetch failed (${res2.status})`);
      }
      const data2 = (await res2.json()) as { feed?: { updated?: { label?: string }; entry?: any[] } };
      updatedAt = data2.feed?.updated?.label || updatedAt;
      rawSongs = (data2.feed?.entry ?? []).slice(0, 50).map((e, idx) => {
        const trackId = String(e.id?.attributes?.['im:id'] || idx + 1);
        const rawGenre = String(e.category?.attributes?.label || '');
        const { genres } = mapToCanonicalGenres(rawGenre ? [rawGenre] : []);
        const imgs = Array.isArray(e['im:image']) ? e['im:image'] : [];
        const largestImg = imgs[imgs.length - 1]?.label || '';
        const relDate = String(e['im:releaseDate']?.label || '');
        const link =
          Array.isArray(e.link)
            ? e.link.find((l: any) => l?.attributes?.rel === 'alternate')?.attributes?.href ||
              e.link[0]?.attributes?.href ||
              ''
            : e.link?.attributes?.href || '';
        return {
          rank: idx + 1,
          trackId,
          collectionId: parseCollectionIdFromAppleUrl(link),
          title: String(e['im:name']?.label || e.title?.label || 'Untitled Song'),
          artist: String(e['im:artist']?.label || 'Unknown Artist'),
          releaseDate: relDate.slice(0, 10),
          releaseYear: parseReleaseYear(relDate),
          genres: rawGenre ? [rawGenre] : genres,
          coverImageUrl: upgradeItunesArtwork(largestImg),
          appleMusicUrl: link,
        };
      });
    }

    top50CacheByRegion.set(region, { fetchedAt: now, updatedAt, rawSongs });
  }

  const activeCache = top50CacheByRegion.get(region)!;
  const raw = activeCache.rawSongs;
  const songExtIds = raw.map((s) => `itunes-song:${s.trackId}`);
  const existingDocs =
    songExtIds.length > 0
      ? await Album.find(
          {
            $or: [
              { externalId: { $in: songExtIds } },
              ...raw.slice(0, 50).map((s) => ({
                title: new RegExp(`^${s.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
                artist: new RegExp(`^${s.artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
              })),
            ],
          },
          { _id: 1, slug: 1, externalId: 1, title: 1, artist: 1, stats: 1 }
        ).lean()
      : [];

  const extMap = new Map(existingDocs.map((d) => [d.externalId, d]));

  const items: GlobalChartSong[] = raw.map((song) => {
    const match =
      extMap.get(`itunes-song:${song.trackId}`) ||
      existingDocs.find(
        (d) =>
          d.title.toLowerCase() === song.title.toLowerCase() &&
          d.artist.toLowerCase() === song.artist.toLowerCase()
      );
    return {
      ...song,
      existingAlbumId: match?._id.toString(),
      existingSlug: match?.slug,
      userScore: match?.stats?.userScore ?? match?.stats?.audienceScore ?? null,
      avgStars: match?.stats?.overallAvgStars ?? null,
      totalRatings: match?.stats?.totalRatings ?? 0,
    };
  });

  return {
    items,
    updatedAt: activeCache.updatedAt,
    source: region === 'in' ? 'India Top 50 Songs' : 'Global Top 50 Songs',
  };
}

export async function fetchGlobalTop50Songs(forceRefresh = false) {
  return fetchTop50Songs('us', forceRefresh);
}

export async function fetchIndiaTop50Songs(forceRefresh = false) {
  return fetchTop50Songs('in', forceRefresh);
}

export async function fetchItunesSongDetails(
  trackId: string,
  fallback?: {
    title?: string;
    artist?: string;
    coverImageUrl?: string;
    appleMusicUrl?: string;
    genres?: string[];
    releaseYear?: number;
    duration?: string;
  }
): Promise<NormalizedExternalAlbum> {
  let track: any = null;
  const isDeezer = String(trackId).startsWith('deezer:');

  if (!isDeezer) {
    try {
      const res = await fetch(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(trackId)}`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: any[] };
        track =
          (data.results ?? []).find(
            (r) => r.wrapperType === 'track' || r.kind === 'song'
          ) || data.results?.[0];
      }
    } catch {
      // fall back to payload below if lookup fails
    }
  } else if (fallback?.title && fallback?.artist) {
    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(
          `${fallback.title} ${fallback.artist}`
        )}&entity=song&limit=1`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: any[] };
        track = data.results?.[0] ?? null;
      }
    } catch {
      // keep Deezer payload
    }
  }

  const title = String(track?.trackName || fallback?.title || '').trim();
  const artist = String(track?.artistName || fallback?.artist || '').trim();
  if (!title || !artist) {
    throw new Error('Song metadata not found');
  }

  const rawGenres = [
    ...(track?.primaryGenreName ? [String(track.primaryGenreName)] : []),
    ...(fallback?.genres ?? []),
  ];
  const { genres, secondaryGenres } = mapToCanonicalGenres(rawGenres);
  const releaseYear = track?.releaseDate
    ? parseReleaseYear(track.releaseDate)
    : fallback?.releaseYear || new Date().getFullYear();
  const durationMs = Number(track?.trackTimeMillis) || 210_000;
  const duration = track?.trackTimeMillis
    ? formatMsToDuration(durationMs)
    : fallback?.duration || '3:30';
  const runtimeMinutes = Math.max(1, Math.round(durationMs / 60_000));
  const coverImageUrl =
    fallback?.coverImageUrl || upgradeItunesArtwork(track?.artworkUrl100) || '';
  const appleMusicUrl =
    track?.trackViewUrl || track?.collectionViewUrl || fallback?.appleMusicUrl || '';
  const albumLabel = String(track?.collectionName || 'Single').slice(0, 100);
  const compositeExternalId = isDeezer ? String(trackId) : `itunes-song:${trackId}`;

  return {
    provider: 'itunes',
    externalId: String(trackId),
    compositeExternalId,
    title,
    artist,
    releaseYear,
    label: albumLabel,
    runtimeMinutes,
    genres,
    secondaryGenres,
    description: `${title} by ${artist} (${releaseYear}${track?.collectionName ? ` · From ${track.collectionName}` : ''}).`,
    tracklist: [
      {
        number: 1,
        title,
        duration,
        isHighlight: true,
        previewUrl: track?.previewUrl || undefined,
      },
    ],
    coverArt: buildFallbackCoverArt(title, compositeExternalId),
    coverImageUrl,
    appleMusicUrl: appleMusicUrl || undefined,
    releaseType: 'song',
  };
}

interface GenreRecCacheEntry {
  fetchedAt: number;
  playlistCursor: number;
  items: ExternalAlbumSearchItem[];
}

const genreRecCache = new Map<string, GenreRecCacheEntry>();

const APPLE_GENRE_RSS: Record<string, { id?: number; feed: 'topalbums' | 'topsongs' }> = {
  overall: { feed: 'topalbums' },
  pop: { id: 14, feed: 'topalbums' },
  'art pop': { id: 14, feed: 'topalbums' },
  'hip-hop': { id: 18, feed: 'topalbums' },
  electronic: { id: 7, feed: 'topalbums' },
  jazz: { id: 11, feed: 'topalbums' },
  'r&b / neo-soul': { id: 15, feed: 'topalbums' },
  rock: { id: 21, feed: 'topalbums' },
  alternative: { id: 20, feed: 'topalbums' },
};

const DEEZER_PLAYLIST_GENRES = new Set([
  'shoegaze',
  'indie rock',
  'rap',
  'bollywood',
  'post-punk',
  'ambient',
  'progressive rock',
  'folk',
  'metal',
]);

async function fetchAppleGenreRssPool(
  genreKey: string,
  country = 'US'
): Promise<ExternalAlbumSearchItem[]> {
  const cfg = APPLE_GENRE_RSS[genreKey] || { feed: 'topalbums' as const };
  const genreSegment = cfg.id ? `genre=${cfg.id}/` : '';
  const url = `https://itunes.apple.com/${country.toLowerCase()}/rss/${cfg.feed}/limit=50/${genreSegment}json`;

  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) {
    throw new Error(`Apple genre RSS failed (${res.status})`);
  }
  const data = (await res.json()) as { feed?: { entry?: any[] } };
  const entries = data.feed?.entry ?? [];
  const isSong = cfg.feed === 'topsongs';

  const pool = entries
    .map<ExternalAlbumSearchItem | null>((e, idx) => {
      const id = String(e.id?.attributes?.['im:id'] || '');
      if (!id) return null;
      const imgs = Array.isArray(e['im:image']) ? e['im:image'] : [];
      const largestImg = imgs[imgs.length - 1]?.label || '';
      const relDate = String(e['im:releaseDate']?.label || '');
      const link = Array.isArray(e.link)
        ? e.link.find((l: any) => l?.attributes?.rel === 'alternate')?.attributes?.href ||
          e.link[0]?.attributes?.href ||
          ''
        : e.link?.attributes?.href || '';

      return {
        provider: 'itunes',
        resultType: isSong ? 'song' : 'album',
        externalId: id,
        title: String(e['im:name']?.label || e.title?.label || 'Untitled'),
        artist: String(e['im:artist']?.label || 'Unknown Artist'),
        releaseYear: parseReleaseYear(relDate) || 2020 - (idx % 10),
        coverImageUrl: upgradeItunesArtwork(largestImg),
        trackCount: isSong ? 1 : Number(e['im:itemCount']?.label) || 10,
        appleMusicUrl: link || undefined,
      };
    })
    .filter((x): x is ExternalAlbumSearchItem => Boolean(x));

  return spreadSameAlbumAndArtist(pool, 3);
}

async function fetchDeezerPlaylistPool(
  query: string,
  playlistCursor = 0
): Promise<ExternalAlbumSearchItem[]> {
  const plRes = await fetch(
    `https://api.deezer.com/search/playlist?q=${encodeURIComponent(query)}&limit=10`,
    { signal: AbortSignal.timeout(6000) }
  );
  if (!plRes.ok) {
    throw new Error(`Deezer playlist search failed (${plRes.status})`);
  }
  const plData = (await plRes.json()) as { data?: any[] };
  const candidates = (plData.data ?? []).filter((p) => (p.nb_tracks || 0) >= 20);
  const playlists = candidates.length > 0 ? candidates : plData.data ?? [];
  if (playlists.length === 0) return [];

  const picked = playlists[playlistCursor % playlists.length];
  const trRes = await fetch(
    `https://api.deezer.com/playlist/${picked.id}/tracks?limit=100`,
    { signal: AbortSignal.timeout(6000) }
  );
  if (!trRes.ok) {
    throw new Error(`Deezer playlist tracks failed (${trRes.status})`);
  }
  const trData = (await trRes.json()) as { data?: any[] };
  const tracks = trData.data ?? [];

  const seenArtistCounts = new Map<string, number>();
  const seenKeys = new Set<string>();
  const items: ExternalAlbumSearchItem[] = [];

  for (const t of tracks) {
    if (!t?.id || !t?.title || !t?.artist?.name) continue;
    const artistLower = String(t.artist.name).toLowerCase();
    const artistSeen = seenArtistCounts.get(artistLower) ?? 0;
    if (artistSeen >= 2) continue;

    const title = String(t.title);
    const key = `${title.toLowerCase()}::${artistLower}`;
    if (seenKeys.has(key)) continue;

    seenKeys.add(key);
    seenArtistCounts.set(artistLower, artistSeen + 1);

    items.push({
      provider: 'deezer',
      resultType: 'song',
      externalId: `deezer:${t.id}`,
      title,
      artist: String(t.artist.name),
      releaseYear: new Date().getFullYear(),
      coverImageUrl: t.album?.cover_big || t.album?.cover_medium || '',
      trackCount: 1,
      duration: formatMsToDuration((Number(t.duration) || 180) * 1000),
      deezerUrl: t.link || undefined,
    });
  }

  return spreadSameAlbumAndArtist(items, 3);
}

async function fetchGenrePoolItems(
  targetGenres: string[],
  country: string,
  forceRefresh: boolean
): Promise<ExternalAlbumSearchItem[]> {
  const primaryGenre = (targetGenres[0] || 'overall').toLowerCase().trim();
  const cacheKey = `${country}:${targetGenres.map((g) => g.toLowerCase().trim()).join(',')}`;
  const prev = genreRecCache.get(cacheKey);
  const nextCursor = forceRefresh ? (prev?.playlistCursor ?? 0) + 1 : prev?.playlistCursor ?? 0;

  if (
    !forceRefresh &&
    prev &&
    Date.now() - prev.fetchedAt < 15 * 60 * 1000 &&
    prev.items.length > 0
  ) {
    return prev.items;
  }

  const perGenreBuckets: ExternalAlbumSearchItem[][] = [];

  try {
    const settled = await Promise.allSettled(
      targetGenres.map(async (g) => {
        const lower = g.toLowerCase().trim();
        if (DEEZER_PLAYLIST_GENRES.has(lower)) {
          try {
            const dzItems = await fetchDeezerPlaylistPool(lower, nextCursor);
            if (dzItems.length > 0) return dzItems;
          } catch {
            // fall back to Apple genre feed
          }
          const fallbackApple = lower === 'rap' ? 'hip-hop' : 'alternative';
          return fetchAppleGenreRssPool(fallbackApple, country);
        }
        if (APPLE_GENRE_RSS[lower]) {
          return fetchAppleGenreRssPool(lower, country);
        }
        return searchItunes(g, 18, country);
      })
    );

    for (const res of settled) {
      if (res.status === 'fulfilled' && res.value.length > 0) {
        perGenreBuckets.push(res.value);
      }
    }
  } catch {
    // ignore and run fallback below
  }

  const collected: ExternalAlbumSearchItem[] = [];
  const maxBucketLen = Math.max(0, ...perGenreBuckets.map((b) => b.length));
  for (let i = 0; i < maxBucketLen; i += 1) {
    for (const bucket of perGenreBuckets) {
      if (bucket[i]) collected.push(bucket[i]);
    }
  }

  if (collected.length === 0) {
    try {
      const fallback = await searchItunes(
        targetGenres[0] || primaryGenre || 'Pop',
        18,
        country
      );
      collected.push(...fallback);
    } catch {
      // return empty if provider is unreachable
    }
  }

  const pool = spreadSameAlbumAndArtist(collected, 3);
  if (pool.length > 0) {
    genreRecCache.set(cacheKey, {
      fetchedAt: Date.now(),
      playlistCursor: nextCursor,
      items: pool,
    });
  }
  return pool;
}

export async function fetchGenreRecommendations(
  genres: string[],
  artists: string[],
  excludeKeys: Set<string>,
  limit = 12,
  explicitCountry?: string,
  offset = 0,
  forceRefresh = false
): Promise<{ items: ExternalAlbumSearchItem[]; totalPool: number; nextOffset: number }> {
  const isGuestDefault = genres.length === 0 && artists.length === 0;
  const targetGenres = isGuestDefault
    ? ['overall']
    : genres.length > 0
    ? genres.slice(0, 3)
    : ['overall'];
  const country = explicitCountry?.toUpperCase() || 'US';

  const normalizedArtists = [...new Set(artists.map((a) => a.trim()).filter(Boolean))].slice(
    0,
    4
  );
  const ratedArtistSet = new Set<string>();
  for (const a of artists) {
    const clean = a.toLowerCase().trim();
    if (!clean) continue;
    ratedArtistSet.add(clean);
    ratedArtistSet.add(extractPrimaryArtist(a).toLowerCase());
  }

  let pool: ExternalAlbumSearchItem[] = [];

  if (normalizedArtists.length > 0) {
    const personalizedKey = `${normalizedArtists
      .map((a) => a.toLowerCase())
      .sort()
      .join(',')}|${targetGenres
      .map((g) => g.toLowerCase().trim())
      .sort()
      .join(',')}`;
    const prevPersonalized = personalizedRecCache.get(personalizedKey);

    if (
      !forceRefresh &&
      prevPersonalized &&
      Date.now() - prevPersonalized.fetchedAt < 15 * 60 * 1000 &&
      prevPersonalized.items.length > 0
    ) {
      pool = prevPersonalized.items;
    } else {
      const artistBucketsSettled = await Promise.allSettled(
        normalizedArtists.map((artistName) =>
          fetchRelatedArtistTracks(artistName, 8, 2)
        )
      );
      const artistBuckets = artistBucketsSettled
        .filter(
          (r): r is PromiseFulfilledResult<ExternalAlbumSearchItem[]> =>
            r.status === 'fulfilled' && r.value.length > 0
        )
        .map((r) => r.value);

      const peerInterleaved: ExternalAlbumSearchItem[] = [];
      const maxLen = Math.max(0, ...artistBuckets.map((b) => b.length));
      for (let i = 0; i < maxLen; i += 1) {
        for (const bucket of artistBuckets) {
          if (bucket[i]) peerInterleaved.push(bucket[i]);
        }
      }

      const combined: ExternalAlbumSearchItem[] = [...peerInterleaved];
      if (combined.length < limit) {
        const genreSupplement = await fetchGenrePoolItems(
          targetGenres,
          country,
          forceRefresh
        );
        combined.push(...genreSupplement);
      }

      pool = spreadSameAlbumAndArtist(combined, 3);
      if (pool.length > 0) {
        personalizedRecCache.set(personalizedKey, {
          fetchedAt: Date.now(),
          items: pool,
        });
      }
    }
  } else {
    pool = await fetchGenrePoolItems(targetGenres, country, forceRefresh);
  }

  const baseFiltered = pool.filter((item) => {
    const titleLower = item.title.toLowerCase().trim();
    const artistLower = item.artist.toLowerCase().trim();
    const primaryLower = extractPrimaryArtist(item.artist).toLowerCase();
    return (
      !excludeKeys.has(`${titleLower}::${artistLower}`) &&
      !excludeKeys.has(`${titleLower}::${primaryLower}`)
    );
  });

  // In personalized mode ("Your Next Listen"), prioritize fresh peer artists matching the user's taste
  let filtered = baseFiltered;
  if (ratedArtistSet.size > 0) {
    const freshArtistItems = baseFiltered.filter((item) => {
      const artistLower = item.artist.toLowerCase().trim();
      const primaryLower = extractPrimaryArtist(item.artist).toLowerCase();
      return !ratedArtistSet.has(artistLower) && !ratedArtistSet.has(primaryLower);
    });
    if (freshArtistItems.length >= Math.min(limit, 4) || freshArtistItems.length > 0) {
      filtered = freshArtistItems;
    }
  }

  filtered = spreadSameAlbumAndArtist(filtered, 3);

  if (filtered.length === 0) {
    return { items: [], totalPool: 0, nextOffset: 0 };
  }

  const normalizedOffset = ((offset % filtered.length) + filtered.length) % filtered.length;
  const pageItems: ExternalAlbumSearchItem[] = [];
  const take = Math.min(limit, filtered.length);
  for (let i = 0; i < take; i += 1) {
    pageItems.push(filtered[(normalizedOffset + i) % filtered.length]);
  }

  const enriched = await attachCatalogMatches(pageItems);
  const nextOffset = (normalizedOffset + take) % filtered.length;
  return { items: enriched, totalPool: filtered.length, nextOffset };
}

interface RelatedRecCacheEntry {
  fetchedAt: number;
  items: ExternalAlbumSearchItem[];
}

const artistRelatedCache = new Map<string, RelatedRecCacheEntry>();
const personalizedRecCache = new Map<string, RelatedRecCacheEntry>();
const relatedRecCache = new Map<string, RelatedRecCacheEntry>();

function extractPrimaryArtist(artist: string): string {
  const cleaned = artist
    .split(/\s*(?:,|&)\s*|\s+(?:feat\.?|ft\.?|x|with)\b\s*/i)[0]
    ?.trim();
  return cleaned || artist.trim();
}

async function fetchRelatedArtistTracks(
  artistName: string,
  maxArtists = 8,
  tracksPerArtist = 2
): Promise<ExternalAlbumSearchItem[]> {
  const primaryArtist = extractPrimaryArtist(artistName);
  const normalizedPrimary = primaryArtist.toLowerCase();
  const cacheKey = `${normalizedPrimary}:${maxArtists}:${tracksPerArtist}`;

  const cached = artistRelatedCache.get(cacheKey);
  if (
    cached &&
    Date.now() - cached.fetchedAt < 30 * 60 * 1000 &&
    cached.items.length > 0
  ) {
    return cached.items;
  }

  const collected: ExternalAlbumSearchItem[] = [];
  const seenKeys = new Set<string>();

  try {
    const searchRes = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(primaryArtist)}&limit=3`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!searchRes.ok) return [];

    const searchData = (await searchRes.json()) as {
      data?: Array<{ id?: number; name?: string }>;
    };
    const candidates = searchData.data ?? [];
    const exact = candidates.find(
      (c) => c.name?.toLowerCase().trim() === normalizedPrimary
    );
    const matchedArtist = exact || candidates[0];
    if (!matchedArtist?.id) return [];

    const relRes = await fetch(
      `https://api.deezer.com/artist/${matchedArtist.id}/related?limit=${Math.max(
        10,
        maxArtists + 2
      )}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!relRes.ok) return [];

    const relData = (await relRes.json()) as {
      data?: Array<{ id?: number; name?: string }>;
    };
    const relatedArtists = (relData.data ?? [])
      .filter((rel) => rel?.id)
      .slice(0, maxArtists);

    const topTracksSettled = await Promise.allSettled(
      relatedArtists.map(async (rel) => {
        const topRes = await fetch(
          `https://api.deezer.com/artist/${rel.id}/top?limit=${Math.max(
            3,
            tracksPerArtist + 1
          )}`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (!topRes.ok) return null;
        const topData = (await topRes.json()) as { data?: any[] };
        return topData.data ?? [];
      })
    );

    for (const settled of topTracksSettled) {
      if (settled.status !== 'fulfilled' || !Array.isArray(settled.value)) {
        continue;
      }
      let addedForArtist = 0;
      for (const t of settled.value) {
        if (!t?.id || !t?.title || !t?.artist?.name) continue;
        const trackTitle = String(t.title).trim();
        const trackArtist = String(t.artist.name).trim();
        const trackArtistLower = trackArtist.toLowerCase();
        const trackPrimaryLower = extractPrimaryArtist(trackArtist).toLowerCase();
        if (
          trackArtistLower === artistName.toLowerCase().trim() ||
          trackArtistLower === normalizedPrimary ||
          trackPrimaryLower === normalizedPrimary
        ) {
          continue;
        }

        const key = `${trackTitle.toLowerCase()}::${trackArtistLower}`;
        if (seenKeys.has(key)) continue;

        seenKeys.add(key);
        const year = t.release_date
          ? Number(String(t.release_date).slice(0, 4)) || new Date().getFullYear()
          : new Date().getFullYear();

        collected.push({
          provider: 'deezer',
          resultType: 'song',
          externalId: `deezer:${t.id}`,
          title: trackTitle,
          artist: trackArtist,
          releaseYear: year,
          coverImageUrl: t.album?.cover_big || t.album?.cover_medium || '',
          trackCount: 1,
          duration: formatMsToDuration((Number(t.duration) || 180) * 1000),
          deezerUrl: t.link || undefined,
        });

        addedForArtist += 1;
        if (addedForArtist >= tracksPerArtist) break;
      }
    }
  } catch {
    return [];
  }

  if (collected.length > 0) {
    artistRelatedCache.set(cacheKey, {
      fetchedAt: Date.now(),
      items: collected,
    });
  }

  return collected;
}

export async function fetchRelatedForRelease(
  artist: string,
  title: string,
  genres: string[],
  secondaryGenres: string[] = [],
  limit = 10
): Promise<ExternalAlbumSearchItem[]> {
  const primaryArtist = extractPrimaryArtist(artist);
  const cacheKey = `${primaryArtist.toLowerCase()}::${title.toLowerCase().trim()}`;
  const cached = relatedRecCache.get(cacheKey);
  if (
    cached &&
    Date.now() - cached.fetchedAt < 30 * 60 * 1000 &&
    cached.items.length > 0
  ) {
    return attachCatalogMatches(cached.items.slice(0, limit));
  }

  const normalizedTitle = title.toLowerCase().trim();
  const normalizedArtist = artist.toLowerCase().trim();
  const normalizedPrimaryArtist = primaryArtist.toLowerCase();

  const excludeKeys = new Set<string>([
    `${normalizedTitle}::${normalizedArtist}`,
    `${normalizedTitle}::${normalizedPrimaryArtist}`,
  ]);

  const seenKeys = new Set<string>(excludeKeys);
  const collected: ExternalAlbumSearchItem[] = [];

  const relatedTracks = await fetchRelatedArtistTracks(artist, 10, 1);
  for (const item of relatedTracks) {
    const key = `${item.title.toLowerCase().trim()}::${item.artist.toLowerCase().trim()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    collected.push(item);
  }

  if (collected.length < Math.min(limit, 6)) {
    const cleanSecondary = secondaryGenres.filter((g) => g.trim().length > 0);
    const fallbackGenres =
      cleanSecondary.length > 0
        ? cleanSecondary
        : genres.length > 0
        ? genres
        : ['Indie Rock'];

    try {
      const genreFallback = await fetchGenreRecommendations(
        fallbackGenres,
        [],
        seenKeys,
        limit
      );
      for (const item of genreFallback.items) {
        const key = `${item.title.toLowerCase().trim()}::${item.artist.toLowerCase().trim()}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        collected.push(item);
        if (collected.length >= limit) break;
      }
    } catch {
      // Return whatever we already collected
    }
  }

  const spaced = spreadSameAlbumAndArtist(collected, 3);
  if (spaced.length > 0) {
    relatedRecCache.set(cacheKey, {
      fetchedAt: Date.now(),
      items: spaced,
    });
  }

  return attachCatalogMatches(spaced.slice(0, limit));
}
