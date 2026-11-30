import mongoose, { Types } from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { Album, type ICoverArt } from '../models/Album.js';
import { AlbumList } from '../models/AlbumList.js';
import { Review } from '../models/Review.js';
import { User, type IUser } from '../models/User.js';
import { getUserInsights, type UserInsights } from './userInsights.service.js';
import {
  getKindredListeners,
  type KindredListenerItem,
} from './tasteMatch.service.js';
import {
  getFilteredAnalytics,
  type AnalyticsFilterParams,
  type FilteredAnalyticsResult,
} from './charts.service.js';

export type AiEngineMode = 'gemini' | 'openai' | 'local-engine';

export interface AiChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiCitedAlbum {
  _id: string;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  genres: string[];
  avgStars: number | null;
  userScore: number | null;
  totalRatings: number;
  coverArt: ICoverArt;
  coverImageUrl?: string;
  reason?: string;
}

export interface AiInsightBullet {
  title: string;
  detail: string;
  metric?: string;
  tone: 'positive' | 'neutral' | 'highlight';
}

export interface AiChatResponse {
  reply: string;
  mode: AiEngineMode;
  model: string;
  citedAlbums: AiCitedAlbum[];
  suggestedPrompts: string[];
  activeFilterLabel: string | null;
  dataGrounded: {
    userTotalRated: number;
    catalogSize: number;
    filteredReviewsCount?: number;
    filteredReleasesCount?: number;
  };
}

export interface AiAnalyzeResponse {
  summary: string;
  insights: AiInsightBullet[];
  recommendedAlbum: AiCitedAlbum | null;
  citedAlbums: AiCitedAlbum[];
  suggestedFollowUps: string[];
  mode: AiEngineMode;
  model: string;
  activeFilterLabel: string;
  analytics: FilteredAnalyticsResult;
}

interface PopulatedUserReview {
  rating: number;
  reviewText: string;
  favoriteTrack?: string;
  createdAt: Date;
  album: {
    _id: Types.ObjectId;
    slug: string;
    title: string;
    artist: string;
    releaseYear: number;
    genres: string[];
    coverArt: ICoverArt;
    coverImageUrl?: string;
    stats: {
      userScore: number | null;
      overallAvgStars: number | null;
      totalRatings: number;
    };
  } | null;
}

interface MentionedListenerProfile {
  username: string;
  displayName: string;
  bio: string;
  totalRated: number;
  avgRating: number | null;
  reviews: {
    rating: number;
    reviewText: string;
    favoriteTrack?: string;
    album: AiCitedAlbum;
  }[];
}

interface CommunityRecentReview {
  username: string;
  displayName: string;
  albumTitle: string;
  artist: string;
  releaseYear: number;
  rating: number;
  reviewSnippet: string;
}

interface GroundedContext {
  user: {
    id: string;
    username: string;
    displayName: string;
  };
  insights: UserInsights;
  userReviews: PopulatedUserReview[];
  topFour: AiCitedAlbum[];
  lists: { title: string; slug: string; itemCount: number; tags: string[] }[];
  kindred: KindredListenerItem[];
  peerRecommendations: (AiCitedAlbum & { peerUsername: string; peerRating: number })[];
  catalogCandidates: AiCitedAlbum[];
  communityAvgRating: number | null;
  catalogSize: number;
  filteredAnalytics: FilteredAnalyticsResult | null;
  mentionedListeners: MentionedListenerProfile[];
  communityUsers: { username: string; displayName: string }[];
  recentCommunityReviews: CommunityRecentReview[];
}

const GEMINI_FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
] as const;

const geminiAnalyzeOutputSchema = z.object({
  summary: z.string().trim().min(20).max(1200),
  insights: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(90),
        detail: z.string().trim().min(10).max(400),
        metric: z.string().trim().max(40).optional(),
        tone: z.enum(['positive', 'neutral', 'highlight']).default('neutral'),
      })
    )
    .min(1)
    .max(4),
  suggestedFollowUps: z.array(z.string().trim().min(4).max(140)).min(1).max(3).optional(),
});

function getGeminiModelCandidates(primaryModel: string): string[] {
  const ordered = [primaryModel.trim(), ...GEMINI_FALLBACK_MODELS].filter(Boolean);
  return [...new Set(ordered)];
}

function getActiveLlmConfig(): {
  provider: AiEngineMode;
  model: string;
  apiKey: string;
  baseUrl: string;
} {
  const geminiKey = (
    process.env.GEMINI_API_KEY ??
    process.env.GOOGLE_API_KEY ??
    env.geminiApiKey
  ).trim();
  if (geminiKey) {
    return {
      provider: 'gemini',
      model:
        (process.env.GEMINI_MODEL ?? env.geminiModel).trim() ||
        'gemini-3-flash-preview',
      apiKey: geminiKey,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    };
  }

  const openaiKey = (process.env.OPENAI_API_KEY ?? env.openaiApiKey).trim();
  if (openaiKey) {
    return {
      provider: 'openai',
      model: (process.env.AI_MODEL ?? env.aiModel).trim() || 'gpt-4o-mini',
      apiKey: openaiKey,
      baseUrl: (process.env.AI_BASE_URL ?? env.aiBaseUrl).trim().replace(/\/+$/, ''),
    };
  }

  return {
    provider: 'local-engine',
    model: 'trackd-analytics-v1',
    apiKey: '',
    baseUrl: '',
  };
}

export function getAiProviderStatus() {
  const cfg = getActiveLlmConfig();
  return {
    provider: cfg.provider,
    model: cfg.model,
    llmConfigured: cfg.provider !== 'local-engine',
    ...(cfg.provider === 'gemini'
      ? { fallbackModels: getGeminiModelCandidates(cfg.model) }
      : {}),
  };
}

