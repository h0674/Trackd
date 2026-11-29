import mongoose, { Types } from 'mongoose';
import { Review } from '../models/Review.js';
import { DiaryEntry } from '../models/DiaryEntry.js';

const RATINGS_SCALE = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export interface UserInsights {
  totalRated: number;
  totalReviewsWithText: number;
  totalDiaryLogs: number;
  avgRating: number | null;
  ratingHistogram: { rating: number; count: number }[];
  topGenres: { genre: string; count: number; avgRating: number }[];
  topDecades: { decade: number; count: number }[];
  formats: { format: string; count: number }[];
}

export async function getUserInsights(
  userId: Types.ObjectId | string
): Promise<UserInsights> {
  const uid =
    typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;

  const [reviewAgg, diaryAgg] = await Promise.all([
    Review.aggregate<{
      summary: { totalRated: number; totalWithText: number; avgRating: number }[];
      buckets: { _id: number; count: number }[];
      genres: { _id: string; count: number; avgRating: number }[];
      decades: { _id: number; count: number }[];
    }>([
      { $match: { user: uid } },
      {
        $lookup: {
          from: 'albums',
          localField: 'album',
          foreignField: '_id',
          as: 'albumDoc',
        },
      },
      { $unwind: '$albumDoc' },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalRated: { $sum: 1 },
                totalWithText: {
                  $sum: {
                    $cond: [
                      { $gt: [{ $strLenCP: { $ifNull: ['$reviewText', ''] } }, 0] },
                      1,
                      0,
                    ],
                  },
                },
                avgRating: { $avg: '$rating' },
              },
            },
          ],
          buckets: [{ $group: { _id: '$rating', count: { $sum: 1 } } }],
          genres: [
            { $unwind: '$albumDoc.genres' },
            {
              $group: {
                _id: '$albumDoc.genres',
                count: { $sum: 1 },
                avgRating: { $avg: '$rating' },
              },
            },
            { $sort: { count: -1, avgRating: -1 } },
            { $limit: 6 },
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
                count: { $sum: 1 },
              },
            },
            { $sort: { count: -1, _id: -1 } },
            { $limit: 5 },
          ],
        },
      },
    ]),
    DiaryEntry.aggregate<{
      total: { count: number }[];
      formats: { _id: string; count: number }[];
    }>([
      { $match: { user: uid } },
      {
        $facet: {
          total: [{ $count: 'count' }],
          formats: [
            { $group: { _id: '$format', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ],
        },
      },
    ]),
  ]);

  const sumRow = reviewAgg[0]?.summary?.[0];
  const bucketMap = new Map(
    (reviewAgg[0]?.buckets ?? []).map((b) => [b._id, b.count])
  );

  return {
    totalRated: sumRow?.totalRated ?? 0,
    totalReviewsWithText: sumRow?.totalWithText ?? 0,
    totalDiaryLogs: diaryAgg[0]?.total?.[0]?.count ?? 0,
    avgRating: sumRow ? Number(sumRow.avgRating.toFixed(2)) : null,
    ratingHistogram: RATINGS_SCALE.map((rating) => ({
      rating,
      count: bucketMap.get(rating) ?? 0,
    })),
    topGenres: (reviewAgg[0]?.genres ?? []).map((g) => ({
      genre: g._id,
      count: g.count,
      avgRating: Number(g.avgRating.toFixed(2)),
    })),
    topDecades: (reviewAgg[0]?.decades ?? []).map((d) => ({
      decade: d._id,
      count: d.count,
    })),
    formats: (diaryAgg[0]?.formats ?? []).map((f) => ({
      format: f._id,
      count: f.count,
    })),
  };
}
