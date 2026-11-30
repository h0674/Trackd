import mongoose, { type PipelineStage, Types } from 'mongoose';
import { Album, type ICoverArt } from '../models/Album.js';
import { Review } from '../models/Review.js';

export interface ChartsQueryParams {
  genre?: string;
  decade?: number;
  yearFrom?: number;
  yearTo?: number;
  releaseType?: 'all' | 'album' | 'song';
  minRatings?: number;
  page?: number;
  limit?: number;
}

export interface ChartAlbumItem {
  rank: number;
  _id: string;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  runtimeMinutes: number;
  releaseType?: 'album' | 'song';
  genres: string[];
  coverArt: ICoverArt;
  coverImageUrl?: string;
  stats: {
    userScore: number | null;
    overallAvgStars: number | null;
    totalRatings: number;
  };
  weightedScore: number;
  weightedStars: number;
  rawStars: number;
  voteCount: number;
}

export interface ChartsResponse {
  items: ChartAlbumItem[];
  total: number;
  page: number;
  totalPages: number;
  formula: {
    C: number;
    CScore: number;
    m: number;
  };
  facets: {
    genres: { genre: string; count: number }[];
    decades: { decade: number; count: number }[];
  };
}

export async function getWeightedCharts(
  params: ChartsQueryParams
): Promise<ChartsResponse> {
  const minRatings = Math.max(1, params.minRatings ?? 1);
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 50));
  const m = 3;

  const baseMatch: Record<string, unknown> = {};
  if (params.genre && params.genre !== 'all') {
    baseMatch.genres = params.genre;
  }
  if (params.releaseType && params.releaseType !== 'all') {
    baseMatch.releaseType = params.releaseType;
  }
  if (params.decade) {
    baseMatch.releaseYear = {
      $gte: params.decade,
      $lte: params.decade + 9,
    };
  } else if (params.yearFrom || params.yearTo) {
    const yearCond: Record<string, number> = {};
    if (params.yearFrom) yearCond.$gte = params.yearFrom;
    if (params.yearTo) yearCond.$lte = params.yearTo;
    baseMatch.releaseYear = yearCond;
  }

  const pipeline: PipelineStage[] = [
    ...(Object.keys(baseMatch).length > 0 ? [{ $match: baseMatch }] : []),
    {
      $addFields: {
        v: { $ifNull: ['$stats.totalRatings', 0] },
        R: '$stats.overallAvgStars',
        decadeBucket: {
          $multiply: [{ $floor: { $divide: ['$releaseYear', 10] } }, 10],
        },
      },
    },
    {
      $match: {
        v: { $gte: minRatings },
        R: { $ne: null },
      },
    },
    {
      $facet: {
        cohort: [
          {
            $group: {
              _id: null,
              avgR: { $avg: '$R' },
              total: { $sum: 1 },
            },
          },
        ],
        genreFacets: [
          { $unwind: '$genres' },
          { $group: { _id: '$genres', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $project: { _id: 0, genre: '$_id', count: 1 } },
        ],
        decadeFacets: [
          { $group: { _id: '$decadeBucket', count: { $sum: 1 } } },
          { $sort: { _id: -1 } },
          { $project: { _id: 0, decade: '$_id', count: 1 } },
        ],
        candidates: [
          {
            $project: {
              slug: 1,
              title: 1,
              artist: 1,
              releaseYear: 1,
              label: 1,
              runtimeMinutes: 1,
              releaseType: 1,
              genres: 1,
              coverArt: 1,
              coverImageUrl: 1,
              stats: {
                userScore: { $ifNull: ['$stats.userScore', '$stats.audienceScore'] },
                overallAvgStars: '$stats.overallAvgStars',
                totalRatings: '$stats.totalRatings',
              },
              v: 1,
              R: 1,
            },
          },
        ],
      },
    },
    {
      $addFields: {
        cohortMean: {
          $ifNull: [{ $arrayElemAt: ['$cohort.avgR', 0] }, 3.5],
        },
        total: {
          $ifNull: [{ $arrayElemAt: ['$cohort.total', 0] }, 0],
        },
      },
    },
    {
      $addFields: {
        ranked: {
          $sortArray: {
            input: {
              $map: {
                input: '$candidates',
                as: 'a',
                in: {
                  $let: {
                    vars: {
                      wStars: {
                        $add: [
                          {
                            $multiply: [
                              { $divide: ['$$a.v', { $add: ['$$a.v', m] }] },
                              '$$a.R',
                            ],
                          },
                          {
                            $multiply: [
                              { $divide: [m, { $add: ['$$a.v', m] }] },
                              '$cohortMean',
                            ],
                          },
                        ],
                      },
                    },
                    in: {
                      _id: { $toString: '$$a._id' },
                      slug: '$$a.slug',
                      title: '$$a.title',
                      artist: '$$a.artist',
                      releaseYear: '$$a.releaseYear',
                      label: '$$a.label',
                      runtimeMinutes: '$$a.runtimeMinutes',
                      releaseType: '$$a.releaseType',
                      genres: '$$a.genres',
                      coverArt: '$$a.coverArt',
                      coverImageUrl: '$$a.coverImageUrl',
                      stats: '$$a.stats',
                      voteCount: '$$a.v',
                      rawStars: { $round: ['$$a.R', 2] },
                      weightedStars: { $round: ['$$wStars', 3] },
                      weightedScore: {
                        $round: [{ $multiply: ['$$wStars', 20] }, 1],
                      },
                    },
                  },
                },
              },
            },
            sortBy: { weightedStars: -1, voteCount: -1, releaseYear: 1 },
          },
        },
      },
    },
    {
      $project: {
        cohortMean: { $round: ['$cohortMean', 3] },
        total: 1,
        genreFacets: 1,
        decadeFacets: 1,
        items: {
          $slice: ['$ranked', (page - 1) * limit, limit],
        },
      },
    },
  ];

  const [result] = await Album.aggregate<{
    cohortMean: number;
    total: number;
    genreFacets: { genre: string; count: number }[];
    decadeFacets: { decade: number; count: number }[];
    items: Omit<ChartAlbumItem, 'rank'>[];
  }>(pipeline);

  const total = result?.total ?? 0;
  const C = result?.cohortMean ?? 3.5;
  const startRank = (page - 1) * limit;

  return {
    items: (result?.items ?? []).map((item, idx) => ({
      ...item,
      rank: startRank + idx + 1,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    formula: {
      C,
      CScore: Math.round(C * 200) / 10,
      m,
    },
    facets: {
      genres: result?.genreFacets ?? [],
      decades: result?.decadeFacets ?? [],
    },
  };
}

const RATINGS_SCALE = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export interface AnalyticsFilterParams {
  genre?: string;
  decade?: number;
  releaseType?: 'all' | 'album' | 'song';
  days?: number;
  minRating?: number;
  scope?: 'community' | 'mine';
}

export interface AnalyticsReleaseMetric {
  _id: string;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  releaseType?: 'album' | 'song';
  genres: string[];
  coverArt: ICoverArt;
  coverImageUrl?: string;
  avgRating: number;
  ratingsCount: number;
  minRating: number;
  maxRating: number;
  ratingSpread: number;
  stdDev: number;
}

export interface FilteredAnalyticsResult {
  filters: {
    genre: string;
    decade: number | null;
    releaseType: 'all' | 'album' | 'song';
    days: number | null;
    minRating: number | null;
    scope: 'community' | 'mine';
    label: string;
  };
  kpis: {
    totalReviews: number;
    uniqueReleases: number;
    avgRating: number | null;
    globalAvgRating: number | null;
    deltaVsGlobal: number | null;
    reviewsWithText: number;
    highRatingSharePct: number;
    topGenre: string | null;
  };
  ratingHistogram: { rating: number; count: number }[];
  genreBreakdown: {
    genre: string;
    ratingsCount: number;
    uniqueReleases: number;
    avgRating: number;
  }[];
  decadeBreakdown: {
    decade: number;
    ratingsCount: number;
    avgRating: number;
  }[];
  activityTimeline: {
    date: string;
    count: number;
    avgRating: number;
  }[];
  topReleases: AnalyticsReleaseMetric[];
  polarizingReleases: AnalyticsReleaseMetric[];
  recentReviewSnippets: {
    albumTitle: string;
    artist: string;
    rating: number;
    reviewText: string;
    createdAt: string;
  }[];
}

export function formatAnalyticsFilterLabel(filters: {
  genre: string;
  decade: number | null;
  releaseType: 'all' | 'album' | 'song';
  days: number | null;
  minRating: number | null;
  scope: 'community' | 'mine';
}): string {
  const parts: string[] = [];
  parts.push(filters.scope === 'mine' ? 'My Ratings' : 'Community');
  if (filters.genre && filters.genre !== 'all') parts.push(filters.genre);
  if (filters.decade) parts.push(`${filters.decade}s`);
  if (filters.releaseType === 'album') parts.push('Albums Only');
  if (filters.releaseType === 'song') parts.push('Songs Only');
  if (filters.days) parts.push(`Last ${filters.days}d`);
  if (filters.minRating) parts.push(`${filters.minRating}★+`);
  return parts.join(' · ');
}

export async function getFilteredAnalytics(
  params: AnalyticsFilterParams,
  viewerUserId?: Types.ObjectId | string
): Promise<FilteredAnalyticsResult> {
  const genre = params.genre && params.genre !== 'all' ? params.genre : 'all';
  const decade = params.decade && Number.isFinite(params.decade) ? params.decade : null;
  const releaseType: 'all' | 'album' | 'song' =
    params.releaseType === 'album' || params.releaseType === 'song'
      ? params.releaseType
      : 'all';
  const days = params.days && params.days > 0 ? params.days : null;
  const minRating =
    params.minRating && params.minRating >= 0.5 && params.minRating <= 5
      ? params.minRating
      : null;
  const scope: 'community' | 'mine' =
    params.scope === 'mine' && viewerUserId ? 'mine' : 'community';

  const reviewMatch: Record<string, unknown> = {};
  if (scope === 'mine' && viewerUserId) {
    reviewMatch.user =
      typeof viewerUserId === 'string'
        ? new mongoose.Types.ObjectId(viewerUserId)
        : viewerUserId;
  }
  if (days) {
    reviewMatch.createdAt = {
      $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
    };
  }
  if (minRating) {
    reviewMatch.rating = { $gte: minRating };
  }

  const albumMatch: Record<string, unknown> = {};
  if (genre !== 'all') {
    albumMatch['albumDoc.genres'] = genre;
  }
  if (decade) {
    albumMatch['albumDoc.releaseYear'] = { $gte: decade, $lte: decade + 9 };
  }
  if (releaseType !== 'all') {
    albumMatch['albumDoc.releaseType'] = releaseType;
  }

  const pipeline: PipelineStage[] = [
    ...(Object.keys(reviewMatch).length > 0 ? [{ $match: reviewMatch }] : []),
    {
      $lookup: {
        from: 'albums',
        localField: 'album',
        foreignField: '_id',
        as: 'albumDoc',
      },
    },
    { $unwind: '$albumDoc' },
    ...(Object.keys(albumMatch).length > 0 ? [{ $match: albumMatch }] : []),
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalReviews: { $sum: 1 },
              uniqueAlbums: { $addToSet: '$album' },
              avgRating: { $avg: '$rating' },
              reviewsWithText: {
                $sum: {
                  $cond: [
                    { $gt: [{ $strLenCP: { $ifNull: ['$reviewText', ''] } }, 0] },
                    1,
                    0,
                  ],
                },
              },
              highRatings: {
                $sum: { $cond: [{ $gte: ['$rating', 4] }, 1, 0] },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalReviews: 1,
              uniqueReleases: { $size: '$uniqueAlbums' },
              avgRating: 1,
              reviewsWithText: 1,
              highRatings: 1,
            },
          },
        ],
        buckets: [{ $group: { _id: '$rating', count: { $sum: 1 } } }],
        genres: [
          { $unwind: '$albumDoc.genres' },
          {
            $group: {
              _id: '$albumDoc.genres',
              ratingsCount: { $sum: 1 },
              albumsSet: { $addToSet: '$album' },
              avgRating: { $avg: '$rating' },
            },
          },
          {
            $project: {
              _id: 0,
              genre: '$_id',
              ratingsCount: 1,
              uniqueReleases: { $size: '$albumsSet' },
              avgRating: { $round: ['$avgRating', 2] },
            },
          },
          { $sort: { ratingsCount: -1, avgRating: -1 } },
          { $limit: 8 },
        ],
        decades: [
          {
            $group: {
              _id: {
                $multiply: [
                  { $floor: { $divide: ['$albumDoc.releaseYear', 10] } },
                  10,
                ],
              },
              ratingsCount: { $sum: 1 },
              avgRating: { $avg: '$rating' },
            },
          },
          {
            $project: {
              _id: 0,
              decade: '$_id',
              ratingsCount: 1,
              avgRating: { $round: ['$avgRating', 2] },
            },
          },
          { $sort: { decade: 1 } },
          { $limit: 8 },
        ],
        timeline: [
          {
            $group: {
              _id: {
                $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
              },
              count: { $sum: 1 },
              avgRating: { $avg: '$rating' },
            },
          },
          { $sort: { _id: -1 } },
          { $limit: 14 },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              date: '$_id',
              count: 1,
              avgRating: { $round: ['$avgRating', 2] },
            },
          },
        ],
        releaseMetrics: [
          {
            $group: {
              _id: '$album',
              albumDoc: { $first: '$albumDoc' },
              ratingsCount: { $sum: 1 },
              avgRating: { $avg: '$rating' },
              minRating: { $min: '$rating' },
              maxRating: { $max: '$rating' },
              stdDev: { $stdDevPop: '$rating' },
            },
          },
          {
            $project: {
              _id: { $toString: '$_id' },
              slug: '$albumDoc.slug',
              title: '$albumDoc.title',
              artist: '$albumDoc.artist',
              releaseYear: '$albumDoc.releaseYear',
              releaseType: '$albumDoc.releaseType',
              genres: '$albumDoc.genres',
              coverArt: '$albumDoc.coverArt',
              coverImageUrl: '$albumDoc.coverImageUrl',
              ratingsCount: 1,
              avgRating: { $round: ['$avgRating', 2] },
              minRating: 1,
              maxRating: 1,
              ratingSpread: { $round: [{ $subtract: ['$maxRating', '$minRating'] }, 2] },
              stdDev: { $round: [{ $ifNull: ['$stdDev', 0] }, 2] },
            },
          },
          { $sort: { avgRating: -1, ratingsCount: -1 } },
          { $limit: 20 },
        ],
        recentSnippets: [
          { $match: { reviewText: { $exists: true, $ne: '' } } },
          { $sort: { createdAt: -1 } },
          { $limit: 8 },
          {
            $project: {
              _id: 0,
              albumTitle: '$albumDoc.title',
              artist: '$albumDoc.artist',
              rating: 1,
              reviewText: { $substrCP: ['$reviewText', 0, 200] },
              createdAt: 1,
            },
          },
        ],
      },
    },
  ];

  const [[agg], [globalAgg]] = await Promise.all([
    Review.aggregate<{
      summary: {
        totalReviews: number;
        uniqueReleases: number;
        avgRating: number;
        reviewsWithText: number;
        highRatings: number;
      }[];
      buckets: { _id: number; count: number }[];
      genres: FilteredAnalyticsResult['genreBreakdown'];
      decades: FilteredAnalyticsResult['decadeBreakdown'];
      timeline: FilteredAnalyticsResult['activityTimeline'];
      releaseMetrics: AnalyticsReleaseMetric[];
      recentSnippets: {
        albumTitle: string;
        artist: string;
        rating: number;
        reviewText: string;
        createdAt: Date;
      }[];
    }>(pipeline),
    Review.aggregate<{ avgRating: number }>([
      { $group: { _id: null, avgRating: { $avg: '$rating' } } },
    ]),
  ]);

  const summary = agg?.summary?.[0];
  const totalReviews = summary?.totalReviews ?? 0;
  const avgRating = summary ? Number(summary.avgRating.toFixed(2)) : null;
  const globalAvgRating = globalAgg?.avgRating
    ? Number(globalAgg.avgRating.toFixed(2))
    : null;
  const deltaVsGlobal =
    avgRating !== null && globalAvgRating !== null
      ? Number((avgRating - globalAvgRating).toFixed(2))
      : null;

  const bucketMap = new Map(
    (agg?.buckets ?? []).map((b) => [b._id, b.count])
  );
  const releaseMetrics = agg?.releaseMetrics ?? [];
  const topReleases = releaseMetrics.slice(0, 6);
  const polarizingReleases = [...releaseMetrics]
    .filter((r) => r.ratingsCount >= 2 && r.ratingSpread > 0)
    .sort((a, b) => b.ratingSpread - a.ratingSpread || b.stdDev - a.stdDev)
    .slice(0, 4);

  const genreBreakdown = agg?.genres ?? [];
  const filterMeta = { genre, decade, releaseType, days, minRating, scope };

  return {
    filters: {
      ...filterMeta,
      label: formatAnalyticsFilterLabel(filterMeta),
    },
    kpis: {
      totalReviews,
      uniqueReleases: summary?.uniqueReleases ?? 0,
      avgRating,
      globalAvgRating,
      deltaVsGlobal,
      reviewsWithText: summary?.reviewsWithText ?? 0,
      highRatingSharePct:
        totalReviews > 0
          ? Math.round(((summary?.highRatings ?? 0) / totalReviews) * 100)
          : 0,
      topGenre: genreBreakdown[0]?.genre ?? null,
    },
    ratingHistogram: RATINGS_SCALE.map((rating) => ({
      rating,
      count: bucketMap.get(rating) ?? 0,
    })),
    genreBreakdown,
    decadeBreakdown: agg?.decades ?? [],
    activityTimeline: agg?.timeline ?? [],
    topReleases,
    polarizingReleases,
    recentReviewSnippets: (agg?.recentSnippets ?? []).map((s) => ({
      albumTitle: s.albumTitle,
      artist: s.artist,
      rating: s.rating,
      reviewText: s.reviewText,
      createdAt:
        s.createdAt instanceof Date
          ? s.createdAt.toISOString()
          : String(s.createdAt),
    })),
  };
}