function toCitedAlbum(
  doc: {
    _id: Types.ObjectId | string;
    slug: string;
    title: string;
    artist: string;
    releaseYear: number;
    genres: string[];
    coverArt: ICoverArt;
    coverImageUrl?: string;
    stats?: {
      userScore: number | null;
      overallAvgStars: number | null;
      totalRatings: number;
    };
    avgRating?: number;
    ratingsCount?: number;
  },
  reason?: string
): AiCitedAlbum {
  const avgStars =
    doc.stats?.overallAvgStars ??
    (typeof doc.avgRating === 'number' ? doc.avgRating : null);
  const userScore =
    doc.stats?.userScore ??
    (avgStars !== null ? Math.round(avgStars * 20) : null);
  const totalRatings = doc.stats?.totalRatings ?? doc.ratingsCount ?? 0;

  return {
    _id: typeof doc._id === 'string' ? doc._id : doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    artist: doc.artist,
    releaseYear: doc.releaseYear,
    genres: doc.genres ?? [],
    avgStars,
    userScore,
    totalRatings,
    coverArt: doc.coverArt,
    coverImageUrl: doc.coverImageUrl,
    ...(reason ? { reason } : {}),
  };
}

function hasActiveFilterObject(filters?: AnalyticsFilterParams | null): boolean {
  if (!filters) return false;
  return Boolean(
    filters.scope ||
      (filters.genre && filters.genre !== 'all') ||
      filters.decade ||
      (filters.releaseType && filters.releaseType !== 'all') ||
      filters.days ||
      filters.minRating
  );
}

const QUERY_STOPWORDS = new Set([
  'show', 'give', 'tell', 'list', 'find', 'get', 'see', 'view', 'check',
  'what', 'which', 'who', 'how', 'why', 'when', 'where', 'are', 'was',
  'did', 'does', 'has', 'have', 'had', 'can', 'could', 'would', 'should',
  'the', 'and', 'for', 'with', 'from', 'about', 'into', 'over', 'than',
  'this', 'that', 'these', 'those', 'their', 'them', 'they', 'his', 'her',
  'rating', 'ratings', 'review', 'reviews', 'album', 'albums', 'song',
  'songs', 'track', 'tracks', 'music', 'listen', 'next', 'recommend',
  'recommendations', 'suggest', 'taste', 'profile', 'stats', 'chart',
  'charts', 'filter', 'filtered', 'analytics', 'insights', 'trend', 'trends',
  'community', 'global', 'india', 'user', 'users', 'listener', 'listeners',
  'compare', 'match', 'kindred', 'harsh', 'generous', 'bias', 'genre',
  'genres', 'decade', 'decades', 'best', 'most', 'top', 'all', 'mine',
  'your', 'yours', 'our', 'ours', 'please', 'trackd', 'playlist',
]);

function extractNameCandidatesFromMessage(message?: string): string[] {
  if (!message) return [];
  const rawTokens = message
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9@_-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const candidates = new Set<string>();
  for (const raw of rawTokens) {
    const clean = raw.replace(/^@+/, '');
    if (clean.length < 3 || QUERY_STOPWORDS.has(clean)) continue;
    candidates.add(clean);
    // Also handle plural/possessive without apostrophe like "joes" -> "joe" or "aryans" -> "aryan"
    if (clean.endsWith('s') && clean.length >= 4) {
      const singular = clean.slice(0, -1);
      if (!QUERY_STOPWORDS.has(singular)) {
        candidates.add(singular);
      }
    }
  }
  return [...candidates];
}

function userMatchesTokens(
  u: { username: string; displayName: string },
  tokens: string[]
): boolean {
  if (tokens.length === 0) return false;
  const uname = u.username.toLowerCase();
  const displayWords = u.displayName
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);

  for (const token of tokens) {
    if (
      uname === token ||
      (token.length >= 3 && uname.startsWith(token)) ||
      (uname.length >= 3 && token.startsWith(uname))
    ) {
      return true;
    }
    for (const w of displayWords) {
      if (
        w === token ||
        (token.length >= 3 && w.startsWith(token)) ||
        (w.length >= 3 && token.startsWith(w))
      ) {
        return true;
      }
    }
  }
  return false;
}

