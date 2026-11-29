import mongoose, { Types } from 'mongoose';
import { Album, type IHistogramBucket } from '../models/Album.js';
import { Review } from '../models/Review.js';

const RATINGS_SCALE = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export async function recomputeAlbumStats(
  albumId: Types.ObjectId | string
): Promise<void> {
  const objectId =
    typeof albumId === 'string' ? new mongoose.Types.ObjectId(albumId) : albumId;

  const [agg] = await Review.aggregate<{
    critics: { avg: number; count: number }[];
    audience: { avg: number; count: number }[];
    overall: { avg: number; count: number }[];
    buckets: { _id: { rating: number; isCritic: boolean }; count: number }[];
  }>([
    { $match: { album: objectId } },
    {
      $facet: {
        critics: [
          { $match: { authorRoleSnapshot: 'critic' } },
          { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ],
        audience: [
          { $match: { authorRoleSnapshot: { $ne: 'critic' } } },
          { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ],
        overall: [
          { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ],
        buckets: [
          {
            $group: {
              _id: {
                rating: '$rating',
                isCritic: { $eq: ['$authorRoleSnapshot', 'critic'] },
              },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const criticRow = agg?.critics?.[0];
  const audienceRow = agg?.audience?.[0];
  const overallRow = agg?.overall?.[0];

  const criticAvgStars = criticRow ? Number(criticRow.avg.toFixed(2)) : null;
  const criticScore = criticRow ? Math.round(criticRow.avg * 20) : null;
  const criticCount = criticRow ? criticRow.count : 0;

  const audienceAvgStars = audienceRow ? Number(audienceRow.avg.toFixed(2)) : null;
  const audienceScore = audienceRow ? Math.round(audienceRow.avg * 20) : null;
  const audienceCount = audienceRow ? audienceRow.count : 0;

  const overallAvgStars = overallRow ? Number(overallRow.avg.toFixed(2)) : null;
  const totalRatings = overallRow ? overallRow.count : 0;

  const scoreSpread =
    criticScore !== null && audienceScore !== null
      ? criticScore - audienceScore
      : null;

  const bucketMap = new Map<number, IHistogramBucket>();
  for (const r of RATINGS_SCALE) {
    bucketMap.set(r, { rating: r, all: 0, critics: 0, audience: 0 });
  }

  for (const b of agg?.buckets ?? []) {
    const entry = bucketMap.get(b._id.rating);
    if (!entry) continue;
    entry.all += b.count;
    if (b._id.isCritic) {
      entry.critics += b.count;
    } else {
      entry.audience += b.count;
    }
  }

  await Album.updateOne(
    { _id: objectId },
    {
      $set: {
        stats: {
          criticScore,
          criticAvgStars,
          criticCount,
          audienceScore,
          audienceAvgStars,
          audienceCount,
          overallAvgStars,
          totalRatings,
          scoreSpread,
          histogram: RATINGS_SCALE.map((r) => bucketMap.get(r)!),
        },
      },
    }
  );
}

export async function recomputeAllAlbumStats(): Promise<void> {
  const albums = await Album.find({}, { _id: 1 }).lean();
  for (const album of albums) {
    await recomputeAlbumStats(album._id);
  }
}
