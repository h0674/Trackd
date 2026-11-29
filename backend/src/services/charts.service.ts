import { type PipelineStage } from 'mongoose';
import { Album } from '../models/Album.js';

export type ChartScoreMode = 'blended' | 'critic' | 'audience';

export interface ChartsQueryParams {
  genre?: string;
  decade?: number;
  yearFrom?: number;
  yearTo?: number;
  scoreMode?: ChartScoreMode;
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
  genres: string[];
  coverArt: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    motif: string;
    labelCode: string;
  };
  coverImageUrl?: string;
  stats: {
    criticScore: number | null;
    audienceScore: number | null;
    criticCount: number;
    audienceCount: number;
    totalRatings: number;
    scoreSpread: number | null;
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
    scoreMode: ChartScoreMode;
  };
  facets: {
    genres: { genre: string; count: number }[];
    decades: { decade: number; count: number }[];
  };
}

export async function getWeightedCharts(
  params: ChartsQueryParams
): Promise<ChartsResponse> {
  const scoreMode: ChartScoreMode = params.scoreMode || 'blended';
  const minRatings = Math.max(1, params.minRatings ?? 1);
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 25));
  const m = 3;

  // Base match filters (decade / year / genre)
  const baseMatch: Record<string, unknown> = {};
  if (params.genre && params.genre !== 'all') {
    baseMatch.genres = params.genre;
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

  // Score-mode specific vote count & raw rating fields computed in MongoDB
  const voteCountExpr =
    scoreMode === 'critic'
      ? '$stats.criticCount'
      : scoreMode === 'audience'
      ? '$stats.audienceCount'
      : '$stats.totalRatings';

  const rawStarsExpr =
    scoreMode === 'critic'
      ? '$stats.criticAvgStars'
      : scoreMode === 'audience'
      ? '$stats.audienceAvgStars'
      : {
          $cond: [
            {
              $and: [
                { $ne: ['$stats.criticAvgStars', null] },
                { $ne: ['$stats.audienceAvgStars', null] },
              ],
            },
            {
              $add: [
                { $multiply: ['$stats.criticAvgStars', 0.4] },
                { $multiply: ['$stats.audienceAvgStars', 0.6] },
              ],
            },
            {
              $ifNull: ['$stats.criticAvgStars', '$stats.audienceAvgStars'],
            },
          ],
        };

  const pipeline: PipelineStage[] = [
    ...(Object.keys(baseMatch).length > 0 ? [{ $match: baseMatch }] : []),
    {
      $addFields: {
        v: { $ifNull: [voteCountExpr, 0] },
        R: rawStarsExpr,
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
              genres: 1,
              coverArt: 1,
              coverImageUrl: 1,
              stats: {
                criticScore: '$stats.criticScore',
                audienceScore: '$stats.audienceScore',
                criticCount: '$stats.criticCount',
                audienceCount: '$stats.audienceCount',
                totalRatings: '$stats.totalRatings',
                scoreSpread: '$stats.scoreSpread',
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
      scoreMode,
    },
    facets: {
      genres: result?.genreFacets ?? [],
      decades: result?.decadeFacets ?? [],
    },
  };
}