async function buildGroundedContext(
  user: IUser,
  filters?: AnalyticsFilterParams | null,
  forceIncludeAnalytics = false,
  message?: string
): Promise<GroundedContext> {
  const userId = user._id;

  const [
    insights,
    rawReviews,
    userDoc,
    lists,
    kindred,
    catalogSize,
    communityAvgAgg,
    filteredAnalytics,
    allUsers,
    rawRecentCommunityReviews,
  ] = await Promise.all([
    getUserInsights(userId),
    Review.find({ user: userId })
      .sort({ rating: -1, updatedAt: -1 })
      .limit(30)
      .populate(
        'album',
        'slug title artist releaseYear genres coverArt coverImageUrl stats'
      )
      .lean(),
    User.findById(userId)
      .select('topFourAlbums')
      .populate(
        'topFourAlbums',
        'slug title artist releaseYear genres coverArt coverImageUrl stats'
      )
      .lean(),
    AlbumList.find({ owner: userId })
      .select('title slug items tags')
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean(),
    getKindredListeners(userId, 5),
    Album.countDocuments(),
    Review.aggregate<{ avgRating: number }>([
      { $group: { _id: null, avgRating: { $avg: '$rating' } } },
    ]),
    forceIncludeAnalytics || hasActiveFilterObject(filters)
      ? getFilteredAnalytics(filters ?? {}, userId)
      : Promise.resolve(null),
    User.find({})
      .select('_id username displayName bio')
      .sort({ createdAt: -1 })
      .limit(40)
      .lean(),
    Review.find({})
      .sort({ updatedAt: -1 })
      .limit(15)
      .populate('user', 'username displayName')
      .populate('album', 'title artist releaseYear')
      .lean(),
  ]);

  const userReviews = (rawReviews as unknown as PopulatedUserReview[]).filter(
    (r) => Boolean(r.album)
  );
  const ratedAlbumIds = userReviews
    .map((r) => r.album?._id)
    .filter((id): id is Types.ObjectId => Boolean(id));

  // Unrated catalog albums scored against user genre & artist preferences
  const unratedAlbums = await Album.find(
    ratedAlbumIds.length > 0 ? { _id: { $nin: ratedAlbumIds } } : {}
  )
    .sort({ 'stats.overallAvgStars': -1, 'stats.totalRatings': -1, createdAt: -1 })
    .limit(40)
    .lean();

  const genreWeights = new Map<string, number>();
  for (const g of insights.topGenres) {
    genreWeights.set(g.genre.toLowerCase(), g.avgRating * Math.log2(g.count + 2));
  }
  const favoriteArtists = new Set(
    userReviews
      .filter((r) => r.rating >= 4 && r.album)
      .map((r) => r.album!.artist.toLowerCase())
  );

  const scoredCandidates = unratedAlbums
    .map((album) => {
      let score = (album.stats?.overallAvgStars ?? 3.5) * 1.6;
      const matchedGenres: string[] = [];
      for (const g of album.genres ?? []) {
        const w = genreWeights.get(g.toLowerCase());
        if (w) {
          score += w;
          matchedGenres.push(g);
        }
      }
      const sameArtist = favoriteArtists.has(album.artist.toLowerCase());
      if (sameArtist) score += 6;
      score += Math.min(2, Math.log2((album.stats?.totalRatings ?? 0) + 1));

      let reason = 'Top-rated pick from the Trackd community';
      if (sameArtist) {
        reason = `By ${album.artist}, an artist you already rate 4★+`;
      } else if (matchedGenres.length > 0) {
        reason = `Matches your favorite ${matchedGenres.slice(0, 2).join(' & ')} taste`;
      } else if (album.stats?.overallAvgStars) {
        reason = `Rated ${album.stats.overallAvgStars.toFixed(1)}★ across ${album.stats.totalRatings} listener(s)`;
      }

      return { album, score, reason };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ album, reason }) => toCitedAlbum(album, reason));

  // Discover high-rated albums from top kindred peers that viewer hasn't rated yet
  const peerRecommendations: (AiCitedAlbum & {
    peerUsername: string;
    peerRating: number;
  })[] = [];
  const topPeers = kindred.filter((k) => k.sharedAlbumsCount > 0).slice(0, 3);
  if (topPeers.length > 0) {
    const peerIds = topPeers.map((p) => new mongoose.Types.ObjectId(p.user._id));
    const peerNameMap = new Map(topPeers.map((p) => [p.user._id, p.user.username]));
    const peerPctMap = new Map(topPeers.map((p) => [p.user._id, p.percentage]));

    const peerRevs = await Review.find({
      user: { $in: peerIds },
      rating: { $gte: 4 },
      ...(ratedAlbumIds.length > 0 ? { album: { $nin: ratedAlbumIds } } : {}),
    })
      .sort({ rating: -1, updatedAt: -1 })
      .limit(10)
      .populate(
        'album',
        'slug title artist releaseYear genres coverArt coverImageUrl stats'
      )
      .lean();

    const seenSlugs = new Set<string>();
    for (const pr of peerRevs as any[]) {
      if (!pr.album || seenSlugs.has(pr.album.slug)) continue;
      seenSlugs.add(pr.album.slug);
      const uname = peerNameMap.get(pr.user.toString()) || 'a kindred listener';
      const pct = peerPctMap.get(pr.user.toString()) ?? 0;
      peerRecommendations.push({
        ...toCitedAlbum(
          pr.album,
          `Rated ${pr.rating.toFixed(1)}★ by @${uname} (${pct}% Taste-Match)`
        ),
        peerUsername: uname,
        peerRating: pr.rating,
      });
    }
  }

  const topFour = ((userDoc?.topFourAlbums as any[]) ?? [])
    .filter((a) => a && a.slug)
    .map((a) => toCitedAlbum(a, 'Pinned in your Top 4 Favorites'));

  // Resolve any other community listeners explicitly mentioned in the chat message (e.g., "show joes ratings")
  const nameTokens = extractNameCandidatesFromMessage(message);
  const matchedUsers = allUsers
    .filter(
      (u) =>
        u._id.toString() !== userId.toString() &&
        userMatchesTokens(u, nameTokens)
    )
    .slice(0, 3);

  const mentionedListeners: MentionedListenerProfile[] = [];
  if (matchedUsers.length > 0) {
    const matchedReviewsLists = await Promise.all(
      matchedUsers.map((u) =>
        Review.find({ user: u._id })
          .sort({ rating: -1, updatedAt: -1 })
          .limit(20)
          .populate(
            'album',
            'slug title artist releaseYear genres coverArt coverImageUrl stats'
          )
          .lean()
      )
    );

    for (let i = 0; i < matchedUsers.length; i++) {
      const targetUser = matchedUsers[i];
      const validRevs = (
        matchedReviewsLists[i] as unknown as PopulatedUserReview[]
      ).filter((r) => Boolean(r.album));
      const avg =
        validRevs.length > 0
          ? Number(
              (
                validRevs.reduce((acc, r) => acc + r.rating, 0) /
                validRevs.length
              ).toFixed(2)
            )
          : null;
      mentionedListeners.push({
        username: targetUser.username,
        displayName: targetUser.displayName,
        bio: targetUser.bio || '',
        totalRated: validRevs.length,
        avgRating: avg,
        reviews: validRevs.map((r) => ({
          rating: r.rating,
          reviewText: r.reviewText || '',
          favoriteTrack: r.favoriteTrack,
          album: toCitedAlbum(
            r.album!,
            `Rated ${r.rating.toFixed(1)}★ by @${targetUser.username}`
          ),
        })),
      });
    }
  }

  const recentCommunityReviews: CommunityRecentReview[] = (
    rawRecentCommunityReviews as any[]
  )
    .filter((r) => r.user && r.album)
    .map((r) => ({
      username: r.user.username,
      displayName: r.user.displayName,
      albumTitle: r.album.title,
      artist: r.album.artist,
      releaseYear: r.album.releaseYear,
      rating: r.rating,
      reviewSnippet: (r.reviewText || '').slice(0, 140),
    }));

  return {
    user: {
      id: userId.toString(),
      username: user.username,
      displayName: user.displayName,
    },
    insights,
    userReviews,
    topFour,
    lists: lists.map((l) => ({
      title: l.title,
      slug: l.slug,
      itemCount: l.items?.length ?? 0,
      tags: l.tags ?? [],
    })),
    kindred,
    peerRecommendations,
    catalogCandidates: scoredCandidates,
    communityAvgRating: communityAvgAgg[0]?.avgRating
      ? Number(communityAvgAgg[0].avgRating.toFixed(2))
      : null,
    catalogSize,
    filteredAnalytics,
    mentionedListeners,
    communityUsers: allUsers.slice(0, 25).map((u) => ({
      username: u.username,
      displayName: u.displayName,
    })),
    recentCommunityReviews,
  };
}

