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
    overall: { avg: number; count: number }[];
    buckets: { _id: number; count: number }[];
  }>([
    { $match: { album: objectId } },
    {
      $facet: {
        overall: [
          { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ],
        buckets: [
          {
            $group: {
              _id: '$rating',
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const overallRow = agg?.overall?.[0];

  const overallAvgStars = overallRow ? Number(overallRow.avg.toFixed(2)) : null;
  const userScore = overallRow ? Math.round(overallRow.avg * 20) : null;
  const totalRatings = overallRow ? overallRow.count : 0;

  const bucketMap = new Map<number, IHistogramBucket>();
  for (const r of RATINGS_SCALE) {
    bucketMap.set(r, { rating: r, all: 0 });
  }

  for (const b of agg?.buckets ?? []) {
    const entry = bucketMap.get(b._id);
    if (!entry) continue;
    entry.all += b.count;
  }

  await Album.updateOne(
    { _id: objectId },
    {
      $set: {
        stats: {
          userScore,
          audienceScore: userScore,
          overallAvgStars,
          totalRatings,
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