function buildCompactPromptContext(ctx: GroundedContext): string {
  const payload = {
    listener: {
      username: ctx.user.username,
      displayName: ctx.user.displayName,
      totalRated: ctx.insights.totalRated,
      avgRating: ctx.insights.avgRating,
      communityAvgRating: ctx.communityAvgRating,
      topGenres: ctx.insights.topGenres.slice(0, 5),
      topDecades: ctx.insights.topDecades.slice(0, 4),
      ratingHistogram: ctx.insights.ratingHistogram.filter((b) => b.count > 0),
    },
    topFourFavorites: ctx.topFour.map((a) => `${a.title} by ${a.artist} (${a.releaseYear})`),
    recentAndTopReviews: ctx.userReviews.slice(0, 12).map((r) => ({
      title: r.album?.title,
      artist: r.album?.artist,
      year: r.album?.releaseYear,
      genres: r.album?.genres,
      rating: r.rating,
      reviewSnippet: r.reviewText?.slice(0, 140) || '',
    })),
    curatedLists: ctx.lists.slice(0, 5),
    kindredListeners: ctx.kindred.slice(0, 4).map((k) => ({
      username: k.user.username,
      tasteMatchPct: k.percentage,
      tier: k.tier,
      sharedAlbums: k.sharedAlbumsCount,
    })),
    mentionedListeners: ctx.mentionedListeners.map((m) => ({
      username: m.username,
      displayName: m.displayName,
      totalRated: m.totalRated,
      avgRating: m.avgRating,
      reviews: m.reviews.slice(0, 12).map((r) => ({
        title: r.album.title,
        artist: r.album.artist,
        year: r.album.releaseYear,
        genres: r.album.genres,
        rating: r.rating,
        reviewSnippet: r.reviewText.slice(0, 140),
      })),
    })),
    communityUsers: ctx.communityUsers,
    recentCommunityReviews: ctx.recentCommunityReviews.slice(0, 12),
    unratedRecommendationsFromCatalog: [
      ...ctx.peerRecommendations.slice(0, 4),
      ...ctx.catalogCandidates.slice(0, 6),
    ].map((a) => ({
      title: a.title,
      artist: a.artist,
      year: a.releaseYear,
      genres: a.genres,
      avgStars: a.avgStars,
      reason: a.reason,
    })),
    activeFilteredAnalytics: ctx.filteredAnalytics
      ? {
          filterLabel: ctx.filteredAnalytics.filters.label,
          kpis: ctx.filteredAnalytics.kpis,
          genreBreakdown: ctx.filteredAnalytics.genreBreakdown.slice(0, 6),
          decadeBreakdown: ctx.filteredAnalytics.decadeBreakdown.slice(0, 6),
          topReleases: ctx.filteredAnalytics.topReleases.slice(0, 5).map((r) => ({
            title: r.title,
            artist: r.artist,
            year: r.releaseYear,
            avgRating: r.avgRating,
            ratingsCount: r.ratingsCount,
            spread: r.ratingSpread,
          })),
          polarizingReleases: ctx.filteredAnalytics.polarizingReleases.map((r) => ({
            title: r.title,
            artist: r.artist,
            minRating: r.minRating,
            maxRating: r.maxRating,
            spread: r.ratingSpread,
          })),
          reviewSnippets: ctx.filteredAnalytics.recentReviewSnippets.slice(0, 5),
        }
      : null,
  };

  return JSON.stringify(payload);
}

async function callExternalLlm(
  systemPrompt: string,
  messages: AiChatHistoryItem[],
  options?: { jsonMode?: boolean; maxTokens?: number }
): Promise<{ text: string; mode: 'gemini' | 'openai'; model: string } | null> {
  const cfg = getActiveLlmConfig();
  if (cfg.provider === 'local-engine' || !cfg.apiKey) {
    return null;
  }

  const maxTokens = options?.maxTokens ?? 1600;

  if (cfg.provider === 'gemini') {
    const candidates = getGeminiModelCandidates(cfg.model);
    for (const candidateModel of candidates) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 16_000);
      try {
        const url = `${cfg.baseUrl}/models/${encodeURIComponent(candidateModel)}:generateContent`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': cfg.apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: messages.map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.content }],
            })),
            generationConfig: {
              temperature: options?.jsonMode ? 0.35 : 0.55,
              maxOutputTokens: maxTokens,
              ...(options?.jsonMode ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        });

        if (!res.ok) {
          if (env.nodeEnv !== 'test') {
            const errTxt = (await res.text().catch(() => '')).slice(0, 180);
            console.warn(
              `[trackd-ai] Gemini model "${candidateModel}" returned HTTP ${res.status}: ${errTxt}`
            );
          }
          // Auth errors (401/403) won't succeed on another model, abort fallback loop immediately
          if (res.status === 401 || res.status === 403) {
            return null;
          }
          continue;
        }

        const json = (await res.json()) as any;
        const text = json?.candidates?.[0]?.content?.parts
          ?.filter((p: any) => !p?.thought)
          .map((p: any) => p.text || '')
          .join('')
          .trim();
        if (text) {
          return { text, mode: 'gemini', model: candidateModel };
        }
      } catch (err: any) {
        if (env.nodeEnv !== 'test') {
          console.warn(
            `[trackd-ai] Gemini model "${candidateModel}" request error: ${err?.name || 'Error'}`
          );
        }
      } finally {
        clearTimeout(timeout);
      }
    }
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);
  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: cfg.model,
        temperature: options?.jsonMode ? 0.35 : 0.55,
        max_tokens: maxTokens,
        ...(options?.jsonMode ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    const text = json?.choices?.[0]?.message?.content?.trim();
    if (!text) return null;
    return { text, mode: 'openai', model: cfg.model };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function dedupeCitedAlbums(albums: AiCitedAlbum[], limit = 4): AiCitedAlbum[] {
  const seen = new Set<string>();
  const result: AiCitedAlbum[] = [];
  for (const a of albums) {
    if (!a.slug || seen.has(a.slug)) continue;
    seen.add(a.slug);
    result.push(a);
    if (result.length >= limit) break;
  }
  return result;
}

function pickRelevantCitedAlbums(
  message: string,
  ctx: GroundedContext
): AiCitedAlbum[] {
  const q = message.toLowerCase();

  if (ctx.mentionedListeners.length > 0) {
    const mentionedAlbums = ctx.mentionedListeners.flatMap((m) =>
      m.reviews.map((r) => r.album)
    );
    if (mentionedAlbums.length > 0) {
      return dedupeCitedAlbums(mentionedAlbums, 4);
    }
  }

  // Next check if user mentioned any specific genre or artist in the query
  const pool: AiCitedAlbum[] = [
    ...ctx.peerRecommendations,
    ...ctx.catalogCandidates,
    ...(ctx.filteredAnalytics?.topReleases ?? []).map((r) =>
      toCitedAlbum(r, `Top filtered release (${r.avgRating.toFixed(2)}★ avg)`)
    ),
    ...ctx.userReviews
      .filter((r) => r.album)
      .slice(0, 6)
      .map((r) =>
        toCitedAlbum(r.album!, `You rated ${r.rating.toFixed(1)}★`)
      ),
  ];

  const queryMatched = pool.filter(
    (a) =>
      a.genres.some((g) => q.includes(g.toLowerCase())) ||
      q.includes(a.artist.toLowerCase()) ||
      q.includes(a.title.toLowerCase())
  );

  if (queryMatched.length > 0) {
    return dedupeCitedAlbums(queryMatched, 4);
  }

  if (
    ctx.filteredAnalytics &&
    /filter|chart|trend|analytic|insight|current|polariz|slice|top/.test(q)
  ) {
    return dedupeCitedAlbums(
      ctx.filteredAnalytics.topReleases.map((r) =>
        toCitedAlbum(
          r,
          `${r.avgRating.toFixed(2)}★ avg across ${r.ratingsCount} rating(s)`
        )
      ),
      4
    );
  }

  if (/match|kindred|peer|friend|similar|community/.test(q)) {
    return dedupeCitedAlbums(
      [...ctx.peerRecommendations, ...ctx.catalogCandidates],
      4
    );
  }

  return dedupeCitedAlbums(
    [
      ...ctx.peerRecommendations.slice(0, 2),
      ...ctx.catalogCandidates.slice(0, 3),
      ...(ctx.filteredAnalytics?.topReleases.slice(0, 2).map((r) =>
        toCitedAlbum(r, `Top release in active filter`)
      ) ?? []),
    ],
    4
  );
}

function buildDeterministicInsights(
  ctx: GroundedContext,
  analytics: FilteredAnalyticsResult
): {
  summary: string;
  insights: AiInsightBullet[];
  recommendedAlbum: AiCitedAlbum | null;
  citedAlbums: AiCitedAlbum[];
} {
  const { kpis, topReleases, polarizingReleases, genreBreakdown, filters } = analytics;
  const ratedSlugs = new Set(
    ctx.userReviews.map((r) => r.album?.slug).filter(Boolean)
  );

  if (kpis.totalReviews === 0) {
    const fallbackRec = ctx.catalogCandidates[0] ?? null;
    return {
      summary: `No ratings matched the active filter (${filters.label}) yet. Broaden the decade, date window, or genre filter — or rate a song from Global / India Top 50 to populate this slice.`,
      insights: [
        {
          title: 'Empty Filtered Slice',
          detail: `There are currently 0 reviews matching ${filters.label}. Try switching the time range to "All Time" or switching Scope to "Community".`,
          metric: '0 reviews',
          tone: 'neutral',
        },
        ...(ctx.insights.totalRated > 0
          ? [
              {
                title: 'Your Personal Baseline',
                detail: `Outside this filter, you have rated ${ctx.insights.totalRated} release(s) with an average of ${ctx.insights.avgRating?.toFixed(2)}★.`,
                metric: `${ctx.insights.avgRating?.toFixed(2)}★ avg`,
                tone: 'highlight' as const,
              },
            ]
          : []),
      ],
      recommendedAlbum: fallbackRec,
      citedAlbums: fallbackRec ? [fallbackRec] : [],
    };
  }

  const insights: AiInsightBullet[] = [];

  // 1. Score trend vs global community baseline
  if (kpis.avgRating !== null && kpis.deltaVsGlobal !== null) {
    const direction =
      kpis.deltaVsGlobal >= 0.15
        ? 'outperforms'
        : kpis.deltaVsGlobal <= -0.15
        ? 'trails'
        : 'tracks closely with';
    const sign = kpis.deltaVsGlobal >= 0 ? '+' : '';
    insights.push({
      title: 'Score Trend vs. Platform Mean',
      detail: `This filtered cohort averages ${kpis.avgRating.toFixed(2)}★ across ${kpis.totalReviews} rating(s) and ${kpis.uniqueReleases} release(s), which ${direction} the platform baseline of ${kpis.globalAvgRating?.toFixed(2)}★ (${sign}${kpis.deltaVsGlobal.toFixed(2)}★).`,
      metric: `${kpis.avgRating.toFixed(2)}★ (${sign}${kpis.deltaVsGlobal.toFixed(2)})`,
      tone: kpis.deltaVsGlobal >= 0 ? 'positive' : 'neutral',
    });
  }

  // 2. Rating concentration / sentiment skew
  insights.push({
    title: 'Listener Sentiment Distribution',
    detail: `${kpis.highRatingSharePct}% of ratings in this filter are 4.0★ or higher, with ${kpis.reviewsWithText} written review(s) contributing qualitative context.`,
    metric: `${kpis.highRatingSharePct}% ≥ 4★`,
    tone: kpis.highRatingSharePct >= 65 ? 'positive' : 'neutral',
  });

  // 3. Standout & Dominant Genre
  const leader = topReleases[0];
  if (leader) {
    const topGenreInfo = genreBreakdown[0];
    insights.push({
      title: 'Standout Release & Genre Leader',
      detail: `"${leader.title}" by ${leader.artist} (${leader.releaseYear}) leads the filtered view at ${leader.avgRating.toFixed(2)}★ across ${leader.ratingsCount} rating(s).${
        topGenreInfo
          ? ` ${topGenreInfo.genre} drives the highest engagement (${topGenreInfo.ratingsCount} rating(s), ${topGenreInfo.avgRating.toFixed(2)}★ avg).`
          : ''
      }`,
      metric: `${leader.avgRating.toFixed(2)}★ top`,
      tone: 'highlight',
    });
  }

  // 4. Polarization OR Personal Taste Connection
  const polarizing = polarizingReleases[0];
  if (polarizing && polarizing.ratingSpread >= 1) {
    insights.push({
      title: 'Most Debated Release',
      detail: `"${polarizing.title}" by ${polarizing.artist} shows the widest listener disagreement in this slice, spanning from ${polarizing.minRating.toFixed(1)}★ to ${polarizing.maxRating.toFixed(1)}★ (${polarizing.ratingSpread.toFixed(1)}★ spread).`,
      metric: `${polarizing.ratingSpread.toFixed(1)}★ spread`,
      tone: 'neutral',
    });
  } else if (ctx.insights.avgRating !== null && kpis.avgRating !== null) {
    const diff = Number((ctx.insights.avgRating - kpis.avgRating).toFixed(2));
    const stance =
      diff >= 0.2
        ? 'more generous than'
        : diff <= -0.2
        ? 'tougher than'
        : 'well aligned with';
    insights.push({
      title: 'Alignment With Your Taste',
      detail: `Your personal mean (${ctx.insights.avgRating.toFixed(2)}★) is ${stance} this filtered cohort (${kpis.avgRating.toFixed(2)}★).`,
      metric: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)}★ delta`,
      tone: 'highlight',
    });
  }

  // Pick best unrated album from this filtered slice (or top overall candidate)
  const unratedInSlice = topReleases.find((r) => !ratedSlugs.has(r.slug));
  const recommendedAlbum = unratedInSlice
    ? toCitedAlbum(
        unratedInSlice,
        `Highest-rated unrated pick inside "${filters.label}" (${unratedInSlice.avgRating.toFixed(2)}★ avg)`
      )
    : ctx.catalogCandidates[0] ?? (leader ? toCitedAlbum(leader, 'Top release in this filter') : null);

  const citedAlbums = dedupeCitedAlbums(
    [
      ...(recommendedAlbum ? [recommendedAlbum] : []),
      ...topReleases.slice(0, 3).map((r) =>
        toCitedAlbum(r, `${r.avgRating.toFixed(2)}★ across ${r.ratingsCount} rating(s)`)
      ),
    ],
    4
  );

  const summary = `Across ${kpis.uniqueReleases} release(s) and ${kpis.totalReviews} rating(s) in "${filters.label}", listeners average ${kpis.avgRating?.toFixed(2)}★ (${kpis.highRatingSharePct}% rated 4★+), led by "${leader?.title ?? 'top catalog entries'}"${
    leader ? ` by ${leader.artist}` : ''
  }.${
    recommendedAlbum && !ratedSlugs.has(recommendedAlbum.slug)
      ? ` Based on your listening history, "${recommendedAlbum.title}" by ${recommendedAlbum.artist} is your strongest unrated next listen from this slice.`
      : ''
  }`;

  return { summary, insights, recommendedAlbum, citedAlbums };
}

function generateLocalChatReply(
  message: string,
  ctx: GroundedContext,
  citedAlbums: AiCitedAlbum[]
): string {
  const q = message.toLowerCase();
  const { insights, user, communityAvgRating, kindred, filteredAnalytics } = ctx;

  // Intent 0: Explicitly mentioned other listener(s) (e.g., "show joes ratings", "what did aryan rate?")
  if (ctx.mentionedListeners.length > 0) {
    const sections = ctx.mentionedListeners.map((listener) => {
      if (listener.reviews.length === 0) {
        return `**${listener.displayName}** (@${listener.username}) hasn't rated any songs or albums on Trackd yet.`;
      }
      const lines = listener.reviews
        .slice(0, 8)
        .map(
          (r) =>
            `- **${r.album.title}** by ${r.album.artist} (${r.album.releaseYear}) — **${r.rating.toFixed(1)}★**${
              r.reviewText ? ` · *"${r.reviewText.slice(0, 90)}"*` : ''
            }`
        )
        .join('\n');
      return `Here are **${listener.displayName}**'s (@${listener.username}) ratings on Trackd (${listener.totalRated} rated, **${listener.avgRating?.toFixed(2)}★** avg):\n\n${lines}`;
    });
    return sections.join('\n\n');
  }

  // Intent 1: Filtered data analytics questions
  if (
    filteredAnalytics &&
    /filter|chart|analytic|insight|trend|polariz|slice|current|dashboard|graph/.test(q)
  ) {
    const det = buildDeterministicInsights(ctx, filteredAnalytics);
    const bulletLines = det.insights
      .map((b) => `- **${b.title}**: ${b.detail}`)
      .join('\n');
    return `Here is what Trackd's filtered data shows for **${filteredAnalytics.filters.label}**:\n\n${det.summary}\n\n${bulletLines}`;
  }

  // Intent 2: Community / Taste-Match / Kindred listeners
  if (/match|kindred|similar|friend|who has|who on|peer|follow|listener/.test(q)) {
    const matched = kindred.filter((k) => k.sharedAlbumsCount > 0);
    if (matched.length === 0) {
      return `You don't have shared album ratings with other Trackd listeners yet (${insights.totalRated} release(s) rated so far). Once you and another listener rate at least 1 common album, I'll compute Taste-Match % and pull recommendations directly from your closest sonic matches.`;
    }
    const lines = matched
      .slice(0, 3)
      .map(
        (k) =>
          `- **@${k.user.username}** (${k.user.displayName}) — **${k.percentage}% Taste-Match** (*${k.tier}*, ${k.sharedAlbumsCount} shared release${k.sharedAlbumsCount === 1 ? '' : 's'})`
      )
      .join('\n');
    const peerPick = ctx.peerRecommendations[0];
    const extra = peerPick
      ? `\n\n**Unrated pick from your kindred listeners:** **${peerPick.title}** by ${peerPick.artist} — ${peerPick.reason}.`
      : '';
    return `Here are your closest listeners on Trackd:\n\n${lines}${extra}`;
  }

  // Intent 3: Personal taste, rating bias, harsh vs generous, histogram, profile stats
  if (/taste|harsh|generous|bias|rating|profile|stats|histogram|genre|decade|summar/.test(q)) {
    if (insights.totalRated === 0) {
      return `Hey ${user.displayName}! You haven't rated any songs or albums yet. Rate 2–3 releases from **Discover** or **Charts**, and I'll analyze your exact rating curve, genre preferences, and how strict or generous you are compared to the Trackd community.`;
    }
    const delta =
      insights.avgRating !== null && communityAvgRating !== null
        ? Number((insights.avgRating - communityAvgRating).toFixed(2))
        : null;
    const biasLine =
      delta === null
        ? ''
        : delta >= 0.25
        ? `You rate **+${delta.toFixed(2)}★ higher** than the Trackd community average (${communityAvgRating?.toFixed(2)}★) — an enthusiastic curator who gravitates toward music you love.`
        : delta <= -0.25
        ? `You rate **${delta.toFixed(2)}★ stricter** than the Trackd community average (${communityAvgRating?.toFixed(2)}★) — a discerning critic who saves high scores for true standouts.`
        : `Your average (**${insights.avgRating?.toFixed(2)}★**) tracks right alongside the Trackd community baseline (**${communityAvgRating?.toFixed(2)}★**).`;

    const topGenresStr = insights.topGenres
      .slice(0, 4)
      .map((g) => `${g.genre} (${g.count} rated, ${g.avgRating.toFixed(2)}★ avg)`)
      .join(', ');
    const peakBucket = [...insights.ratingHistogram].sort((a, b) => b.count - a.count)[0];
    const highestRatedGenre = [...insights.topGenres].sort(
      (a, b) => b.avgRating - a.avgRating
    )[0];
    const favReleases = ctx.userReviews
      .slice(0, 3)
      .map((r) => `**${r.album?.title}** by ${r.album?.artist} (${r.rating.toFixed(1)}★)`)
      .join(', ');

    return `Here is your Trackd listening profile for **@${user.username}**:\n\n- **Volume & Mean**: ${insights.totalRated} release(s) rated (${insights.totalReviewsWithText} written reviews) averaging **${insights.avgRating?.toFixed(2)}★**. ${biasLine}\n- **Most Frequent Rating**: **${peakBucket?.rating ?? '—'}★** (${peakBucket?.count ?? 0} time(s)).\n- **Top Genres**: ${topGenresStr || 'Diverse mix'}${highestRatedGenre ? ` — your highest-rated genre is **${highestRatedGenre.genre}** (${highestRatedGenre.avgRating.toFixed(2)}★ avg).` : ''}\n- **Standout Favorites**: ${favReleases}.`;
  }

  // Intent 4: Recommendations / Playlist / Mood / Next Listen
  if (/recommend|next|suggest|listen|playlist|discover|mood|chill|night|pick|what should/.test(q)) {
    if (citedAlbums.length === 0) {
      return `I looked across Trackd's catalog (${ctx.catalogSize} release(s)), and you've already rated almost everything here! Try searching a new artist in **Discover** or importing a track from **Global Top 50 / India Top 50** to expand the catalog.`;
    }
    const recs = citedAlbums
      .slice(0, 3)
      .map(
        (a, i) =>
          `${i + 1}. **${a.title}** — ${a.artist} (${a.releaseYear}) · ${
            a.avgStars !== null ? `${a.avgStars.toFixed(1)}★` : 'New'
          }\n   *Why:* ${a.reason || `Strong match in ${a.genres.slice(0, 2).join(', ') || 'your catalog'}`}`
      )
      .join('\n');
    const basis =
      insights.topGenres.length > 0
        ? `Based on your top genres (**${insights.topGenres
            .slice(0, 3)
            .map((g) => g.genre)
            .join(', ')}**) and ${insights.totalRated} rating(s)`
        : `From Trackd's live community catalog`;
    return `${basis}, here are my top recommendations for you:\n\n${recs}\n\nClick any card below to inspect tracklists, ratings, and streaming links.`;
  }

  // Default: Grounded overview combining personal data + filtered slice (if any) + top pick
  const parts: string[] = [];
  if (insights.totalRated > 0) {
    parts.push(
      `You've rated **${insights.totalRated} release(s)** at a **${insights.avgRating?.toFixed(2)}★** average${
        insights.topGenres[0] ? `, led by **${insights.topGenres[0].genre}**` : ''
      }.`
    );
  } else {
    parts.push(
      `Trackd currently has **${ctx.catalogSize} release(s)** in the catalog waiting for your ratings.`
    );
  }

  if (filteredAnalytics && filteredAnalytics.kpis.totalReviews > 0) {
    parts.push(
      `In your active chart filter (**${filteredAnalytics.filters.label}**), there are **${filteredAnalytics.kpis.totalReviews} rating(s)** averaging **${filteredAnalytics.kpis.avgRating?.toFixed(2)}★** (top pick: **${filteredAnalytics.topReleases[0]?.title}**).`
    );
  }

  if (citedAlbums.length > 0) {
    const topPick = citedAlbums[0];
    parts.push(
      `A strong pick from the catalog right now is **${topPick.title}** by ${topPick.artist} (${topPick.reason || 'community standout'}).`
    );
  }

  parts.push(
    `Ask me for personalized recommendations, a breakdown of your rating bias, kindred Taste-Match insights, or analysis of any filtered Charts slice.`
  );
  return parts.join('\n\n');
}

function getSuggestedPrompts(ctx: GroundedContext): string[] {
  const prompts: string[] = [];
  if (ctx.filteredAnalytics) {
    prompts.push(`Summarize the key trends in ${ctx.filteredAnalytics.filters.label}`);
  }
  prompts.push('What should I listen to next based on my ratings?');
  prompts.push('Am I a harsh or generous rater compared to the community?');
  if (ctx.kindred.some((k) => k.sharedAlbumsCount > 0)) {
    prompts.push('Who has the closest Taste-Match to me and what do they love?');
  } else {
    prompts.push('Which genres dominate my listening profile?');
  }
  return prompts.slice(0, 3);
}

export async function chatWithTrackdAi(params: {
  user: IUser;
  message: string;
  history?: AiChatHistoryItem[];
  filters?: AnalyticsFilterParams | null;
}): Promise<AiChatResponse> {
  const ctx = await buildGroundedContext(
    params.user,
    params.filters,
    false,
    params.message
  );
  const citedAlbums = pickRelevantCitedAlbums(params.message, ctx);

  const systemPrompt = [
    'You are Trackd AI, an insightful, concise music discovery and data analytics assistant built inside the Trackd social music rating platform.',
    'Always ground your answers strictly in the live JSON database context provided below. If the user asks about another listener (check mentionedListeners, communityUsers, and recentCommunityReviews), answer about THAT listener and NOT the logged-in user. Cite real album titles, artists, genres, star ratings (out of 5), Taste-Match percentages, and filtered analytics metrics from the data. Never invent albums, users, or stats that are not in the data.',
    'Keep responses well-structured, friendly, and concise (under 200 words, using short bullet points when helpful).',
    `LIVE_TRACKD_DATA=${buildCompactPromptContext(ctx)}`,
  ].join('\n\n');

  const trimmedHistory = (params.history ?? []).slice(-8);
  const llmMessages: AiChatHistoryItem[] = [
    ...trimmedHistory,
    { role: 'user', content: params.message },
  ];

  const llmResult = await callExternalLlm(systemPrompt, llmMessages);

  const reply =
    llmResult?.text ?? generateLocalChatReply(params.message, ctx, citedAlbums);

  return {
    reply,
    mode: llmResult?.mode ?? 'local-engine',
    model: llmResult?.model ?? 'trackd-analytics-v1',
    citedAlbums,
    suggestedPrompts: getSuggestedPrompts(ctx),
    activeFilterLabel: ctx.filteredAnalytics?.filters.label ?? null,
    dataGrounded: {
      userTotalRated: ctx.insights.totalRated,
      catalogSize: ctx.catalogSize,
      ...(ctx.filteredAnalytics
        ? {
            filteredReviewsCount: ctx.filteredAnalytics.kpis.totalReviews,
            filteredReleasesCount: ctx.filteredAnalytics.kpis.uniqueReleases,
          }
        : {}),
    },
  };
}

export async function analyzeFilteredDataWithAi(params: {
  user: IUser;
  filters?: AnalyticsFilterParams | null;
}): Promise<AiAnalyzeResponse> {
  const ctx = await buildGroundedContext(params.user, params.filters, true);
  const analytics = ctx.filteredAnalytics!;
  const deterministic = buildDeterministicInsights(ctx, analytics);

  let summary = deterministic.summary;
  let insights: AiInsightBullet[] = deterministic.insights;
  let suggestedFollowUps = [
    `Which release in ${analytics.filters.label} best fits my taste?`,
    `Why is ${analytics.topReleases[0]?.title || 'the top release'} leading this filter?`,
    'Compare this filtered slice against my overall rating profile',
  ];
  let mode: AiEngineMode = 'local-engine';
  let model = 'trackd-analytics-v1';

  if (analytics.kpis.totalReviews > 0) {
    const systemPrompt = [
      'You are Trackd AI, a music data analytics expert powered by Google Gemini.',
      'Analyze the filtered MongoDB music ratings slice in LIVE_TRACKD_DATA and return ONLY a valid JSON object matching this exact schema:',
      '{"summary":"2-3 sentence executive summary citing exact star averages, delta vs platform mean, top release, and 1 personalized recommendation","insights":[{"title":"Short card title","detail":"1-2 sentence insight grounded strictly in the numbers","metric":"short KPI pill e.g. 4.65★","tone":"positive|neutral|highlight"}],"suggestedFollowUps":["question 1","question 2","question 3"]}',
      'Include 3 or 4 insight cards covering score trend, sentiment/rating distribution, standout release or genre leader, and polarization or alignment with the logged-in user.',
      'Never invent albums, artists, or numbers not present in LIVE_TRACKD_DATA.',
      `LIVE_TRACKD_DATA=${buildCompactPromptContext(ctx)}`,
    ].join('\n\n');

    const llmResult = await callExternalLlm(
      systemPrompt,
      [
        {
          role: 'user',
          content: `Generate structured analytical insights for the filtered dataset "${analytics.filters.label}".`,
        },
      ],
      { jsonMode: true, maxTokens: 2048 }
    );

    if (llmResult?.text) {
      const cleaned = llmResult.text
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      try {
        const parsed = geminiAnalyzeOutputSchema.safeParse(JSON.parse(cleaned));
        if (parsed.success) {
          summary = parsed.data.summary;
          insights = parsed.data.insights;
          if (parsed.data.suggestedFollowUps?.length) {
            suggestedFollowUps = parsed.data.suggestedFollowUps;
          }
          mode = llmResult.mode;
          model = llmResult.model;
        }
      } catch {
        // Fallback: if LLM returned plain prose instead of JSON, still use its summary text
        if (!cleaned.startsWith('{') && cleaned.length >= 20) {
          summary = cleaned;
          mode = llmResult.mode;
          model = llmResult.model;
        }
      }
    }
  }

  return {
    summary,
    insights,
    recommendedAlbum: deterministic.recommendedAlbum,
    citedAlbums: deterministic.citedAlbums,
    suggestedFollowUps,
    mode,
    model,
    activeFilterLabel: analytics.filters.label,
    analytics,
  };
}
